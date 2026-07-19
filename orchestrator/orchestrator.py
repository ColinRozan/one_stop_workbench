#!/usr/bin/env python3
"""
产研工作台 multi-agent 编排器（JSON-RPC 模式）
基于 Anthropic Claude SDK，用不同 system prompt + tool set 定义角色。
支持前端通过后端进行会话式交互，每个关键节点请求人类确认。
"""
import os
import json
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from anthropic import Anthropic
from dotenv import load_dotenv

load_dotenv()

ROOT = Path(__file__).parent.parent.resolve()

API_KEY = os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN")
BASE_URL = os.environ.get("ANTHROPIC_BASE_URL")
MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-20250514")

client = Anthropic(api_key=API_KEY, base_url=BASE_URL) if API_KEY else None


def parse_flag(prefix: str, default: Optional[str] = None) -> Optional[str]:
    for arg in sys.argv:
        if arg.startswith(prefix + "="):
            return arg[len(prefix) + 1 :]
    return default


SESSION_ID = parse_flag("--session")
MODE = parse_flag("--mode", default="cli")
WORKSPACE = ROOT / "workspace" / "sessions" / (SESSION_ID or "default")
WORKSPACE.mkdir(parents=True, exist_ok=True)


def read_file(rel_path: str) -> str:
    p = WORKSPACE / rel_path
    return p.read_text(encoding="utf-8") if p.exists() else ""


def write_file(rel_path: str, content: str) -> str:
    p = WORKSPACE / rel_path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content, encoding="utf-8")
    return str(p)


@dataclass
class Agent:
    name: str
    system_prompt: str


def emit_event(event: dict):
    """向后端发送事件。"""
    line = json.dumps(event, ensure_ascii=False)
    print(line, flush=True)


def emit_message(stage: str, role: str, content: str):
    emit_event({"type": "message", "stage": stage, "role": role, "content": content})


def emit_stage_change(stage: str, status: str):
    emit_event({"type": "stage_change", "stage": stage, "status": status})


def emit_artifact(stage: str, name: str, rel_path: str, content: str):
    emit_event({"type": "artifact", "stage": stage, "name": name, "path": rel_path, "content": content})


def emit_confirmation_required(stage: str, question: str, identified_issues: list):
    emit_event({
        "type": "confirmation_required",
        "stage": stage,
        "question": question,
        "identifiedIssues": identified_issues,
    })


def emit_error(message: str):
    emit_event({"type": "error", "message": message})


def wait_for_command() -> dict:
    """从 stdin 读取一条 JSON-RPC 命令。"""
    line = sys.stdin.readline()
    if not line:
        sys.exit(0)
    return json.loads(line)


def ask_human(stage: str, question: str, identified_issues: list) -> str:
    """请求人类确认。返回命令类型：'confirm'、'retry'、'message:{content}' 或 'advance'。"""
    global pending_advance_target
    if MODE == "jsonrpc":
        emit_confirmation_required(stage, question, identified_issues)
        while True:
            cmd = wait_for_command()
            t = cmd.get("type")
            if t == "confirm":
                return "confirm"
            if t == "retry":
                return "retry"
            if t == "message":
                return f"message:{cmd.get('content', '')}"
            if t == "advance":
                pending_advance_target = cmd.get("stage")
                return "advance"
            emit_message(stage, "system", f"未知命令：{cmd}")
    else:
        print(f"\n{'=' * 60}")
        print(f"【{stage}】")
        print(question)
        for issue in identified_issues:
            print(f"  - {issue}")
        print(f"{'=' * 60}")
        while True:
            ans = input("确认通过并继续？[(y)通过/(r)重试/(m)补充说明]: ").strip().lower()
            if ans in ("y", "yes", ""):
                return "confirm"
            if ans == "r":
                return "retry"
            if ans == "m":
                note = input("补充说明：").strip()
                return f"message:{note}"
            print("请输入 y/r/m")


def call_claude(agent: Agent, task: str, context: str, temperature: float = 0.5) -> str:
    if not client:
        raise RuntimeError("未配置 API Key")
    resp = client.messages.create(
        model=MODEL,
        max_tokens=4096,
        temperature=temperature,
        system=agent.system_prompt,
        messages=[
            {"role": "user", "content": f"## 任务\n{task}\n\n## 上下文\n{context}"}
        ],
    )
    for block in resp.content:
        if hasattr(block, "text"):
            return block.text
    raise RuntimeError(f"API 未返回文本内容：{resp.content}")


AGENTS = {
    "clarify": Agent(
        name="clarify",
        system_prompt="""你是一名擅长需求澄清的产品经理助手。你的任务是通过对话帮助用户把一句话需求聊清楚。
规则：
1. 每次回复尽量简洁，最多提出 3 个关键澄清问题。
2. 如果信息已经充足，输出一份【需求总结】和【仍存在的歧义/遗漏列表】。
3. 需求总结必须包含：目标用户、核心痛点、主要功能点、验收标准。
4. 如果仍有歧义，歧义/遗漏列表至少列出 2 条；如果已经很清晰，列表可以为空。
5. 使用中文。""",
    ),
    "pm": Agent(
        name="pm",
        system_prompt="""你是一名资深产品经理。请根据已澄清的需求，输出结构化的产品需求文档（PRD）。
要求：
1. 分析目标用户、核心痛点、产品定位
2. 列出 3-5 个核心功能模块
3. 每个功能给出用户故事和验收标准
4. 输出 markdown，frontmatter 包含 title、version、status 字段
5. status 先写 draft

注意：这是给开发团队看的 PRD，要具体、可落地。""",
    ),
    "architect": Agent(
        name="architect",
        system_prompt="""你是一名全栈系统架构师。请基于 PRD 设计技术方案。
要求：
1. 选择技术栈并说明理由
2. 给出模块划分和职责
3. 定义核心数据模型（ER 图或 JSON schema）
4. 给出 REST API 草案
5. 给出项目目录结构
6. 输出 markdown，frontmatter 包含 title、version、status

技术栈限制：前端 React + TypeScript + Vite；后端 Node + Express + TypeScript。""",
    ),
    "risk_analyst": Agent(
        name="risk_analyst",
        system_prompt="""你是一名严格的技术风险分析师。请基于 PRD 和技术方案，列出在开发前必须确认的问题和风险。
要求：
1. 列出 3-5 条最关键的问题或风险
2. 每条必须包含：title（标题）、description（问题描述）、impact（可能的影响）、recommendation（建议的确认方式）
3. 使用中文，简洁有力
4. 只输出 JSON 数组，不要任何额外解释。格式示例：
[
  {"title": "...", "description": "...", "impact": "...", "recommendation": "..."},
  ...
]""",
    ),
    "dev_backend": Agent(
        name="dev_backend",
        system_prompt="""你是一名后端开发专家。请根据 PRD 和技术方案，生成完整的 Node + Express + TypeScript 后端代码。
要求：
1. 必须输出所有文件，包含 package.json、tsconfig.json、src/index.ts、src/data/store.ts、src/routes/features.ts、src/routes/tasks.ts、src/routes/docs.ts
2. 使用内存存储（无需数据库），实现需求、任务、文档三个资源的 RESTful CRUD
3. 添加 CORS 和 express.json() 中间件
4. 端口号 3001，API 前缀 /api
5. 在 workspace/sessions/<session>/backend/ 目录下输出

【强制输出格式】每个文件必须按以下格式输出，不要省略任何文件：
```file:backend/package.json
{ ... }
```
```file:backend/src/index.ts
...code...
```
不要输出解释文字，只输出文件。""",
    ),
    "dev_frontend": Agent(
        name="dev_frontend",
        system_prompt="""你是一名前端开发专家。请根据 PRD、技术方案和后端 API，生成完整的 React + TypeScript + Vite 前端代码。
要求：
1. 必须输出所有文件，包含 package.json、vite.config.ts、tsconfig.json、index.html、src/main.tsx、src/App.tsx、src/index.css、src/api/client.ts、src/types.ts、src/components/Nav.tsx、src/pages/FeaturesPage.tsx、src/pages/BoardPage.tsx、src/pages/DocsPage.tsx
2. 实现需求池、任务看板、文档协作三个页面，使用 React Router 切换
3. 使用 fetch 调用 /api/*，开发时代理由 Vite proxy 处理
4. 简洁美观，优先可用
5. 在 workspace/sessions/<session>/frontend/ 目录下输出

【强制输出格式】每个文件必须按以下格式输出，不要省略任何文件：
```file:frontend/package.json
{ ... }
```
```file:frontend/src/App.tsx
...code...
```
不要输出解释文字，只输出文件。""",
    ),
    "qa": Agent(
        name="qa",
        system_prompt="""你是一名 QA 工程师。请根据 PRD、技术方案、前后端代码生成测试计划。
要求：
1. 列出核心功能测试用例（至少 10 条）
2. 说明测试步骤、预期结果、优先级
3. 指出明显的风险点或需要人工验证的地方
4. 输出 markdown 测试报告""",
    ),
    "reviewer": Agent(
        name="reviewer",
        system_prompt="""你是一名严格的技术评审。请审查 PRD、技术方案、前后端代码和测试计划的一致性。
要求：
1. 检查是否满足最初的一句话需求
2. 检查前后端接口是否匹配
3. 列出 blocker 问题和建议改进项
4. 给出 overall verdict：approve / needs_revision
5. 输出 markdown review 报告""",
    ),
}


def extract_files(content: str) -> dict[str, str]:
    """从 Claude 输出中解析 ```file:path ... ``` 代码块。"""
    files = {}
    lines = content.splitlines()
    current_path = None
    current_lines = []
    in_code = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("```file:"):
            current_path = stripped[len("```file:"):].strip()
            current_lines = []
            in_code = True
            continue
        if in_code and stripped == "```":
            files[current_path] = "\n".join(current_lines).rstrip() + "\n"
            current_path = None
            current_lines = []
            in_code = False
            continue
        if in_code:
            current_lines.append(line)

    return files


# ---------- State ----------
state = {
    "idea": "",
    "clarify_turns": 0,
    "clarify_history": [],
    "design_clarifications": [],
    "prd": "",
    "tech_spec": "",
    "backend": "",
    "frontend": "",
    "qa": "",
    "waiting_for": None,  # None | "clarify" | "confirm"
}

pending_advance_target: Optional[str] = None


def run_clarify_turn(user_input: str, attachments: list = None):
    """运行需求澄清的一轮对话。"""
    attachments = attachments or []
    if not state["idea"]:
        state["idea"] = user_input
    state["clarify_turns"] += 1
    state["clarify_history"].append(f"用户：{user_input}")

    # 构建附件上下文
    attachment_context = ""
    if attachments:
        parts = []
        for att in attachments:
            parts.append(f"【{att['name']}】\n{att['content']}")
        attachment_context = "\n\n【参考文档】\n" + "\n\n".join(parts)

    context = f"原始需求：{state['idea']}{attachment_context}\n\n对话历史：\n" + "\n".join(state["clarify_history"])

    state["waiting_for"] = "clarify"
    emit_stage_change("clarify", "running")
    result = call_claude(AGENTS["clarify"], "继续澄清需求", context)
    state["clarify_history"].append(f"助手：{result}")
    emit_message("clarify", "agent", result)

    # 如果模型认为已经清晰（包含【需求总结】），则请求确认
    if "【需求总结】" in result:
        # 解析歧义/遗漏列表
        issues = []
        capture = False
        for line in result.splitlines():
            if "【仍存在的歧义/遗漏列表】" in line:
                capture = True
                continue
            if capture and line.strip().startswith("-"):
                issues.append(line.strip().lstrip("-").strip())
        if not issues:
            issues = ["已无明显歧义，确认进入设计阶段？"]
        answer = ask_human("clarify", "需求是否已经澄清？", issues)
        if answer == "confirm":
            state["waiting_for"] = None
            run_prd_and_design()
        elif answer == "advance":
            state["waiting_for"] = None
            handle_advance(pending_advance_target)
            return
        elif answer.startswith("message:"):
            content = answer[len("message:"):]
            run_clarify_turn(content)
        return

    # 如果已经对话了 4 轮还没清晰，强制总结
    if state["clarify_turns"] >= 4:
        issues = ["已进行多轮澄清，建议总结后进入设计。"]
        answer = ask_human("clarify", "需求是否已经澄清？", issues)
        if answer == "confirm":
            state["waiting_for"] = None
            run_prd_and_design()
        elif answer == "advance":
            state["waiting_for"] = None
            handle_advance(pending_advance_target)
            return
        elif answer.startswith("message:"):
            content = answer[len("message:"):]
            run_clarify_turn(content)
        return

    # 正常澄清轮次结束，等待用户继续输入
    emit_stage_change("clarify", "pending")


def parse_risks(risks_text: str) -> list:
    """解析风险分析结果，优先尝试 JSON 数组，否则退化为文本列表。"""
    cleaned = risks_text.strip()
    # 尝试提取 JSON 数组（支持被 markdown 代码块包裹的情况）
    if "```" in cleaned:
        parts = cleaned.split("```")
        for part in parts:
            candidate = part.strip()
            if candidate.startswith("[") and candidate.endswith("]"):
                cleaned = candidate
                break
    if cleaned.startswith("[") and cleaned.endswith("]"):
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, list) and parsed:
                # 只保留包含 title 的条目
                return [item for item in parsed if isinstance(item, dict) and item.get("title")]
        except json.JSONDecodeError:
            pass
    # 退化方案：按行解析
    issues = []
    for line in risks_text.splitlines():
        line = line.strip()
        if line and (line[0].isdigit() or line.startswith("-")):
            issues.append(line.lstrip("-").strip())
    return issues if issues else ["未发现明显风险，确认开始开发？"]


def handle_design_clarification(content: str):
    """处理开发前确认阶段的补充说明，重新生成方案并再次请求确认。"""
    state["design_clarifications"].append(content)
    emit_message("design", "system", f"收到补充说明：{content}")
    run_prd_and_design()


def run_prd_and_design():
    """生成 PRD 和技术方案，然后请求开发前确认。"""
    # PRD
    emit_stage_change("prd", "running")
    context = f"原始需求：{state['idea']}\n\n澄清对话：\n" + "\n".join(state["clarify_history"])
    if state["design_clarifications"]:
        context += "\n\n补充说明（设计阶段）：\n" + "\n".join(
            f"- {c}" for c in state["design_clarifications"]
        )
    prd = call_claude(AGENTS["pm"], "根据需求撰写 PRD", context)
    state["prd"] = prd
    write_file("prd.md", prd)
    emit_artifact("prd", "prd.md", str(WORKSPACE.relative_to(ROOT) / "prd.md"), prd)
    emit_stage_change("prd", "completed")

    # Tech Spec
    emit_stage_change("design", "running")
    spec = call_claude(AGENTS["architect"], "基于 PRD 设计技术方案", prd)
    state["tech_spec"] = spec
    write_file("tech-spec.md", spec)
    emit_artifact("design", "tech-spec.md", str(WORKSPACE.relative_to(ROOT) / "tech-spec.md"), spec)
    emit_stage_change("design", "completed")

    # Risk confirmation
    risks = call_claude(AGENTS["risk_analyst"], "分析技术方案风险", f"PRD:\n{prd}\n\n技术方案:\n{spec}")
    issues = parse_risks(risks)
    state["waiting_for"] = "confirm"
    emit_stage_change("confirm", "paused")
    answer = ask_human("confirm", "技术方案已完成，是否确认开始开发？", issues)
    if answer == "confirm":
        state["waiting_for"] = None
        emit_stage_change("confirm", "completed")
        run_backend()
    elif answer == "advance":
        state["waiting_for"] = None
        handle_advance(pending_advance_target)
        return
    elif answer == "retry":
        state["prd"] = ""
        state["tech_spec"] = ""
        state["design_clarifications"] = []
        run_prd_and_design()
    elif answer.startswith("message:"):
        content = answer[len("message:"):]
        handle_design_clarification(content)


def handle_advance(target_stage: Optional[str]):
    """处理 advance 命令：跳到目标阶段并继续执行，必要时补跑前置阶段。"""
    global pending_advance_target
    pending_advance_target = None
    valid_stages = {"clarify", "prd", "design", "confirm", "backend", "frontend", "qa_review"}
    if not target_stage or target_stage not in valid_stages:
        emit_error(f"无效的 advance 目标阶段：{target_stage}")
        return

    state["waiting_for"] = None

    if target_stage == "clarify":
        emit_stage_change("clarify", "pending")
        emit_message("clarify", "system", "已回到需求澄清阶段，请继续描述你的产品想法。")
        return

    # 目标为设计阶段时，统一走 run_prd_and_design 生成 PRD + 技术方案 + 确认
    if target_stage in ("prd", "design", "confirm"):
        run_prd_and_design()
        return

    # 后端及以后阶段需要 PRD 和技术方案
    if not state["prd"] or not state["tech_spec"]:
        run_prd_and_design()
        return

    if target_stage == "backend":
        run_backend()
        return

    # 前端及以后阶段需要后端产物
    if not state["backend"]:
        run_backend()
        return

    if target_stage == "frontend":
        run_frontend()
        return

    # qa_review 需要前后端产物
    if not state["frontend"]:
        run_frontend()
        return

    if target_stage == "qa_review":
        run_qa_review()
        return


def run_backend():
    state["waiting_for"] = None
    emit_stage_change("backend", "running")
    context = f"PRD:\n{state['prd']}\n\n技术方案:\n{state['tech_spec']}"
    backend = call_claude(AGENTS["dev_backend"], "生成后端代码", context)
    state["backend"] = backend
    write_file("backend/generated.md", backend)
    files = extract_files(backend)
    for rel_path, code in files.items():
        rel_path = rel_path.replace("backend/", "backend/")
        write_file(rel_path, code)
        emit_artifact("backend", rel_path, str(WORKSPACE.relative_to(ROOT) / rel_path), code)
    emit_stage_change("backend", "completed")
    run_frontend()


def run_frontend():
    emit_stage_change("frontend", "running")
    context = f"PRD:\n{state['prd']}\n\n技术方案:\n{state['tech_spec']}\n\n后端代码摘要:\n{state['backend'][:2000]}"
    frontend = call_claude(AGENTS["dev_frontend"], "生成前端代码", context)
    state["frontend"] = frontend
    write_file("frontend/generated.md", frontend)
    files = extract_files(frontend)
    for rel_path, code in files.items():
        rel_path = rel_path.replace("frontend/", "frontend/")
        write_file(rel_path, code)
        emit_artifact("frontend", rel_path, str(WORKSPACE.relative_to(ROOT) / rel_path), code)
    emit_stage_change("frontend", "completed")
    run_qa_review()


def run_qa_review():
    emit_stage_change("qa_review", "running")
    context = f"PRD:\n{state['prd'][:1500]}\n\n后端摘要:\n{state['backend'][:1500]}\n\n前端摘要:\n{state['frontend'][:1500]}"
    qa = call_claude(AGENTS["qa"], "生成测试计划", context)
    write_file("test-plan.md", qa)
    emit_artifact("qa_review", "test-plan.md", str(WORKSPACE.relative_to(ROOT) / "test-plan.md"), qa)

    review = call_claude(AGENTS["reviewer"], "最终评审", context)
    write_file("review.md", review)
    emit_artifact("qa_review", "review.md", str(WORKSPACE.relative_to(ROOT) / "review.md"), review)

    emit_stage_change("qa_review", "completed")
    emit_message("qa_review", "system", "✅ 全流程完成。产物已保存到 workspace/sessions/" + SESSION_ID)


def handle_command(cmd: dict):
    t = cmd.get("type")
    if t == "start":
        state["waiting_for"] = "clarify"
        emit_message("clarify", "system", "你好！我是你的 AI 产品助手。请告诉我你想做什么产品？")
    elif t == "message":
        content = cmd.get("content", "")
        attachments = cmd.get("attachments", [])
        if state["waiting_for"] == "confirm":
            handle_design_clarification(content)
        else:
            run_clarify_turn(content, attachments)
    elif t == "confirm":
        if state["waiting_for"] == "confirm":
            state["waiting_for"] = None
            emit_stage_change("confirm", "completed")
            run_backend()
    elif t == "retry":
        if state["waiting_for"] == "confirm":
            state["prd"] = ""
            state["tech_spec"] = ""
            state["design_clarifications"] = []
            run_prd_and_design()
        else:
            emit_message("clarify", "system", "好的，我们重新开始澄清需求。")
            state["clarify_turns"] = 0
            state["clarify_history"] = []
    elif t == "advance":
        stage = cmd.get("stage")
        handle_advance(stage)
    else:
        emit_error(f"未知命令：{cmd}")


def main():
    if not client:
        emit_error("请先设置 ANTHROPIC_API_KEY 或 ANTHROPIC_AUTH_TOKEN 环境变量。")
        sys.exit(1)

    if MODE == "jsonrpc":
        emit_event({"type": "message", "stage": "clarify", "role": "system", "content": "__ready__"})
        while True:
            try:
                cmd = wait_for_command()
                handle_command(cmd)
            except KeyboardInterrupt:
                break
            except Exception as e:
                emit_error(str(e))
    else:
        idea = parse_flag("--idea")
        if not idea:
            idea = input("请输入一句话需求：").strip()
        if not idea:
            print("需求不能为空")
            sys.exit(1)
        state["idea"] = idea
        state["waiting_for"] = "clarify"
        print(f"\n🚀 启动产研工作台 multi-agent demo")
        print(f"需求：{idea}")
        run_clarify_turn(idea)
        # 在 CLI 模式下需要继续等待用户输入
        while True:
            try:
                user_input = input("\n你：").strip()
                if not user_input:
                    continue
                if state["waiting_for"] == "confirm":
                    handle_design_clarification(user_input)
                else:
                    run_clarify_turn(user_input)
            except KeyboardInterrupt:
                break


if __name__ == "__main__":
    main()

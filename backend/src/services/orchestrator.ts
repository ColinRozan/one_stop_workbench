import { spawn, ChildProcess } from "child_process";
import { EventEmitter } from "events";
import fs from "fs";
import path from "path";
import { store, Stage, StageStatus, WorkflowRun, ArtifactMeta, Attachment } from "../data/store";

export const orchestratorEvents = new EventEmitter();

export type OrchestratorEvent =
  | { type: "message"; stage: Stage; role: "agent" | "system"; content: string }
  | { type: "stage_change"; stage: Stage; status: StageStatus }
  | { type: "confirmation_required"; stage: Stage; question: string; identifiedIssues: string[] }
  | { type: "stage_completed"; stage: Stage; artifact?: string }
  | { type: "artifact"; stage: Stage; name: string; path: string; content: string }
  | { type: "error"; message: string };

interface OrchestratorRequest {
  type: "start" | "confirm" | "retry" | "advance" | "message";
  stage?: Stage;
  content?: string;
  answer?: string;
  attachments?: Attachment[];
}

const SESSIONS = new Map<string, OrchestratorSession>();

export function getOrCreateSession(sessionId: string): OrchestratorSession {
  if (!SESSIONS.has(sessionId)) {
    SESSIONS.set(sessionId, new OrchestratorSession(sessionId));
  }
  return SESSIONS.get(sessionId)!;
}

export function getSession(sessionId: string): OrchestratorSession | undefined {
  return SESSIONS.get(sessionId);
}

class OrchestratorSession {
  sessionId: string;
  proc: ChildProcess | null = null;
  private buffer = "";
  private ready = false;
  private commandQueue: OrchestratorRequest[] = [];
  private logStream: fs.WriteStream | null = null;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
  }

  start() {
    if (this.proc) return;
    const root = path.resolve(__dirname, "../../..");
    const script = path.join(root, "orchestrator", "orchestrator.py");
    // Prefer venv, fallback to system python3
    const venvPython = path.join(root, "orchestrator", "venv", "bin", "python3");
    const python = fs.existsSync(venvPython) ? venvPython : "python3";
    const logDir = path.join(root, "workspace", "logs");
    fs.mkdirSync(logDir, { recursive: true });
    const logPath = path.join(logDir, `orchestrator-${this.sessionId}.log`);
    this.logStream = fs.createWriteStream(logPath, { flags: "a" });

    this.proc = spawn(python, [script, `--session=${this.sessionId}`, "--mode=jsonrpc"], {
      cwd: root,
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.logStream.write(`[start] pid=${this.proc.pid}\n`);

    this.proc.stdout?.on("data", (data: Buffer) => {
      const text = data.toString("utf-8");
      this.logStream?.write(`[stdout] ${text}`);
      this.buffer += text;
      const lines = this.buffer.split("\n");
      this.buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        this.handleLine(line);
      }
    });

    this.proc.stderr?.on("data", (data: Buffer) => {
      const text = data.toString("utf-8").trim();
      this.logStream?.write(`[stderr] ${text}\n`);
      console.error(`[orchestrator ${this.sessionId}]`, text);
      this.emit({ type: "message", stage: this.currentStage(), role: "system", content: `orchestrator: ${text}` });
    });

    this.proc.on("exit", (code) => {
      const msg = `[orchestrator ${this.sessionId}] exited with code ${code}`;
      console.log(msg);
      this.logStream?.write(`[exit] code=${code}\n`);
      this.logStream?.end();
      this.logStream = null;
      const hadStarted = this.ready;
      this.proc = null;
      this.ready = false;
      if (!hadStarted) {
        const errMsg = code === 1
          ? "orchestrator 启动失败：请检查是否已配置 ANTHROPIC_API_KEY"
          : `orchestrator 启动失败（退出码 ${code ?? "unknown"}）`;
        store.updateWorkflowStage(this.sessionId, this.currentStage(), "failed");
        this.emit({ type: "error", message: errMsg });
      }
    });

    this.proc.on("error", (err) => {
      console.error(`[orchestrator ${this.sessionId}] error`, err);
      this.logStream?.write(`[error] ${err.message}\n`);
      this.emit({ type: "error", message: err.message });
    });
  }

  sendCommand(cmd: OrchestratorRequest) {
    if (!this.proc || !this.ready) {
      this.commandQueue.push(cmd);
      return;
    }
    this.writeCommand(cmd);
  }

  private writeCommand(cmd: OrchestratorRequest) {
    const line = JSON.stringify(cmd);
    this.proc?.stdin?.write(line + "\n");
  }

  private flushQueue() {
    while (this.commandQueue.length > 0) {
      const cmd = this.commandQueue.shift();
      if (cmd) this.writeCommand(cmd);
    }
  }

  private currentStage(): Stage {
    return store.getWorkflowRun(this.sessionId)?.currentStage || "clarify";
  }

  private handleLine(line: string) {
    try {
      const event = JSON.parse(line) as OrchestratorEvent;
      this.applyEvent(event);
      this.emit(event);
    } catch (err) {
      console.error("Failed to parse orchestrator event:", line, err);
    }
  }

  private applyEvent(event: OrchestratorEvent) {
    const sessionId = this.sessionId;
    switch (event.type) {
      case "message": {
        if (event.content !== "__ready__") {
          store.addMessage(sessionId, event.role, event.stage, event.content);
        }
        break;
      }
      case "stage_change": {
        store.updateWorkflowStage(sessionId, event.stage, event.status, { currentStage: event.stage });
        break;
      }
      case "confirmation_required": {
        store.updateWorkflowStage(sessionId, event.stage, "paused", { currentStage: event.stage });
        store.setPendingConfirmation(sessionId, {
          stage: event.stage,
          question: event.question,
          identifiedIssues: event.identifiedIssues,
        });
        break;
      }
      case "stage_completed": {
        store.updateWorkflowStage(sessionId, event.stage, "completed", { currentStage: event.stage });
        break;
      }
      case "artifact": {
        const run = store.getWorkflowRun(sessionId);
        if (run) {
          run.artifacts[event.name] = event.path;
          run.artifactMeta[event.name] = extractArtifactUrls(event.content);
        }
        break;
      }
      case "error": {
        const run = store.getWorkflowRun(sessionId);
        if (run) {
          run.stageStatus[run.currentStage] = "failed";
        }
        break;
      }
    }
  }

  private emit(event: OrchestratorEvent) {
    orchestratorEvents.emit(this.sessionId, event);
    orchestratorEvents.emit("all", this.sessionId, event);
  }
}

// Orchestrator emits a "ready" event once it has started; we handle it generically.
orchestratorEvents.on("all", (sessionId: string, event: OrchestratorEvent) => {
  if (event.type === "message" && event.content === "__ready__") {
    const sess = getSession(sessionId);
    if (sess) {
      sess["ready"] = true;
      sess["flushQueue"]();
    }
  }
});

export function extractArtifactUrls(content: string): ArtifactMeta {
  const meta: ArtifactMeta = {};
  // Extract Feishu / Lark URLs
  const feishuMatch = content.match(/https?:\/\/[^\s\"]+(?:feishu\.cn|larksuite\.com)\/[^\s\"]*/i);
  if (feishuMatch) {
    meta.feishuUrl = feishuMatch[0];
  }
  // Extract a general web URL, excluding Feishu/Lark and localhost
  const urlMatches = content.match(/https?:\/\/[^\s\"]+/gi) || [];
  for (const url of urlMatches) {
    if (/feishu\.cn|larksuite\.com/i.test(url)) continue;
    if (/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(url)) continue;
    meta.webUrl = url;
    break;
  }
  return meta;
}

export function confirm(sessionId: string, answer: string) {
  getOrCreateSession(sessionId).sendCommand({ type: "confirm", answer });
}

export function retry(sessionId: string) {
  getOrCreateSession(sessionId).sendCommand({ type: "retry" });
}

export function advance(sessionId: string, stage: Stage) {
  getOrCreateSession(sessionId).sendCommand({ type: "advance", stage });
}

export function sendMessage(sessionId: string, content: string, attachments?: Attachment[]) {
  const sess = getOrCreateSession(sessionId);
  sess.start();
  sess.sendCommand({ type: "message", content, attachments });
}

export function startSession(sessionId: string) {
  const sess = getOrCreateSession(sessionId);
  sess.start();
  sess.sendCommand({ type: "start" });
}

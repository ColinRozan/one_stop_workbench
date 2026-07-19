"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.orchestratorEvents = void 0;
exports.getOrCreateSession = getOrCreateSession;
exports.getSession = getSession;
exports.extractArtifactUrls = extractArtifactUrls;
exports.confirm = confirm;
exports.retry = retry;
exports.advance = advance;
exports.sendMessage = sendMessage;
exports.startSession = startSession;
const child_process_1 = require("child_process");
const events_1 = require("events");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const store_1 = require("../data/store");
exports.orchestratorEvents = new events_1.EventEmitter();
const SESSIONS = new Map();
function getOrCreateSession(sessionId) {
    if (!SESSIONS.has(sessionId)) {
        SESSIONS.set(sessionId, new OrchestratorSession(sessionId));
    }
    return SESSIONS.get(sessionId);
}
function getSession(sessionId) {
    return SESSIONS.get(sessionId);
}
class OrchestratorSession {
    sessionId;
    proc = null;
    buffer = "";
    ready = false;
    commandQueue = [];
    logStream = null;
    constructor(sessionId) {
        this.sessionId = sessionId;
    }
    start() {
        if (this.proc)
            return;
        const root = path_1.default.resolve(__dirname, "../../..");
        const script = path_1.default.join(root, "orchestrator", "orchestrator.py");
        const python = path_1.default.join(root, "orchestrator", "venv", "bin", "python3");
        const logDir = path_1.default.join(root, "workspace", "logs");
        fs_1.default.mkdirSync(logDir, { recursive: true });
        const logPath = path_1.default.join(logDir, `orchestrator-${this.sessionId}.log`);
        this.logStream = fs_1.default.createWriteStream(logPath, { flags: "a" });
        this.proc = (0, child_process_1.spawn)(python, [script, `--session=${this.sessionId}`, "--mode=jsonrpc"], {
            cwd: root,
            stdio: ["pipe", "pipe", "pipe"],
        });
        this.logStream.write(`[start] pid=${this.proc.pid}\n`);
        this.proc.stdout?.on("data", (data) => {
            const text = data.toString("utf-8");
            this.logStream?.write(`[stdout] ${text}`);
            this.buffer += text;
            const lines = this.buffer.split("\n");
            this.buffer = lines.pop() || "";
            for (const line of lines) {
                if (!line.trim())
                    continue;
                this.handleLine(line);
            }
        });
        this.proc.stderr?.on("data", (data) => {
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
                store_1.store.updateWorkflowStage(this.sessionId, this.currentStage(), "failed");
                this.emit({ type: "error", message: errMsg });
            }
        });
        this.proc.on("error", (err) => {
            console.error(`[orchestrator ${this.sessionId}] error`, err);
            this.logStream?.write(`[error] ${err.message}\n`);
            this.emit({ type: "error", message: err.message });
        });
    }
    sendCommand(cmd) {
        if (!this.proc || !this.ready) {
            this.commandQueue.push(cmd);
            return;
        }
        this.writeCommand(cmd);
    }
    writeCommand(cmd) {
        const line = JSON.stringify(cmd);
        this.proc?.stdin?.write(line + "\n");
    }
    flushQueue() {
        while (this.commandQueue.length > 0) {
            const cmd = this.commandQueue.shift();
            if (cmd)
                this.writeCommand(cmd);
        }
    }
    currentStage() {
        return store_1.store.getWorkflowRun(this.sessionId)?.currentStage || "clarify";
    }
    handleLine(line) {
        try {
            const event = JSON.parse(line);
            this.applyEvent(event);
            this.emit(event);
        }
        catch (err) {
            console.error("Failed to parse orchestrator event:", line, err);
        }
    }
    applyEvent(event) {
        const sessionId = this.sessionId;
        switch (event.type) {
            case "message": {
                store_1.store.addMessage(sessionId, event.role, event.stage, event.content);
                break;
            }
            case "stage_change": {
                store_1.store.updateWorkflowStage(sessionId, event.stage, event.status, { currentStage: event.stage });
                break;
            }
            case "confirmation_required": {
                store_1.store.updateWorkflowStage(sessionId, event.stage, "paused", { currentStage: event.stage });
                store_1.store.setPendingConfirmation(sessionId, {
                    stage: event.stage,
                    question: event.question,
                    identifiedIssues: event.identifiedIssues,
                });
                break;
            }
            case "stage_completed": {
                store_1.store.updateWorkflowStage(sessionId, event.stage, "completed", { currentStage: event.stage });
                break;
            }
            case "artifact": {
                const run = store_1.store.getWorkflowRun(sessionId);
                if (run) {
                    run.artifacts[event.name] = event.path;
                    run.artifactMeta[event.name] = extractArtifactUrls(event.content);
                }
                break;
            }
            case "error": {
                const run = store_1.store.getWorkflowRun(sessionId);
                if (run) {
                    run.stageStatus[run.currentStage] = "failed";
                }
                break;
            }
        }
    }
    emit(event) {
        exports.orchestratorEvents.emit(this.sessionId, event);
        exports.orchestratorEvents.emit("all", this.sessionId, event);
    }
}
// Orchestrator emits a "ready" event once it has started; we handle it generically.
exports.orchestratorEvents.on("all", (sessionId, event) => {
    if (event.type === "message" && event.content === "__ready__") {
        const sess = getSession(sessionId);
        if (sess) {
            sess["ready"] = true;
            sess["flushQueue"]();
        }
    }
});
function extractArtifactUrls(content) {
    const meta = {};
    // Extract Feishu / Lark URLs
    const feishuMatch = content.match(/https?:\/\/[^\s\"]+(?:feishu\.cn|larksuite\.com)\/[^\s\"]*/i);
    if (feishuMatch) {
        meta.feishuUrl = feishuMatch[0];
    }
    // Extract a general web URL, excluding Feishu/Lark and localhost
    const urlMatches = content.match(/https?:\/\/[^\s\"]+/gi) || [];
    for (const url of urlMatches) {
        if (/feishu\.cn|larksuite\.com/i.test(url))
            continue;
        if (/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(url))
            continue;
        meta.webUrl = url;
        break;
    }
    return meta;
}
function confirm(sessionId, answer) {
    getOrCreateSession(sessionId).sendCommand({ type: "confirm", answer });
}
function retry(sessionId) {
    getOrCreateSession(sessionId).sendCommand({ type: "retry" });
}
function advance(sessionId, stage) {
    getOrCreateSession(sessionId).sendCommand({ type: "advance", stage });
}
function sendMessage(sessionId, content) {
    const sess = getOrCreateSession(sessionId);
    sess.start();
    sess.sendCommand({ type: "message", content });
}
function startSession(sessionId) {
    const sess = getOrCreateSession(sessionId);
    sess.start();
    sess.sendCommand({ type: "start" });
}

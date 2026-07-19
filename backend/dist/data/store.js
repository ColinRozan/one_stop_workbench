"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.store = exports.STAGES = void 0;
exports.STAGES = [
    "clarify",
    "prd",
    "design",
    "confirm",
    "backend",
    "frontend",
    "qa_review",
];
function genId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
function emptyStageStatus() {
    return exports.STAGES.reduce((acc, stage) => {
        acc[stage] = "pending";
        return acc;
    }, {});
}
class Store {
    features = [];
    tasks = [];
    docs = [];
    sessions = [];
    messages = [];
    workflowRuns = [];
    constructor() {
        this.features.push({
            id: "f-1",
            title: "需求管理模块",
            description: "支持创建、编辑、优先级排序产品需求。",
            priority: "high",
            status: "in_progress",
            createdAt: new Date().toISOString(),
        }, {
            id: "f-2",
            title: "任务看板",
            description: "支持拖拽式任务状态流转。",
            priority: "high",
            status: "open",
            createdAt: new Date().toISOString(),
        });
        this.tasks.push({
            id: "t-1",
            featureId: "f-1",
            title: "设计需求列表 UI",
            description: "完成需求池的列表和筛选交互。",
            status: "in_progress",
            assignee: "前端组",
            createdAt: new Date().toISOString(),
        }, {
            id: "t-2",
            featureId: "f-2",
            title: "实现拖拽排序",
            description: "使用 HTML5 drag API 实现看板拖拽。",
            status: "todo",
            assignee: "前端组",
            createdAt: new Date().toISOString(),
        });
    }
    createSession(idea) {
        const now = new Date().toISOString();
        const session = {
            id: genId("sess"),
            title: idea.slice(0, 60),
            idea,
            createdAt: now,
            updatedAt: now,
        };
        this.sessions.push(session);
        const run = {
            sessionId: session.id,
            currentStage: "clarify",
            stageStatus: emptyStageStatus(),
            artifacts: {},
            artifactMeta: {},
        };
        run.stageStatus.clarify = "pending";
        this.workflowRuns.push(run);
        return session;
    }
    getSession(id) {
        return this.sessions.find((s) => s.id === id);
    }
    getWorkflowRun(sessionId) {
        return this.workflowRuns.find((r) => r.sessionId === sessionId);
    }
    addMessage(sessionId, role, stage, content) {
        const msg = {
            id: genId("msg"),
            sessionId,
            role,
            stage,
            content,
            createdAt: new Date().toISOString(),
        };
        this.messages.push(msg);
        const session = this.getSession(sessionId);
        if (session)
            session.updatedAt = msg.createdAt;
        return msg;
    }
    getMessages(sessionId) {
        return this.messages.filter((m) => m.sessionId === sessionId).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }
    updateWorkflowStage(sessionId, stage, status, updates) {
        const run = this.getWorkflowRun(sessionId);
        if (!run)
            return undefined;
        run.stageStatus[stage] = status;
        run.currentStage = stage;
        if (updates) {
            Object.assign(run, updates);
        }
        return run;
    }
    setPendingConfirmation(sessionId, confirmation) {
        const run = this.getWorkflowRun(sessionId);
        if (!run)
            return undefined;
        run.pendingConfirmation = confirmation;
        return run;
    }
    setArtifactMeta(sessionId, name, meta) {
        const run = this.getWorkflowRun(sessionId);
        if (!run)
            return undefined;
        run.artifactMeta[name] = meta;
        return run;
    }
}
exports.store = new Store();

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const store_1 = require("../data/store");
const orchestrator_1 = require("../services/orchestrator");
const router = (0, express_1.Router)();
router.post("/sessions", (req, res) => {
    const { idea } = req.body || {};
    if (!idea || typeof idea !== "string") {
        res.status(400).json({ error: "idea is required" });
        return;
    }
    const session = store_1.store.createSession(idea);
    (0, orchestrator_1.startSession)(session.id);
    res.status(201).json({ session, workflowRun: store_1.store.getWorkflowRun(session.id) });
});
router.get("/sessions", (_req, res) => {
    res.json(store_1.store.sessions);
});
router.get("/sessions/:id", (req, res) => {
    const session = store_1.store.getSession(req.params.id);
    if (!session) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    res.json({ session, workflowRun: store_1.store.getWorkflowRun(session.id) });
});
router.get("/sessions/:id/messages", (req, res) => {
    const session = store_1.store.getSession(req.params.id);
    if (!session) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    res.json(store_1.store.getMessages(req.params.id));
});
router.post("/sessions/:id/messages", (req, res) => {
    const session = store_1.store.getSession(req.params.id);
    if (!session) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    const { content } = req.body || {};
    if (!content || typeof content !== "string") {
        res.status(400).json({ error: "content is required" });
        return;
    }
    const run = store_1.store.getWorkflowRun(session.id);
    const currentStage = run?.currentStage || "clarify";
    const msg = store_1.store.addMessage(session.id, "user", currentStage, content);
    (0, orchestrator_1.sendMessage)(session.id, content);
    res.status(201).json(msg);
});
router.get("/sessions/:id/events", (req, res) => {
    const session = store_1.store.getSession(req.params.id);
    if (!session) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    const send = (event, data) => {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    // Send initial state
    send("workflow", store_1.store.getWorkflowRun(session.id));
    send("messages", store_1.store.getMessages(session.id));
    const listener = (event) => {
        send("orchestrator", event);
    };
    orchestrator_1.orchestratorEvents.on(session.id, listener);
    req.on("close", () => {
        orchestrator_1.orchestratorEvents.off(session.id, listener);
        res.end();
    });
});
exports.default = router;

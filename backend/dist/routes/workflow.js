"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const store_1 = require("../data/store");
const orchestrator_1 = require("../services/orchestrator");
const router = (0, express_1.Router)();
router.post("/:sessionId/confirm", (req, res) => {
    const { sessionId } = req.params;
    const { answer } = req.body || {};
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "workflow run not found" });
        return;
    }
    if (!run.pendingConfirmation) {
        res.status(400).json({ error: "no pending confirmation" });
        return;
    }
    run.pendingConfirmation = undefined;
    run.confirmedAt = new Date().toISOString();
    (0, orchestrator_1.confirm)(sessionId, answer || "proceed");
    res.json({ workflowRun: run });
});
router.post("/:sessionId/retry", (req, res) => {
    const { sessionId } = req.params;
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "workflow run not found" });
        return;
    }
    run.pendingConfirmation = undefined;
    (0, orchestrator_1.retry)(sessionId);
    res.json({ workflowRun: run });
});
router.post("/:sessionId/advance", (req, res) => {
    const { sessionId } = req.params;
    const { stage } = req.body || {};
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "workflow run not found" });
        return;
    }
    if (!stage) {
        res.status(400).json({ error: "stage is required" });
        return;
    }
    run.pendingConfirmation = undefined;
    (0, orchestrator_1.advance)(sessionId, stage);
    res.json({ workflowRun: run });
});
exports.default = router;

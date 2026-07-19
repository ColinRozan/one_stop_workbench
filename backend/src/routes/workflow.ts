import { Router } from "express";
import { store } from "../data/store";
import { confirm, retry, advance } from "../services/orchestrator";

const router = Router();

router.post("/:sessionId/confirm", (req, res) => {
  const { sessionId } = req.params;
  const { answer } = req.body || {};
  const run = store.getWorkflowRun(sessionId);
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
  confirm(sessionId, answer || "proceed");
  res.json({ workflowRun: run });
});

router.post("/:sessionId/retry", (req, res) => {
  const { sessionId } = req.params;
  const run = store.getWorkflowRun(sessionId);
  if (!run) {
    res.status(404).json({ error: "workflow run not found" });
    return;
  }
  run.pendingConfirmation = undefined;
  retry(sessionId);
  res.json({ workflowRun: run });
});

router.post("/:sessionId/advance", (req, res) => {
  const { sessionId } = req.params;
  const { stage } = req.body || {};
  const run = store.getWorkflowRun(sessionId);
  if (!run) {
    res.status(404).json({ error: "workflow run not found" });
    return;
  }
  if (!stage) {
    res.status(400).json({ error: "stage is required" });
    return;
  }
  run.pendingConfirmation = undefined;
  advance(sessionId, stage);
  res.json({ workflowRun: run });
});

export default router;

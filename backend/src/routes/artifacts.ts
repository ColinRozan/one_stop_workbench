import { Router } from "express";
import fs from "fs";
import path from "path";
import { store } from "../data/store";

const router = Router();

function sessionDir(sessionId: string): string {
  const root = path.resolve(__dirname, "../../..");
  return path.join(root, "workspace", "sessions", sessionId);
}

router.get("/", (req, res) => {
  const sessionId = req.query.sessionId as string;
  if (!sessionId) {
    res.status(400).json({ error: "sessionId is required" });
    return;
  }
  const run = store.getWorkflowRun(sessionId);
  if (!run) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  const artifacts = Object.entries(run.artifacts).map(([name, relPath]) => ({
    name,
    path: relPath,
  }));
  res.json({ artifacts });
});

router.get("/:sessionId/:name", (req, res) => {
  const { sessionId, name } = req.params;
  const run = store.getWorkflowRun(sessionId);
  if (!run) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  const relPath = run.artifacts[name];
  if (!relPath) {
    res.status(404).json({ error: "artifact not found" });
    return;
  }
  const root = path.resolve(__dirname, "../../..");
  const fullPath = path.join(root, relPath);
  // Security: ensure path is within session dir
  const dir = sessionDir(sessionId);
  if (!fullPath.startsWith(dir)) {
    res.status(403).json({ error: "invalid artifact path" });
    return;
  }
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: "artifact file not found" });
    return;
  }
  const content = fs.readFileSync(fullPath, "utf-8");
  res.json({ name, content });
});

router.get("/:sessionId/:name/meta", (req, res) => {
  const { sessionId, name } = req.params;
  const run = store.getWorkflowRun(sessionId);
  if (!run) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  if (!run.artifacts[name]) {
    res.status(404).json({ error: "artifact not found" });
    return;
  }
  const meta = run.artifactMeta[name] || {};
  res.json({ name, meta });
});

export default router;

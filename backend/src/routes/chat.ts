import { Router } from "express";
import { store, Attachment } from "../data/store";
import { orchestratorEvents, sendMessage, startSession, OrchestratorEvent } from "../services/orchestrator";

const router = Router();

router.post("/sessions", (req, res) => {
  const { idea } = req.body || {};
  if (!idea || typeof idea !== "string") {
    res.status(400).json({ error: "idea is required" });
    return;
  }
  const session = store.createSession(idea);
  startSession(session.id);
  res.status(201).json({ session, workflowRun: store.getWorkflowRun(session.id) });
});

router.get("/sessions", (_req, res) => {
  res.json(store.sessions);
});

router.get("/sessions/:id", (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  res.json({ session, workflowRun: store.getWorkflowRun(session.id) });
});

router.get("/sessions/:id/messages", (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  res.json(store.getMessages(req.params.id));
});

router.post("/sessions/:id/messages", (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: "session not found" });
    return;
  }
  const { content, attachments } = req.body || {};
  if (content != null && typeof content !== "string") {
    res.status(400).json({ error: "content must be a string" });
    return;
  }
  const run = store.getWorkflowRun(session.id);
  const currentStage = run?.currentStage || "clarify";

  // 存储附件
  const validAttachments: Attachment[] = Array.isArray(attachments) ? attachments : [];
  const messageContent = content?.trim() || (validAttachments.length > 0
    ? "请基于我提供的需求文档进行需求澄清。"
    : "");
  if (!messageContent) {
    res.status(400).json({ error: "content or attachments is required" });
    return;
  }
  if (validAttachments.length > 0) {
    store.appendSessionAttachments(session.id, ...validAttachments);
  }

  const msg = store.addMessage(session.id, "user", currentStage, messageContent);
  (msg as any).attachments = validAttachments;
  sendMessage(session.id, messageContent, validAttachments);
  res.status(201).json(msg);
});

router.get("/sessions/:id/events", (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: "session not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Send initial state
  send("workflow", store.getWorkflowRun(session.id));
  send("messages", store.getMessages(session.id));

  const listener = (event: OrchestratorEvent) => {
    send("orchestrator", event);
  };

  orchestratorEvents.on(session.id, listener);

  req.on("close", () => {
    orchestratorEvents.off(session.id, listener);
    res.end();
  });
});

export default router;

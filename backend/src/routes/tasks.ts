import { Router } from "express";
import { store, Task } from "../data/store";

const router = Router();

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

router.get("/", (req, res) => {
  const { featureId } = req.query;
  let tasks = store.tasks;
  if (featureId) {
    tasks = tasks.filter((t) => t.featureId === featureId);
  }
  res.json(tasks);
});

router.post("/", (req, res) => {
  const { featureId, title, description, assignee } = req.body;
  if (!title) {
    res.status(400).json({ error: "title is required" });
    return;
  }
  const task: Task = {
    id: genId("t"),
    featureId,
    title,
    description: description || "",
    status: "todo",
    assignee: assignee || "",
    createdAt: new Date().toISOString(),
  };
  store.tasks.push(task);
  res.status(201).json(task);
});

router.get("/:id", (req, res) => {
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(task);
});

router.put("/:id", (req, res) => {
  const idx = store.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "not found" });
    return;
  }
  store.tasks[idx] = { ...store.tasks[idx], ...req.body };
  res.json(store.tasks[idx]);
});

router.patch("/:id/status", (req, res) => {
  const idx = store.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const { status } = req.body;
  store.tasks[idx].status = status;
  res.json(store.tasks[idx]);
});

router.delete("/:id", (req, res) => {
  store.tasks = store.tasks.filter((t) => t.id !== req.params.id);
  res.status(204).send();
});

export default router;

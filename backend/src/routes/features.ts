import { Router } from "express";
import { store, Feature } from "../data/store";

const router = Router();

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

router.get("/", (_req, res) => {
  res.json(store.features);
});

router.post("/", (req, res) => {
  const { title, description, priority = "medium" } = req.body;
  if (!title) {
    res.status(400).json({ error: "title is required" });
    return;
  }
  const feature: Feature = {
    id: genId("f"),
    title,
    description: description || "",
    priority: priority || "medium",
    status: "open",
    createdAt: new Date().toISOString(),
  };
  store.features.push(feature);
  res.status(201).json(feature);
});

router.get("/:id", (req, res) => {
  const feature = store.features.find((f) => f.id === req.params.id);
  if (!feature) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(feature);
});

router.put("/:id", (req, res) => {
  const idx = store.features.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "not found" });
    return;
  }
  store.features[idx] = { ...store.features[idx], ...req.body };
  res.json(store.features[idx]);
});

router.delete("/:id", (req, res) => {
  store.features = store.features.filter((f) => f.id !== req.params.id);
  res.status(204).send();
});

export default router;

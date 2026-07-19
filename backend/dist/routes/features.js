"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const store_1 = require("../data/store");
const router = (0, express_1.Router)();
function genId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
router.get("/", (_req, res) => {
    res.json(store_1.store.features);
});
router.post("/", (req, res) => {
    const { title, description, priority = "medium" } = req.body;
    if (!title) {
        res.status(400).json({ error: "title is required" });
        return;
    }
    const feature = {
        id: genId("f"),
        title,
        description: description || "",
        priority: priority || "medium",
        status: "open",
        createdAt: new Date().toISOString(),
    };
    store_1.store.features.push(feature);
    res.status(201).json(feature);
});
router.get("/:id", (req, res) => {
    const feature = store_1.store.features.find((f) => f.id === req.params.id);
    if (!feature) {
        res.status(404).json({ error: "not found" });
        return;
    }
    res.json(feature);
});
router.put("/:id", (req, res) => {
    const idx = store_1.store.features.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
        res.status(404).json({ error: "not found" });
        return;
    }
    store_1.store.features[idx] = { ...store_1.store.features[idx], ...req.body };
    res.json(store_1.store.features[idx]);
});
router.delete("/:id", (req, res) => {
    store_1.store.features = store_1.store.features.filter((f) => f.id !== req.params.id);
    res.status(204).send();
});
exports.default = router;

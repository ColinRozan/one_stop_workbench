"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const store_1 = require("../data/store");
const lark_1 = require("../services/lark");
const router = (0, express_1.Router)();
function genId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
router.get("/", (_req, res) => {
    res.json(store_1.store.docs);
});
router.post("/", async (req, res) => {
    const { title, docType = "doc" } = req.body;
    if (!title) {
        res.status(400).json({ error: "title is required" });
        return;
    }
    if (!["doc", "slides"].includes(docType)) {
        res.status(400).json({ error: "docType must be doc or slides" });
        return;
    }
    try {
        const result = docType === "slides" ? await (0, lark_1.createLarkSlides)(title) : await (0, lark_1.createLarkDoc)(title);
        const doc = {
            id: genId("d"),
            title: result.title,
            docType,
            larkToken: result.token,
            larkUrl: result.url,
            updatedAt: new Date().toISOString(),
        };
        store_1.store.docs.push(doc);
        res.status(201).json(doc);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : "unknown error";
        res.status(502).json({ error: "Failed to create Feishu document", detail: message });
    }
});
router.get("/lark/search", async (req, res) => {
    const q = req.query.q;
    if (!q) {
        res.status(400).json({ error: "q is required" });
        return;
    }
    try {
        const items = await (0, lark_1.searchLarkDocs)(q, 15);
        res.json({ items });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : "unknown error";
        res.status(502).json({ error: "Failed to search Feishu documents", detail: message });
    }
});
router.post("/lark/import", async (req, res) => {
    const { url, title } = req.body;
    if (!url || typeof url !== "string") {
        res.status(400).json({ error: "url is required" });
        return;
    }
    const parsed = (0, lark_1.parseFeishuUrl)(url);
    if (!parsed) {
        res.status(400).json({ error: "Invalid Feishu URL" });
        return;
    }
    const doc = {
        id: genId("d"),
        title: title || `${parsed.type}文档`,
        docType: parsed.type,
        larkToken: parsed.token,
        larkUrl: url,
        updatedAt: new Date().toISOString(),
    };
    store_1.store.docs.push(doc);
    res.status(201).json(doc);
});
router.get("/:id", (req, res) => {
    const doc = store_1.store.docs.find((d) => d.id === req.params.id);
    if (!doc) {
        res.status(404).json({ error: "not found" });
        return;
    }
    res.json(doc);
});
router.delete("/:id", (req, res) => {
    store_1.store.docs = store_1.store.docs.filter((d) => d.id !== req.params.id);
    res.status(204).send();
});
exports.default = router;

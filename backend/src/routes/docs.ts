import { Router } from "express";
import { store, Doc, LarkDocType } from "../data/store";
import {
  createLarkDoc,
  createLarkSlides,
  createLarkSheet,
  createLarkWiki,
  searchLarkDocs,
  parseFeishuUrl,
  exportLarkDoc,
  updateLarkDoc,
  getLarkDocMeta,
} from "../services/lark";

const router = Router();

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

router.get("/", (_req, res) => {
  res.json(store.docs);
});

router.post("/", async (req, res) => {
  const { title, docType = "doc" } = req.body;
  if (!title) {
    res.status(400).json({ error: "title is required" });
    return;
  }
  const allowedTypes: LarkDocType[] = ["doc", "docx", "slides", "sheets", "wiki"];
  if (!allowedTypes.includes(docType as LarkDocType)) {
    res.status(400).json({ error: `docType must be one of ${allowedTypes.join(", ")}` });
    return;
  }

  try {
    let result: { token: string; url: string; title: string };
    switch (docType) {
      case "slides":
        result = await createLarkSlides(title);
        break;
      case "sheets":
        result = await createLarkSheet(title);
        break;
      case "wiki":
        result = await createLarkWiki(title);
        break;
      default:
        // doc 和 docx 都通过 docs +create 创建（新版飞书文档默认就是 docx）
        result = await createLarkDoc(title);
    }
    const doc: Doc = {
      id: genId("d"),
      title: result.title,
      docType: docType as LarkDocType,
      larkToken: result.token,
      larkUrl: result.url,
      updatedAt: new Date().toISOString(),
    };
    store.docs.push(doc);
    res.status(201).json(doc);
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to create Feishu document", detail: message });
  }
});

router.get("/lark/search", async (req, res) => {
  const q = req.query.q as string;
  if (!q) {
    res.status(400).json({ error: "q is required" });
    return;
  }
  try {
    const items = await searchLarkDocs(q, 15);
    res.json({ items });
  } catch (err) {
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
  const parsed = parseFeishuUrl(url);
  if (!parsed) {
    res.status(400).json({ error: "Invalid Feishu URL" });
    return;
  }

  const doc: Doc = {
    id: genId("d"),
    title: title || `${parsed.type}文档`,
    docType: parsed.type,
    larkToken: parsed.token,
    larkUrl: url,
    updatedAt: new Date().toISOString(),
  };
  store.docs.push(doc);
  res.status(201).json(doc);
});

router.get("/:id", (req, res) => {
  const doc = store.docs.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.json(doc);
});

router.get("/:id/content", async (req, res) => {
  const doc = store.docs.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: "not found" });
    return;
  }
  try {
    const result = await exportLarkDoc(doc.larkToken);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to export document", detail: message });
  }
});

router.put("/:id/content", async (req, res) => {
  const doc = store.docs.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: "not found" });
    return;
  }
  const { content } = req.body;
  if (typeof content !== "string") {
    res.status(400).json({ error: "content string is required" });
    return;
  }
  try {
    await updateLarkDoc(doc.larkToken, content);
    doc.updatedAt = new Date().toISOString();
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to update document", detail: message });
  }
});

router.get("/:id/meta", async (req, res) => {
  const doc = store.docs.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: "not found" });
    return;
  }
  try {
    const meta = await getLarkDocMeta(doc.larkToken);
    res.json(meta || { title: doc.title });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to get document meta", detail: message });
  }
});

router.post("/:id/sync", async (req, res) => {
  const doc = store.docs.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: "not found" });
    return;
  }
  try {
    const result = await exportLarkDoc(doc.larkToken);
    doc.updatedAt = new Date().toISOString();
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to sync document", detail: message });
  }
});

router.delete("/:id", (req, res) => {
  store.docs = store.docs.filter((d) => d.id !== req.params.id);
  res.status(204).send();
});

export default router;

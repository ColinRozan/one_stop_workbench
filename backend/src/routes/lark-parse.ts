import { Router } from "express";
import { parseFeishuUrl, exportLarkDoc } from "../services/lark";

const router = Router();

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

router.post("/", async (req, res) => {
  const { url } = req.body;
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url is required" });
    return;
  }

  const parsed = parseFeishuUrl(url);
  if (!parsed) {
    res.status(400).json({ error: "Invalid Feishu URL" });
    return;
  }

  try {
    const result = await exportLarkDoc(parsed.token);
    if (result.format === "unsupported" || !result.content.trim()) {
      res.status(422).json({ error: "该飞书文档暂不支持解析，请确认你拥有访问权限且它是文本类文档。" });
      return;
    }
    const titleMatch = result.content.match(/<title>([^<]+)<\/title>/i);
    res.json({
      id: genId("att"),
      type: "lark",
      name: titleMatch?.[1]?.trim() || (parsed.type === "docx" || parsed.type === "doc" ? "飞书文档" : `飞书${parsed.type}`),
      content: result.content.slice(0, 50000),
      larkUrl: url,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to parse Lark document", detail: message });
  }
});

export default router;

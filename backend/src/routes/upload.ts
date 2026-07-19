import { Router } from "express";
import multer from "multer";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { promises as fs } from "fs";

function bufferToUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

const router = Router();

const upload = multer({
  dest: "/tmp/",
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/pdf",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only .docx and .pdf files are allowed"));
    }
  },
});

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

router.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "file is required" });
    return;
  }

  const { path: tmpPath, originalname, mimetype } = req.file;

  try {
    let content = "";

    if (mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const result = await mammoth.extractRawText({ path: tmpPath });
      content = result.value;
    } else if (mimetype === "application/pdf") {
      const dataBuffer = await fs.readFile(tmpPath);
      const parser = new PDFParse(bufferToUint8Array(dataBuffer));
      try {
        const result = await parser.getText();
        content = result.text;
      } finally {
        await parser.destroy();
      }
    }

    if (!content.trim()) {
      res.status(422).json({ error: "未能从文件中提取文字，请确认文件不是扫描件或受密码保护。" });
      return;
    }

    res.json({
      id: genId("att"),
      type: "file",
      name: originalname,
      content: content.slice(0, 50000), // limit to ~50k chars
      mimeType: mimetype,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    res.status(502).json({ error: "Failed to parse file", detail: message });
  } finally {
    try {
      await fs.unlink(tmpPath);
    } catch {
      // ignore cleanup error
    }
  }
});

export default router;

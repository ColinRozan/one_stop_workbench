import { spawn } from "child_process";
import { writeFileSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { LarkDocType } from "../data/store";

const LARK_CLI_PATH = process.env.LARK_CLI_PATH || "lark-cli";

function runLark(args: string[], stdin?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = spawn(LARK_CLI_PATH, [...args, "--format", "json"], {
      env: process.env,
      shell: false,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });

    proc.on("error", (err) => {
      reject(new Error(`Failed to spawn lark-cli: ${err.message}`));
    });

    proc.on("close", (code) => {
      if (code !== 0) {
        const detail = stderr.trim() || stdout.trim() || `exit code ${code}`;
        return reject(new Error(`lark-cli failed: ${detail}`));
      }
      try {
        const parsed = JSON.parse(stdout || "{}");
        if (parsed.ok === false) {
          const msg = parsed.error?.message || parsed.error || "lark-cli returned ok=false";
          return reject(new Error(msg));
        }
        resolve(parsed);
      } catch {
        reject(new Error(`lark-cli returned non-JSON: ${stdout.slice(0, 200)}`));
      }
    });

    if (stdin) {
      proc.stdin?.write(stdin, "utf-8", () => proc.stdin?.end());
    } else {
      proc.stdin?.end();
    }
  });
}

function unwrapData(res: any): any {
  if (res == null) return null;
  if (res.data != null) return res.data;
  return res;
}

function pickDocumentResult(res: any): { token: string; url: string; title?: string } {
  const data = unwrapData(res);
  const doc = data?.document || data?.node || data?.workbook || data;
  const token =
    doc?.document_id ||
    doc?.token ||
    doc?.obj_token ||
    doc?.slide_id ||
    doc?.presentation_id ||
    doc?.sheet_token ||
    doc?.wiki_token ||
    doc?.node_token;
  const url = doc?.url || doc?.link || doc?.mobile_url || doc?.alternate_url;
  const title = doc?.title;
  if (!token || !url) {
    throw new Error("Unable to extract document token/url from lark-cli response");
  }
  return { token, url, title };
}

/* ──────────────────────────────────────────────────────────────
 *  Create
 * ────────────────────────────────────────────────────────────── */

export async function createLarkDoc(title: string): Promise<{ token: string; url: string; title: string }> {
  // docs +create 默认创建的就是新版 docx 文档
  const content = `# ${title}\n`;
  const res = await runLark(
    ["docs", "+create", "--as", "user", "--title", title, "--doc-format", "markdown", "--content", "-"],
    content
  );
  return { ...pickDocumentResult(res), title };
}

export async function createLarkSlides(title: string): Promise<{ token: string; url: string; title: string }> {
  const res = await runLark(["slides", "+create", "--as", "user", "--title", title]);
  return { ...pickDocumentResult(res), title };
}

export async function createLarkSheet(title: string): Promise<{ token: string; url: string; title: string }> {
  const res = await runLark(["sheets", "+workbook-create", "--as", "user", "--title", title]);
  return { ...pickDocumentResult(res), title };
}

export async function createLarkWiki(title: string): Promise<{ token: string; url: string; title: string }> {
  const res = await runLark(["wiki", "+node-create", "--as", "user", "--title", title, "--obj-type", "docx"]);
  return { ...pickDocumentResult(res), title };
}

/* ──────────────────────────────────────────────────────────────
 *  Read / Export
 * ────────────────────────────────────────────────────────────── */

export async function exportLarkDoc(token: string): Promise<{ content: string; format: "markdown" | "unsupported" }> {
  try {
    const res = await runLark([
      "docs", "+fetch",
      "--as", "user",
      "--doc", token,
      "--doc-format", "markdown",
      "--scope", "full",
    ]);
    const data = unwrapData(res);
    // lark-cli +fetch 返回内容在 data.document.content 中
    const doc = data?.document || data;
    const content = doc?.content || doc?.markdown || doc?.body || doc?.text || "";
    if (content) {
      return { content, format: "markdown" };
    }
    return { content: "", format: "unsupported" };
  } catch {
    return { content: "该文档暂不支持导出预览，请直接在飞书中查看。", format: "unsupported" };
  }
}

export async function getLarkDocMeta(token: string): Promise<{
  title: string;
  owner?: string;
  lastModified?: string;
  version?: number;
} | null> {
  try {
    const res = await runLark([
      "docs", "+fetch",
      "--as", "user",
      "--doc", token,
      "--scope", "outline",
    ]);
    const data = unwrapData(res);
    const doc = data?.document || data?.doc || data;
    if (!doc) return null;
    return {
      title: doc.title || "未命名文档",
      owner: doc.owner || doc.creator || doc.author,
      lastModified: doc.updated_at || doc.modified_time || doc.last_modified,
      version: doc.version,
    };
  } catch {
    return null;
  }
}

/* ──────────────────────────────────────────────────────────────
 *  Update
 * ────────────────────────────────────────────────────────────── */

export async function updateLarkDoc(token: string, markdown: string): Promise<void> {
  await runLark([
    "docs", "+update",
    "--as", "user",
    "--doc", token,
    "--command", "overwrite",
    "--doc-format", "markdown",
    "--content", markdown,
  ]);
}

/* ──────────────────────────────────────────────────────────────
 *  Search / Parse
 * ────────────────────────────────────────────────────────────── */

export async function searchLarkDocs(query: string, pageSize = 15): Promise<any[]> {
  const res = await runLark([
    "docs",
    "+search",
    "--as",
    "user",
    "--query",
    query,
    "--page-size",
    String(pageSize),
  ]);
  const data = unwrapData(res);
  return data?.items || data?.docs || data?.list || [];
}

const FEISHU_URL_RE =
  /(?:feishu\.cn|larksuite\.com)\/(docx|docs|sheets|slides|wiki|base)\/([a-zA-Z0-9_-]+)/i;

export function parseFeishuUrl(url: string): { type: LarkDocType; token: string } | null {
  const m = url.match(FEISHU_URL_RE);
  if (!m) return null;
  const rawType = m[1].toLowerCase();
  const token = m[2];
  const typeMap: Record<string, LarkDocType> = {
    docx: "docx",
    docs: "doc",
    sheets: "sheets",
    slides: "slides",
    wiki: "wiki",
    base: "bitable",
  };
  const type = typeMap[rawType];
  if (!type) return null;
  return { type, token };
}

export function getLarkCliPath(): string {
  return LARK_CLI_PATH;
}

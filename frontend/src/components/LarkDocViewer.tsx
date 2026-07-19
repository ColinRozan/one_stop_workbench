import { useEffect, useState, useCallback } from "react";
import { api } from "../api/client";
import type { Doc, DocContent, DocMeta } from "../types";

interface Props {
  doc: Doc;
}

type ViewMode = "preview" | "edit" | "iframe";

const typeLabels: Record<Doc["docType"], string> = {
  doc: "飞书文档",
  docx: "飞书文档 (新版)",
  slides: "飞书幻灯片",
  sheets: "飞书表格",
  wiki: "飞书知识库",
  bitable: "飞书多维表格",
};

const textTypes: Doc["docType"][] = ["doc", "docx", "wiki"];

function isTextDoc(type: Doc["docType"]): boolean {
  return textTypes.includes(type);
}

/**
 * 简易 Markdown → HTML 渲染器（不引入外部依赖）
 */
function renderMarkdown(md: string): string {
  if (!md) return "";
  const lines = md.split("\n");
  const out: string[] = [];
  let inCode = false;
  let codeLang = "";
  let codeBuffer: string[] = [];
  let inList: "ul" | "ol" | null = null;

  const flushList = () => {
    if (inList) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };

  const flushCode = () => {
    if (inCode) {
      const code = escapeHtml(codeBuffer.join("\n"));
      out.push(`<pre><code${codeLang ? ` class="language-${codeLang}"` : ""}>${code}</code></pre>`);
      inCode = false;
      codeLang = "";
      codeBuffer = [];
    }
  };

  const processInline = (text: string): string => {
    return text
      .replace(/\*\*\*(.+?)\*\*\*/g, "<em><strong>$1</strong></em>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code blocks
    const codeMatch = line.match(/^```(\w*)/);
    if (codeMatch && !inCode) {
      flushList();
      inCode = true;
      codeLang = codeMatch[1];
      continue;
    }
    if (line.trim() === "```" && inCode) {
      flushCode();
      continue;
    }
    if (inCode) {
      codeBuffer.push(line);
      continue;
    }

    const trimmed = line.trim();

    // Horizontal rule
    if (/^(---+|\*\*\*+|___+)$/.test(trimmed)) {
      flushList();
      out.push("<hr />");
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      flushList();
      out.push(`<blockquote>${processInline(trimmed.slice(2))}</blockquote>`);
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      flushList();
      const level = hMatch[1].length;
      out.push(`<h${level}>${processInline(hMatch[2])}</h${level}>`);
      continue;
    }

    // Unordered list
    const ulMatch = trimmed.match(/^(\*|\-|\+)\s+(.+)$/);
    if (ulMatch) {
      if (inList !== "ul") {
        flushList();
        inList = "ul";
        out.push("<ul>");
      }
      out.push(`<li>${processInline(ulMatch[2])}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inList !== "ol") {
        flushList();
        inList = "ol";
        out.push("<ol>");
      }
      out.push(`<li>${processInline(olMatch[1])}</li>`);
      continue;
    }

    // Empty line
    if (!trimmed) {
      flushList();
      continue;
    }

    // Paragraph
    flushList();
    out.push(`<p>${processInline(trimmed)}</p>`);
  }

  flushList();
  flushCode();

  return out.join("\n");
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default function LarkDocViewer({ doc }: Props) {
  const [mode, setMode] = useState<ViewMode>("preview");
  const [content, setContent] = useState<string>("");
  const [contentFormat, setContentFormat] = useState<DocContent["format"]>("markdown");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState<DocMeta | null>(null);
  const [iframeError, setIframeError] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const loadContent = useCallback(async () => {
    if (!isTextDoc(doc.docType)) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.docs.getContent(doc.id);
      setContent(data.content);
      setContentFormat(data.format);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "加载内容失败";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [doc.id, doc.docType]);

  const loadMeta = useCallback(async () => {
    try {
      const data = await api.docs.getMeta(doc.id);
      setMeta(data);
    } catch {
      // meta 为非关键信息，失败静默
    }
  }, [doc.id]);

  useEffect(() => {
    setMode("preview");
    setContent("");
    setError(null);
    setIframeError(false);
    setIframeKey((k) => k + 1);
    if (isTextDoc(doc.docType)) {
      loadContent();
      loadMeta();
    } else {
      loadMeta();
    }
  }, [doc.id, doc.docType, loadContent, loadMeta]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.docs.updateContent(doc.id, content);
      setMode("preview");
      await loadContent();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "保存失败";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.docs.sync(doc.id);
      setContent(data.content);
      setContentFormat(data.format);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "同步失败";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const refreshIframe = () => {
    setIframeError(false);
    setIframeKey((k) => k + 1);
  };

  const canEdit = isTextDoc(doc.docType) && contentFormat !== "unsupported";
  const canIframe = doc.docType !== "bitable"; // bitable 完全不尝试 iframe

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", gap: 12 }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "12px 16px",
          background: "#f9fafb",
          borderRadius: 12,
          border: "1px solid #e5e7eb",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{doc.title}</div>
          <div style={{ fontSize: 12, color: "#6b7280" }}>
            {typeLabels[doc.docType]} · {doc.larkToken}
            {meta?.owner && ` · ${meta.owner}`}
            {meta?.lastModified && ` · ${new Date(meta.lastModified).toLocaleString()}`}
          </div>
        </div>

        {canEdit && (
          <>
            {mode !== "edit" && (
              <button onClick={() => setMode("edit")} style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                ✏️ 编辑
              </button>
            )}
            {mode === "edit" && (
              <>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  style={{ fontSize: 12, whiteSpace: "nowrap" }}
                >
                  {saving ? "保存中…" : "💾 保存"}
                </button>
                <button
                  onClick={() => {
                    setMode("preview");
                    loadContent();
                  }}
                  className="secondary"
                  style={{ fontSize: 12, whiteSpace: "nowrap" }}
                >
                  取消
                </button>
              </>
            )}
          </>
        )}

        {canEdit && mode !== "edit" && (
          <button onClick={handleSync} disabled={loading} className="secondary" style={{ fontSize: 12 }}>
            {loading ? "同步中…" : "🔄 同步"}
          </button>
        )}

        {canIframe && mode !== "iframe" && mode !== "edit" && (
          <button onClick={() => setMode("iframe")} className="secondary" style={{ fontSize: 12 }}>
            🖼️ 嵌入
          </button>
        )}

        {mode === "iframe" && (
          <button onClick={() => setMode("preview")} className="secondary" style={{ fontSize: 12 }}>
            📄 预览
          </button>
        )}

        <a href={doc.larkUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
          <button className="secondary" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
            ↗️ 在飞书打开
          </button>
        </a>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          style={{
            padding: "10px 14px",
            background: "#fee2e2",
            color: "#991b1b",
            fontSize: 13,
            borderRadius: 8,
          }}
        >
          ❌ {error}
        </div>
      )}

      {/* Content Area */}
      <div
        style={{
          flex: 1,
          position: "relative",
          minHeight: 0,
          borderRadius: 12,
          overflow: "hidden",
          background: "white",
          border: "1px solid #e5e7eb",
        }}
      >
        {/* Non-text docs: metadata card */}
        {!isTextDoc(doc.docType) && (
          <div
            style={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 16,
              padding: 40,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 48 }}>
              {doc.docType === "slides" && "📽️"}
              {doc.docType === "sheets" && "📊"}
              {doc.docType === "bitable" && "🗂️"}
            </div>
            <div style={{ fontWeight: 600, fontSize: 18 }}>{doc.title}</div>
            <div style={{ color: "#6b7280", fontSize: 14 }}>
              {typeLabels[doc.docType]} 暂不支持在此预览和编辑
              <br />
              请点击下方按钮在飞书中查看
            </div>
            {meta?.lastModified && (
              <div style={{ fontSize: 12, color: "#9ca3af" }}>
                最后修改: {new Date(meta.lastModified).toLocaleString()}
              </div>
            )}
            <a href={doc.larkUrl} target="_blank" rel="noreferrer">
              <button>↗️ 在飞书打开</button>
            </a>
          </div>
        )}

        {/* Text docs: preview mode */}
        {isTextDoc(doc.docType) && mode === "preview" && (
          <>
            {loading && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(255,255,255,0.8)",
                  zIndex: 2,
                }}
              >
                <div style={{ color: "#6b7280" }}>加载内容中…</div>
              </div>
            )}
            <div
              style={{
                height: "100%",
                overflowY: "auto",
                padding: "24px 32px",
                fontSize: 14,
                lineHeight: 1.7,
              }}
              dangerouslySetInnerHTML={{
                __html: renderMarkdown(content) || "<p style='color:#9ca3af'>暂无内容</p>",
              }}
            />
          </>
        )}

        {/* Text docs: edit mode */}
        {isTextDoc(doc.docType) && mode === "edit" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: "100%", gap: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
              <div
                style={{
                  padding: "8px 12px",
                  background: "#f3f4f6",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#6b7280",
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                Markdown 编辑
              </div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                style={{
                  flex: 1,
                  border: "none",
                  borderRadius: 0,
                  padding: 16,
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: 13,
                  lineHeight: 1.6,
                  resize: "none",
                  outline: "none",
                }}
                spellCheck={false}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", minWidth: 0, borderLeft: "1px solid #e5e7eb" }}>
              <div
                style={{
                  padding: "8px 12px",
                  background: "#f3f4f6",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#6b7280",
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                实时预览
              </div>
              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "16px 24px",
                  fontSize: 14,
                  lineHeight: 1.7,
                  background: "#fafafa",
                }}
                dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
              />
            </div>
          </div>
        )}

        {/* Iframe mode */}
        {mode === "iframe" && canIframe && (
          <div style={{ position: "relative", height: "100%" }}>
            {iframeError && (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  padding: "12px 16px",
                  background: "#fef3c7",
                  color: "#92400e",
                  fontSize: 13,
                  zIndex: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span>⚠️ 该飞书文档禁止 iframe 嵌入（受 X-Frame-Options 限制）</span>
                <button onClick={refreshIframe} className="secondary" style={{ fontSize: 11 }}>
                  重试
                </button>
              </div>
            )}
            <iframe
              key={iframeKey}
              src={doc.larkUrl}
              title={doc.title}
              style={{
                width: "100%",
                height: "100%",
                border: "none",
                paddingTop: iframeError ? 44 : 0,
              }}
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
              referrerPolicy="origin-when-cross-origin"
              onError={() => setIframeError(true)}
              onLoad={() => setIframeError(false)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { ArtifactInfo } from "../types";

type PreviewMode = "auto" | "doc" | "code" | "html";

interface Props {
  sessionId: string;
  width: number;
}

/* ─── helpers ─── */
function getArtifactIcon(name: string): string {
  if (name.endsWith(".md")) return "📝";
  if (name.endsWith(".ts") || name.endsWith(".tsx") || name.endsWith(".js")) return "⚡";
  if (name.endsWith(".json")) return "⚙️";
  if (name.endsWith(".css") || name.endsWith(".scss")) return "🎨";
  if (name.endsWith(".html")) return "🌐";
  if (name.includes("backend")) return "⚙️";
  if (name.includes("frontend")) return "🎨";
  if (name.includes("test")) return "🧪";
  if (name.includes("review")) return "🔍";
  if (name.includes("prd")) return "📋";
  if (name.includes("spec")) return "📐";
  return "📄";
}

function getArtifactColor(name: string): { bg: string; border: string; hover: string } {
  if (name.includes("backend")) return { bg: "#f0fdf4", border: "#bbf7d0", hover: "#dcfce7" };
  if (name.includes("frontend")) return { bg: "#f0fdfa", border: "#99f6e4", hover: "#ccfbf1" };
  if (name.includes("test") || name.includes("review")) return { bg: "#fff1f2", border: "#fecdd3", hover: "#ffe4e6" };
  if (name.includes("prd")) return { bg: "#f5f3ff", border: "#ddd6fe", hover: "#ede9fe" };
  if (name.includes("spec")) return { bg: "#ecfeff", border: "#a5f3fc", hover: "#cffafe" };
  return { bg: "#f9fafb", border: "#e5e7eb", hover: "#f3f4f6" };
}

function detectMode(name: string, _content: string): PreviewMode {
  const lower = name.toLowerCase();
  if (lower.endsWith(".md")) return "doc";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (
    lower.endsWith(".ts") ||
    lower.endsWith(".tsx") ||
    lower.endsWith(".js") ||
    lower.endsWith(".jsx") ||
    lower.endsWith(".json") ||
    lower.endsWith(".css") ||
    lower.endsWith(".scss") ||
    lower.endsWith(".py") ||
    lower.endsWith(".sh") ||
    lower.endsWith(".yml") ||
    lower.endsWith(".yaml")
  )
    return "code";
  return "doc";
}

/** Simple markdown → HTML converter (no external deps) */
function renderMarkdown(src: string): string {
  let html = src
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // code blocks
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
    return `<pre style="background:#1e1e1e;color:#d4d4d4;padding:12px;border-radius:8px;overflow-x:auto;font-size:12px;line-height:1.5;margin:8px 0;"><code>${code.trim()}</code></pre>`;
  });

  // inline code
  html = html.replace(/`([^`]+)`/g, (_m, code) => {
    return `<code style="background:#f3f4f6;padding:1px 4px;border-radius:4px;font-size:12px;color:#991b1b;">${code}</code>`;
  });

  // headings
  html = html.replace(/^###### (.*$)/gim, "<h6 style='margin:8px 0 4px;font-size:13px;color:#374151;'>$1</h6>");
  html = html.replace(/^##### (.*$)/gim, "<h5 style='margin:8px 0 4px;font-size:13px;color:#374151;'>$1</h5>");
  html = html.replace(/^#### (.*$)/gim, "<h4 style='margin:8px 0 4px;font-size:14px;color:#111827;'>$1</h4>");
  html = html.replace(/^### (.*$)/gim, "<h3 style='margin:10px 0 6px;font-size:15px;color:#111827;border-bottom:1px solid #e5e7eb;padding-bottom:4px;'>$1</h3>");
  html = html.replace(/^## (.*$)/gim, "<h2 style='margin:12px 0 6px;font-size:17px;color:#111827;border-bottom:1px solid #e5e7eb;padding-bottom:4px;'>$1</h2>");
  html = html.replace(/^# (.*$)/gim, "<h1 style='margin:14px 0 8px;font-size:20px;color:#111827;'>$1</h1>");

  // bold
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  // links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" style="color:#6366f1;text-decoration:none;">$1</a>');

  // unordered lists
  html = html.replace(/^(\s*)[-*+] (.*$)/gim, (_m, indent, text) => {
    const level = Math.min(Math.floor(indent.length / 2), 3);
    return `<div style="margin-left:${level * 16 + 8}px;display:flex;gap:6px;align-items:flex-start;"><span style="color:#6366f1;flex-shrink:0;">•</span><span>${text}</span></div>`;
  });

  // ordered lists (simple)
  html = html.replace(/^(\s*)\d+\. (.*$)/gim, (_m, indent, text) => {
    const level = Math.min(Math.floor(indent.length / 2), 3);
    return `<div style="margin-left:${level * 16 + 8}px;display:flex;gap:6px;align-items:flex-start;"><span style="color:#6366f1;flex-shrink:0;font-size:12px;">◦</span><span>${text}</span></div>`;
  });

  // paragraphs / line breaks
  html = html.replace(/\n\n+/g, "</div></div>");
  html = html.replace(/\n/g, "<br/>");
  html = html.replace(/(^|<\/div>)([^<].*?)(?=$|<)/g, (_m, p1, p2) => {
    return `${p1 || ""}<div style="margin:4px 0;line-height:1.6;">${p2}</div>`;
  });

  // clean up empty tags
  html = html.replace(/<div style="margin:4px 0;line-height:1.6;"><\/div>/g, "");

  return html;
}

/* ─── component ─── */
export default function ArtifactPanel({ sessionId, width }: Props) {
  const [artifacts, setArtifacts] = useState<ArtifactInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<PreviewMode>("auto");
  const [listCollapsed, setListCollapsed] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    api.artifacts.list(sessionId).then((res) => {
      setArtifacts(res.artifacts);
      // auto-select first artifact if none selected
      if (res.artifacts.length > 0 && !selected) {
        handleSelect(res.artifacts[0].name);
      }
    }).catch(() => setArtifacts([]));
  }, [sessionId]);

  const handleSelect = async (name: string) => {
    if (!sessionId) return;
    setSelected(name);
    setLoading(true);
    try {
      const res = await api.artifacts.get(sessionId, name);
      setContent(res.content);
      setMode("auto");
    } catch (err) {
      console.error("Failed to load artifact", err);
      setContent("加载失败");
    } finally {
      setLoading(false);
    }
  };

  const effectiveMode = mode === "auto" && selected ? detectMode(selected, content || "") : mode;

  const renderPreview = () => {
    if (!content) return null;

    if (effectiveMode === "html") {
      return (
        <iframe
          srcDoc={content}
          style={{
            width: "100%",
            height: "100%",
            border: "none",
            borderRadius: 8,
            background: "white",
          }}
          sandbox="allow-scripts"
          title="HTML Preview"
        />
      );
    }

    if (effectiveMode === "code") {
      return (
        <pre style={{
          margin: 0,
          padding: 12,
          background: "#1e1e1e",
          color: "#d4d4d4",
          borderRadius: 8,
          overflow: "auto",
          fontSize: 12,
          lineHeight: 1.6,
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
          whiteSpace: "pre",
          height: "100%",
        }}>
          <code>{content}</code>
        </pre>
      );
    }

    // doc mode
    return (
      <div
        style={{
          padding: 16,
          background: "white",
          borderRadius: 8,
          overflow: "auto",
          height: "100%",
          fontSize: 13,
          lineHeight: 1.7,
          color: "#374151",
        }}
        dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }}
      />
    );
  };

  const modeButtons: { key: PreviewMode; label: string; icon: string }[] = [
    { key: "auto", label: "自动", icon: "🔮" },
    { key: "doc", label: "文档", icon: "📝" },
    { key: "code", label: "代码", icon: "💻" },
    { key: "html", label: "网页", icon: "🌐" },
  ];

  return (
    <div style={{
      width,
      borderLeft: "1px solid #e5e7eb",
      background: "white",
      display: "flex",
      flexDirection: "column",
      flexShrink: 0,
    }}>
      {/* ── Artifact list header ── */}
      <div style={{
        padding: "10px 12px",
        borderBottom: "1px solid #e5e7eb",
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexShrink: 0,
      }}>
        <button
          type="button"
          onClick={() => setListCollapsed(!listCollapsed)}
          style={{
            padding: "2px 6px",
            fontSize: 11,
            background: "transparent",
            color: "#6b7280",
            border: "1px solid #e5e7eb",
            borderRadius: 4,
          }}
        >
          {listCollapsed ? "▶" : "▼"}
        </button>
        <span style={{ fontSize: 15 }}>📦</span>
        <span style={{ fontWeight: 700, fontSize: 13, color: "#111" }}>产物列表</span>
        {artifacts.length > 0 && (
          <span style={{
            marginLeft: "auto",
            fontSize: 10,
            padding: "1px 6px",
            borderRadius: 8,
            background: "#eef2ff",
            color: "#4338ca",
            fontWeight: 600,
          }}>
            {artifacts.length}
          </span>
        )}
      </div>

      {/* ── Artifact list ── */}
      {!listCollapsed && (
        <div style={{
          maxHeight: 160,
          overflowY: "auto",
          padding: 8,
          display: "flex",
          flexDirection: "column",
          gap: 4,
          flexShrink: 0,
          borderBottom: artifacts.length > 0 ? "1px solid #e5e7eb" : undefined,
        }}>
          {artifacts.length === 0 && (
            <div style={{
              color: "#9ca3af",
              fontSize: 12,
              textAlign: "center",
              padding: "12px 0",
            }}>
              <div style={{ fontSize: 20, marginBottom: 4 }}>📭</div>
              暂无产物
            </div>
          )}
          {artifacts.map((a) => {
            const colors = getArtifactColor(a.name);
            const isSelected = selected === a.name;
            return (
              <button
                key={a.name}
                type="button"
                onClick={() => handleSelect(a.name)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "5px 8px",
                  borderRadius: 8,
                  background: isSelected ? "#eef2ff" : colors.bg,
                  border: `1px solid ${isSelected ? "#6366f1" : colors.border}`,
                  color: isSelected ? "#4338ca" : "#374151",
                  textDecoration: "none",
                  fontSize: 11,
                  fontWeight: isSelected ? 700 : 500,
                  transition: "all 0.15s",
                  wordBreak: "break-all",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span style={{ fontSize: 13, flexShrink: 0 }}>{getArtifactIcon(a.name)}</span>
                <span style={{ lineHeight: 1.4 }}>{a.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Preview area ── */}
      {selected && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
          {/* Preview header */}
          <div style={{
            padding: "8px 12px",
            borderBottom: "1px solid #e5e7eb",
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
            background: "#f9fafb",
          }}>
            <span style={{ fontSize: 14 }}>{getArtifactIcon(selected)}</span>
            <span style={{
              fontWeight: 600,
              fontSize: 12,
              color: "#111",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              flex: 1,
            }}>
              {selected}
            </span>
            <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
              {modeButtons.map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setMode(b.key)}
                  title={b.label}
                  style={{
                    padding: "3px 7px",
                    fontSize: 10,
                    borderRadius: 5,
                    border: "1px solid",
                    borderColor: (mode === "auto" ? detectMode(selected, content || "") : mode) === b.key ? "#6366f1" : "#e5e7eb",
                    background: (mode === "auto" ? detectMode(selected, content || "") : mode) === b.key ? "#eef2ff" : "white",
                    color: (mode === "auto" ? detectMode(selected, content || "") : mode) === b.key ? "#4338ca" : "#6b7280",
                    fontWeight: (mode === "auto" ? detectMode(selected, content || "") : mode) === b.key ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {b.icon}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setSelected(null); setContent(null); }}
              style={{
                padding: "2px 6px",
                fontSize: 11,
                background: "transparent",
                color: "#9ca3af",
                border: "none",
                cursor: "pointer",
              }}
              title="关闭预览"
            >
              ✕
            </button>
          </div>

          {/* Preview content */}
          <div style={{ flex: 1, overflow: "hidden", padding: 8, background: "#f3f4f6" }}>
            {loading ? (
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "100%",
                color: "#9ca3af",
                fontSize: 13,
                gap: 8,
              }}>
                <span className="animate-spin" style={{ fontSize: 16 }}>⟳</span>
                加载中…
              </div>
            ) : (
              renderPreview()
            )}
          </div>
        </div>
      )}

      {/* ── Empty state when no selection ── */}
      {!selected && artifacts.length > 0 && (
        <div style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "#9ca3af",
          fontSize: 13,
          gap: 8,
        }}>
          <div style={{ fontSize: 32 }}>👆</div>
          <div>点击上方产物查看预览</div>
          <div style={{ fontSize: 11 }}>支持文档、代码、网页三种模式</div>
        </div>
      )}
    </div>
  );
}

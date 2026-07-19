import { useRef, useState } from "react";
import { api } from "../api/client";
import type { Attachment } from "../types";

interface Props {
  onSend: (content: string, attachments?: Attachment[]) => void;
  disabled?: boolean;
  placeholder?: string;
  attachmentsEnabled?: boolean;
}

const FEISHU_URL_RE = /(?:feishu\.cn|larksuite\.com)\/(docx|docs|sheets|slides|wiki|base)\/[a-zA-Z0-9_-]+/i;

export default function MessageInput({ onSend, disabled, placeholder, attachmentsEnabled = true }: Props) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!value.trim() && attachments.length === 0) || disabled) return;
    onSend(value.trim(), attachments.length > 0 ? attachments : undefined);
    setValue("");
    setAttachments([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit(e);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text");
    if (FEISHU_URL_RE.test(text)) {
      e.preventDefault();
      setParsing(true);
      setParseError(null);
      try {
        const att = await api.upload.parseLarkUrl(text);
        setAttachments((prev) => [...prev, att]);
      } catch (err) {
        console.error("Failed to parse Lark URL", err);
        setParseError(err instanceof Error ? `飞书文档解析失败：${err.message}` : "飞书文档解析失败");
      } finally {
        setParsing(false);
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setParseError(null);
    try {
      const att = await api.upload.parseFile(file);
      setAttachments((prev) => [...prev, att]);
    } catch (err) {
      console.error("Failed to parse file", err);
      setParseError(err instanceof Error ? `文件解析失败：${err.message}` : "文件解析失败");
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div style={{
      background: "white",
      borderTop: "1px solid #e5e7eb",
      padding: "10px 0",
      flexShrink: 0,
    }}>
      {/* Attachment list */}
      {attachments.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          {attachments.map((att) => (
            <div
              key={att.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "5px 12px",
                background: "linear-gradient(135deg, #eef2ff, #e0e7ff)",
                borderRadius: 20,
                fontSize: 12,
                color: "#4338ca",
                border: "1px solid #c7d2fe",
                fontWeight: 500,
              }}
            >
              <span style={{ fontSize: 13 }}>{att.type === "lark" ? "🔗" : "📎"}</span>
              <span style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {att.name}
              </span>
              <button
                type="button"
                onClick={() => removeAttachment(att.id)}
                style={{
                  fontSize: 12,
                  padding: "0 4px",
                  lineHeight: 1,
                  background: "transparent",
                  color: "#4338ca",
                  border: "none",
                  cursor: "pointer",
                  opacity: 0.6,
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = "1"}
                onMouseLeave={(e) => e.currentTarget.style.opacity = "0.6"}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={submit} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        {attachmentsEnabled && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || parsing}
            className="secondary"
            style={{
              fontSize: 18,
              padding: "9px 11px",
              lineHeight: 1,
              borderRadius: 12,
              flexShrink: 0,
            }}
            title="上传需求文档 (docx/pdf)"
          >
            📎
          </button>
        )}
        {attachmentsEnabled && (
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.pdf"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
        )}

        <div style={{ flex: 1, position: "relative" }}>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={attachmentsEnabled ? handlePaste : undefined}
            placeholder={placeholder || "描述你的产品想法，或粘贴飞书文档链接…"}
            disabled={disabled || parsing}
            rows={2}
            style={{
              flex: 1,
              resize: "none",
              padding: "10px 14px",
              paddingRight: 48,
              borderRadius: 12,
              border: "1px solid #d1d5db",
              fontSize: 14,
              lineHeight: 1.5,
              minHeight: 56,
              background: disabled ? "#f9fafb" : "white",
            }}
          />
          <button
            type="submit"
            disabled={disabled || parsing || (!value.trim() && attachments.length === 0)}
            style={{
              position: "absolute",
              right: 6,
              bottom: 6,
              padding: "6px 12px",
              borderRadius: 8,
              fontSize: 13,
            }}
          >
            {parsing ? "⏳" : "➤"}
          </button>
        </div>
      </form>

      {attachmentsEnabled && (
        <div style={{
          fontSize: 11,
          color: parseError ? "#dc2626" : "#9ca3af",
          marginTop: 4,
          paddingLeft: 4,
          display: "flex",
          alignItems: "center",
          gap: 4,
        }}>
          {parseError ? (
            <>
              <span style={{ color: "#ef4444" }}>⚠️</span>
              {parseError}
            </>
          ) : (
            <>
              <span>💡</span>
              支持粘贴飞书文档链接，或上传 .docx / .pdf 文件
            </>
          )}
        </div>
      )}
    </div>
  );
}

import { forwardRef, useImperativeHandle, useRef } from "react";
import type { ChatMessage, Stage, StageStatus } from "../types";
import { getStageLabel } from "../types";

interface Props {
  messages: ChatMessage[];
  currentStage: Stage;
  stageStatus?: Record<Stage, StageStatus>;
}

export interface MessageListHandle {
  scrollToStage: (stage: Stage) => void;
}

const STAGE_COLORS: Record<Stage, { bg: string; border: string; text: string; icon: string }> = {
  clarify: { bg: "#eff6ff", border: "#bfdbfe", text: "#1e40af", icon: "💬" },
  prd: { bg: "#f5f3ff", border: "#ddd6fe", text: "#5b21b6", icon: "📋" },
  design: { bg: "#ecfeff", border: "#a5f3fc", text: "#155e75", icon: "📐" },
  confirm: { bg: "#fffbeb", border: "#fde68a", text: "#92400e", icon: "⚠️" },
  backend: { bg: "#ecfdf5", border: "#a7f3d0", text: "#065f46", icon: "⚙️" },
  frontend: { bg: "#f0fdfa", border: "#99f6e4", text: "#115e59", icon: "🎨" },
  qa_review: { bg: "#fff1f2", border: "#fecdd3", text: "#9f1239", icon: "🧪" },
};

function MessageList({ messages, currentStage, stageStatus }: Props, ref: React.Ref<MessageListHandle>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    scrollToStage: (stage: Stage) => {
      const container = containerRef.current;
      if (!container) return;
      const target = container.querySelector(`[data-stage="${stage}"]`) as HTMLElement | null;
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
  }));

  // Auto-scroll to bottom on new messages
  if (bottomRef.current && messages.length > 0) {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "8px 0",
      }}
    >
      {messages.length === 0 && (
        <div style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          flex: 1,
          color: "#9ca3af",
          gap: 12,
        }}>
          <div style={{ fontSize: 48 }}>🤖</div>
          <div style={{ fontSize: 15, textAlign: "center", maxWidth: 360, lineHeight: 1.6 }}>
            开始描述你想做的产品，AI 助手会帮你一步步梳理需求。<br />
            也可以上传需求文档或粘贴飞书链接。
          </div>
        </div>
      )}

      {messages.map((msg, idx) => {
        const isUser = msg.role === "user";
        const isSystem = msg.role === "system";
        const prevStage = idx > 0 ? messages[idx - 1].stage : null;
        const showStageDivider = msg.stage !== prevStage;
        const stageColors = STAGE_COLORS[msg.stage] || STAGE_COLORS.clarify;

        return (
          <div key={msg.id} data-stage={msg.stage} className="animate-fadeInUp">
            {showStageDivider && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  margin: "16px 0 8px",
                  padding: "0 4px",
                }}
              >
                <span style={{
                  width: 24, height: 24, borderRadius: 6,
                  background: stageColors.bg,
                  border: `1px solid ${stageColors.border}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 12,
                }}>
                  {stageColors.icon}
                </span>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: stageColors.text,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}>
                  {getStageLabel(msg.stage)}
                </span>
                <span style={{ flex: 1, height: 1, background: "#e5e7eb" }} />
                <span style={{ fontSize: 11, color: "#9ca3af" }}>
                  {new Date(msg.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: isUser ? "flex-end" : "flex-start",
                padding: "2px 4px",
              }}
            >
              {/* Avatar for non-user */}
              {!isUser && (
                <div style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: isSystem ? "#e5e7eb" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 13, marginRight: 8, flexShrink: 0, marginTop: 2,
                }}>
                  {isSystem ? "⚙️" : "🤖"}
                </div>
              )}

              <div style={{
                maxWidth: "75%",
                background: isUser
                  ? "linear-gradient(135deg, #6366f1, #7c3aed)"
                  : isSystem
                  ? "#fef2f2"
                  : "white",
                color: isUser ? "white" : isSystem ? "#991b1b" : "#1f2937",
                padding: isUser ? "10px 14px" : "10px 14px",
                borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                border: isUser
                  ? "none"
                  : isSystem
                  ? "1px solid #fecaca"
                  : `1px solid ${stageColors.border}`,
                boxShadow: isUser
                  ? "0 2px 8px rgba(99,102,241,0.25)"
                  : "0 1px 3px rgba(0,0,0,0.04)",
                fontSize: 14,
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                position: "relative",
              }}>
                {/* Role badge */}
                <div style={{
                  fontSize: 10,
                  fontWeight: 700,
                  color: isUser ? "rgba(255,255,255,0.7)" : isSystem ? "#ef4444" : stageColors.text,
                  marginBottom: 4,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}>
                  {msg.role === "user" ? "你" : msg.role === "system" ? "系统" : "AI 助手"}
                  {msg.role === "agent" && (
                    <span style={{
                      fontSize: 9,
                      padding: "1px 5px",
                      borderRadius: 4,
                      background: stageColors.bg,
                      color: stageColors.text,
                      fontWeight: 600,
                    }}>
                      {getStageLabel(msg.stage)}
                    </span>
                  )}
                </div>

                {/* Content */}
                <div>{msg.content}</div>

                {/* Attachments */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div style={{
                    marginTop: 8,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                  }}>
                    {msg.attachments.map((att) => (
                      <span key={att.id} style={{
                        fontSize: 11,
                        padding: "3px 8px",
                        borderRadius: 12,
                        background: isUser ? "rgba(255,255,255,0.2)" : "#eef2ff",
                        color: isUser ? "rgba(255,255,255,0.9)" : "#4338ca",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                      }}>
                        {att.type === "lark" ? "🔗" : "📎"}
                        {att.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Avatar for user */}
              {isUser && (
                <div style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: "linear-gradient(135deg, #6366f1, #7c3aed)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 13, marginLeft: 8, flexShrink: 0, marginTop: 2,
                  color: "white", fontWeight: 600,
                }}>
                  你
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Typing indicator */}
      {currentStage &&
        stageStatus?.[currentStage] === "running" &&
        messages[messages.length - 1]?.role !== "agent" && (
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 4px",
          color: "#6b7280",
          fontSize: 13,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: "50%",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13,
          }}>
            🤖
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <span className="animate-pulse" style={{
              width: 8, height: 8, borderRadius: "50%", background: "#6366f1", display: "inline-block",
            }} />
            <span className="animate-pulse" style={{
              width: 8, height: 8, borderRadius: "50%", background: "#6366f1", display: "inline-block", animationDelay: "0.2s",
            }} />
            <span className="animate-pulse" style={{
              width: 8, height: 8, borderRadius: "50%", background: "#6366f1", display: "inline-block", animationDelay: "0.4s",
            }} />
            <span style={{ marginLeft: 4 }}>AI 正在思考…</span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}

export default forwardRef(MessageList);

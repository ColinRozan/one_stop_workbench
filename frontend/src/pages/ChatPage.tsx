import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import ChatContainer, { type ChatContainerHandle } from "../components/ChatContainer";
import WorkflowStages from "../components/WorkflowStages";
import ArtifactPanel from "../components/ArtifactPanel";
import type { Session, WorkflowState, Stage, StageGroup } from "../types";
import { getGroupStages } from "../types";

const DEFAULT_ARTIFACT_WIDTH = 340;
const MIN_ARTIFACT_WIDTH = 220;
const MAX_ARTIFACT_WIDTH = 600;

export default function ChatPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [workflow, setWorkflow] = useState<WorkflowState | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artifactWidth, setArtifactWidth] = useState(DEFAULT_ARTIFACT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const chatRef = useRef<ChatContainerHandle>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(DEFAULT_ARTIFACT_WIDTH);

  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setWorkflow(null);
      return;
    }
    api.chat.get(sessionId).then((res) => {
      setSession(res.session);
      setWorkflow(res.workflowRun);
    }).catch((err) => {
      console.error(err);
      navigate("/chat");
    });
  }, [sessionId, navigate]);

  const startModule = async (group: StageGroup, defaultIdea: string) => {
    setCreating(true);
    setError(null);
    try {
      const res = await api.chat.create(defaultIdea);
      setSession(res.session);
      setWorkflow(res.workflowRun);
      if (group !== "chat") {
        await api.workflow.advance(res.session.id, getGroupStages(group)[0]).catch(console.error);
      }
      navigate(`/chat/${res.session.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "创建会话失败，请检查后端是否已启动";
      setError(message);
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleStepClick = (group: StageGroup) => {
    if (!sessionId) return;
    const firstStage = getGroupStages(group)[0];
    if (firstStage) {
      api.workflow.advance(sessionId, firstStage).catch(console.error);
    }
  };

  const handleStageClick = (stage: Stage) => {
    if (!sessionId) return;
    api.workflow.advance(sessionId, stage).catch(console.error);
  };

  /* ── Resizable splitter ── */
  const handleSplitterMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    startXRef.current = e.clientX;
    startWidthRef.current = artifactWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = startXRef.current - moveEvent.clientX;
      const newWidth = Math.max(MIN_ARTIFACT_WIDTH, Math.min(MAX_ARTIFACT_WIDTH, startWidthRef.current + delta));
      setArtifactWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }, [artifactWidth]);

  if (!sessionId) {
    const modules: { group: StageGroup; label: string; desc: string; idea: string; color: string; icon: string }[] = [
      { group: "chat", label: "对话澄清", desc: "与 AI 一起把需求聊清楚，输出明确的产品目标。", idea: "一个待澄清的新产品想法", color: "#3b82f6", icon: "💬" },
      { group: "design", label: "方案设计", desc: "基于已澄清的需求生成 PRD、技术方案与风险确认。", idea: "一个需要设计方案的产品", color: "#8b5cf6", icon: "📐" },
      { group: "develop", label: "开发交付", desc: "生成前后端代码、测试计划与最终评审报告。", idea: "一个需要开发交付的产品", color: "#10b981", icon: "🚀" },
    ];

    return (
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
          <h2 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 700 }}>AI 产研开发</h2>
          <p style={{ color: "#6b7280", fontSize: 15, lineHeight: 1.6, maxWidth: 480, margin: "0 auto" }}>
            从需求澄清到代码交付，AI 助手全程陪伴。上传需求文档或粘贴飞书链接即可开始。
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
          {modules.map((m) => (
            <button
              key={m.group}
              type="button"
              onClick={() => startModule(m.group, m.idea)}
              disabled={creating}
              style={{
                textAlign: "left",
                padding: 24,
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background: "white",
                cursor: creating ? "not-allowed" : "pointer",
                boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                transition: "all 0.2s",
                position: "relative",
                overflow: "hidden",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = `0 8px 24px ${m.color}20`;
                e.currentTarget.style.borderColor = m.color + "40";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.06)";
                e.currentTarget.style.borderColor = "#e5e7eb";
              }}
            >
              <div style={{
                position: "absolute",
                top: 0, left: 0, right: 0, height: 4,
                background: `linear-gradient(90deg, ${m.color}, ${m.color}80)`,
              }} />
              <div style={{ fontSize: 32, marginBottom: 12 }}>{m.icon}</div>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#111" }}>
                {m.label}
              </div>
              <div style={{ fontSize: 14, color: "#6b7280", lineHeight: 1.6 }}>
                {m.desc}
              </div>
            </button>
          ))}
        </div>
        {error && (
          <div style={{ color: "#dc2626", fontSize: 14, marginTop: 16, textAlign: "center", padding: 12, background: "#fee2e2", borderRadius: 8 }}>
            ❌ {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 56px)", background: "#f9fafb" }}>
      {/* Top bar */}
      <div style={{
        background: "white",
        borderBottom: "1px solid #e5e7eb",
        padding: "10px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 14,
          }}>
            🤖
          </div>
          <span style={{ fontWeight: 600, fontSize: 14, color: "#111" }}>
            {session?.title || "新会话"}
          </span>
        </div>
        <div style={{ fontSize: 12, color: "#9ca3af" }}>
          {session?.createdAt ? new Date(session.createdAt).toLocaleString("zh-CN") : ""}
        </div>
      </div>

      {/* Workflow stages */}
      {workflow && (
        <div style={{ flexShrink: 0, background: "white", borderBottom: "1px solid #e5e7eb" }}>
          <WorkflowStages
            currentStage={workflow.currentStage}
            stageStatus={workflow.stageStatus}
            onStepClick={handleStepClick}
            onStageClick={handleStageClick}
          />
        </div>
      )}

      {/* Main content */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden", userSelect: isResizing ? "none" : undefined }}>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "0 16px" }}>
          <ChatContainer ref={chatRef} sessionId={sessionId} />
        </div>

        {/* Splitter */}
        <div
          onMouseDown={handleSplitterMouseDown}
          style={{
            width: 6,
            cursor: "col-resize",
            background: isResizing ? "#6366f1" : "transparent",
            transition: "background 0.15s",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          onMouseEnter={(e) => { if (!isResizing) e.currentTarget.style.background = "#c7d2fe"; }}
          onMouseLeave={(e) => { if (!isResizing) e.currentTarget.style.background = "transparent"; }}
          title="拖拽调整宽度"
        >
          <div style={{
            width: 2,
            height: 24,
            borderRadius: 1,
            background: isResizing ? "white" : "#d1d5db",
          }} />
        </div>

        <ArtifactPanel sessionId={sessionId} width={artifactWidth} />
      </div>
    </div>
  );
}

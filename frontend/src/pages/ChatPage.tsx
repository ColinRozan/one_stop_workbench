import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import ChatContainer from "../components/ChatContainer";
import ConfirmationPanel from "../components/ConfirmationPanel";
import WorkflowStages from "../components/WorkflowStages";
import ArtifactPanel from "../components/ArtifactPanel";
import type {
  Session,
  WorkflowState,
  ChatMessage,
  Stage,
  StageGroup,
  Attachment,
} from "../types";
import { getGroupStages } from "../types";

const DEFAULT_ARTIFACT_WIDTH = 340;
const MIN_ARTIFACT_WIDTH = 220;
const MAX_ARTIFACT_WIDTH = 600;

export default function ChatPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [workflow, setWorkflow] = useState<WorkflowState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [clarifyMode, setClarifyMode] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artifactWidth, setArtifactWidth] = useState(DEFAULT_ARTIFACT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(DEFAULT_ARTIFACT_WIDTH);
  const esRef = useRef<EventSource | null>(null);
  const workflowRef = useRef<WorkflowState | null>(null);

  // Keep workflowRef in sync for event handlers
  useEffect(() => {
    workflowRef.current = workflow;
  }, [workflow]);

  // SSE + initial data load
  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setWorkflow(null);
      setMessages([]);
      return;
    }

    setLoading(false);
    setClarifyMode(false);

    api.chat
      .get(sessionId)
      .then((res) => {
        setSession(res.session);
        setWorkflow(res.workflowRun);
      })
      .catch((err) => {
        console.error(err);
        navigate("/chat");
      });

    api.chat.messages(sessionId).then(setMessages).catch(console.error);

    const es = api.chat.events(sessionId);
    esRef.current = es;

    es.addEventListener("workflow", (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setWorkflow(data);
    });

    es.addEventListener("messages", (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setMessages(data);
    });

    es.addEventListener("orchestrator", (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      handleOrchestratorEvent(data);
    });

    es.onerror = (err) => {
      console.error("SSE error", err);
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [sessionId, navigate]);

  const handleOrchestratorEvent = (event: {
    type: string;
    stage?: Stage;
    role?: "user" | "agent" | "system";
    content?: string;
    status?: string;
    question?: string;
    identifiedIssues?: string[];
    message?: string;
  }) => {
    switch (event.type) {
      case "message": {
        const content = event.content;
        if (content && content !== "__ready__") {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              sessionId: sessionId!,
              role: event.role || "agent",
              stage: event.stage || workflowRef.current?.currentStage || "clarify",
              content,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
        break;
      }
      case "stage_change":
      case "confirmation_required":
      case "stage_completed":
      case "artifact": {
        if (sessionId) {
          api.chat
            .get(sessionId)
            .then((res) => setWorkflow(res.workflowRun))
            .catch(console.error);
        }
        break;
      }
      case "error": {
        const errContent = event.content || event.message || "AI 处理出错";
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            sessionId: sessionId!,
            role: "system",
            stage: event.stage || workflowRef.current?.currentStage || "clarify",
            content: `⚠️ ${errContent}`,
            createdAt: new Date().toISOString(),
          },
        ]);
        if (sessionId) {
          api.chat
            .get(sessionId)
            .then((res) => setWorkflow(res.workflowRun))
            .catch(console.error);
        }
        break;
      }
    }
  };

  const send = async (content: string, attachments?: Attachment[]) => {
    if (!sessionId) return;
    setLoading(true);
    try {
      await api.chat.send(sessionId, content, attachments);
      setClarifyMode(false);
      api.chat.messages(sessionId).then(setMessages).catch(console.error);
    } catch (err) {
      console.error("Failed to send message", err);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!sessionId || !workflow?.pendingConfirmation) return;
    setLoading(true);
    setWorkflow((prev) => (prev ? { ...prev, pendingConfirmation: undefined } : prev));
    try {
      const res = await api.workflow.confirm(sessionId, "proceed");
      setWorkflow(res.workflowRun);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (!sessionId) return;
    setLoading(true);
    setWorkflow((prev) => (prev ? { ...prev, pendingConfirmation: undefined } : prev));
    try {
      const res = await api.workflow.retry(sessionId);
      setWorkflow(res.workflowRun);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleClarify = () => {
    setWorkflow((prev) => (prev ? { ...prev, pendingConfirmation: undefined } : prev));
    setClarifyMode(true);
  };

  const handleConfirmWithComments = async (combinedComment: string) => {
    if (!sessionId || !combinedComment.trim()) return;
    setLoading(true);
    setWorkflow((prev) => (prev ? { ...prev, pendingConfirmation: undefined } : prev));
    try {
      await api.chat.send(sessionId, combinedComment);
      setClarifyMode(false);
      api.chat.messages(sessionId).then(setMessages).catch(console.error);
    } catch (err) {
      console.error("Failed to send comments", err);
    } finally {
      setLoading(false);
    }
  };

  const startModule = async (group: StageGroup, defaultIdea: string) => {
    setCreating(true);
    setError(null);
    try {
      const res = await api.chat.create(defaultIdea);
      setSession(res.session);
      setWorkflow(res.workflowRun);
      if (group !== "chat") {
        await api.workflow
          .advance(res.session.id, getGroupStages(group)[0])
          .catch(console.error);
      }
      navigate(`/chat/${res.session.id}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "创建会话失败，请检查后端是否已启动";
      setError(message);
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleStageClick = (stage: Stage) => {
    if (!sessionId) return;
    api.workflow.advance(sessionId, stage).catch(console.error);
  };

  /* ── Resizable splitter ── */
  const handleSplitterMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsResizing(true);
      startXRef.current = e.clientX;
      startWidthRef.current = artifactWidth;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const delta = startXRef.current - moveEvent.clientX;
        const newWidth = Math.max(
          MIN_ARTIFACT_WIDTH,
          Math.min(MAX_ARTIFACT_WIDTH, startWidthRef.current + delta)
        );
        setArtifactWidth(newWidth);
      };

      const handleMouseUp = () => {
        setIsResizing(false);
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [artifactWidth]
  );

  if (!sessionId) {
    const modules: {
      group: StageGroup;
      label: string;
      desc: string;
      idea: string;
      color: string;
      icon: string;
    }[] = [
      {
        group: "chat",
        label: "对话澄清",
        desc: "与 AI 一起把需求聊清楚，输出明确的产品目标。",
        idea: "一个待澄清的新产品想法",
        color: "#3b82f6",
        icon: "💬",
      },
      {
        group: "design",
        label: "方案设计",
        desc: "基于已澄清的需求生成 PRD、技术方案与风险确认。",
        idea: "一个需要设计方案的产品",
        color: "#8b5cf6",
        icon: "📐",
      },
      {
        group: "develop",
        label: "开发交付",
        desc: "生成前后端代码、测试计划与最终评审报告。",
        idea: "一个需要开发交付的产品",
        color: "#10b981",
        icon: "🚀",
      },
    ];

    return (
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "48px 24px" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
          <h2 style={{ margin: "0 0 8px", fontSize: 28, fontWeight: 700 }}>
            AI 产研开发
          </h2>
          <p
            style={{
              color: "#6b7280",
              fontSize: 15,
              lineHeight: 1.6,
              maxWidth: 480,
              margin: "0 auto",
            }}
          >
            从需求澄清到代码交付，AI 助手全程陪伴。上传需求文档或粘贴飞书链接即可开始。
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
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
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: `linear-gradient(90deg, ${m.color}, ${m.color}80)`,
                }}
              />
              <div style={{ fontSize: 32, marginBottom: 12 }}>{m.icon}</div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  marginBottom: 8,
                  color: "#111",
                }}
              >
                {m.label}
              </div>
              <div
                style={{
                  fontSize: 14,
                  color: "#6b7280",
                  lineHeight: 1.6,
                }}
              >
                {m.desc}
              </div>
            </button>
          ))}
        </div>
        {error && (
          <div
            style={{
              color: "#dc2626",
              fontSize: 14,
              marginTop: 16,
              textAlign: "center",
              padding: 12,
              background: "#fee2e2",
              borderRadius: 8,
            }}
          >
            ❌ {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 56px)",
        background: "#f9fafb",
      }}
    >
      {/* Top bar */}
      <div
        style={{
          background: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "10px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
            }}
          >
            🤖
          </div>
          <span style={{ fontWeight: 600, fontSize: 14, color: "#111" }}>
            {session?.title || "新会话"}
          </span>
        </div>
        <div style={{ fontSize: 12, color: "#9ca3af" }}>
          {session?.createdAt
            ? new Date(session.createdAt).toLocaleString("zh-CN")
            : ""}
        </div>
      </div>

      {/* Workflow stages */}
      {workflow && (
        <div
          style={{
            flexShrink: 0,
            background: "white",
            borderBottom: "1px solid #e5e7eb",
          }}
        >
          <WorkflowStages
            currentStage={workflow.currentStage}
            stageStatus={workflow.stageStatus}
            onStageClick={handleStageClick}
          />
        </div>
      )}

      {/* Main content: Chat | Confirmation | Splitter | Artifacts */}
      <div
        style={{
          display: "flex",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          userSelect: isResizing ? "none" : undefined,
        }}
      >
        {/* Chat area */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            padding: "0 16px",
          }}
        >
          <ChatContainer
            messages={messages}
            workflow={workflow}
            loading={loading}
            clarifyMode={clarifyMode}
            onSend={send}
          />
        </div>

        {/* Confirmation panel (fixed width column) */}
        <ConfirmationPanel
          confirmation={workflow?.pendingConfirmation}
          onConfirm={handleConfirm}
          onRetry={handleRetry}
          onClarify={handleClarify}
          onConfirmWithComments={handleConfirmWithComments}
          loading={loading}
        />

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
          onMouseEnter={(e) => {
            if (!isResizing) e.currentTarget.style.background = "#c7d2fe";
          }}
          onMouseLeave={(e) => {
            if (!isResizing) e.currentTarget.style.background = "transparent";
          }}
          title="拖拽调整宽度"
        >
          <div
            style={{
              width: 2,
              height: 24,
              borderRadius: 1,
              background: isResizing ? "white" : "#d1d5db",
            }}
          />
        </div>

        <ArtifactPanel sessionId={sessionId} width={artifactWidth} />
      </div>
    </div>
  );
}

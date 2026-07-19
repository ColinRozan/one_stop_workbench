import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { api } from "../api/client";
import type { ChatMessage, Stage, StageGroup, WorkflowState } from "../types";
import { getGroupStages } from "../types";
import ConfirmationCard from "./ConfirmationCard";
import MessageInput from "./MessageInput";
import MessageList, { type MessageListHandle } from "./MessageList";

interface Props {
  sessionId: string;
}

export interface ChatContainerHandle {
  scrollToStage: (stage: Stage) => void;
  scrollToGroup: (group: StageGroup) => void;
}

function ChatContainer({ sessionId }: Props, ref: React.Ref<ChatContainerHandle>) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [workflow, setWorkflow] = useState<WorkflowState | null>(null);
  const [loading, setLoading] = useState(false);
  const [clarifyMode, setClarifyMode] = useState(false);
  const esRef = useRef<EventSource | null>(null);
  const messageListRef = useRef<MessageListHandle>(null);

  useImperativeHandle(ref, () => ({
    scrollToStage: (stage: Stage) => {
      messageListRef.current?.scrollToStage(stage);
    },
    scrollToGroup: (group: StageGroup) => {
      const firstStage = getGroupStages(group)[0];
      if (firstStage) {
        messageListRef.current?.scrollToStage(firstStage);
      }
    },
  }));

  useEffect(() => {
    if (!sessionId) return;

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
  }, [sessionId]);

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
              sessionId,
              role: event.role || "agent",
              stage: event.stage || workflow?.currentStage || "clarify",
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
        api.chat.get(sessionId).then((res) => setWorkflow(res.workflowRun)).catch(console.error);
        break;
      }
      case "error": {
        const errContent = event.content || event.message || "AI 处理出错";
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            sessionId,
            role: "system",
            stage: event.stage || workflow?.currentStage || "clarify",
            content: `⚠️ ${errContent}`,
            createdAt: new Date().toISOString(),
          },
        ]);
        api.chat.get(sessionId).then((res) => setWorkflow(res.workflowRun)).catch(console.error);
        break;
      }
    }
  };

  const send = async (content: string, attachments?: import("../types").Attachment[]) => {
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

  const currentStage = workflow?.currentStage || "clarify";
  const isPaused = workflow?.pendingConfirmation != null;
  const isRunning = workflow
    ? workflow.stageStatus[currentStage] === "running"
    : false;
  // 对话澄清阶段保持输入可用，避免 orchestrator 状态卡住导致用户无法输入
  const inputDisabled = loading || (isRunning && currentStage !== "clarify");

  let inputPlaceholder = "描述你的产品想法，或回答 AI 的问题…";
  if (isPaused) {
    inputPlaceholder = clarifyMode
      ? "请补充说明以调整方案…"
      : "可直接补充说明，或点击上方按钮继续 / 重试";
  } else if (isRunning && currentStage !== "clarify") {
    inputPlaceholder = "AI 正在处理中，请稍候…";
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
      }}
    >
      <MessageList
        ref={messageListRef}
        messages={messages}
        currentStage={workflow?.currentStage || "clarify"}
        stageStatus={workflow?.stageStatus}
      />

      {isPaused && workflow.pendingConfirmation && (
        <ConfirmationCard
          confirmation={workflow.pendingConfirmation}
          onConfirm={handleConfirm}
          onRetry={handleRetry}
          onClarify={handleClarify}
          onConfirmWithComments={handleConfirmWithComments}
        />
      )}

      <MessageInput
        onSend={send}
        disabled={inputDisabled}
        placeholder={inputPlaceholder}
        attachmentsEnabled={currentStage === "clarify"}
      />
    </div>
  );
}

export default forwardRef(ChatContainer);

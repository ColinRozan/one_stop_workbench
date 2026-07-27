import type { ChatMessage, WorkflowState, Attachment } from "../types";
import MessageInput from "./MessageInput";
import MessageList from "./MessageList";

interface Props {
  messages: ChatMessage[];
  workflow: WorkflowState | null;
  loading: boolean;
  clarifyMode: boolean;
  onSend: (content: string, attachments?: Attachment[]) => void;
}

export default function ChatContainer({
  messages,
  workflow,
  loading,
  clarifyMode,
  onSend,
}: Props) {
  const currentStage = workflow?.currentStage || "clarify";
  const isPaused = workflow?.pendingConfirmation != null;
  const isRunning = workflow
    ? workflow.stageStatus[currentStage] === "running"
    : false;

  const inputDisabled = loading || (isRunning && currentStage !== "clarify");

  let inputPlaceholder = "描述你的产品想法，或回答 AI 的问题…";
  if (isPaused) {
    inputPlaceholder = clarifyMode
      ? "请补充说明以调整方案…"
      : "可直接补充说明，或在右侧面板操作";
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
        messages={messages}
        currentStage={currentStage}
        stageStatus={workflow?.stageStatus}
      />

      <MessageInput
        onSend={onSend}
        disabled={inputDisabled}
        placeholder={inputPlaceholder}
        attachmentsEnabled={currentStage === "clarify"}
      />
    </div>
  );
}

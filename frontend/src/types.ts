export interface Feature {
  id: string;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  status: "open" | "in_progress" | "done";
  createdAt: string;
}

export interface Task {
  id: string;
  featureId?: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "review" | "done";
  assignee?: string;
  createdAt: string;
}

export type LarkDocType = "doc" | "docx" | "slides" | "sheets" | "wiki" | "bitable";

export interface Doc {
  id: string;
  title: string;
  updatedAt: string;
  docType: LarkDocType;
  larkToken: string;
  larkUrl: string;
  contentPreview?: string;
}

export interface DocContent {
  content: string;
  format: "markdown" | "html" | "unsupported";
}

export interface DocMeta {
  title: string;
  owner?: string;
  lastModified?: string;
  version?: number;
}

export type Stage =
  | "clarify"
  | "prd"
  | "design"
  | "confirm"
  | "backend"
  | "frontend"
  | "qa_review";

export type MessageRole = "user" | "agent" | "system";

export type StageStatus = "pending" | "running" | "paused" | "completed" | "failed";

export type StageGroup = "chat" | "design" | "develop";

export interface StageInfo {
  key: Stage;
  label: string;
  group: StageGroup;
}

export const STAGES: StageInfo[] = [
  { key: "clarify", label: "澄清需求", group: "chat" },
  { key: "prd", label: "PRD", group: "design" },
  { key: "design", label: "技术设计", group: "design" },
  { key: "confirm", label: "开发前确认", group: "design" },
  { key: "backend", label: "后端开发", group: "develop" },
  { key: "frontend", label: "前端开发", group: "develop" },
  { key: "qa_review", label: "测试/评审", group: "develop" },
];

export interface StageGroupInfo {
  key: StageGroup;
  label: string;
}

export const STAGE_GROUPS: StageGroupInfo[] = [
  { key: "chat", label: "对话澄清" },
  { key: "design", label: "方案设计" },
  { key: "develop", label: "开发交付" },
];

export function getStageGroup(stage: Stage): StageGroup {
  return STAGES.find((s) => s.key === stage)?.group ?? "chat";
}

export function getGroupStages(group: StageGroup): Stage[] {
  return STAGES.filter((s) => s.group === group).map((s) => s.key);
}

export function getStageLabel(stage: Stage): string {
  return STAGES.find((s) => s.key === stage)?.label || stage;
}

export interface Session {
  id: string;
  title: string;
  idea: string;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  type: "file" | "lark";
  name: string;
  content: string;
  mimeType?: string;
  larkUrl?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: MessageRole;
  stage: Stage;
  content: string;
  createdAt: string;
  attachments?: Attachment[];
}

export interface IdentifiedIssue {
  title: string;
  description: string;
  impact: string;
  recommendation: string;
}

export interface PendingConfirmation {
  stage: Stage;
  question: string;
  identifiedIssues: string[] | IdentifiedIssue[];
}

export interface WorkflowState {
  sessionId: string;
  currentStage: Stage;
  stageStatus: Record<Stage, StageStatus>;
  confirmedAt?: string;
  artifacts: Record<string, string>;
  pendingConfirmation?: PendingConfirmation;
}

export interface ArtifactInfo {
  name: string;
  path: string;
}

export interface ArtifactMeta {
  feishuUrl?: string;
  webUrl?: string;
}

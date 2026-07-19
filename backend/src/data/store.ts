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

export const STAGES: Stage[] = [
  "clarify",
  "prd",
  "design",
  "confirm",
  "backend",
  "frontend",
  "qa_review",
];

export interface Attachment {
  id: string;
  type: "file" | "lark";
  name: string;
  content: string;
  mimeType?: string;
  larkUrl?: string;
}

export interface Session {
  id: string;
  title: string;
  idea: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: MessageRole;
  stage: Stage;
  content: string;
  createdAt: string;
}

export interface PendingConfirmation {
  stage: Stage;
  question: string;
  identifiedIssues: string[];
}

export interface ArtifactMeta {
  feishuUrl?: string;
  webUrl?: string;
}

export interface WorkflowRun {
  sessionId: string;
  currentStage: Stage;
  stageStatus: Record<Stage, StageStatus>;
  confirmedAt?: string;
  artifacts: Record<string, string>;
  artifactMeta: Record<string, ArtifactMeta>;
  pendingConfirmation?: PendingConfirmation;
}

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function emptyStageStatus(): Record<Stage, StageStatus> {
  return STAGES.reduce((acc, stage) => {
    acc[stage] = "pending";
    return acc;
  }, {} as Record<Stage, StageStatus>);
}

class Store {
  features: Feature[] = [];
  tasks: Task[] = [];
  docs: Doc[] = [];
  sessions: Session[] = [];
  messages: ChatMessage[] = [];
  workflowRuns: WorkflowRun[] = [];
  sessionAttachments: Map<string, Attachment[]> = new Map();

  constructor() {
    this.features.push(
      {
        id: "f-1",
        title: "需求管理模块",
        description: "支持创建、编辑、优先级排序产品需求。",
        priority: "high",
        status: "in_progress",
        createdAt: new Date().toISOString(),
      },
      {
        id: "f-2",
        title: "任务看板",
        description: "支持拖拽式任务状态流转。",
        priority: "high",
        status: "open",
        createdAt: new Date().toISOString(),
      }
    );

    this.tasks.push(
      {
        id: "t-1",
        featureId: "f-1",
        title: "设计需求列表 UI",
        description: "完成需求池的列表和筛选交互。",
        status: "in_progress",
        assignee: "前端组",
        createdAt: new Date().toISOString(),
      },
      {
        id: "t-2",
        featureId: "f-2",
        title: "实现拖拽排序",
        description: "使用 HTML5 drag API 实现看板拖拽。",
        status: "todo",
        assignee: "前端组",
        createdAt: new Date().toISOString(),
      }
    );

  }

  createSession(idea: string): Session {
    const now = new Date().toISOString();
    const session: Session = {
      id: genId("sess"),
      title: idea.slice(0, 60),
      idea,
      createdAt: now,
      updatedAt: now,
    };
    this.sessions.push(session);
    const run: WorkflowRun = {
      sessionId: session.id,
      currentStage: "clarify",
      stageStatus: emptyStageStatus(),
      artifacts: {},
      artifactMeta: {},
    };
    run.stageStatus.clarify = "pending";
    this.workflowRuns.push(run);
    return session;
  }

  getSession(id: string): Session | undefined {
    return this.sessions.find((s) => s.id === id);
  }

  getWorkflowRun(sessionId: string): WorkflowRun | undefined {
    return this.workflowRuns.find((r) => r.sessionId === sessionId);
  }

  addMessage(sessionId: string, role: MessageRole, stage: Stage, content: string): ChatMessage {
    const msg: ChatMessage = {
      id: genId("msg"),
      sessionId,
      role,
      stage,
      content,
      createdAt: new Date().toISOString(),
    };
    this.messages.push(msg);
    const session = this.getSession(sessionId);
    if (session) session.updatedAt = msg.createdAt;
    return msg;
  }

  getMessages(sessionId: string): ChatMessage[] {
    return this.messages.filter((m) => m.sessionId === sessionId).sort((a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }

  updateWorkflowStage(
    sessionId: string,
    stage: Stage,
    status: StageStatus,
    updates?: Partial<WorkflowRun>
  ): WorkflowRun | undefined {
    const run = this.getWorkflowRun(sessionId);
    if (!run) return undefined;
    run.stageStatus[stage] = status;
    run.currentStage = stage;
    if (updates) {
      Object.assign(run, updates);
    }
    return run;
  }

  setPendingConfirmation(sessionId: string, confirmation: PendingConfirmation | undefined): WorkflowRun | undefined {
    const run = this.getWorkflowRun(sessionId);
    if (!run) return undefined;
    run.pendingConfirmation = confirmation;
    return run;
  }

  setArtifactMeta(sessionId: string, name: string, meta: ArtifactMeta): WorkflowRun | undefined {
    const run = this.getWorkflowRun(sessionId);
    if (!run) return undefined;
    run.artifactMeta[name] = meta;
    return run;
  }

  setSessionAttachments(sessionId: string, attachments: Attachment[]) {
    this.sessionAttachments.set(sessionId, attachments);
  }

  getSessionAttachments(sessionId: string): Attachment[] {
    return this.sessionAttachments.get(sessionId) || [];
  }

  appendSessionAttachments(sessionId: string, ...attachments: Attachment[]) {
    const existing = this.getSessionAttachments(sessionId);
    this.sessionAttachments.set(sessionId, [...existing, ...attachments]);
  }
}

export const store = new Store();

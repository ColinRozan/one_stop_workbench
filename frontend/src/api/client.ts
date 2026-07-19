import type { Feature, Task, Doc, DocContent, DocMeta, Session, ChatMessage, WorkflowState, ArtifactInfo, ArtifactMeta, Stage, Attachment } from "../types";

const API_BASE = "/api";

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const api = {
  features: {
    list: () => request<Feature[]>("/features"),
    create: (body: Partial<Feature>) =>
      request<Feature>("/features", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Feature>) =>
      request<Feature>(`/features/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/features/${id}`, { method: "DELETE" }),
  },
  tasks: {
    list: () => request<Task[]>("/tasks"),
    create: (body: Partial<Task>) =>
      request<Task>("/tasks", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Task>) =>
      request<Task>(`/tasks/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    updateStatus: (id: string, status: Task["status"]) =>
      request<Task>(`/tasks/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    delete: (id: string) =>
      request<void>(`/tasks/${id}`, { method: "DELETE" }),
  },
  docs: {
    list: () => request<Doc[]>("/docs"),
    create: (body: Partial<Doc>) =>
      request<Doc>("/docs", { method: "POST", body: JSON.stringify(body) }),
    delete: (id: string) =>
      request<void>(`/docs/${id}`, { method: "DELETE" }),
    larkSearch: (q: string) =>
      request<{ items: any[] }>(`/docs/lark/search?q=${encodeURIComponent(q)}`),
    larkImport: (url: string, title?: string) =>
      request<Doc>("/docs/lark/import", { method: "POST", body: JSON.stringify({ url, title }) }),
    getContent: (id: string) =>
      request<DocContent>(`/docs/${id}/content`),
    updateContent: (id: string, content: string) =>
      request<{ ok: boolean }>(`/docs/${id}/content`, { method: "PUT", body: JSON.stringify({ content }) }),
    getMeta: (id: string) =>
      request<DocMeta>(`/docs/${id}/meta`),
    sync: (id: string) =>
      request<DocContent>(`/docs/${id}/sync`, { method: "POST" }),
  },
  chat: {
    sessions: () => request<Session[]>("/chat/sessions"),
    create: (idea: string) => request<{ session: Session; workflowRun: WorkflowState }>("/chat/sessions", { method: "POST", body: JSON.stringify({ idea }) }),
    get: (sessionId: string) => request<{ session: Session; workflowRun: WorkflowState }>(`/chat/sessions/${sessionId}`),
    messages: (sessionId: string) => request<ChatMessage[]>(`/chat/sessions/${sessionId}/messages`),
    send: (sessionId: string, content: string, attachments?: Attachment[]) =>
      request<ChatMessage>(`/chat/sessions/${sessionId}/messages`, { method: "POST", body: JSON.stringify({ content, attachments }) }),
    events: (sessionId: string) => new EventSource(`${API_BASE}/chat/sessions/${sessionId}/events`),
  },
  upload: {
    parseFile: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return fetch(`${API_BASE}/upload`, { method: "POST", body: form }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Attachment>;
      });
    },
    parseLarkUrl: (url: string) =>
      request<Attachment>("/lark/parse", { method: "POST", body: JSON.stringify({ url }) }),
  },
  workflow: {
    confirm: (sessionId: string, answer: string) =>
      request<{ workflowRun: WorkflowState }>(`/workflow/${sessionId}/confirm`, { method: "POST", body: JSON.stringify({ answer }) }),
    retry: (sessionId: string) =>
      request<{ workflowRun: WorkflowState }>(`/workflow/${sessionId}/retry`, { method: "POST" }),
    advance: (sessionId: string, stage: Stage) =>
      request<{ workflowRun: WorkflowState }>(`/workflow/${sessionId}/advance`, { method: "POST", body: JSON.stringify({ stage }) }),
  },
  artifacts: {
    list: (sessionId: string) =>
      request<{ artifacts: ArtifactInfo[] }>(`/artifacts?sessionId=${sessionId}`),
    get: (sessionId: string, name: string) =>
      request<{ name: string; content: string }>(`/artifacts/${sessionId}/${encodeURIComponent(name)}`),
    getMeta: (sessionId: string, name: string) =>
      request<{ name: string; meta: ArtifactMeta }>(`/artifacts/${sessionId}/${encodeURIComponent(name)}/meta`),
  },
};

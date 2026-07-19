import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Task } from "../types";

const columns: { key: Task["status"]; label: string }[] = [
  { key: "todo", label: "待办" },
  { key: "in_progress", label: "进行中" },
  { key: "review", label: "评审中" },
  { key: "done", label: "已完成" },
];

export default function BoardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [form, setForm] = useState({ title: "", description: "", assignee: "" });

  const load = () => api.tasks.list().then(setTasks);
  useEffect(() => {
    load();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.tasks.create(form);
    setForm({ title: "", description: "", assignee: "" });
    load();
  };

  const move = async (t: Task, delta: number) => {
    const idx = columns.findIndex((c) => c.key === t.status);
    const next = columns[idx + delta];
    if (!next) return;
    await api.tasks.updateStatus(t.id, next.key);
    load();
  };

  return (
    <div>
      <form onSubmit={submit} className="card" style={{ display: "grid", gap: 10, marginBottom: 20 }}>
        <h3>新建任务</h3>
        <input
          placeholder="任务标题"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <textarea
          placeholder="任务描述"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <input
          placeholder="负责人"
          value={form.assignee}
          onChange={(e) => setForm({ ...form, assignee: e.target.value })}
        />
        <button type="submit">创建任务</button>
      </form>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {columns.map((col) => (
          <div key={col.key} style={{ background: "#ebedf2", borderRadius: 10, padding: 12 }}>
            <strong>{col.label}</strong>
            {tasks
              .filter((t) => t.status === col.key)
              .map((t) => (
                <div key={t.id} className="card" style={{ marginTop: 10 }}>
                  <div><strong>{t.title}</strong></div>
                  <div style={{ fontSize: 12, color: "#666", margin: "4px 0" }}>{t.description}</div>
                  <div style={{ fontSize: 12, color: "#888" }}>👤 {t.assignee || "未分配"}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    <button
                      className="secondary"
                      style={{ padding: "4px 8px", fontSize: 12 }}
                      onClick={() => move(t, -1)}
                      disabled={col.key === "todo"}
                    >
                      ←
                    </button>
                    <button
                      className="secondary"
                      style={{ padding: "4px 8px", fontSize: 12 }}
                      onClick={() => move(t, 1)}
                      disabled={col.key === "done"}
                    >
                      →
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

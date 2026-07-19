import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Feature } from "../types";

export default function FeaturesPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [form, setForm] = useState<{ title: string; description: string; priority: Feature["priority"] }>({
    title: "",
    description: "",
    priority: "medium",
  });

  const load = () => api.features.list().then(setFeatures);

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.features.create(form);
    setForm({ title: "", description: "", priority: "medium" });
    load();
  };

  const toggleStatus = async (f: Feature) => {
    const next: Feature["status"] =
      f.status === "done" ? "open" : f.status === "open" ? "in_progress" : "done";
    await api.features.update(f.id, { status: next });
    load();
  };

  return (
    <div>
      <form onSubmit={submit} className="card" style={{ display: "grid", gap: 10 }}>
        <h3>新建需求</h3>
        <input
          placeholder="需求标题"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <textarea
          placeholder="需求描述"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <select
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value as Feature["priority"] })}
        >
          <option value="high">高优先级</option>
          <option value="medium">中优先级</option>
          <option value="low">低优先级</option>
        </select>
        <button type="submit">创建需求</button>
      </form>

      {features.map((f) => (
        <div key={f.id} className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>{f.title}</strong>
            <div style={{ display: "flex", gap: 8 }}>
              <span className={`badge badge-${f.priority}`}>{f.priority}</span>
              <span className={`badge badge-${f.status}`}>{f.status}</span>
            </div>
          </div>
          <p style={{ margin: "8px 0", color: "#555" }}>{f.description}</p>
          <button className="secondary" onClick={() => toggleStatus(f)}>
            切换状态
          </button>
        </div>
      ))}
    </div>
  );
}

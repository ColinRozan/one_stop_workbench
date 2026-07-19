import { useEffect, useState } from "react";
import { api } from "../api/client";
import LarkDocViewer from "../components/LarkDocViewer";
import type { Doc, LarkDocType } from "../types";

const typeLabels: Record<LarkDocType, string> = {
  doc: "飞书文档",
  docx: "飞书文档 (新版)",
  slides: "飞书幻灯片",
  sheets: "飞书表格",
  wiki: "飞书知识库",
  bitable: "飞书多维表格",
};

const typeIcons: Record<LarkDocType, string> = {
  doc: "📄",
  docx: "📄",
  slides: "📽️",
  sheets: "📊",
  wiki: "📚",
  bitable: "🗂️",
};

const creatableTypes: { value: LarkDocType; label: string }[] = [
  { value: "doc", label: "飞书文档" },
  { value: "docx", label: "飞书文档 (新版)" },
  { value: "slides", label: "飞书幻灯片" },
  { value: "sheets", label: "飞书表格" },
  { value: "wiki", label: "飞书知识库" },
];

export default function DocsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [active, setActive] = useState<Doc | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<LarkDocType>("doc");

  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  const load = async () => {
    try {
      const list = await api.docs.list();
      setDocs(list);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("加载文档列表失败");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const doc = await api.docs.create({ title: newTitle.trim(), docType: newType });
      setDocs((prev) => [doc, ...prev]);
      setActive(doc);
      setNewTitle("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "创建失败";
      setError(msg);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const removeDoc = async (id: string) => {
    try {
      await api.docs.delete(id);
      if (active?.id === id) setActive(null);
      load();
    } catch (err) {
      console.error(err);
      setError("删除失败");
    }
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await api.docs.larkSearch(searchQ.trim());
      setSearchResults(res.items || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "搜索失败";
      setError(msg);
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const importDoc = async (item: any) => {
    const url = item.url || item.link || item.alternate_url || item.mobile_url;
    if (!url) {
      setError("该结果缺少文档链接，无法导入");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const doc = await api.docs.larkImport(url, item.title || "飞书文档");
      setDocs((prev) => [doc, ...prev]);
      setActive(doc);
      setSearchResults([]);
      setSearchQ("");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "导入失败";
      setError(msg);
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 20, height: "calc(100vh - 160px)", minHeight: 500 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, overflowY: "auto" }}>
        {error && (
          <div style={{ color: "#dc2626", fontSize: 13, padding: 10, background: "#fee2e2", borderRadius: 8 }}>
            ❌ {error}
          </div>
        )}

        <form onSubmit={search} className="card" style={{ display: "grid", gap: 8 }}>
          <input
            placeholder="搜索飞书文档…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          <button type="submit" disabled={searching || !searchQ.trim()} style={{ fontSize: 12 }}>
            {searching ? "搜索中…" : "🔍 搜索飞书"}
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="card" style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, color: "#666", fontWeight: 600 }}>搜索结果</div>
            {searchResults.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: 8,
                  borderRadius: 8,
                  background: "#f9fafb",
                }}
              >
                <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                  <div style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.title || "未命名文档"}
                  </div>
                  <div style={{ fontSize: 11, color: "#888", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.url || item.link}
                  </div>
                </div>
                <button onClick={() => importDoc(item)} style={{ fontSize: 11, whiteSpace: "nowrap" }}>
                  导入
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={createDoc} className="card" style={{ display: "grid", gap: 8 }}>
          <input
            placeholder="新建文档标题"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <select value={newType} onChange={(e) => setNewType(e.target.value as LarkDocType)}>
            {creatableTypes.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <button type="submit" disabled={loading || !newTitle.trim()} style={{ fontSize: 12 }}>
            {loading ? "创建中…" : "➕ 新建飞书文档"}
          </button>
        </form>

        <div style={{ display: "grid", gap: 8 }}>
          {docs.map((d) => (
            <div
              key={d.id}
              className="card"
              style={{
                cursor: "pointer",
                background: active?.id === d.id ? "#eef" : "white",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 14px",
              }}
              onClick={() => setActive(d)}
            >
              <div style={{ fontSize: 20, lineHeight: 1 }}>{typeIcons[d.docType]}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14 }}>
                  {d.title}
                </div>
                <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "1px 6px",
                      borderRadius: 10,
                      background: "#f3f4f6",
                      fontSize: 10,
                      marginRight: 6,
                    }}
                  >
                    {typeLabels[d.docType]}
                  </span>
                  {new Date(d.updatedAt).toLocaleString()}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeDoc(d.id);
                }}
                className="secondary"
                style={{ fontSize: 11, padding: "4px 8px" }}
              >
                🗑️
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ minHeight: 0, display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" }}>
        {active ? (
          <LarkDocViewer doc={active} />
        ) : (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#9ca3af",
              textAlign: "center",
            }}
          >
            <div>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📄</div>
              <div>请选择文档，或搜索/创建飞书文档</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

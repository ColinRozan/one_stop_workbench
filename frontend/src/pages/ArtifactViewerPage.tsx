import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api/client";
import ArtifactPreviewPanel from "../components/ArtifactPreviewPanel";
import type { ArtifactMeta } from "../types";

export default function ArtifactViewerPage() {
  const { sessionId, artifactName } = useParams();
  const [content, setContent] = useState<string | null>(null);
  const [meta, setMeta] = useState<ArtifactMeta>({});
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionId || !artifactName) return;
    setContent(null);
    setMeta({});
    setError("");

    api.artifacts
      .get(sessionId, artifactName)
      .then((res) => setContent(res.content))
      .catch((err) => {
        console.error(err);
        setError("无法加载产物");
      });

    api.artifacts
      .getMeta(sessionId, artifactName)
      .then((res) => setMeta(res.meta))
      .catch((err) => {
        console.error("Failed to load artifact meta", err);
      });
  }, [sessionId, artifactName]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 120px)", minHeight: 500 }}>
      <div style={{ padding: "16px 24px", borderBottom: "1px solid #e5e7eb" }}>
        <Link to={`/chat/${sessionId}`} style={{ color: "#646cff" }}>← 返回对话</Link>
        <h2 style={{ margin: "12px 0 0", fontSize: 20 }}>{artifactName}</h2>
        {error && <div style={{ color: "red", marginTop: 8 }}>{error}</div>}
      </div>

      <div style={{ display: "flex", flex: 1, minHeight: 0, overflow: "hidden" }}>
        <div style={{ flex: 1, minWidth: 0, overflow: "auto", padding: 24 }}>
          <pre
            style={{
              background: "#f8f9fa",
              padding: 16,
              borderRadius: 8,
              overflow: "auto",
              whiteSpace: "pre-wrap",
              margin: 0,
            }}
          >
            {content || "加载中…"}
          </pre>
        </div>
        {artifactName && (
          <ArtifactPreviewPanel meta={meta} />
        )}
      </div>
    </div>
  );
}

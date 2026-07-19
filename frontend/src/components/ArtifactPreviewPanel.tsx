import { useState } from "react";
import type { ArtifactMeta } from "../types";

interface Props {
  meta: ArtifactMeta;
}

type TabKey = "feishu" | "web";

export default function ArtifactPreviewPanel({ meta }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("feishu");
  const [loadErrors, setLoadErrors] = useState<Record<TabKey, boolean>>({
    feishu: false,
    web: false,
  });

  const tabs: { key: TabKey; label: string; url?: string }[] = [
    { key: "feishu", label: "飞书文档", url: meta.feishuUrl },
    { key: "web", label: "网页预览", url: meta.webUrl },
  ];

  const activeUrl = tabs.find((t) => t.key === activeTab)?.url;

  const handleIframeError = () => {
    setLoadErrors((prev) => ({ ...prev, [activeTab]: true }));
  };

  const handleIframeLoad = () => {
    setLoadErrors((prev) => ({ ...prev, [activeTab]: false }));
  };

  return (
    <div
      style={{
        width: 480,
        minWidth: 320,
        borderLeft: "1px solid #e5e7eb",
        display: "flex",
        flexDirection: "column",
        background: "#fff",
      }}
    >
      <div
        style={{
          display: "flex",
          borderBottom: "1px solid #e5e7eb",
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            style={{
              flex: 1,
              padding: "12px 16px",
              fontSize: 14,
              fontWeight: 600,
              border: "none",
              background: activeTab === tab.key ? "#fff" : "#f9fafb",
              color: activeTab === tab.key ? "#646cff" : "#6b7280",
              borderBottom: activeTab === tab.key ? "2px solid #646cff" : "2px solid transparent",
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        {activeUrl ? (
          <>
            {loadErrors[activeTab] && (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  padding: "12px 16px",
                  background: "#fef3c7",
                  color: "#92400e",
                  fontSize: 13,
                  zIndex: 2,
                }}
              >
                该页面可能禁止嵌入，可
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#92400e", textDecoration: "underline", marginLeft: 4 }}
                >
                  在新标签页打开
                </a>
              </div>
            )}
            <iframe
              key={activeUrl}
              src={activeUrl}
              title={activeTab === "feishu" ? "Feishu document" : "Web preview"}
              style={{
                width: "100%",
                height: "100%",
                border: "none",
                paddingTop: loadErrors[activeTab] ? 44 : 0,
              }}
              onError={handleIframeError}
              onLoad={handleIframeLoad}
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            />
          </>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              color: "#9ca3af",
              fontSize: 14,
              textAlign: "center",
              padding: 24,
            }}
          >
            <div style={{ fontSize: 32, marginBottom: 12 }}>📄</div>
            <div>
              未从产物内容中检测到可嵌入的
              {activeTab === "feishu" ? "飞书文档" : "网页"}
              链接
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

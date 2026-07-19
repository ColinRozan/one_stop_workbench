import { Link, useLocation } from "react-router-dom";

const links = [
  { to: "/chat", label: "AI 开发", icon: "🤖", primary: true },
  { to: "/", label: "需求池", icon: "📋" },
  { to: "/board", label: "任务看板", icon: "📊" },
  { to: "/docs", label: "文档协作", icon: "📝" },
];

function isActive(locPath: string, to: string): boolean {
  if (to === "/") return locPath === "/";
  if (to === "/chat") return locPath === "/chat" || locPath.startsWith("/chat/");
  return locPath === to || locPath.startsWith(`${to}/`);
}

export default function Nav() {
  const loc = useLocation();
  return (
    <nav
      style={{
        background: "#111827",
        color: "white",
        padding: "0 20px",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
          }}
        >
          🚀
        </div>
        <span style={{ fontWeight: 700, fontSize: 16, letterSpacing: "0.5px" }}>
          产研工作台
        </span>
      </div>

      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        {links.map((l) => {
          const active = isActive(loc.pathname, l.to);
          return (
            <Link
              key={l.to}
              to={l.to}
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                textDecoration: "none",
                fontWeight: active ? 600 : 400,
                fontSize: 14,
                background: active
                  ? l.primary
                    ? "rgba(99,102,241,0.9)"
                    : "rgba(255,255,255,0.12)"
                  : "transparent",
                color: active ? "white" : "rgba(255,255,255,0.65)",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.color = "white";
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.color = "rgba(255,255,255,0.65)";
              }}
            >
              <span style={{ fontSize: 15 }}>{l.icon}</span>
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

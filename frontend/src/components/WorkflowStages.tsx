import type { Stage, StageStatus } from "../types";
import { STAGES } from "../types";

interface Props {
  currentStage: Stage;
  stageStatus: Record<Stage, StageStatus>;
  onStageClick?: (stage: Stage) => void;
}

const STATUS_ICONS: Record<StageStatus, string> = {
  pending: "○",
  running: "⟳",
  paused: "⏸",
  completed: "✓",
  failed: "✕",
};

const STAGE_COLORS: Record<
  Stage,
  { active: string; completed: string; pending: string; text: string }
> = {
  clarify: { active: "#3b82f6", completed: "#dbeafe", pending: "#f3f4f6", text: "#1e40af" },
  prd: { active: "#8b5cf6", completed: "#ede9fe", pending: "#f3f4f6", text: "#5b21b6" },
  design: { active: "#06b6d4", completed: "#cffafe", pending: "#f3f4f6", text: "#155e75" },
  confirm: { active: "#f59e0b", completed: "#fef3c7", pending: "#f3f4f6", text: "#92400e" },
  backend: { active: "#10b981", completed: "#d1fae5", pending: "#f3f4f6", text: "#065f46" },
  frontend: { active: "#14b8a6", completed: "#ccfbf1", pending: "#f3f4f6", text: "#115e59" },
  qa_review: { active: "#f43f5e", completed: "#ffe4e6", pending: "#f3f4f6", text: "#9f1239" },
};

export default function WorkflowStages({
  currentStage,
  stageStatus,
  onStageClick,
}: Props) {
  const stageIndex = (s: Stage) => STAGES.findIndex((x) => x.key === s);

  const isClickable = (stage: Stage) => {
    if (stage === currentStage) return true;
    const idx = stageIndex(stage);
    return STAGES.slice(0, idx).every((s) => stageStatus[s.key] === "completed");
  };

  return (
    <div
      style={{
        padding: "10px 20px",
        display: "flex",
        alignItems: "center",
        gap: 6,
        overflowX: "auto",
      }}
    >
      {STAGES.map((stageInfo, idx) => {
        const stage = stageInfo.key;
        const status = stageStatus[stage];
        const label = stageInfo.label;
        const isActive = stage === currentStage;
        const clickable = isClickable(stage);
        const colors = STAGE_COLORS[stage];

        return (
          <div
            key={stage}
            style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}
          >
            <button
              type="button"
              onClick={() => clickable && onStageClick?.(stage)}
              disabled={!clickable || !onStageClick}
              style={{
                padding: "6px 12px",
                borderRadius: 16,
                fontSize: 12,
                fontWeight: isActive ? 700 : 500,
                cursor: clickable ? "pointer" : "not-allowed",
                whiteSpace: "nowrap",
                border: "1px solid",
                borderColor: isActive
                  ? colors.active
                  : status === "completed"
                  ? colors.completed
                  : status === "paused"
                  ? "#fde68a"
                  : status === "failed"
                  ? "#fecaca"
                  : "#e5e7eb",
                background: isActive
                  ? colors.active
                  : status === "completed"
                  ? colors.completed
                  : status === "paused"
                  ? "#fef3c7"
                  : status === "failed"
                  ? "#fee2e2"
                  : "white",
                color: clickable
                  ? isActive
                    ? "white"
                    : status === "completed"
                    ? colors.text
                    : status === "paused"
                    ? "#92400e"
                    : status === "failed"
                    ? "#991b1b"
                    : "#9ca3af"
                  : "#d1d5db",
                opacity: clickable ? 1 : 0.55,
                transition: "all 0.15s",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <span style={{ fontSize: 10, opacity: 0.8 }}>
                {STATUS_ICONS[status]}
              </span>
              {label}
            </button>
            {idx < STAGES.length - 1 && (
              <span style={{ color: "#d1d5db", fontSize: 11 }}>→</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

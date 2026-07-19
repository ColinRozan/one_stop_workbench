import type { Stage, StageGroup, StageStatus } from "../types";
import { STAGE_GROUPS, getStageGroup, getGroupStages, getStageLabel } from "../types";

interface Props {
  currentStage: Stage;
  stageStatus: Record<Stage, StageStatus>;
  onStepClick?: (group: StageGroup) => void;
  onStageClick?: (stage: Stage) => void;
}

const GROUP_COLORS: Record<StageGroup, { active: string; completed: string; pending: string; text: string }> = {
  chat: {
    active: "#3b82f6",
    completed: "#dbeafe",
    pending: "#f3f4f6",
    text: "#1e40af",
  },
  design: {
    active: "#8b5cf6",
    completed: "#ede9fe",
    pending: "#f3f4f6",
    text: "#5b21b6",
  },
  develop: {
    active: "#10b981",
    completed: "#d1fae5",
    pending: "#f3f4f6",
    text: "#065f46",
  },
};

const STATUS_ICONS: Record<StageStatus, string> = {
  pending: "○",
  running: "⟳",
  paused: "⏸",
  completed: "✓",
  failed: "✕",
};

export default function WorkflowStages({
  currentStage,
  stageStatus,
  onStepClick,
  onStageClick,
}: Props) {
  const currentGroup = getStageGroup(currentStage);

  const isGroupCompleted = (group: StageGroup): boolean => {
    const stages = getGroupStages(group);
    if (stages.length === 0) return false;
    const groupIndex = STAGE_GROUPS.findIndex((g) => g.key === group);
    const currentGroupIndex = STAGE_GROUPS.findIndex((g) => g.key === currentGroup);
    if (currentGroupIndex > groupIndex) return true;
    if (currentGroupIndex < groupIndex) return false;
    return stages.every((s) => stageStatus[s] === "completed");
  };

  const isGroupActive = (group: StageGroup): boolean => group === currentGroup;

  return (
    <div style={{ padding: "10px 20px" }}>
      {/* Group steps */}
      <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 10 }}>
        {STAGE_GROUPS.map((group, idx) => {
          const colors = GROUP_COLORS[group.key];
          const active = isGroupActive(group.key);
          const completed = isGroupCompleted(group.key);

          return (
            <div key={group.key} style={{ display: "flex", alignItems: "center", flex: 1 }}>
              <button
                type="button"
                onClick={() => onStepClick?.(group.key)}
                disabled={!onStepClick}
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: idx === 0 ? "10px 0 0 10px" : idx === STAGE_GROUPS.length - 1 ? "0 10px 10px 0" : 0,
                  border: "1px solid",
                  borderColor: active ? colors.active : completed ? colors.completed : "#e5e7eb",
                  borderRight: idx < STAGE_GROUPS.length - 1 ? "none" : undefined,
                  background: active
                    ? colors.active
                    : completed
                    ? colors.completed
                    : colors.pending,
                  color: active ? "white" : completed ? colors.text : "#9ca3af",
                  fontWeight: active ? 700 : completed ? 600 : 500,
                  fontSize: 13,
                  cursor: onStepClick ? "pointer" : "default",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  transition: "all 0.2s",
                  whiteSpace: "nowrap",
                }}
              >
                <span style={{
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: active
                    ? "rgba(255,255,255,0.3)"
                    : completed
                    ? colors.active
                    : "#d1d5db",
                  color: active || completed ? "white" : "#9ca3af",
                  fontSize: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                }}>
                  {completed ? "✓" : idx + 1}
                </span>
                {group.label}
              </button>
            </div>
          );
        })}
      </div>

      {/* Sub stages */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        overflowX: "auto",
        paddingBottom: 2,
      }}>
        {STAGE_GROUPS.map((group, groupIdx) => (
          <div key={group.key} style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {getGroupStages(group.key).map((stage, idx) => {
              const status = stageStatus[stage];
              const label = getStageLabel(stage);
              const isActive = stage === currentStage;
              const colors = GROUP_COLORS[group.key];

              return (
                <div key={stage} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => onStageClick?.(stage)}
                    disabled={!onStageClick}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 16,
                      fontSize: 12,
                      fontWeight: isActive ? 700 : 500,
                      cursor: onStageClick ? "pointer" : "default",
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
                      color: isActive
                        ? "white"
                        : status === "completed"
                        ? colors.text
                        : status === "paused"
                        ? "#92400e"
                        : status === "failed"
                        ? "#991b1b"
                        : "#9ca3af",
                      transition: "all 0.15s",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <span style={{
                      fontSize: 10,
                      opacity: 0.8,
                    }}>
                      {STATUS_ICONS[status]}
                    </span>
                    {label}
                  </button>
                  {idx < getGroupStages(group.key).length - 1 && (
                    <span style={{ color: "#d1d5db", fontSize: 11 }}>→</span>
                  )}
                </div>
              );
            })}
            {groupIdx < STAGE_GROUPS.length - 1 && (
              <span style={{ color: "#e5e7eb", margin: "0 2px", fontSize: 11 }}>|</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

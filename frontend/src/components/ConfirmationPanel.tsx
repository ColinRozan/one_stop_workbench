import { useState } from "react";
import type { IdentifiedIssue, PendingConfirmation } from "../types";

interface IssueResponse {
  status: "pending" | "adopted" | "comment";
  comment: string;
  editing: boolean;
}

interface Props {
  confirmation?: PendingConfirmation;
  onConfirm: () => void;
  onRetry: () => void;
  onClarify: () => void;
  onConfirmWithComments: (combinedComment: string) => void;
  loading?: boolean;
}

function isStructuredIssue(issue: unknown): issue is IdentifiedIssue {
  return (
    typeof issue === "object" &&
    issue !== null &&
    "title" in issue &&
    typeof (issue as IdentifiedIssue).title === "string"
  );
}

export default function ConfirmationPanel({
  confirmation,
  onConfirm,
  onRetry,
  onClarify,
  onConfirmWithComments,
  loading,
}: Props) {
  const issues = confirmation?.identifiedIssues || [];
  const [responses, setResponses] = useState<IssueResponse[]>(
    () =>
      issues.map(() => ({
        status: "pending",
        comment: "",
        editing: false,
      }))
  );

  // Reset responses when confirmation changes
  const currentKey = confirmation
    ? `${confirmation.stage}-${confirmation.question}`
    : "";
  const [lastKey, setLastKey] = useState(currentKey);
  if (currentKey !== lastKey) {
    setLastKey(currentKey);
    setResponses(
      issues.map(() => ({
        status: "pending",
        comment: "",
        editing: false,
      }))
    );
  }

  const updateResponse = (idx: number, patch: Partial<IssueResponse>) => {
    setResponses((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const resolvedCount = responses.filter((r) => r.status !== "pending").length;
  const allResolved = resolvedCount === issues.length && issues.length > 0;
  const hasComments = responses.some(
    (r) => r.status === "comment" && r.comment.trim()
  );

  const handleConfirmClick = () => {
    if (!allResolved) return;
    if (hasComments && onConfirmWithComments) {
      const parts = responses
        .map((r, idx) => {
          if (r.status === "comment" && r.comment.trim()) {
            const issue = issues[idx];
            const title = isStructuredIssue(issue)
              ? issue.title
              : `第 ${idx + 1} 条`;
            return `【${title}】\n${r.comment.trim()}`;
          }
          return null;
        })
        .filter(Boolean) as string[];
      const combined = parts.join("\n\n");
      onConfirmWithComments(combined);
    } else {
      onConfirm();
    }
  };

  if (!confirmation) {
    return (
      <div
        style={{
          width: 340,
          borderLeft: "1px solid #e5e7eb",
          background: "white",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: "12px 14px",
            borderBottom: "1px solid #e5e7eb",
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 14 }}>⚠️</span>
          <span style={{ fontWeight: 700, fontSize: 13, color: "#111" }}>
            待确认点
          </span>
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#9ca3af",
            fontSize: 13,
            gap: 8,
            padding: 24,
          }}
        >
          <div style={{ fontSize: 28 }}>✅</div>
          <div>暂无待确认点</div>
          <div style={{ fontSize: 11, textAlign: "center" }}>
            当前阶段运行正常
            <br />
            无需人工介入
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: 340,
        borderLeft: "1px solid #e5e7eb",
        background: "white",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "12px 14px",
          borderBottom: "1px solid #e5e7eb",
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexShrink: 0,
          background: "linear-gradient(135deg, #fffbeb, #fef3c7)",
        }}
      >
        <span
          style={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: "#f59e0b",
            color: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            flexShrink: 0,
          }}
        >
          ⚠️
        </span>
        <span style={{ fontWeight: 700, fontSize: 13, color: "#92400e" }}>
          待确认点
        </span>
        {issues.length > 0 && (
          <span
            style={{
              marginLeft: "auto",
              fontSize: 10,
              padding: "1px 6px",
              borderRadius: 8,
              background: resolvedCount === issues.length ? "#d1fae5" : "#fef3c7",
              color: resolvedCount === issues.length ? "#065f46" : "#92400e",
              fontWeight: 600,
            }}
          >
            {resolvedCount}/{issues.length}
          </span>
        )}
      </div>

      {/* Scrollable content */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 14px",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {/* Question */}
        <p
          style={{
            color: "#78350f",
            margin: 0,
            fontSize: 13,
            lineHeight: 1.6,
            fontWeight: 500,
          }}
        >
          {confirmation.question}
        </p>

        {/* Issues */}
        {issues.length === 0 && (
          <div
            style={{
              color: "#78350f",
              fontSize: 13,
              padding: "10px 12px",
              background: "rgba(255,255,255,0.6)",
              borderRadius: 8,
              border: "1px solid #fde68a",
            }}
          >
            暂无明确风险，确认继续？
          </div>
        )}

        {issues.map((issue, idx) => {
          const resp =
            responses[idx] || { status: "pending", comment: "", editing: false };
          const isAdopted = resp.status === "adopted";
          const hasComment = resp.status === "comment" && resp.comment.trim();
          const isEditing = resp.editing;

          return (
            <div
              key={idx}
              style={{
                background: "white",
                border: isAdopted
                  ? "1px solid #10b981"
                  : hasComment
                  ? "1px solid #6366f1"
                  : "1px solid #fde68a",
                borderRadius: 10,
                padding: "10px 12px",
                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                transition: "border-color 0.2s",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: isAdopted ? "#d1fae5" : "#fef3c7",
                    color: isAdopted ? "#065f46" : "#92400e",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 10,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <strong
                  style={{
                    color: isAdopted ? "#065f46" : "#92400e",
                    fontSize: 12,
                    lineHeight: 1.4,
                  }}
                >
                  {isStructuredIssue(issue) ? issue.title : String(issue)}
                </strong>
                {isAdopted && (
                  <span
                    style={{
                      fontSize: 10,
                      color: "#059669",
                      background: "#d1fae5",
                      padding: "1px 6px",
                      borderRadius: 10,
                      marginLeft: "auto",
                      flexShrink: 0,
                      fontWeight: 600,
                    }}
                  >
                    ✅ 已采纳
                  </span>
                )}
                {hasComment && (
                  <span
                    style={{
                      fontSize: 10,
                      color: "#4f46e5",
                      background: "#e0e7ff",
                      padding: "1px 6px",
                      borderRadius: 10,
                      marginLeft: "auto",
                      flexShrink: 0,
                      fontWeight: 600,
                    }}
                  >
                    ✏️ 有意见
                  </span>
                )}
              </div>

              {isStructuredIssue(issue) && (
                <p
                  style={{
                    color: "#78350f",
                    fontSize: 11,
                    margin: "0 0 6px 24px",
                    lineHeight: 1.5,
                  }}
                >
                  {issue.description}
                </p>
              )}
              {isStructuredIssue(issue) &&
                (issue.impact || issue.recommendation) && (
                  <div
                    style={{
                      marginTop: 4,
                      marginLeft: 24,
                      fontSize: 11,
                      color: "#92400e",
                      lineHeight: 1.5,
                    }}
                  >
                    {issue.impact && (
                      <div>
                        <strong>影响：</strong>
                        {issue.impact}
                      </div>
                    )}
                    {issue.recommendation && (
                      <div style={{ marginTop: 2 }}>
                        <strong>建议：</strong>
                        {issue.recommendation}
                      </div>
                    )}
                  </div>
                )}

              {/* 单条操作区 */}
              <div style={{ marginTop: 10, marginLeft: 24 }}>
                {isEditing ? (
                  <div style={{ display: "grid", gap: 8 }}>
                    <textarea
                      placeholder="请输入针对本条风险的修改意见…"
                      value={resp.comment}
                      onChange={(e) =>
                        updateResponse(idx, { comment: e.target.value })
                      }
                      style={{
                        minHeight: 60,
                        fontSize: 12,
                        width: "100%",
                        padding: 8,
                        borderRadius: 8,
                        border: "1px solid #d1d5db",
                        resize: "none",
                      }}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        className="success"
                        style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                        onClick={() => {
                          if (!resp.comment.trim()) {
                            updateResponse(idx, {
                              status: "pending",
                              editing: false,
                            });
                            return;
                          }
                          updateResponse(idx, {
                            status: "comment",
                            editing: false,
                          });
                        }}
                      >
                        保存意见
                      </button>
                      <button
                        className="secondary"
                        style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                        onClick={() =>
                          updateResponse(idx, {
                            editing: false,
                            comment:
                              resp.status === "comment" ? resp.comment : "",
                          })
                        }
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {resp.status === "pending" && (
                      <>
                        <button
                          className="success"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() =>
                            updateResponse(idx, { status: "adopted" })
                          }
                        >
                          ✅ 采纳
                        </button>
                        <button
                          className="secondary"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() =>
                            updateResponse(idx, {
                              editing: true,
                              status: "pending",
                            })
                          }
                        >
                          ✏️ 提意见
                        </button>
                      </>
                    )}
                    {resp.status === "adopted" && (
                      <button
                        className="secondary"
                        style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                        onClick={() =>
                          updateResponse(idx, { status: "pending" })
                        }
                      >
                        撤销采纳
                      </button>
                    )}
                    {resp.status === "comment" && (
                      <>
                        <div
                          style={{
                            fontSize: 11,
                            color: "#374151",
                            background: "#f3f4f6",
                            padding: "6px 10px",
                            borderRadius: 8,
                            width: "100%",
                            marginBottom: 4,
                            lineHeight: 1.5,
                          }}
                        >
                          <strong>修改意见：</strong>
                          {resp.comment}
                        </div>
                        <button
                          className="secondary"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() =>
                            updateResponse(idx, { editing: true })
                          }
                        >
                          编辑意见
                        </button>
                        <button
                          className="secondary"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() =>
                            updateResponse(idx, {
                              status: "pending",
                              comment: "",
                            })
                          }
                        >
                          删除意见
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer actions */}
      <div
        style={{
          padding: "12px 14px",
          borderTop: "1px solid #e5e7eb",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          flexShrink: 0,
          background: "#fafaf9",
        }}
      >
        {issues.length > 0 && (
          <div
            style={{
              fontSize: 11,
              color: allResolved ? "#059669" : "#92400e",
              fontWeight: 600,
            }}
          >
            已确认 {resolvedCount}/{issues.length} 条
            {allResolved ? "，可以提交啦 🎉" : "，请逐条确认"}
          </div>
        )}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            className="success"
            onClick={handleConfirmClick}
            disabled={!allResolved || loading}
            style={{ fontSize: 12, padding: "0.5em 1em", flex: 1 }}
            title={
              allResolved
                ? hasComments
                  ? "提交修改意见并重新生成方案"
                  : "确认继续"
                : "请先逐条确认以上风险点"
            }
          >
            {hasComments ? "💬 提交意见并继续" : "✅ 确认继续"}
          </button>
          <button
            className="secondary"
            onClick={onRetry}
            disabled={loading}
            style={{ fontSize: 12, padding: "0.5em 1em" }}
          >
            🔄 重新生成
          </button>
        </div>
        <button
          className="warning"
          onClick={onClarify}
          disabled={loading}
          style={{ fontSize: 12, padding: "0.5em 1em", width: "100%" }}
        >
          💬 补充说明
        </button>
      </div>
    </div>
  );
}

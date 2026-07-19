import { useState } from "react";
import type { IdentifiedIssue, PendingConfirmation } from "../types";

interface IssueResponse {
  status: "pending" | "adopted" | "comment";
  comment: string;
  editing: boolean;
}

interface Props {
  confirmation: PendingConfirmation;
  onConfirm: () => void;
  onRetry: () => void;
  onClarify: () => void;
  onConfirmWithComments?: (combinedComment: string) => void;
}

function isStructuredIssue(issue: unknown): issue is IdentifiedIssue {
  return (
    typeof issue === "object" &&
    issue !== null &&
    "title" in issue &&
    typeof (issue as IdentifiedIssue).title === "string"
  );
}

export default function ConfirmationCard({
  confirmation,
  onConfirm,
  onRetry,
  onClarify,
  onConfirmWithComments,
}: Props) {
  const issues = confirmation.identifiedIssues || [];
  const [responses, setResponses] = useState<IssueResponse[]>(
    () =>
      issues.map(() => ({
        status: "pending",
        comment: "",
        editing: false,
      }))
  );

  const updateResponse = (idx: number, patch: Partial<IssueResponse>) => {
    setResponses((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const resolvedCount = responses.filter((r) => r.status !== "pending").length;
  const allResolved = resolvedCount === issues.length && issues.length > 0;
  const hasComments = responses.some((r) => r.status === "comment" && r.comment.trim());

  const handleConfirmClick = () => {
    if (!allResolved) return;
    if (hasComments && onConfirmWithComments) {
      const parts = responses
        .map((r, idx) => {
          if (r.status === "comment" && r.comment.trim()) {
            const issue = issues[idx];
            const title = isStructuredIssue(issue) ? issue.title : `第 ${idx + 1} 条`;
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

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #fffbeb, #fef3c7)",
        border: "1px solid #f59e0b",
        borderRadius: 14,
        padding: "14px 16px",
        margin: "8px 0 12px",
        boxShadow: "0 2px 12px rgba(245, 158, 11, 0.12)",
        maxHeight: "60vh",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          color: "#92400e",
          fontWeight: 700,
          fontSize: 14,
          marginBottom: 8,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: 24,
            height: 24,
            borderRadius: "50%",
            background: "#f59e0b",
            color: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 13,
          }}
        >
          ⚠️
        </span>
        开发前确认
      </div>
      <p
        style={{
          color: "#78350f",
          margin: "0 0 10px",
          fontSize: 13,
          lineHeight: 1.6,
          flexShrink: 0,
        }}
      >
        {confirmation.question}
      </p>

      <div style={{ display: "grid", gap: 10, flex: 1, minHeight: 0 }}>
        {issues.length === 0 && (
          <div
            style={{
              color: "#78350f",
              fontSize: 13,
              padding: "8px 12px",
              background: "rgba(255,255,255,0.6)",
              borderRadius: 8,
            }}
          >
            暂无明确风险。
          </div>
        )}
        {issues.map((issue, idx) => {
          const resp = responses[idx] || { status: "pending", comment: "", editing: false };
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
                    fontSize: 13,
                  }}
                >
                  {isStructuredIssue(issue) ? issue.title : String(issue)}
                </strong>
                {isAdopted && (
                  <span
                    style={{
                      fontSize: 11,
                      color: "#059669",
                      background: "#d1fae5",
                      padding: "2px 8px",
                      borderRadius: 12,
                      marginLeft: "auto",
                      flexShrink: 0,
                    }}
                  >
                    ✅ 已采纳
                  </span>
                )}
                {hasComment && (
                  <span
                    style={{
                      fontSize: 11,
                      color: "#4f46e5",
                      background: "#e0e7ff",
                      padding: "2px 8px",
                      borderRadius: 12,
                      marginLeft: "auto",
                      flexShrink: 0,
                    }}
                  >
                    ✏️ 有修改意见
                  </span>
                )}
              </div>

              {isStructuredIssue(issue) && (
                <p
                  style={{
                    color: "#78350f",
                    fontSize: 12,
                    margin: "0 0 0 24px",
                    lineHeight: 1.5,
                  }}
                >
                  {issue.description}
                </p>
              )}
              {isStructuredIssue(issue) && (issue.impact || issue.recommendation) && (
                <div
                  style={{
                    marginTop: 6,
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
                      onChange={(e) => updateResponse(idx, { comment: e.target.value })}
                      style={{ minHeight: 60, fontSize: 12 }}
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        className="success"
                        style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                        onClick={() => {
                          if (!resp.comment.trim()) {
                            updateResponse(idx, { status: "pending", editing: false });
                            return;
                          }
                          updateResponse(idx, { status: "comment", editing: false });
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
                          onClick={() => updateResponse(idx, { status: "adopted" })}
                        >
                          ✅ 采纳
                        </button>
                        <button
                          className="secondary"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() =>
                            updateResponse(idx, { editing: true, status: "pending" })
                          }
                        >
                          ✏️ 提修改意见
                        </button>
                      </>
                    )}
                    {resp.status === "adopted" && (
                      <button
                        className="secondary"
                        style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                        onClick={() => updateResponse(idx, { status: "pending" })}
                      >
                        撤销采纳
                      </button>
                    )}
                    {resp.status === "comment" && (
                      <>
                        <div
                          style={{
                            fontSize: 12,
                            color: "#374151",
                            background: "#f3f4f6",
                            padding: "6px 10px",
                            borderRadius: 8,
                            width: "100%",
                            marginBottom: 4,
                          }}
                        >
                          <strong>修改意见：</strong>
                          {resp.comment}
                        </div>
                        <button
                          className="secondary"
                          style={{ padding: "0.4em 0.9em", fontSize: 12 }}
                          onClick={() => updateResponse(idx, { editing: true })}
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

      {/* 进度提示 */}
      {issues.length > 0 && (
        <div
          style={{
            fontSize: 12,
            color: allResolved ? "#059669" : "#92400e",
            marginTop: 12,
            marginBottom: 4,
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          已确认 {resolvedCount}/{issues.length} 条{allResolved ? "，可以提交啦 🎉" : "，请逐条确认以上风险点"}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginTop: 10,
          flexShrink: 0,
        }}
      >
        <button
          className="success"
          onClick={handleConfirmClick}
          disabled={!allResolved}
          title={
            allResolved
              ? hasComments
                ? "提交修改意见并重新生成方案"
                : "确认继续"
              : "请先逐条确认以上风险点"
          }
        >
          {hasComments ? "💬 提交修改意见并继续" : "✅ 确认继续"}
        </button>
        <button className="secondary" onClick={onRetry}>
          🔄 重新生成
        </button>
        <button className="warning" onClick={onClarify}>
          💬 补充说明
        </button>
      </div>
    </div>
  );
}

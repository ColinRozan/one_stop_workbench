import express from "express";
import cors from "cors";
import { spawn } from "child_process";
import featuresRouter from "./routes/features";
import tasksRouter from "./routes/tasks";
import docsRouter from "./routes/docs";
import chatRouter from "./routes/chat";
import workflowRouter from "./routes/workflow";
import artifactsRouter from "./routes/artifacts";
import uploadRouter from "./routes/upload";
import larkParseRouter from "./routes/lark-parse";
import { getLarkCliPath } from "./services/lark";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api/features", featuresRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/docs", docsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/workflow", workflowRouter);
app.use("/api/artifacts", artifactsRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/lark/parse", larkParseRouter);

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "prod-workbench-backend" });
});

app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);

  const larkPath = getLarkCliPath();
  spawn(larkPath, ["whoami"])
    .on("error", () => console.log("[lark] lark-cli not found or not executable"))
    .on("close", (code) => {
      console.log(code === 0 ? "[lark] authenticated" : "[lark] auth check failed");
    });
});

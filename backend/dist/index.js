"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const child_process_1 = require("child_process");
const features_1 = __importDefault(require("./routes/features"));
const tasks_1 = __importDefault(require("./routes/tasks"));
const docs_1 = __importDefault(require("./routes/docs"));
const chat_1 = __importDefault(require("./routes/chat"));
const workflow_1 = __importDefault(require("./routes/workflow"));
const artifacts_1 = __importDefault(require("./routes/artifacts"));
const lark_1 = require("./services/lark");
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3001;
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use("/api/features", features_1.default);
app.use("/api/tasks", tasks_1.default);
app.use("/api/docs", docs_1.default);
app.use("/api/chat", chat_1.default);
app.use("/api/workflow", workflow_1.default);
app.use("/api/artifacts", artifacts_1.default);
app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "prod-workbench-backend" });
});
app.listen(PORT, () => {
    console.log(`Backend running at http://localhost:${PORT}`);
    const larkPath = (0, lark_1.getLarkCliPath)();
    (0, child_process_1.spawn)(larkPath, ["whoami"])
        .on("error", () => console.log("[lark] lark-cli not found or not executable"))
        .on("close", (code) => {
        console.log(code === 0 ? "[lark] authenticated" : "[lark] auth check failed");
    });
});

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const store_1 = require("../data/store");
const router = (0, express_1.Router)();
function sessionDir(sessionId) {
    const root = path_1.default.resolve(__dirname, "../../..");
    return path_1.default.join(root, "workspace", "sessions", sessionId);
}
router.get("/", (req, res) => {
    const sessionId = req.query.sessionId;
    if (!sessionId) {
        res.status(400).json({ error: "sessionId is required" });
        return;
    }
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    const artifacts = Object.entries(run.artifacts).map(([name, relPath]) => ({
        name,
        path: relPath,
    }));
    res.json({ artifacts });
});
router.get("/:sessionId/:name", (req, res) => {
    const { sessionId, name } = req.params;
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    const relPath = run.artifacts[name];
    if (!relPath) {
        res.status(404).json({ error: "artifact not found" });
        return;
    }
    const root = path_1.default.resolve(__dirname, "../../..");
    const fullPath = path_1.default.join(root, relPath);
    // Security: ensure path is within session dir
    const dir = sessionDir(sessionId);
    if (!fullPath.startsWith(dir)) {
        res.status(403).json({ error: "invalid artifact path" });
        return;
    }
    if (!fs_1.default.existsSync(fullPath)) {
        res.status(404).json({ error: "artifact file not found" });
        return;
    }
    const content = fs_1.default.readFileSync(fullPath, "utf-8");
    res.json({ name, content });
});
router.get("/:sessionId/:name/meta", (req, res) => {
    const { sessionId, name } = req.params;
    const run = store_1.store.getWorkflowRun(sessionId);
    if (!run) {
        res.status(404).json({ error: "session not found" });
        return;
    }
    if (!run.artifacts[name]) {
        res.status(404).json({ error: "artifact not found" });
        return;
    }
    const meta = run.artifactMeta[name] || {};
    res.json({ name, meta });
});
exports.default = router;

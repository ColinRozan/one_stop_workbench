"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLarkDoc = createLarkDoc;
exports.createLarkSlides = createLarkSlides;
exports.searchLarkDocs = searchLarkDocs;
exports.parseFeishuUrl = parseFeishuUrl;
exports.getLarkCliPath = getLarkCliPath;
const child_process_1 = require("child_process");
const LARK_CLI_PATH = process.env.LARK_CLI_PATH || "lark-cli";
function runLark(args, stdin) {
    return new Promise((resolve, reject) => {
        const proc = (0, child_process_1.spawn)(LARK_CLI_PATH, [...args, "--format", "json"], {
            env: process.env,
            shell: false,
        });
        let stdout = "";
        let stderr = "";
        proc.stdout?.on("data", (chunk) => {
            stdout += chunk.toString("utf-8");
        });
        proc.stderr?.on("data", (chunk) => {
            stderr += chunk.toString("utf-8");
        });
        proc.on("error", (err) => {
            reject(new Error(`Failed to spawn lark-cli: ${err.message}`));
        });
        proc.on("close", (code) => {
            if (code !== 0) {
                const detail = stderr.trim() || stdout.trim() || `exit code ${code}`;
                return reject(new Error(`lark-cli failed: ${detail}`));
            }
            try {
                const parsed = JSON.parse(stdout || "{}");
                if (parsed.ok === false) {
                    const msg = parsed.error?.message || parsed.error || "lark-cli returned ok=false";
                    return reject(new Error(msg));
                }
                resolve(parsed);
            }
            catch {
                reject(new Error(`lark-cli returned non-JSON: ${stdout.slice(0, 200)}`));
            }
        });
        if (stdin) {
            proc.stdin?.write(stdin, "utf-8", () => proc.stdin?.end());
        }
        else {
            proc.stdin?.end();
        }
    });
}
function unwrapData(res) {
    if (res == null)
        return null;
    if (res.data != null)
        return res.data;
    return res;
}
function pickDocumentResult(res) {
    const data = unwrapData(res);
    const doc = data?.document || data;
    const token = doc?.document_id ||
        doc?.token ||
        doc?.obj_token ||
        doc?.slide_id ||
        doc?.presentation_id ||
        doc?.sheet_token ||
        doc?.wiki_token;
    const url = doc?.url || doc?.link || doc?.mobile_url || doc?.alternate_url;
    const title = doc?.title;
    if (!token || !url) {
        throw new Error("Unable to extract document token/url from lark-cli response");
    }
    return { token, url, title };
}
async function createLarkDoc(title) {
    const content = `# ${title}\n`;
    const res = await runLark(["docs", "+create", "--title", title, "--doc-format", "markdown", "--content", "-"], content);
    return { ...pickDocumentResult(res), title };
}
async function createLarkSlides(title) {
    const slides = JSON.stringify([`<slide><title>${title}</title><p>新建演示文稿</p></slide>`]);
    const res = await runLark(["slides", "+create", "--title", title, "--slides", slides]);
    return { ...pickDocumentResult(res), title };
}
async function searchLarkDocs(query, pageSize = 15) {
    const res = await runLark([
        "docs",
        "+search",
        "--as",
        "user",
        "--query",
        query,
        "--page-size",
        String(pageSize),
    ]);
    const data = unwrapData(res);
    return data?.items || data?.docs || data?.list || [];
}
const FEISHU_URL_RE = /(?:feishu\.cn|larksuite\.com)\/(docx|docs|sheets|slides|wiki|base)\/([a-zA-Z0-9_-]+)/i;
function parseFeishuUrl(url) {
    const m = url.match(FEISHU_URL_RE);
    if (!m)
        return null;
    const rawType = m[1].toLowerCase();
    const token = m[2];
    const typeMap = {
        docx: "doc",
        docs: "doc",
        sheets: "sheets",
        slides: "slides",
        wiki: "wiki",
        base: "wiki",
    };
    const type = typeMap[rawType];
    if (!type)
        return null;
    return { type, token };
}
function getLarkCliPath() {
    return LARK_CLI_PATH;
}

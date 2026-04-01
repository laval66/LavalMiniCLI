import fs from "fs-extra";
import path from "path";
const IGNORED_DIRS = new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    ".next",
    ".cache",
    "coverage",
    ".nyc_output",
    "__pycache__",
    ".venv",
    "venv",
]);
const CODE_EXTENSIONS = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".json",
    ".md",
    ".yaml",
    ".yml",
    ".toml",
    ".py",
    ".go",
    ".rs",
    ".java",
    ".swift",
    ".kt",
    ".c",
    ".cpp",
    ".h",
    ".css",
    ".scss",
    ".html",
    ".vue",
    ".svelte",
    ".xml",
    ".sh",
    ".bash",
    ".env",
    ".env.example",
    ".gitignore",
    ".dockerignore",
    "Dockerfile",
    "Makefile",
]);
export async function indexCodebase(rootDir) {
    const files = [];
    await walkDir(rootDir, rootDir, files);
    return files;
}
async function walkDir(dir, rootDir, files) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.name.startsWith(".") && entry.name !== ".env.example") {
            if (IGNORED_DIRS.has(entry.name) || entry.isDirectory())
                continue;
        }
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (IGNORED_DIRS.has(entry.name))
                continue;
            await walkDir(fullPath, rootDir, files);
        }
        else if (entry.isFile()) {
            const ext = path.extname(entry.name);
            if (CODE_EXTENSIONS.has(ext) || CODE_EXTENSIONS.has(entry.name)) {
                const relativePath = path.relative(rootDir, fullPath);
                files.push(relativePath);
            }
        }
    }
}
//# sourceMappingURL=indexer.js.map
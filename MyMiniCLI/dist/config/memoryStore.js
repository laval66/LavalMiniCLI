import fs from "fs-extra";
import path from "path";
import os from "os";
const CONFIG_DIR = path.join(os.homedir(), ".laval-mini-cli");
const MEMORY_FILE = path.join(CONFIG_DIR, "memory.md");
const DEFAULT_MEMORY = `# laval-mini-cli Memory

This file is automatically injected into every session as background context.
Add user preferences, project facts, or any notes you want the AI to always remember.

## Preferences

<!-- Example: I prefer TypeScript with strict mode. Always use async/await over .then(). -->

## Facts & Notes

<!-- Example: My main project uses React 18 + Vite + Tailwind CSS. -->
`;
export async function readMemory() {
    await fs.ensureDir(CONFIG_DIR);
    try {
        return await fs.readFile(MEMORY_FILE, "utf-8");
    }
    catch {
        return "";
    }
}
export async function writeMemory(content) {
    await fs.ensureDir(CONFIG_DIR);
    await fs.writeFile(MEMORY_FILE, content, "utf-8");
}
export async function appendMemory(note) {
    await fs.ensureDir(CONFIG_DIR);
    const existing = await readMemory();
    const timestamp = new Date().toISOString().slice(0, 10);
    const entry = `\n- [${timestamp}] ${note.trim()}`;
    if (!existing) {
        await fs.writeFile(MEMORY_FILE, DEFAULT_MEMORY + entry + "\n", "utf-8");
        return;
    }
    if (existing.includes("## Facts & Notes")) {
        const parts = existing.split("## Facts & Notes");
        const updated = parts[0] + "## Facts & Notes" + parts[1].trimEnd() + entry + "\n";
        await fs.writeFile(MEMORY_FILE, updated, "utf-8");
    }
    else {
        await fs.writeFile(MEMORY_FILE, existing.trimEnd() + entry + "\n", "utf-8");
    }
}
export async function clearMemory() {
    await fs.writeFile(MEMORY_FILE, DEFAULT_MEMORY, "utf-8");
}
export function getMemoryFilePath() {
    return MEMORY_FILE;
}
export async function getMemoryForPrompt() {
    const content = await readMemory();
    if (!content.trim())
        return "";
    const stripped = content
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    const meaningfulLines = stripped.split("\n").filter((l) => l.trim() && l.trim() !== "#");
    if (meaningfulLines.length <= 2)
        return "";
    return stripped;
}
//# sourceMappingURL=memoryStore.js.map
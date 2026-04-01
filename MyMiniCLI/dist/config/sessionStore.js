import fs from "fs-extra";
import path from "path";
import os from "os";
const SESSIONS_DIR = path.join(os.homedir(), ".laval-mini-cli", "sessions");
function sessionFilePath(id) {
    return path.join(SESSIONS_DIR, `${id}.json`);
}
function generateId() {
    const now = new Date();
    const ts = now.toISOString().replace(/[-:T]/g, "").slice(0, 14);
    const rand = Math.random().toString(36).slice(2, 6);
    return `${ts}-${rand}`;
}
function deriveTitle(messages) {
    const firstUser = messages.find((m) => m.role === "user");
    if (!firstUser)
        return "Untitled session";
    const text = firstUser.content.trim().replace(/\n/g, " ");
    return text.length > 60 ? text.slice(0, 57) + "..." : text;
}
export async function createSession(model, provider, messages) {
    await fs.ensureDir(SESSIONS_DIR);
    const now = new Date().toISOString();
    const session = {
        id: generateId(),
        title: deriveTitle(messages),
        model,
        provider,
        createdAt: now,
        updatedAt: now,
        turnCount: 0,
        messages,
    };
    await fs.writeJson(sessionFilePath(session.id), session, { spaces: 2 });
    return session;
}
export async function updateSession(session) {
    session.updatedAt = new Date().toISOString();
    session.title = deriveTitle(session.messages);
    await fs.writeJson(sessionFilePath(session.id), session, { spaces: 2 });
}
export async function loadSession(id) {
    try {
        return await fs.readJson(sessionFilePath(id));
    }
    catch {
        return null;
    }
}
export async function listSessions() {
    await fs.ensureDir(SESSIONS_DIR);
    const files = await fs.readdir(SESSIONS_DIR);
    const sessions = [];
    for (const file of files) {
        if (!file.endsWith(".json"))
            continue;
        try {
            const raw = await fs.readJson(path.join(SESSIONS_DIR, file));
            sessions.push({
                id: raw.id,
                title: raw.title,
                model: raw.model,
                provider: raw.provider,
                createdAt: raw.createdAt,
                updatedAt: raw.updatedAt,
                turnCount: raw.turnCount,
            });
        }
        catch {
            continue;
        }
    }
    return sessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}
export async function deleteSession(id) {
    try {
        await fs.remove(sessionFilePath(id));
        return true;
    }
    catch {
        return false;
    }
}
export function getSessionsDir() {
    return SESSIONS_DIR;
}
//# sourceMappingURL=sessionStore.js.map
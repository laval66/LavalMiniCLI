import fs from "fs-extra";
import path from "path";
import os from "os";
const CONFIG_DIR = path.join(os.homedir(), ".laval-mini-cli");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");
export async function readConfig() {
    try {
        const raw = await fs.readJson(CONFIG_FILE);
        return raw;
    }
    catch {
        return {};
    }
}
export async function writeConfig(config) {
    await fs.ensureDir(CONFIG_DIR);
    await fs.writeJson(CONFIG_FILE, config, { spaces: 2 });
}
export async function updateConfig(patch) {
    const current = await readConfig();
    const updated = { ...current, ...patch };
    await writeConfig(updated);
    return updated;
}
export async function clearConfig() {
    await writeConfig({});
}
export function getConfigPath() {
    return CONFIG_FILE;
}
//# sourceMappingURL=store.js.map
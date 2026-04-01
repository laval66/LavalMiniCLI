import fs from "fs-extra";
import path from "path";
import * as readline from "readline";
async function askConfirmation(question) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.toLowerCase().trim() === "y" || answer.toLowerCase().trim() === "yes");
        });
    });
}
export async function writeFileTool(params) {
    try {
        const filePath = path.resolve(process.cwd(), params.path);
        const exists = await fs.pathExists(filePath);
        if (exists) {
            const confirmed = await askConfirmation(`\n⚠️  File "${params.path}" already exists. Overwrite? (y/N): `);
            if (!confirmed) {
                return { success: false, error: "Write cancelled by user." };
            }
        }
        // Ensure parent directory exists
        await fs.ensureDir(path.dirname(filePath));
        await fs.writeFile(filePath, params.content, "utf-8");
        return { success: true, message: `File written: ${params.path}` };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, error: `Failed to write file: ${message}` };
    }
}
//# sourceMappingURL=writeFile.js.map
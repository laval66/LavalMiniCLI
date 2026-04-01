import fs from "fs-extra";
import path from "path";
export async function readFileTool(params) {
    try {
        const filePath = path.resolve(process.cwd(), params.path);
        const exists = await fs.pathExists(filePath);
        if (!exists) {
            return { success: false, error: `File not found: ${params.path}` };
        }
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
            return { success: false, error: `Path is a directory, not a file: ${params.path}` };
        }
        // Limit file size to 100KB to avoid huge files
        if (stat.size > 100 * 1024) {
            return {
                success: false,
                error: `File too large (${(stat.size / 1024).toFixed(1)}KB). Maximum is 100KB.`,
            };
        }
        const content = await fs.readFile(filePath, "utf-8");
        return { success: true, content };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, error: `Failed to read file: ${message}` };
    }
}
//# sourceMappingURL=readFile.js.map
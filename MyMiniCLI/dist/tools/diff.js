import { createPatch } from "diff";
export function createDiffTool(params) {
    try {
        if (params.original === params.modified) {
            return { success: true, diff: "No changes detected." };
        }
        const patch = createPatch(params.path, params.original, params.modified, "original", "modified");
        return { success: true, diff: patch };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, error: `Failed to create diff: ${message}` };
    }
}
//# sourceMappingURL=diff.js.map
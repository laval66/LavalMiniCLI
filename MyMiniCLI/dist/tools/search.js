import { indexCodebase } from "../codebase/indexer.js";
import { searchCodebase } from "../codebase/search.js";
export async function searchCodeTool(params) {
    try {
        const files = await indexCodebase(process.cwd());
        const results = await searchCodebase(files, params.query);
        // Return top 5 results
        const top5 = results.slice(0, 5);
        return {
            success: true,
            results: top5.map((r) => ({
                file: r.file,
                matches: r.matches,
                lines: r.lines.slice(0, 10), // Show max 10 matching lines per file
            })),
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, error: `Search failed: ${message}` };
    }
}
//# sourceMappingURL=search.js.map
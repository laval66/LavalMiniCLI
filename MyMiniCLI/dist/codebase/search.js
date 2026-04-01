import fs from "fs-extra";
import path from "path";
export async function searchCodebase(files, query) {
    const results = [];
    const queryLower = query.toLowerCase();
    const keywords = queryLower.split(/\s+/).filter((k) => k.length > 0);
    for (const file of files) {
        try {
            const fullPath = path.resolve(process.cwd(), file);
            const stat = await fs.stat(fullPath);
            if (stat.size > 100 * 1024)
                continue;
            const content = await fs.readFile(fullPath, "utf-8");
            const lines = content.split("\n");
            const matchingLines = [];
            let matchCount = 0;
            for (let i = 0; i < lines.length; i++) {
                const lineLower = lines[i].toLowerCase();
                const hasMatch = keywords.some((kw) => lineLower.includes(kw));
                if (hasMatch) {
                    matchCount++;
                    matchingLines.push(`L${i + 1}: ${lines[i].trimEnd()}`);
                }
            }
            if (matchCount > 0) {
                results.push({
                    file,
                    matches: matchCount,
                    lines: matchingLines,
                });
            }
        }
        catch {
            // Skip files that can't be read
        }
    }
    results.sort((a, b) => b.matches - a.matches);
    return results;
}
//# sourceMappingURL=search.js.map
export { readFileTool } from "./readFile.js";
export { writeFileTool } from "./writeFile.js";
export { searchCodeTool } from "./search.js";
export { createDiffTool } from "./diff.js";
export { runCommandTool } from "./runCommand.js";
export function parseToolCall(line) {
    const match = line.match(/^TOOL:\s*(\w+)\s+(\{.*\})$/s);
    if (!match)
        return null;
    try {
        const tool = match[1];
        const params = JSON.parse(match[2]);
        return { tool, params };
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=index.js.map
export { readFileTool } from "./readFile.js";
export type { ReadFileParams, ReadFileResult } from "./readFile.js";
export { writeFileTool } from "./writeFile.js";
export type { WriteFileParams, WriteFileResult } from "./writeFile.js";
export { searchCodeTool } from "./search.js";
export type { SearchCodeParams, SearchCodeResult } from "./search.js";
export { createDiffTool } from "./diff.js";
export type { CreateDiffParams, CreateDiffResult } from "./diff.js";
export { runCommandTool } from "./runCommand.js";
export type { RunCommandParams, RunCommandResult } from "./runCommand.js";
export type ToolName = "read_file" | "write_file" | "search_code" | "create_diff" | "run_command";
export interface ToolCall {
    tool: ToolName;
    params: Record<string, unknown>;
}
export declare function parseToolCall(line: string): ToolCall | null;
//# sourceMappingURL=index.d.ts.map
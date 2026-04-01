import * as readline from "readline";
import { parseToolCall, readFileTool, writeFileTool, searchCodeTool, createDiffTool, runCommandTool, } from "../tools/index.js";
async function confirmCommand(command) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) => {
        process.stdout.write(`\n⚠️  Agent wants to run:\n   \x1b[33m${command}\x1b[0m\n\n   Allow? [y/N] `);
        rl.once("line", (answer) => {
            rl.close();
            resolve(answer.trim().toLowerCase() === "y");
        });
    });
}
export async function executeToolCall(responseText) {
    const lines = responseText.split("\n");
    for (const line of lines) {
        const toolCall = parseToolCall(line.trim());
        if (!toolCall)
            continue;
        console.log(`\n🔧 Executing tool: ${toolCall.tool}`);
        console.log(`   Params: ${JSON.stringify(toolCall.params)}`);
        let result;
        switch (toolCall.tool) {
            case "read_file": {
                const params = toolCall.params;
                const res = await readFileTool(params);
                result = res.success
                    ? `File content of ${params.path}:\n${res.content}`
                    : `Error: ${res.error}`;
                break;
            }
            case "write_file": {
                const res = await writeFileTool(toolCall.params);
                result = res.success
                    ? `${res.message}`
                    : `Error: ${res.error}`;
                break;
            }
            case "search_code": {
                const res = await searchCodeTool(toolCall.params);
                if (res.success && res.results) {
                    if (res.results.length === 0) {
                        result = "No matching files found.";
                    }
                    else {
                        result = res.results
                            .map((r) => `📄 ${r.file} (${r.matches} matches)\n${r.lines.join("\n")}`)
                            .join("\n\n");
                    }
                }
                else {
                    result = `Error: ${res.error}`;
                }
                break;
            }
            case "create_diff": {
                const params = toolCall.params;
                const res = createDiffTool(params);
                result = res.success
                    ? `Diff for ${params.path}:\n${res.diff}`
                    : `Error: ${res.error}`;
                break;
            }
            case "run_command": {
                const params = toolCall.params;
                const allowed = await confirmCommand(params.command);
                if (!allowed) {
                    result = "Command execution denied by user.";
                    break;
                }
                const res = await runCommandTool(params);
                const parts = [];
                if (res.stdout)
                    parts.push(`stdout:\n${res.stdout}`);
                if (res.stderr)
                    parts.push(`stderr:\n${res.stderr}`);
                parts.push(`exit code: ${res.exitCode}`);
                if (res.error)
                    parts.push(`error: ${res.error}`);
                result = parts.join("\n\n");
                break;
            }
            default:
                result = `Unknown tool: ${toolCall.tool}`;
        }
        console.log(`   Result: ${result.slice(0, 200)}${result.length > 200 ? "..." : ""}`);
        return { toolName: toolCall.tool, result };
    }
    return null;
}
//# sourceMappingURL=executor.js.map
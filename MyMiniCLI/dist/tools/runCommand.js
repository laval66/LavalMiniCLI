import { spawn } from "child_process";
export async function runCommandTool(params) {
    const { command, cwd = process.cwd(), timeout = 30000 } = params;
    return new Promise((resolve) => {
        let stdout = "";
        let stderr = "";
        let timedOut = false;
        const child = spawn("bash", ["-c", command], {
            cwd,
            env: process.env,
            stdio: ["ignore", "pipe", "pipe"],
        });
        const timer = setTimeout(() => {
            timedOut = true;
            child.kill("SIGTERM");
        }, timeout);
        child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
        child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
        child.on("close", (code) => {
            clearTimeout(timer);
            if (timedOut) {
                resolve({
                    success: false,
                    stdout,
                    stderr,
                    exitCode: -1,
                    error: `Command timed out after ${timeout / 1000}s`,
                });
                return;
            }
            const exitCode = code ?? 0;
            resolve({
                success: exitCode === 0,
                stdout: stdout.trim(),
                stderr: stderr.trim(),
                exitCode,
            });
        });
        child.on("error", (err) => {
            clearTimeout(timer);
            resolve({
                success: false,
                stdout,
                stderr,
                exitCode: -1,
                error: err.message,
            });
        });
    });
}
//# sourceMappingURL=runCommand.js.map
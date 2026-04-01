export interface RunCommandParams {
    command: string;
    cwd?: string;
    timeout?: number;
}
export interface RunCommandResult {
    success: boolean;
    stdout: string;
    stderr: string;
    exitCode: number;
    error?: string;
}
export declare function runCommandTool(params: RunCommandParams): Promise<RunCommandResult>;
//# sourceMappingURL=runCommand.d.ts.map
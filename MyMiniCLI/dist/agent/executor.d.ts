export interface ExecutionResult {
    toolName: string;
    result: string;
}
export declare function executeToolCall(responseText: string): Promise<ExecutionResult | null>;
//# sourceMappingURL=executor.d.ts.map
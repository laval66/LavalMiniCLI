export interface CreateDiffParams {
    path: string;
    original: string;
    modified: string;
}
export interface CreateDiffResult {
    success: boolean;
    diff?: string;
    error?: string;
}
export declare function createDiffTool(params: CreateDiffParams): CreateDiffResult;
//# sourceMappingURL=diff.d.ts.map
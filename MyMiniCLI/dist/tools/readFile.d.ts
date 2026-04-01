export interface ReadFileParams {
    path: string;
}
export interface ReadFileResult {
    success: boolean;
    content?: string;
    error?: string;
}
export declare function readFileTool(params: ReadFileParams): Promise<ReadFileResult>;
//# sourceMappingURL=readFile.d.ts.map
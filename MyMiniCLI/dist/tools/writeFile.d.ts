export interface WriteFileParams {
    path: string;
    content: string;
}
export interface WriteFileResult {
    success: boolean;
    message?: string;
    error?: string;
}
export declare function writeFileTool(params: WriteFileParams): Promise<WriteFileResult>;
//# sourceMappingURL=writeFile.d.ts.map
export interface SearchCodeParams {
    query: string;
}
export interface SearchCodeResult {
    success: boolean;
    results?: Array<{
        file: string;
        matches: number;
        lines: string[];
    }>;
    error?: string;
}
export declare function searchCodeTool(params: SearchCodeParams): Promise<SearchCodeResult>;
//# sourceMappingURL=search.d.ts.map
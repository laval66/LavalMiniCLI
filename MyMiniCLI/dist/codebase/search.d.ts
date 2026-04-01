export interface SearchResult {
    file: string;
    matches: number;
    lines: string[];
}
export declare function searchCodebase(files: string[], query: string): Promise<SearchResult[]>;
//# sourceMappingURL=search.d.ts.map
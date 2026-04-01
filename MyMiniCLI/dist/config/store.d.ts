import type { LLMProvider } from "../llm/client.js";
export interface CliConfig {
    provider?: LLMProvider;
    model?: string;
}
export declare function readConfig(): Promise<CliConfig>;
export declare function writeConfig(config: CliConfig): Promise<void>;
export declare function updateConfig(patch: Partial<CliConfig>): Promise<CliConfig>;
export declare function clearConfig(): Promise<void>;
export declare function getConfigPath(): string;
//# sourceMappingURL=store.d.ts.map
export type LLMProvider = "anthropic" | "openai" | "ollama";
export interface LLMMessage {
    role: "system" | "user" | "assistant";
    content: string;
}
export interface LLMClientOptions {
    provider?: LLMProvider;
    model?: string;
    apiKey?: string;
    baseUrl?: string;
    maxTokens?: number;
    temperature?: number;
}
export interface OllamaModelInfo {
    name: string;
    size: number;
    parameterSize: string;
    family: string;
    quantization: string;
    modifiedAt: string;
}
export declare class LLMClient {
    private provider;
    private model;
    private apiKey;
    private baseUrl;
    private maxTokens;
    private temperature;
    constructor(options?: LLMClientOptions, configDefaults?: Partial<LLMClientOptions>);
    private getDefaultModel;
    private getApiKey;
    private getBaseUrl;
    static checkDeviceKey(): Promise<{
        exists: boolean;
        publicKey: string;
    }>;
    static isSignedIn(): Promise<boolean>;
    getInfo(): {
        provider: LLMProvider;
        model: string;
        baseUrl: string;
        hasApiKey: boolean;
    };
    listLocalModels(): Promise<OllamaModelInfo[]>;
    listCloudModels(): Promise<OllamaModelInfo[]>;
    isModelLocal(): Promise<boolean>;
    isModelInCloud(): Promise<boolean>;
    pullModel(onProgress?: (status: string, percent: number) => void): Promise<{
        ok: boolean;
        message: string;
    }>;
    ping(): Promise<{
        ok: boolean;
        message: string;
    }>;
    pingCloud(): Promise<{
        ok: boolean;
        message: string;
    }>;
    chat(messages: LLMMessage[]): Promise<string>;
    private chatAnthropic;
    private chatOpenAI;
    private chatOllama;
}
//# sourceMappingURL=client.d.ts.map
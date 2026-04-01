import { LLMClient, LLMMessage } from "../llm/client.js";
export declare function ensureModelReady(llm: LLMClient): Promise<void>;
export declare function agentIterate(llm: LLMClient, messages: LLMMessage[], maxIterations?: number): Promise<{
    done: boolean;
    summary?: string;
}>;
export declare function agentLoop(llm: LLMClient, task: string): Promise<void>;
//# sourceMappingURL=loop.d.ts.map
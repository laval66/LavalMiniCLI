import { LLMClient } from "../llm/client.js";
export interface PlanStep {
    action: string;
    reasoning: string;
}
export declare function planTask(llm: LLMClient, task: string): Promise<string>;
//# sourceMappingURL=planner.d.ts.map
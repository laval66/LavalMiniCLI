import { SYSTEM_PROMPT } from "../prompt/system.js";
export async function planTask(llm, task) {
    const messages = [
        { role: "system", content: SYSTEM_PROMPT },
        {
            role: "user",
            content: `Task: ${task}\n\nAnalyze this task and decide what tools to use. Start by explaining your plan, then execute the first step using a TOOL call.`,
        },
    ];
    const response = await llm.chat(messages);
    return response;
}
//# sourceMappingURL=planner.js.map
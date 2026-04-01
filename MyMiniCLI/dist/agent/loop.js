import { SYSTEM_PROMPT } from "../prompt/system.js";
import { getMemoryForPrompt } from "../config/memoryStore.js";
import { executeToolCall } from "./executor.js";
import { reviewResponse } from "./reviewer.js";
const MAX_ITERATIONS = 10;
export async function ensureModelReady(llm) {
    const precheck = await llm.ping();
    if (!precheck.ok) {
        const inCloud = await llm.isModelInCloud();
        if (inCloud) {
            const modelName = llm.getInfo().model;
            console.log(`\n📥 Model "${modelName}" not local — pulling from Ollama Cloud...`);
            const pull = await llm.pullModel((status, pct) => {
                const bar = pct > 0 ? ` ${pct}%` : "";
                process.stdout.write(`\r   ${status}${bar}                    `);
            });
            console.log();
            if (!pull.ok) {
                console.error(`\n❌ Pull failed: ${pull.message}\n`);
                process.exit(1);
            }
            console.log(`   ✅ ${pull.message}\n`);
        }
        else {
            console.error(`\n❌ ${precheck.message}\n`);
            process.exit(1);
        }
    }
}
export async function agentIterate(llm, messages, maxIterations = MAX_ITERATIONS) {
    for (let i = 0; i < maxIterations; i++) {
        const response = await llm.chat(messages);
        console.log(`\n💭 Agent:\n${response}\n`);
        const review = reviewResponse(response);
        messages.push({ role: "assistant", content: response });
        if (review.isDone) {
            return { done: true, summary: review.summary };
        }
        const execution = await executeToolCall(response);
        if (execution) {
            messages.push({
                role: "user",
                content: `Tool "${execution.toolName}" returned:\n${execution.result}`,
            });
        }
        else {
            messages.push({
                role: "user",
                content: "No tool was called. Please either call a tool using the format TOOL: tool_name {params}, or finish with DONE: <summary>.",
            });
        }
    }
    return { done: false };
}
export async function agentLoop(llm, task) {
    const memoryContent = await getMemoryForPrompt();
    const systemContent = memoryContent
        ? `${SYSTEM_PROMPT}\n\n## User Memory\n\n${memoryContent}`
        : SYSTEM_PROMPT;
    const messages = [
        { role: "system", content: systemContent },
        {
            role: "user",
            content: `Task: ${task}\n\nAnalyze this task and decide what tools to use. Start by explaining your plan, then execute the first step.`,
        },
    ];
    console.log(`\n🤖 Agent starting task: "${task}"\n`);
    console.log("─".repeat(60));
    await ensureModelReady(llm);
    const result = await agentIterate(llm, messages);
    console.log("─".repeat(60));
    if (result.done) {
        console.log(`\n✅ Task completed: ${result.summary}\n`);
    }
    else {
        console.log(`\n⚠️  Agent reached maximum iterations (${MAX_ITERATIONS}). Task may be incomplete.\n`);
    }
}
//# sourceMappingURL=loop.js.map
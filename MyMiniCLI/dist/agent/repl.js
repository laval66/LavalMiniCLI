import * as readline from "readline";
import { SYSTEM_PROMPT } from "../prompt/system.js";
import { getMemoryForPrompt } from "../config/memoryStore.js";
import { agentIterate, ensureModelReady } from "./loop.js";
import { createSession, updateSession, loadSession, } from "../config/sessionStore.js";
const CHAT_SYSTEM_PROMPT = SYSTEM_PROMPT +
    `
## Session Mode

You are in an ongoing interactive session. The user may send multiple requests in sequence.
- Maintain context from previous messages in the conversation.
- When a task is complete, output DONE: <summary> as usual, but the session continues.
- The user can then send a new request or ask follow-up questions.
- To exit the session, the user types /exit or /quit.
`;
const COMMANDS = {
    "/exit": "End the session",
    "/quit": "End the session",
    "/clear": "Clear conversation history (keeps system prompt)",
    "/history": "Show message count in current session",
    "/id": "Show current session ID",
    "/model": "Show current model",
    "/help": "Show available commands",
};
function printWelcome(modelName, provider, sessionId, isResume) {
    console.log("\n" + "═".repeat(60));
    console.log("  🤖  laval-mini-cli  —  Interactive Chat Session");
    console.log("═".repeat(60));
    console.log(`  Model   : ${modelName}  (${provider})`);
    console.log(`  Context : ${process.cwd()}`);
    console.log(`  Session : ${sessionId}${isResume ? "  (resumed)" : "  (new)"}`);
    console.log("─".repeat(60));
    console.log("  Type your task or question. Use /help for commands.");
    console.log("═".repeat(60) + "\n");
}
function printHelp() {
    console.log("\n📖 Available commands:");
    for (const [cmd, desc] of Object.entries(COMMANDS)) {
        console.log(`   ${cmd.padEnd(12)} ${desc}`);
    }
    console.log();
}
function formatRelativeTime(isoString) {
    const diff = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0)
        return `${days}d ago`;
    if (hours > 0)
        return `${hours}h ago`;
    if (mins > 0)
        return `${mins}m ago`;
    return "just now";
}
export async function startReplSession(llm, resumeId) {
    await ensureModelReady(llm);
    const info = llm.getInfo();
    let session;
    let isResume = false;
    if (resumeId) {
        const existing = await loadSession(resumeId);
        if (!existing) {
            console.error(`\n❌ Session "${resumeId}" not found.\n`);
            process.exit(1);
        }
        session = existing;
        isResume = true;
        console.log(`\n📂 Resuming session from ${formatRelativeTime(session.updatedAt)} (${session.turnCount} previous turns)`);
        console.log(`   "${session.title}"\n`);
    }
    else {
        const memoryContent = await getMemoryForPrompt();
        const systemContent = memoryContent
            ? `${CHAT_SYSTEM_PROMPT}\n\n## User Memory\n\n${memoryContent}`
            : CHAT_SYSTEM_PROMPT;
        const initialMessages = [
            { role: "system", content: systemContent },
        ];
        session = await createSession(info.model, info.provider, initialMessages);
    }
    printWelcome(info.model, info.provider, session.id, isResume);
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: true,
        prompt: "\n> ",
    });
    rl.prompt();
    const exitSession = async (fromSignal = false) => {
        await updateSession(session);
        const turns = session.turnCount;
        if (fromSignal)
            console.log();
        console.log(`\n👋 Session saved. (${turns} turn${turns !== 1 ? "s" : ""})`);
        console.log(`   Resume later: laval-mini-cli chat --resume ${session.id}\n`);
        process.exit(0);
    };
    rl.on("line", async (line) => {
        const input = line.trim();
        if (!input) {
            rl.prompt();
            return;
        }
        if (input === "/exit" || input === "/quit") {
            rl.close();
            await exitSession();
            return;
        }
        if (input === "/help") {
            printHelp();
            rl.prompt();
            return;
        }
        if (input === "/clear") {
            session.messages = [{ role: "system", content: CHAT_SYSTEM_PROMPT }];
            session.turnCount = 0;
            await updateSession(session);
            console.log("\n🗑️  Conversation history cleared.\n");
            rl.prompt();
            return;
        }
        if (input === "/history") {
            const userMsgs = session.messages.filter((m) => m.role === "user").length;
            const assistantMsgs = session.messages.filter((m) => m.role === "assistant").length;
            console.log(`\n📊 ${userMsgs} user / ${assistantMsgs} assistant messages — ${session.turnCount} turns\n`);
            rl.prompt();
            return;
        }
        if (input === "/id") {
            console.log(`\n🔖 Session ID: ${session.id}\n`);
            rl.prompt();
            return;
        }
        if (input === "/model") {
            console.log(`\n🤖 ${info.provider} / ${info.model}\n`);
            rl.prompt();
            return;
        }
        if (input.startsWith("/")) {
            console.log(`\n❓ Unknown command: ${input}. Type /help to see available commands.\n`);
            rl.prompt();
            return;
        }
        rl.pause();
        console.log(`\n${"─".repeat(60)}`);
        session.messages.push({ role: "user", content: input });
        const result = await agentIterate(llm, session.messages);
        session.turnCount++;
        await updateSession(session);
        console.log("─".repeat(60));
        if (result.done) {
            console.log(`✅ ${result.summary}`);
        }
        else {
            console.log(`⚠️  Agent reached max iterations for this turn.`);
        }
        rl.resume();
        rl.prompt();
    });
    rl.on("close", async () => {
        await updateSession(session);
    });
    process.on("SIGINT", async () => {
        rl.close();
        await exitSession(true);
    });
}
//# sourceMappingURL=repl.js.map
#!/usr/bin/env node
import { Command } from "commander";
import dotenv from "dotenv";
import { execSync } from "child_process";
import { LLMClient } from "./llm/client.js";
import { agentLoop } from "./agent/loop.js";
import { startReplSession } from "./agent/repl.js";
import { listSessions, loadSession, deleteSession, getSessionsDir, } from "./config/sessionStore.js";
import { readConfig, updateConfig, clearConfig, getConfigPath, } from "./config/store.js";
import { readMemory, appendMemory, clearMemory, getMemoryFilePath, } from "./config/memoryStore.js";
dotenv.config();
function formatSize(bytes) {
    if (bytes === 0)
        return "cloud";
    const gb = bytes / (1024 ** 3);
    if (gb >= 1)
        return `${gb.toFixed(1)}GB`;
    const mb = bytes / (1024 ** 2);
    return `${mb.toFixed(0)}MB`;
}
function printModelTable(models) {
    if (models.length === 0) {
        console.log(`   (none)\n`);
        return;
    }
    const nameWidth = Math.max(30, ...models.map((m) => m.name.length + 2));
    console.log(`   ${"Model".padEnd(nameWidth)}${"Size".padEnd(12)}${"Params".padEnd(12)}Family`);
    console.log(`   ${"─".repeat(nameWidth + 36)}`);
    for (const m of models) {
        console.log(`   ${m.name.padEnd(nameWidth)}${formatSize(m.size).padEnd(12)}${(m.parameterSize || "-").padEnd(12)}${m.family || "-"}`);
    }
    console.log();
}
function resolveProvider(flagValue, config) {
    if (flagValue)
        return flagValue;
    if (config.provider)
        return config.provider;
    return undefined;
}
function resolveModel(flagValue, config) {
    if (flagValue)
        return flagValue;
    if (config.model)
        return config.model;
    return undefined;
}
const program = new Command();
program
    .name("laval-mini-cli")
    .description("AI Coding CLI - natural language driven code agent")
    .version("1.0.0")
    .enablePositionalOptions()
    .passThroughOptions();
program
    .command("use")
    .description("Set the default model (and optionally provider)")
    .argument("[model]", "Model name to use as default (e.g. gemma3:4b, gpt-4o)")
    .option("-p, --provider <provider>", "Explicitly set provider (anthropic, openai, ollama)")
    .option("--reset", "Clear saved config and restore defaults")
    .action(async (model, options) => {
    if (options.reset) {
        await clearConfig();
        console.log("\n✅ Config cleared — defaults restored.\n");
        return;
    }
    if (!model && !options.provider) {
        console.log("\n⚠️  Specify a model name, e.g.:\n");
        console.log("   laval-mini-cli use gemma3:4b");
        console.log("   laval-mini-cli use -p anthropic claude-3-5-sonnet-20241022\n");
        return;
    }
    const patch = {};
    if (model)
        patch.model = model;
    if (options.provider) {
        patch.provider = options.provider;
    }
    else if (model && !options.provider) {
        patch.provider = inferProvider(model);
    }
    const updated = await updateConfig(patch);
    console.log(`\n✅ Default updated:`);
    if (updated.provider)
        console.log(`   Provider: ${updated.provider}`);
    if (updated.model)
        console.log(`   Model:    ${updated.model}`);
    console.log(`\n   Config saved to: ${getConfigPath()}\n`);
});
program
    .command("current")
    .description("Show the currently active model and where it comes from")
    .action(async () => {
    const config = await readConfig();
    const effectiveProvider = config.provider ?? process.env.LLM_PROVIDER ?? "anthropic";
    const effectiveModel = config.model ?? process.env.LLM_MODEL ?? defaultModelForProvider(effectiveProvider);
    console.log("\n🎯 Active Configuration:\n");
    console.log(`   Provider : ${effectiveProvider}  ${sourceLabel("provider", config)}`);
    console.log(`   Model    : ${effectiveModel}  ${sourceLabel("model", config)}`);
    console.log(`\n   Config file: ${getConfigPath()}`);
    console.log(config.provider || config.model
        ? "   (has saved defaults)\n"
        : "   (no saved defaults — run: laval-mini-cli use <model>)\n");
});
program
    .command("info")
    .description("Show current LLM configuration and test connectivity")
    .option("-p, --provider <provider>", "LLM provider (anthropic, openai, ollama)")
    .option("-m, --model <model>", "LLM model name")
    .action(async (options) => {
    const config = await readConfig();
    const llm = new LLMClient({
        provider: resolveProvider(options.provider, config),
        model: resolveModel(options.model, config),
    }, config);
    const info = llm.getInfo();
    console.log("\n📋 Current Configuration:");
    console.log(`   Provider:       ${info.provider}`);
    console.log(`   Model:          ${info.model}`);
    console.log(`   Base URL:       ${info.baseUrl}`);
    if (info.provider === "ollama") {
        const deviceKey = await LLMClient.checkDeviceKey();
        const signedIn = await LLMClient.isSignedIn();
        console.log(`   Device Key:     ${deviceKey.exists ? "✅ found" : "❌ not found"}`);
        console.log(`   Signed In:      ${signedIn ? "✅ yes (cloud models available)" : "❌ no — run: ollama signin"}`);
    }
    else {
        console.log(`   API Key:        ${info.hasApiKey ? "✅ configured" : "❌ not set"}`);
    }
    console.log("\n🔍 Testing connectivity...");
    const ping = await llm.ping();
    if (ping.ok) {
        console.log(`   ✅ ${ping.message}`);
    }
    else {
        console.log(`   ❌ ${ping.message}`);
    }
    if (info.provider === "ollama") {
        console.log("\n☁️  Testing Ollama Cloud...");
        const cloudPing = await llm.pingCloud();
        if (cloudPing.ok) {
            console.log(`   ✅ ${cloudPing.message}`);
        }
        else {
            console.log(`   ❌ ${cloudPing.message}`);
        }
        console.log("\n📦 Local models:");
        const localModels = await llm.listLocalModels();
        printModelTable(localModels);
    }
    console.log();
});
program
    .command("models")
    .description("List available Ollama models (local + cloud)")
    .option("--local", "Show only local models")
    .option("--cloud", "Show only cloud models")
    .action(async (options) => {
    const llm = new LLMClient({ provider: "ollama" });
    const showAll = !options.local && !options.cloud;
    if (showAll || options.local) {
        console.log("\n📦 Local Ollama Models:");
        const localModels = await llm.listLocalModels();
        if (localModels.length === 0) {
            console.log("   (none found — is Ollama running?)\n");
        }
        else {
            printModelTable(localModels);
        }
    }
    if (showAll || options.cloud) {
        console.log("☁️  Ollama Cloud Models:");
        const cloudModels = await llm.listCloudModels();
        if (cloudModels.length === 0) {
            console.log("   (unable to fetch — check network connection)\n");
        }
        else {
            printModelTable(cloudModels);
            console.log(`   💡 Set as default:  laval-mini-cli use <model_name>`);
            console.log(`   💡 One-time use:    laval-mini-cli -p ollama -m <model_name> "<task>"\n`);
        }
    }
});
program
    .command("chat")
    .description("Start an interactive chat session with persistent context")
    .option("-p, --provider <provider>", "LLM provider (anthropic, openai, ollama)")
    .option("-m, --model <model>", "LLM model name")
    .option("--resume <id>", "Resume a previous session by ID")
    .action(async (options) => {
    const config = await readConfig();
    const llm = new LLMClient({
        provider: resolveProvider(options.provider, config),
        model: resolveModel(options.model, config),
    }, config);
    await startReplSession(llm, options.resume);
});
program
    .command("sessions")
    .description("Manage chat session history")
    .option("--show <id>", "Show full conversation of a session")
    .option("--delete <id>", "Delete a session")
    .action(async (options) => {
    if (options.show) {
        const session = await loadSession(options.show);
        if (!session) {
            console.error(`\n❌ Session "${options.show}" not found.\n`);
            process.exit(1);
        }
        console.log(`\n📖 Session: ${session.id}`);
        console.log(`   Title   : ${session.title}`);
        console.log(`   Model   : ${session.model}  (${session.provider})`);
        console.log(`   Created : ${new Date(session.createdAt).toLocaleString()}`);
        console.log(`   Updated : ${new Date(session.updatedAt).toLocaleString()}`);
        console.log(`   Turns   : ${session.turnCount}`);
        console.log("\n" + "─".repeat(60));
        for (const msg of session.messages) {
            if (msg.role === "system")
                continue;
            const label = msg.role === "user" ? "👤 You" : "🤖 Agent";
            const content = msg.content.length > 500
                ? msg.content.slice(0, 497) + "..."
                : msg.content;
            console.log(`\n[${label}]\n${content}`);
        }
        console.log("\n" + "─".repeat(60) + "\n");
        return;
    }
    if (options.delete) {
        const ok = await deleteSession(options.delete);
        if (ok) {
            console.log(`\n🗑️  Session "${options.delete}" deleted.\n`);
        }
        else {
            console.error(`\n❌ Session "${options.delete}" not found.\n`);
            process.exit(1);
        }
        return;
    }
    const sessions = await listSessions();
    if (sessions.length === 0) {
        console.log(`\n📭 No sessions found.\n   Start one: laval-mini-cli chat\n`);
        return;
    }
    console.log(`\n📚 Chat Sessions (${sessions.length}):\n`);
    const idWidth = 18;
    const dateWidth = 12;
    const turnWidth = 7;
    console.log(`   ${"ID".padEnd(idWidth)}${"Updated".padEnd(dateWidth)}${"Turns".padEnd(turnWidth)}Title`);
    console.log(`   ${"─".repeat(idWidth + dateWidth + turnWidth + 40)}`);
    for (const s of sessions) {
        const updated = new Date(s.updatedAt).toLocaleDateString();
        const turns = String(s.turnCount).padEnd(turnWidth);
        const title = s.title.length > 45 ? s.title.slice(0, 42) + "..." : s.title;
        console.log(`   ${s.id.padEnd(idWidth)}${updated.padEnd(dateWidth)}${turns}${title}`);
    }
    console.log(`\n   ${"─".repeat(idWidth + dateWidth + turnWidth + 40)}`);
    console.log(`   Sessions stored at: ${getSessionsDir()}`);
    console.log(`   View:   laval-mini-cli sessions --show <id>`);
    console.log(`   Resume: laval-mini-cli chat --resume <id>`);
    console.log(`   Delete: laval-mini-cli sessions --delete <id>\n`);
});
program
    .command("run")
    .description("Run an AI coding task")
    .argument("<task>", "Natural language task description")
    .option("-p, --provider <provider>", "LLM provider (anthropic, openai, ollama)")
    .option("-m, --model <model>", "LLM model name")
    .option("--max-tokens <tokens>", "Max tokens for LLM response", "4096")
    .option("--temperature <temp>", "LLM temperature", "0.7")
    .action(async (task, options) => {
    try {
        const config = await readConfig();
        const llm = new LLMClient({
            provider: resolveProvider(options.provider, config),
            model: resolveModel(options.model, config),
            maxTokens: options.maxTokens ? parseInt(options.maxTokens, 10) : undefined,
            temperature: options.temperature ? parseFloat(options.temperature) : undefined,
        }, config);
        await agentLoop(llm, task);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`\n❌ Error: ${message}\n`);
        process.exit(1);
    }
});
program
    .command("memory")
    .description("View or edit the persistent memory injected into every session")
    .option("--add <note>", "Append a quick note to memory")
    .option("--edit", "Open memory file in $EDITOR (or nano/vi)")
    .option("--clear", "Reset memory to the default template")
    .action(async (options) => {
    const filePath = getMemoryFilePath();
    if (options.add) {
        await appendMemory(options.add);
        console.log(`\n✅ Note added to memory.\n   File: ${filePath}\n`);
        return;
    }
    if (options.clear) {
        await clearMemory();
        console.log(`\n🗑️  Memory cleared (reset to default template).\n   File: ${filePath}\n`);
        return;
    }
    if (options.edit) {
        const editor = process.env.EDITOR ?? process.env.VISUAL ?? "nano";
        console.log(`\n📝 Opening memory in ${editor}...\n   File: ${filePath}\n`);
        try {
            execSync(`${editor} "${filePath}"`, { stdio: "inherit" });
        }
        catch {
            console.error(`\n❌ Could not open editor "${editor}". Set $EDITOR env var.\n`);
            process.exit(1);
        }
        return;
    }
    const content = await readMemory();
    console.log(`\n🧠 Memory File: ${filePath}\n`);
    console.log("─".repeat(60));
    if (content.trim()) {
        console.log(content);
    }
    else {
        console.log("   (empty — file not yet created)\n");
    }
    console.log("─".repeat(60));
    console.log("\n   Commands:");
    console.log("   laval-mini-cli memory --add \"<note>\"   Add a quick note");
    console.log("   laval-mini-cli memory --edit            Open in $EDITOR");
    console.log("   laval-mini-cli memory --clear           Reset to template\n");
});
program
    .argument("[task]", "Natural language task description")
    .option("-p, --provider <provider>", "LLM provider (anthropic, openai, ollama)")
    .option("-m, --model <model>", "LLM model name")
    .option("--max-tokens <tokens>", "Max tokens for LLM response", "4096")
    .option("--temperature <temp>", "LLM temperature", "0.7")
    .action(async (task, options) => {
    if (!task) {
        program.help();
        return;
    }
    try {
        const config = await readConfig();
        const llm = new LLMClient({
            provider: resolveProvider(options.provider, config),
            model: resolveModel(options.model, config),
            maxTokens: options.maxTokens ? parseInt(options.maxTokens, 10) : undefined,
            temperature: options.temperature ? parseFloat(options.temperature) : undefined,
        }, config);
        await agentLoop(llm, task);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`\n❌ Error: ${message}\n`);
        process.exit(1);
    }
});
program.parse();
function inferProvider(model) {
    const m = model.toLowerCase();
    if (m.startsWith("claude") ||
        m.includes("anthropic"))
        return "anthropic";
    if (m.startsWith("gpt") ||
        m.startsWith("o1") ||
        m.startsWith("o3") ||
        m.startsWith("o4") ||
        m.includes("openai"))
        return "openai";
    return "ollama";
}
function defaultModelForProvider(provider) {
    switch (provider) {
        case "anthropic": return "claude-3-5-sonnet-20241022";
        case "openai": return "gpt-4o";
        case "ollama": return "llama3.1";
    }
}
function sourceLabel(key, config) {
    if (config[key])
        return "(from config file)";
    if (key === "provider" && process.env.LLM_PROVIDER)
        return "(from env LLM_PROVIDER)";
    if (key === "model" && process.env.LLM_MODEL)
        return "(from env LLM_MODEL)";
    return "(default)";
}
//# sourceMappingURL=index.js.map
import fetch from "node-fetch";
import dotenv from "dotenv";
import fs from "fs-extra";
import path from "path";
import os from "os";
dotenv.config();
const OLLAMA_CLOUD_URL = "https://ollama.com";
export class LLMClient {
    provider;
    model;
    apiKey;
    baseUrl;
    maxTokens;
    temperature;
    constructor(options = {}, configDefaults = {}) {
        this.provider =
            options.provider ??
                configDefaults.provider ??
                process.env.LLM_PROVIDER ??
                "anthropic";
        this.model =
            options.model ??
                configDefaults.model ??
                process.env.LLM_MODEL ??
                this.getDefaultModel();
        this.apiKey = options.apiKey ?? configDefaults.apiKey ?? this.getApiKey();
        this.baseUrl = options.baseUrl ?? configDefaults.baseUrl ?? this.getBaseUrl();
        this.maxTokens = options.maxTokens ?? configDefaults.maxTokens ?? 4096;
        this.temperature = options.temperature ?? configDefaults.temperature ?? 0.7;
    }
    getDefaultModel() {
        switch (this.provider) {
            case "anthropic":
                return "claude-3-5-sonnet-20241022";
            case "openai":
                return "gpt-4o";
            case "ollama":
                return "llama3.1";
            default:
                return "claude-3-5-sonnet-20241022";
        }
    }
    getApiKey() {
        switch (this.provider) {
            case "anthropic":
                return process.env.ANTHROPIC_API_KEY ?? "";
            case "openai":
                return process.env.OPENAI_API_KEY ?? "";
            case "ollama":
                return "";
            default:
                return "";
        }
    }
    getBaseUrl() {
        switch (this.provider) {
            case "anthropic":
                return "https://api.anthropic.com";
            case "openai":
                return "https://api.openai.com";
            case "ollama":
                return process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
            default:
                return "https://api.anthropic.com";
        }
    }
    static async checkDeviceKey() {
        const keyPath = path.join(os.homedir(), ".ollama", "id_ed25519.pub");
        try {
            const content = await fs.readFile(keyPath, "utf-8");
            return { exists: true, publicKey: content.trim() };
        }
        catch {
            return { exists: false, publicKey: "" };
        }
    }
    static async isSignedIn() {
        const configPath = path.join(os.homedir(), ".ollama", "config.json");
        const keyInfo = await LLMClient.checkDeviceKey();
        if (!keyInfo.exists)
            return false;
        try {
            await fs.access(configPath);
            return true;
        }
        catch {
            return keyInfo.exists;
        }
    }
    getInfo() {
        return {
            provider: this.provider,
            model: this.model,
            baseUrl: this.baseUrl,
            hasApiKey: this.apiKey.length > 0,
        };
    }
    async listLocalModels() {
        try {
            const res = await fetch(`${this.baseUrl}/api/tags`);
            if (!res.ok)
                return [];
            const data = (await res.json());
            return (data.models ?? []).map((m) => ({
                name: m.name,
                size: m.size,
                parameterSize: m.details?.parameter_size ?? "",
                family: m.details?.family ?? "",
                quantization: m.details?.quantization_level ?? "",
                modifiedAt: m.modified_at,
            }));
        }
        catch {
            return [];
        }
    }
    async listCloudModels() {
        try {
            const res = await fetch(`${OLLAMA_CLOUD_URL}/api/tags`);
            if (!res.ok)
                return [];
            const data = (await res.json());
            return (data.models ?? []).map((m) => {
                const cloudName = m.name.endsWith(":cloud") ? m.name : `${m.name}:cloud`;
                return {
                    name: cloudName,
                    size: m.size,
                    parameterSize: m.details?.parameter_size ?? "",
                    family: m.details?.family ?? "",
                    quantization: m.details?.quantization_level ?? "",
                    modifiedAt: m.modified_at,
                };
            });
        }
        catch {
            return [];
        }
    }
    async isModelLocal() {
        const localModels = await this.listLocalModels();
        return localModels.some((m) => m.name === this.model || m.name === `${this.model}:cloud`);
    }
    async isModelInCloud() {
        const cloudModels = await this.listCloudModels();
        const needle = this.model.endsWith(":cloud") ? this.model : `${this.model}:cloud`;
        return cloudModels.some((m) => m.name === needle || m.name.startsWith(needle.split(":")[0] + ":"));
    }
    async pullModel(onProgress) {
        const pullName = this.model.endsWith(":cloud") ? this.model : `${this.model}:cloud`;
        try {
            const response = await fetch(`${this.baseUrl}/api/pull`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: pullName, stream: true }),
            });
            if (!response.ok) {
                const errorText = await response.text();
                return { ok: false, message: `Pull failed (${response.status}): ${errorText}` };
            }
            const body = response.body;
            if (!body)
                return { ok: false, message: "No response body from pull" };
            let lastStatus = "";
            const decoder = new TextDecoder();
            let buffer = "";
            for await (const chunk of body) {
                buffer += decoder.decode(chunk, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                    if (!line.trim())
                        continue;
                    try {
                        const data = JSON.parse(line);
                        if (data.error) {
                            return { ok: false, message: data.error };
                        }
                        if (!data.status)
                            continue;
                        lastStatus = data.status;
                        const percent = data.total && data.completed
                            ? Math.round((data.completed / data.total) * 100)
                            : 0;
                        onProgress?.(data.status, percent);
                    }
                    catch {
                        continue;
                    }
                }
            }
            if (!lastStatus) {
                return { ok: false, message: "Pull returned no status — model may not exist" };
            }
            if (lastStatus === "success") {
                return { ok: true, message: `Model "${pullName}" pulled successfully` };
            }
            return { ok: false, message: `Pull ended with unexpected status: "${lastStatus}"` };
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return { ok: false, message: `Pull failed: ${msg}` };
        }
    }
    async ping() {
        try {
            if (this.provider === "ollama") {
                const res = await fetch(`${this.baseUrl}/api/tags`);
                if (!res.ok)
                    return { ok: false, message: `Ollama unreachable (${res.status})` };
                const data = (await res.json());
                const localNames = data.models?.map((m) => m.name) ?? [];
                const cloudVariant = this.model.endsWith(":cloud") ? this.model : `${this.model}:cloud`;
                const foundLocal = localNames.some((n) => n === this.model || n === cloudVariant);
                if (foundLocal) {
                    return { ok: true, message: `Model "${this.model}" available locally` };
                }
                const inCloud = await this.isModelInCloud();
                if (inCloud) {
                    return {
                        ok: false,
                        message: `Model "${this.model}" found in Ollama Cloud but not installed locally.\n   Run: ollama pull ${cloudVariant}`,
                    };
                }
                return {
                    ok: false,
                    message: `Model "${this.model}" not found locally or in cloud.\n   Local models: ${localNames.join(", ") || "(none)"}`,
                };
            }
            if (!this.apiKey) {
                return { ok: false, message: `No API key configured for ${this.provider}` };
            }
            const testMessages = [
                { role: "user", content: "Say hi" },
            ];
            await this.chat(testMessages);
            return { ok: true, message: `${this.provider} API connected, model "${this.model}" responding` };
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return { ok: false, message: msg };
        }
    }
    async pingCloud() {
        try {
            const res = await fetch(`${OLLAMA_CLOUD_URL}/api/tags`);
            if (!res.ok)
                return { ok: false, message: `Ollama Cloud unreachable (${res.status})` };
            const data = (await res.json());
            const count = data.models?.length ?? 0;
            return { ok: true, message: `Ollama Cloud connected, ${count} models available` };
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            return { ok: false, message: msg };
        }
    }
    async chat(messages) {
        switch (this.provider) {
            case "anthropic":
                return this.chatAnthropic(messages);
            case "openai":
                return this.chatOpenAI(messages);
            case "ollama":
                return this.chatOllama(messages);
            default:
                throw new Error(`Unsupported provider: ${this.provider}`);
        }
    }
    async chatAnthropic(messages) {
        const systemMessage = messages.find((m) => m.role === "system");
        const nonSystemMessages = messages.filter((m) => m.role !== "system");
        const body = {
            model: this.model,
            max_tokens: this.maxTokens,
            temperature: this.temperature,
            system: systemMessage?.content ?? "",
            messages: nonSystemMessages.map((m) => ({
                role: m.role,
                content: m.content,
            })),
        };
        const response = await fetch(`${this.baseUrl}/v1/messages`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": this.apiKey,
                "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify(body),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Anthropic API error (${response.status}): ${errorText}`);
        }
        const data = (await response.json());
        return data.content[0]?.text ?? "";
    }
    async chatOpenAI(messages) {
        const body = {
            model: this.model,
            messages: messages.map((m) => ({
                role: m.role,
                content: m.content,
            })),
            max_tokens: this.maxTokens,
            temperature: this.temperature,
        };
        const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify(body),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
        }
        const data = (await response.json());
        return data.choices[0]?.message?.content ?? "";
    }
    async chatOllama(messages) {
        const body = {
            model: this.model,
            messages: messages.map((m) => ({
                role: m.role,
                content: m.content,
            })),
            stream: false,
            options: {
                temperature: this.temperature,
                num_predict: this.maxTokens,
            },
        };
        const response = await fetch(`${this.baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Ollama API error (${response.status}): ${errorText}`);
        }
        const data = (await response.json());
        return data.message?.content ?? "";
    }
}
//# sourceMappingURL=client.js.map
import type { LLMMessage } from "../llm/client.js";
export interface SessionMeta {
    id: string;
    title: string;
    model: string;
    provider: string;
    createdAt: string;
    updatedAt: string;
    turnCount: number;
}
export interface Session extends SessionMeta {
    messages: LLMMessage[];
}
export declare function createSession(model: string, provider: string, messages: LLMMessage[]): Promise<Session>;
export declare function updateSession(session: Session): Promise<void>;
export declare function loadSession(id: string): Promise<Session | null>;
export declare function listSessions(): Promise<SessionMeta[]>;
export declare function deleteSession(id: string): Promise<boolean>;
export declare function getSessionsDir(): string;
//# sourceMappingURL=sessionStore.d.ts.map
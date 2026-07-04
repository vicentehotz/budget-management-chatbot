import type { ToolDefinition } from "../contracts/registry";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface LLMChatParams {
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  tools: ToolDefinition[];
}

export interface LLMChatResult {
  text?: string;
  toolCalls?: ToolCall[];
}

export interface LLMProvider {
  chat(params: LLMChatParams): Promise<LLMChatResult>;
}

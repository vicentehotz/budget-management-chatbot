import OpenAI from "openai";
import { getEnv } from "../config/env";
import type { LLMChatParams, LLMChatResult, LLMProvider } from "./provider";

export class OpenAIProvider implements LLMProvider {
  private client: OpenAI;
  private model: string;

  constructor() {
    const env = getEnv();
    if (!env.LLM_API_KEY) {
      throw new Error("LLM_API_KEY is required for OpenAI provider");
    }
    this.client = new OpenAI({
      apiKey: env.LLM_API_KEY,
      baseURL: env.LLM_BASE_URL || undefined,
    });
    this.model = env.LLM_MODEL;
  }

  async chat(params: LLMChatParams): Promise<LLMChatResult> {
    const tools = params.tools.map((tool) => ({
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: "system", content: params.systemPrompt },
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? "auto" : undefined,
    });

    const choice = response.choices[0];
    if (!choice) {
      return { text: "Não consegui processar sua mensagem." };
    }

    const toolCalls = choice.message.tool_calls?.map((tc) => ({
      id: tc.id,
      name: tc.function.name,
      arguments: JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>,
    }));

    return {
      text: choice.message.content ?? undefined,
      toolCalls,
    };
  }
}

export function createLLMProvider(): LLMProvider | null {
  const env = getEnv();
  if (!env.LLM_API_KEY) {
    return null;
  }

  if (env.LLM_PROVIDER === "openai" || env.LLM_PROVIDER === "openai-compatible") {
    return new OpenAIProvider();
  }

  // Anthropic can be added later; fallback to OpenAI-compatible endpoint
  return new OpenAIProvider();
}

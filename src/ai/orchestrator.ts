import { getEnv } from "../config/env";
import { ContractError } from "../domain/types";
import { toolRegistry } from "../contracts";
import { invalidateSaldoCache } from "../contracts/consultas";
import { buildIdempotencyKey } from "../utils/idempotency";
import { createLLMProvider } from "./openai-provider";
import { FORMAT_RESULT_PROMPT, SYSTEM_PROMPT } from "./prompts/system";
import type { LLMProvider } from "./provider";
import type { PendingAction } from "../session/store";

export interface OrchestratorContext {
  messageId: string;
  chatHistory: Array<{ role: "user" | "assistant"; content: string }>;
  pendingAction?: PendingAction;
}

export interface OrchestratorResponse {
  text: string;
  pendingAction?: PendingAction;
  requiresConfirmation?: boolean;
}

export class AIOrchestrator {
  constructor(private provider: LLMProvider | null) {}

  async process(userMessage: string, context: OrchestratorContext): Promise<OrchestratorResponse> {
    if (!this.provider) {
      return { text: await this.degradedMode(userMessage) };
    }

    const tools = toolRegistry.getDefinitions().filter(
      (t) => t.name !== "salvarPerfilInicial" && t.name !== "obterPerfil"
    );

    const messages = [...context.chatHistory, { role: "user" as const, content: userMessage }];

    try {
      const first = await this.provider.chat({
        systemPrompt: SYSTEM_PROMPT,
        messages,
        tools,
      });

      if (!first.toolCalls?.length) {
        return {
          text:
            first.text ??
            "Não entendi. Tente: 'gastei 50 em lazer', 'saldo' ou 'quanto gastei em alimentação?'.",
        };
      }

      const toolCall = first.toolCalls[0];
      const env = getEnv();

      if (
        toolCall.name === "criarLancamento" &&
        typeof toolCall.arguments.valor === "number" &&
        toolCall.arguments.valor >= env.CONFIRMATION_THRESHOLD &&
        !context.pendingAction
      ) {
        const input = this.enrichInput(toolCall.name, toolCall.arguments, context.messageId);
        return {
          text:
            `Confirma o lançamento de R$ ${toolCall.arguments.valor.toFixed(2).replace(".", ",")} ` +
            `em ${toolCall.arguments.categoria}? Responda *sim* ou *não*.`,
          pendingAction: { toolName: toolCall.name, input },
          requiresConfirmation: true,
        };
      }

      const input = this.enrichInput(toolCall.name, toolCall.arguments, context.messageId);
      const result = await toolRegistry.execute(toolCall.name, input);

      if (toolCall.name === "criarLancamento" || toolCall.name === "excluirLancamento") {
        invalidateSaldoCache();
      }

      const formatted = await this.provider.chat({
        systemPrompt: FORMAT_RESULT_PROMPT,
        messages: [
          ...messages,
          {
            role: "assistant",
            content: `Resultado: ${JSON.stringify(result)}`,
          },
        ],
        tools: [],
      });

      return { text: formatted.text ?? JSON.stringify(result, null, 2) };
    } catch (error) {
      if (error instanceof ContractError) {
        return { text: `Não foi possível completar: ${error.message}` };
      }
      console.error("[AIOrchestrator]", error);
      return { text: "Ocorreu um erro ao processar. Tente novamente em instantes." };
    }
  }

  async executePendingAction(pending: PendingAction, messageId: string): Promise<string> {
    const input = this.enrichInput(pending.toolName, pending.input, messageId);
    const result = await toolRegistry.execute(pending.toolName, input);

    if (pending.toolName === "criarLancamento" || pending.toolName === "excluirLancamento") {
      invalidateSaldoCache();
    }

    if (!this.provider) {
      return JSON.stringify(result, null, 2);
    }

    const formatted = await this.provider.chat({
      systemPrompt: FORMAT_RESULT_PROMPT,
      messages: [{ role: "user", content: `Resultado: ${JSON.stringify(result)}` }],
      tools: [],
    });

    return formatted.text ?? JSON.stringify(result, null, 2);
  }

  private enrichInput(
    toolName: string,
    input: Record<string, unknown>,
    messageId: string
  ): Record<string, unknown> {
    if (toolName === "criarLancamento" && !input.idempotencyKey) {
      return {
        ...input,
        idempotencyKey: buildIdempotencyKey(messageId, toolName, input),
      };
    }
    return input;
  }

  private async degradedMode(message: string): Promise<string> {
    const text = message.trim().toLowerCase();

    if (/^\/saldo$|^saldo$/.test(text)) {
      return await this.runDegradedTool("consultarSaldo", {});
    }

    const gastoMatch = text.match(
      /(?:gastei|gasto|paguei|comprei)\s+(\d+(?:[.,]\d+)?)\s+(?:em|no|na|de)?\s*(\w+)/i
    );
    if (gastoMatch) {
      const valor = Number(gastoMatch[1].replace(",", "."));
      const categoria = gastoMatch[2];
      return await this.runDegradedTool("criarLancamento", {
        tipo: "despesa",
        valor,
        categoria,
      });
    }

    return (
      "Modo IA indisponível. Comandos suportados:\n" +
      "• saldo\n" +
      "• gastei 50 lazer"
    );
  }

  private async runDegradedTool(name: string, input: Record<string, unknown>): Promise<string> {
    try {
      const result = await toolRegistry.execute(name, input);
      return JSON.stringify(result, null, 2);
    } catch (error) {
      if (error instanceof ContractError) {
        return error.message;
      }
      return "Erro ao executar comando.";
    }
  }
}

export function createOrchestrator(): AIOrchestrator {
  return new AIOrchestrator(createLLMProvider());
}

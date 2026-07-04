import { z } from "zod";

// zod-to-json-schema triggers deep TS instantiation with Zod 3; runtime conversion is fine.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const zodToJsonSchema = require("zod-to-json-schema") as (
  schema: z.ZodTypeAny,
  options?: { target?: string; $refStrategy?: string }
) => Record<string, unknown>;

export const salvarPerfilInicialSchema = z.object({
  rendaMensal: z.number().positive(),
  categorias: z.array(
    z.object({
      nome: z.string().min(1),
      limiteMensal: z.number().min(0),
      tipo: z.enum(["despesa", "receita"]),
    })
  ).min(1),
  moeda: z.string().optional(),
});

export const criarLancamentoSchema = z.object({
  tipo: z.enum(["despesa", "receita"]),
  valor: z.number().positive(),
  categoria: z.string().min(1),
  descricao: z.string().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  idempotencyKey: z.string().optional(),
});

export const listarLancamentosSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  categoria: z.string().optional(),
  tipo: z.enum(["despesa", "receita"]).optional(),
  limite: z.number().int().positive().max(100).optional(),
});

export const excluirLancamentoSchema = z.object({
  lancamentoId: z.string().min(1),
});

export const consultarSaldoSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const consultarGastosSchema = z.object({
  categoria: z.string().min(1),
  mes: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const resumoMensalSchema = z.object({
  mes: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

export const atualizarLimiteSchema = z.object({
  categoria: z.string().min(1),
  novoLimite: z.number().min(0),
});

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export type ToolHandler = (input: unknown) => Promise<unknown>;

export interface RegisteredTool {
  definition: ToolDefinition;
  handler: ToolHandler;
  schema: z.ZodTypeAny;
}

function toParameters(schema: z.ZodTypeAny): Record<string, unknown> {
  const jsonSchema = zodToJsonSchema(schema, {
    target: "openApi3",
    $refStrategy: "none",
  });
  return jsonSchema as Record<string, unknown>;
}

export function createTool(
  name: string,
  description: string,
  schema: z.ZodTypeAny,
  handler: ToolHandler
): RegisteredTool {
  return {
    definition: {
      name,
      description,
      parameters: toParameters(schema),
    },
    handler,
    schema,
  };
}

export class ToolRegistry {
  private tools = new Map<string, RegisteredTool>();

  register(tool: RegisteredTool): void {
    this.tools.set(tool.definition.name, tool);
  }

  get(name: string): RegisteredTool | undefined {
    return this.tools.get(name);
  }

  getDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map((t) => t.definition);
  }

  async execute(name: string, input: unknown): Promise<unknown> {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Tool not found: ${name}`);
    }
    const parsed = tool.schema.parse(input);
    return tool.handler(parsed);
  }
}

export const toolRegistry = new ToolRegistry();

import { findCategoryByName } from "../domain/categories";
import { ContractError } from "../domain/types";
import type {
  AtualizarLimiteInput,
  AtualizarLimiteResult,
  ListarCategoriasResult,
} from "../domain/types";
import { logAction } from "../utils/logger";
import { getSheetsClient } from "../sheets/client";
import { categoriaToRow, mapCategoriaRow, mapConfigRow } from "../sheets/mappers";
import { invalidateSaldoCache } from "./consultas";
import { atualizarLimiteSchema, createTool } from "./registry";
import { z } from "zod";

export async function listarCategorias(): Promise<ListarCategoriasResult> {
  const client = getSheetsClient();
  const configRow = await client.getConfigRow();
  const perfil = configRow ? mapConfigRow(configRow) : null;

  if (!perfil?.setupCompleto) {
    throw new ContractError("Setup não concluído.", "SETUP_INCOMPLETE");
  }

  const rows = await client.getCategorias();
  const categorias = rows
    .map(mapCategoriaRow)
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .sort((a, b) => a.ordem - b.ordem)
    .map((c) => ({
      id: c.categoriaId,
      nome: c.nome,
      limiteMensal: c.limiteMensal,
      tipo: c.tipo,
      ativa: c.ativa,
    }));

  return { categorias };
}

export async function atualizarLimiteCategoria(
  input: AtualizarLimiteInput
): Promise<AtualizarLimiteResult> {
  const parsed = atualizarLimiteSchema.parse(input);
  const client = getSheetsClient();
  const rows = await client.getCategorias();
  const categorias = rows
    .map((row, index) => ({ row, index, cat: mapCategoriaRow(row) }))
    .filter((item): item is { row: string[]; index: number; cat: NonNullable<ReturnType<typeof mapCategoriaRow>> } =>
      item.cat !== null && item.cat.ativa
    );

  const match = categorias.find(
    (item) =>
      item.cat.categoriaId === parsed.categoria ||
      findCategoryByName([item.cat], parsed.categoria) !== undefined
  );

  if (!match) {
    throw new ContractError(`Categoria não encontrada: ${parsed.categoria}`, "CATEGORY_NOT_FOUND");
  }

  const limiteAnterior = match.cat.limiteMensal;
  const updated = categoriaToRow({
    ...match.cat,
    limiteMensal: parsed.novoLimite,
  });

  await client.updateCategoriaRow(match.index, updated);
  invalidateSaldoCache();

  const result: AtualizarLimiteResult = {
    categoria: match.cat.nome,
    limiteAnterior,
    limiteNovo: parsed.novoLimite,
  };

  await logAction("atualizarLimiteCategoria", result, true);
  return result;
}

export const listarCategoriasTool = createTool(
  "listarCategorias",
  "Lista todas as categorias financeiras configuradas.",
  z.object({}),
  () => listarCategorias()
);

export const atualizarLimiteCategoriaTool = createTool(
  "atualizarLimiteCategoria",
  "Atualiza o limite mensal de uma categoria.",
  atualizarLimiteSchema,
  (input) => atualizarLimiteCategoria(input as AtualizarLimiteInput)
);

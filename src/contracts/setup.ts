import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { normalizeCategoryName } from "../domain/categories";
import { ContractError } from "../domain/types";
import type { ObterPerfilResult, SalvarPerfilInput, SalvarPerfilResult } from "../domain/types";
import { logAction } from "../utils/logger";
import { getSheetsClient } from "../sheets/client";
import { categoriaToRow, mapCategoriaRow, mapConfigRow, perfilToRow } from "../sheets/mappers";
import { salvarPerfilInicialSchema, createTool } from "./registry";

async function obterPerfilInternal(): Promise<ObterPerfilResult> {
  const client = getSheetsClient();
  const configRow = await client.getConfigRow();
  const perfil = configRow ? mapConfigRow(configRow) : null;

  const categoriaRows = await client.getCategorias();
  const categorias = categoriaRows
    .map(mapCategoriaRow)
    .filter((c): c is NonNullable<typeof c> => c !== null && c.ativa)
    .map((c) => ({
      id: c.categoriaId,
      nome: c.nome,
      limiteMensal: c.limiteMensal,
      tipo: c.tipo,
    }));

  return {
    rendaMensal: perfil?.rendaMensal ?? 0,
    categorias,
    setupCompleto: perfil?.setupCompleto ?? false,
  };
}

export async function obterPerfil(): Promise<ObterPerfilResult> {
  return obterPerfilInternal();
}

export async function salvarPerfilInicial(input: SalvarPerfilInput): Promise<SalvarPerfilResult> {
  const parsed = salvarPerfilInicialSchema.parse(input);
  const client = getSheetsClient();
  const existing = await obterPerfilInternal();

  if (existing.setupCompleto) {
    throw new ContractError("Setup já foi concluído.", "SETUP_ALREADY_COMPLETE");
  }

  const names = parsed.categorias.map((c) => normalizeCategoryName(c.nome));
  const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
  if (duplicates.length > 0) {
    throw new ContractError("Categorias duplicadas não são permitidas.", "DUPLICATE_CATEGORY");
  }

  const now = new Date().toISOString();
  const perfilId = uuidv4();

  await client.writeConfigRow(
    perfilToRow({
      perfilId,
      rendaMensal: parsed.rendaMensal,
      moeda: parsed.moeda ?? "BRL",
      setupCompleto: true,
      criadoEm: now,
      atualizadoEm: now,
    })
  );

  const categoriaRows = parsed.categorias.map((cat, index) =>
    categoriaToRow({
      categoriaId: uuidv4(),
      nome: cat.nome,
      tipo: cat.tipo,
      limiteMensal: cat.limiteMensal,
      ativa: true,
      ordem: index + 1,
    })
  );

  await client.appendCategorias(categoriaRows);

  const result: SalvarPerfilResult = {
    perfilId,
    categoriasCriadas: categoriaRows.length,
    criadoEm: now,
  };

  await logAction("salvarPerfilInicial", result, true);
  return result;
}

export const salvarPerfilInicialTool = createTool(
  "salvarPerfilInicial",
  "Salva o perfil financeiro inicial com renda e categorias. Usado apenas durante setup.",
  salvarPerfilInicialSchema,
  (input) => salvarPerfilInicial(input as SalvarPerfilInput)
);

export const obterPerfilTool = createTool(
  "obterPerfil",
  "Obtém o perfil financeiro e status do setup.",
  z.object({}),
  () => obterPerfil()
);

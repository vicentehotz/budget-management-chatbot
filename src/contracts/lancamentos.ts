import { v4 as uuidv4 } from "uuid";
import { findCategoryByName } from "../domain/categories";
import { ContractError } from "../domain/types";
import type {
  CriarLancamentoInput,
  CriarLancamentoResult,
  ExcluirLancamentoInput,
  ExcluirLancamentoResult,
  ListarLancamentosInput,
  ListarLancamentosResult,
} from "../domain/types";
import { getCurrentMonth, getTodayDate, isValidDate } from "../domain/validators";
import { logAction } from "../utils/logger";
import { getSheetsClient } from "../sheets/client";
import { lancamentoToRow, mapCategoriaRow, mapConfigRow, mapLancamentoRow } from "../sheets/mappers";
import { consultarSaldo, invalidateSaldoCache } from "./consultas";
import {
  criarLancamentoSchema,
  createTool,
  excluirLancamentoSchema,
  listarLancamentosSchema,
} from "./registry";

async function resolveCategory(categoriaRef: string) {
  const client = getSheetsClient();
  const rows = await client.getCategorias();
  const categorias = rows
    .map(mapCategoriaRow)
    .filter((c): c is NonNullable<typeof c> => c !== null && c.ativa);

  const byId = categorias.find((c) => c.categoriaId === categoriaRef);
  if (byId) return byId;

  const byName = findCategoryByName(categorias, categoriaRef);
  if (byName) return byName;

  throw new ContractError(`Categoria não encontrada: ${categoriaRef}`, "CATEGORY_NOT_FOUND");
}

export async function criarLancamento(input: CriarLancamentoInput): Promise<CriarLancamentoResult> {
  const parsed = criarLancamentoSchema.parse(input);
  const perfilRow = await getSheetsClient().getConfigRow();
  const perfil = perfilRow ? mapConfigRow(perfilRow) : null;

  if (!perfil?.setupCompleto) {
    throw new ContractError("Setup não concluído.", "SETUP_INCOMPLETE");
  }

  const client = getSheetsClient();
  const categoria = await resolveCategory(parsed.categoria);
  const data = parsed.data ?? getTodayDate();

  if (!isValidDate(data)) {
    throw new ContractError("Data inválida.", "INVALID_DATE");
  }

  if (parsed.idempotencyKey) {
    const existingRows = await client.getLancamentos();
    const existing = existingRows
      .map(mapLancamentoRow)
      .find(
        (l) =>
          l &&
          l.idempotencyKey === parsed.idempotencyKey &&
          l.status === "ativo"
      );

    if (existing) {
      const saldo = await consultarSaldo({ mes: data.slice(0, 7) });
      const catSaldo = saldo.porCategoria.find(
        (c) => c.categoria.toLowerCase() === categoria.nome.toLowerCase()
      );
      return {
        lancamentoId: existing.lancamentoId,
        saldoCategoriaRestante: catSaldo?.restante ?? 0,
        saldoGeralRestante: saldo.saldo,
      };
    }
  }

  const lancamentoId = uuidv4();
  const now = new Date().toISOString();

  await client.appendLancamento(
    lancamentoToRow({
      lancamentoId,
      data,
      tipo: parsed.tipo,
      categoriaId: categoria.categoriaId,
      categoriaNome: categoria.nome,
      valor: parsed.valor,
      descricao: parsed.descricao,
      origem: "whatsapp",
      idempotencyKey: parsed.idempotencyKey,
      status: "ativo",
      criadoEm: now,
    })
  );

  invalidateSaldoCache();
  const saldo = await consultarSaldo({ mes: data.slice(0, 7) });
  const catSaldo = saldo.porCategoria.find(
    (c) => c.categoria.toLowerCase() === categoria.nome.toLowerCase()
  );

  const result: CriarLancamentoResult = {
    lancamentoId,
    saldoCategoriaRestante: catSaldo?.restante ?? 0,
    saldoGeralRestante: saldo.saldo,
  };

  await logAction("criarLancamento", { ...parsed, lancamentoId }, true);
  return result;
}

export async function listarLancamentos(
  input: ListarLancamentosInput = {}
): Promise<ListarLancamentosResult> {
  const parsed = listarLancamentosSchema.parse(input);
  const mes = parsed.mes ?? getCurrentMonth();
  const limite = parsed.limite ?? 20;

  const client = getSheetsClient();
  const rows = await client.getLancamentos();
  let lancamentos = rows
    .map(mapLancamentoRow)
    .filter((l): l is NonNullable<typeof l> => l !== null && l.status === "ativo");

  lancamentos = lancamentos.filter((l) => l.data.startsWith(mes));

  if (parsed.categoria) {
    const ref = parsed.categoria.toLowerCase();
    lancamentos = lancamentos.filter(
      (l) =>
        l.categoriaNome.toLowerCase() === ref ||
        l.categoriaId.toLowerCase() === ref
    );
  }

  if (parsed.tipo) {
    lancamentos = lancamentos.filter((l) => l.tipo === parsed.tipo);
  }

  lancamentos.sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm));
  const limited = lancamentos.slice(0, limite);

  return {
    lancamentos: limited.map((l) => ({
      id: l.lancamentoId,
      data: l.data,
      tipo: l.tipo,
      categoria: l.categoriaNome,
      valor: l.valor,
      descricao: l.descricao,
    })),
    total: lancamentos.length,
  };
}

export async function excluirLancamento(
  input: ExcluirLancamentoInput
): Promise<ExcluirLancamentoResult> {
  const parsed = excluirLancamentoSchema.parse(input);
  const client = getSheetsClient();
  const rows = await client.getLancamentos();

  const index = rows.findIndex((row) => row[0] === parsed.lancamentoId);
  if (index === -1) {
    throw new ContractError("Lançamento não encontrado.", "NOT_FOUND");
  }

  const lancamento = mapLancamentoRow(rows[index]);
  if (!lancamento) {
    throw new ContractError("Lançamento inválido.", "INVALID_ROW");
  }

  if (lancamento.status === "excluido") {
    return { excluido: true, lancamentoId: parsed.lancamentoId };
  }

  const updated = lancamentoToRow({ ...lancamento, status: "excluido" });
  await client.updateLancamentoRow(index, updated);
  invalidateSaldoCache();

  const result = { excluido: true, lancamentoId: parsed.lancamentoId };
  await logAction("excluirLancamento", result, true);
  return result;
}

export const criarLancamentoTool = createTool(
  "criarLancamento",
  "Registra uma despesa ou receita na planilha.",
  criarLancamentoSchema,
  (input) => criarLancamento(input as CriarLancamentoInput)
);

export const listarLancamentosTool = createTool(
  "listarLancamentos",
  "Lista lançamentos financeiros com filtros opcionais por mês, categoria e tipo.",
  listarLancamentosSchema,
  (input) => listarLancamentos(input as ListarLancamentosInput)
);

export const excluirLancamentoTool = createTool(
  "excluirLancamento",
  "Exclui (soft-delete) um lançamento pelo ID.",
  excluirLancamentoSchema,
  (input) => excluirLancamento(input as ExcluirLancamentoInput)
);

import type { Categoria, Lancamento, Perfil } from "../domain/types";
import {
  CATEGORIAS_HEADERS,
  CONFIG_HEADERS,
  LANCAMENTOS_HEADERS,
  LOG_HEADERS,
} from "./ranges";

function rowToMap(headers: readonly string[], row: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  headers.forEach((header, index) => {
    map[header] = row[index] ?? "";
  });
  return map;
}

export function mapConfigRow(row: string[]): Perfil | null {
  if (!row.length || !row[0]) return null;
  const data = rowToMap(CONFIG_HEADERS, row);
  return {
    perfilId: data.perfil_id,
    rendaMensal: Number(data.renda_mensal) || 0,
    moeda: data.moeda || "BRL",
    setupCompleto: data.setup_completo === "TRUE" || data.setup_completo === "true",
    criadoEm: data.criado_em,
    atualizadoEm: data.atualizado_em,
  };
}

export function perfilToRow(perfil: Perfil): string[] {
  return [
    perfil.perfilId,
    String(perfil.rendaMensal),
    perfil.moeda,
    perfil.setupCompleto ? "TRUE" : "FALSE",
    perfil.criadoEm,
    perfil.atualizadoEm,
  ];
}

export function mapCategoriaRow(row: string[]): Categoria | null {
  if (!row.length || !row[0]) return null;
  const data = rowToMap(CATEGORIAS_HEADERS, row);
  return {
    categoriaId: data.categoria_id,
    nome: data.nome,
    tipo: data.tipo as Categoria["tipo"],
    limiteMensal: Number(data.limite_mensal) || 0,
    ativa: data.ativa === "TRUE" || data.ativa === "true",
    ordem: Number(data.ordem) || 0,
  };
}

export function categoriaToRow(categoria: Categoria): string[] {
  return [
    categoria.categoriaId,
    categoria.nome,
    categoria.tipo,
    String(categoria.limiteMensal),
    categoria.ativa ? "TRUE" : "FALSE",
    String(categoria.ordem),
  ];
}

export function mapLancamentoRow(row: string[]): Lancamento | null {
  if (!row.length || !row[0]) return null;
  const data = rowToMap(LANCAMENTOS_HEADERS, row);
  return {
    lancamentoId: data.lancamento_id,
    data: data.data,
    tipo: data.tipo as Lancamento["tipo"],
    categoriaId: data.categoria_id,
    categoriaNome: data.categoria_nome,
    valor: Number(data.valor) || 0,
    descricao: data.descricao || undefined,
    origem: data.origem,
    idempotencyKey: data.idempotency_key || undefined,
    status: data.status as Lancamento["status"],
    criadoEm: data.criado_em,
  };
}

export function lancamentoToRow(lancamento: Lancamento): string[] {
  return [
    lancamento.lancamentoId,
    lancamento.data,
    lancamento.tipo,
    lancamento.categoriaId,
    lancamento.categoriaNome,
    String(lancamento.valor),
    lancamento.descricao ?? "",
    lancamento.origem,
    lancamento.idempotencyKey ?? "",
    lancamento.status,
    lancamento.criadoEm,
  ];
}

export function logToRow(entry: {
  timestamp: string;
  acao: string;
  payloadResumo: string;
  sucesso: boolean;
  erro?: string;
}): string[] {
  return [
    entry.timestamp,
    entry.acao,
    entry.payloadResumo,
    entry.sucesso ? "TRUE" : "FALSE",
    entry.erro ?? "",
  ];
}

export function mapLogRow(row: string[]): {
  timestamp: string;
  acao: string;
  payloadResumo: string;
  sucesso: boolean;
  erro?: string;
} | null {
  if (!row.length) return null;
  const data = rowToMap(LOG_HEADERS, row);
  return {
    timestamp: data.timestamp,
    acao: data.acao,
    payloadResumo: data.payload_resumo,
    sucesso: data.sucesso === "TRUE" || data.sucesso === "true",
    erro: data.erro || undefined,
  };
}

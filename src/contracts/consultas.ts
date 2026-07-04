import { ContractError } from "../domain/types";
import type {
  ConsultarGastosInput,
  ConsultarGastosResult,
  ConsultarSaldoInput,
  ConsultarSaldoResult,
  ResumoMensalInput,
  ResumoMensalResult,
} from "../domain/types";
import { getCurrentMonth, getPreviousMonth } from "../domain/validators";
import { getSheetsClient } from "../sheets/client";
import { mapCategoriaRow, mapConfigRow, mapLancamentoRow } from "../sheets/mappers";
import {
  consultarGastosSchema,
  consultarSaldoSchema,
  createTool,
  resumoMensalSchema,
} from "./registry";

const saldoCache = new Map<string, { result: ConsultarSaldoResult; expiresAt: number }>();
const CACHE_TTL_MS = 30_000;

export async function consultarSaldo(input: ConsultarSaldoInput = {}): Promise<ConsultarSaldoResult> {
  const parsed = consultarSaldoSchema.parse(input);
  const mes = parsed.mes ?? getCurrentMonth();

  const cached = saldoCache.get(mes);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const client = getSheetsClient();
  const configRow = await client.getConfigRow();
  const perfil = configRow ? mapConfigRow(configRow) : null;

  if (!perfil?.setupCompleto) {
    throw new ContractError("Setup não concluído.", "SETUP_INCOMPLETE");
  }

  const categoriaRows = await client.getCategorias();
  const categorias = categoriaRows
    .map(mapCategoriaRow)
    .filter((c): c is NonNullable<typeof c> => c !== null && c.ativa);

  const lancamentoRows = await client.getLancamentos();
  const lancamentos = lancamentoRows
    .map(mapLancamentoRow)
    .filter(
      (l): l is NonNullable<typeof l> =>
        l !== null && l.status === "ativo" && l.data.startsWith(mes)
    );

  let totalDespesas = 0;
  let totalReceitas = 0;

  for (const l of lancamentos) {
    if (l.tipo === "despesa") totalDespesas += l.valor;
    else totalReceitas += l.valor;
  }

  const porCategoria = categorias
    .filter((c) => c.tipo === "despesa")
    .map((cat) => {
      const gasto = lancamentos
        .filter(
          (l) =>
            l.tipo === "despesa" &&
            (l.categoriaId === cat.categoriaId ||
              l.categoriaNome.toLowerCase() === cat.nome.toLowerCase())
        )
        .reduce((sum, l) => sum + l.valor, 0);
      return {
        categoria: cat.nome,
        limite: cat.limiteMensal,
        gasto,
        restante: cat.limiteMensal - gasto,
      };
    });

  const result: ConsultarSaldoResult = {
    mes,
    renda: perfil.rendaMensal,
    totalDespesas,
    totalReceitas,
    saldo: perfil.rendaMensal + totalReceitas - totalDespesas,
    porCategoria,
  };

  saldoCache.set(mes, { result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
}

export function invalidateSaldoCache(): void {
  saldoCache.clear();
}

export async function consultarGastosPorCategoria(
  input: ConsultarGastosInput
): Promise<ConsultarGastosResult> {
  const parsed = consultarGastosSchema.parse(input);
  const mes = parsed.mes ?? getCurrentMonth();
  const saldo = await consultarSaldo({ mes });

  const cat = saldo.porCategoria.find(
    (c) => c.categoria.toLowerCase() === parsed.categoria.toLowerCase()
  );
  if (!cat) {
    throw new ContractError(`Categoria não encontrada: ${parsed.categoria}`, "CATEGORY_NOT_FOUND");
  }

  const percentualUsado =
    cat.limite > 0 ? Math.round((cat.gasto / cat.limite) * 10000) / 100 : 0;

  return {
    categoria: cat.categoria,
    mes,
    total: cat.gasto,
    limite: cat.limite,
    percentualUsado,
  };
}

export async function resumoMensal(input: ResumoMensalInput = {}): Promise<ResumoMensalResult> {
  const parsed = resumoMensalSchema.parse(input);
  const mes = parsed.mes ?? getCurrentMonth();
  const saldo = await consultarSaldo({ mes });

  const topCategorias = [...saldo.porCategoria]
    .sort((a, b) => b.gasto - a.gasto)
    .slice(0, 5)
    .map((c) => ({ categoria: c.categoria, total: c.gasto }));

  const mesAnterior = getPreviousMonth(mes);
  let comparativoMesAnterior: ResumoMensalResult["comparativoMesAnterior"];

  try {
    const saldoAnterior = await consultarSaldo({ mes: mesAnterior });
    if (saldoAnterior.totalDespesas > 0) {
      const variacao =
        ((saldo.totalDespesas - saldoAnterior.totalDespesas) / saldoAnterior.totalDespesas) * 100;
      comparativoMesAnterior = { variacaoPercentual: Math.round(variacao * 100) / 100 };
    }
  } catch {
    // ignore if previous month unavailable
  }

  return {
    mes,
    topCategorias,
    comparativoMesAnterior,
  };
}

export const consultarSaldoTool = createTool(
  "consultarSaldo",
  "Consulta saldo geral e gastos por categoria no mês.",
  consultarSaldoSchema,
  (input) => consultarSaldo(input as ConsultarSaldoInput)
);

export const consultarGastosPorCategoriaTool = createTool(
  "consultarGastosPorCategoria",
  "Consulta gastos de uma categoria específica no mês.",
  consultarGastosSchema,
  (input) => consultarGastosPorCategoria(input as ConsultarGastosInput)
);

export const resumoMensalTool = createTool(
  "resumoMensal",
  "Retorna resumo mensal com top categorias e comparativo com mês anterior.",
  resumoMensalSchema,
  (input) => resumoMensal(input as ResumoMensalInput)
);

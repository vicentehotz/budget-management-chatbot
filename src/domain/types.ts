export type TipoLancamento = "despesa" | "receita";
export type StatusLancamento = "ativo" | "excluido";

export interface Categoria {
  categoriaId: string;
  nome: string;
  tipo: TipoLancamento;
  limiteMensal: number;
  ativa: boolean;
  ordem: number;
}

export interface Perfil {
  perfilId: string;
  rendaMensal: number;
  moeda: string;
  setupCompleto: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

export interface Lancamento {
  lancamentoId: string;
  data: string;
  tipo: TipoLancamento;
  categoriaId: string;
  categoriaNome: string;
  valor: number;
  descricao?: string;
  origem: string;
  idempotencyKey?: string;
  status: StatusLancamento;
  criadoEm: string;
}

export interface SalvarPerfilInput {
  rendaMensal: number;
  categorias: Array<{
    nome: string;
    limiteMensal: number;
    tipo: TipoLancamento;
  }>;
  moeda?: string;
}

export interface SalvarPerfilResult {
  perfilId: string;
  categoriasCriadas: number;
  criadoEm: string;
}

export interface ObterPerfilResult {
  rendaMensal: number;
  categorias: Array<{
    id: string;
    nome: string;
    limiteMensal: number;
    tipo: string;
  }>;
  setupCompleto: boolean;
}

export interface CriarLancamentoInput {
  tipo: TipoLancamento;
  valor: number;
  categoria: string;
  descricao?: string;
  data?: string;
  idempotencyKey?: string;
}

export interface CriarLancamentoResult {
  lancamentoId: string;
  saldoCategoriaRestante: number;
  saldoGeralRestante: number;
}

export interface ListarLancamentosInput {
  mes?: string;
  categoria?: string;
  tipo?: TipoLancamento;
  limite?: number;
}

export interface ListarLancamentosResult {
  lancamentos: Array<{
    id: string;
    data: string;
    tipo: string;
    categoria: string;
    valor: number;
    descricao?: string;
  }>;
  total: number;
}

export interface ExcluirLancamentoInput {
  lancamentoId: string;
}

export interface ExcluirLancamentoResult {
  excluido: boolean;
  lancamentoId: string;
}

export interface ConsultarSaldoInput {
  mes?: string;
}

export interface ConsultarSaldoResult {
  mes: string;
  renda: number;
  totalDespesas: number;
  totalReceitas: number;
  saldo: number;
  porCategoria: Array<{
    categoria: string;
    limite: number;
    gasto: number;
    restante: number;
  }>;
}

export interface ConsultarGastosInput {
  categoria: string;
  mes?: string;
}

export interface ConsultarGastosResult {
  categoria: string;
  mes: string;
  total: number;
  limite: number;
  percentualUsado: number;
}

export interface ResumoMensalInput {
  mes?: string;
}

export interface ResumoMensalResult {
  mes: string;
  topCategorias: Array<{ categoria: string; total: number }>;
  comparativoMesAnterior?: { variacaoPercentual: number };
}

export interface ListarCategoriasResult {
  categorias: Array<{
    id: string;
    nome: string;
    limiteMensal: number;
    tipo: string;
    ativa: boolean;
  }>;
}

export interface AtualizarLimiteInput {
  categoria: string;
  novoLimite: number;
}

export interface AtualizarLimiteResult {
  categoria: string;
  limiteAnterior: number;
  limiteNovo: number;
}

export class ContractError extends Error {
  constructor(
    message: string,
    public readonly code: string = "CONTRACT_ERROR"
  ) {
    super(message);
    this.name = "ContractError";
  }
}

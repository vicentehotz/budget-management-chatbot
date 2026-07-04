export const SHEET_NAMES = {
  CONFIG: "Config",
  CATEGORIAS: "Categorias",
  LANCAMENTOS: "Lancamentos",
  LOG: "Log",
} as const;

export const CONFIG_HEADERS = [
  "perfil_id",
  "renda_mensal",
  "moeda",
  "setup_completo",
  "criado_em",
  "atualizado_em",
] as const;

export const CATEGORIAS_HEADERS = [
  "categoria_id",
  "nome",
  "tipo",
  "limite_mensal",
  "ativa",
  "ordem",
] as const;

export const LANCAMENTOS_HEADERS = [
  "lancamento_id",
  "data",
  "tipo",
  "categoria_id",
  "categoria_nome",
  "valor",
  "descricao",
  "origem",
  "idempotency_key",
  "status",
  "criado_em",
] as const;

export const LOG_HEADERS = [
  "timestamp",
  "acao",
  "payload_resumo",
  "sucesso",
  "erro",
] as const;

export const SHEET_TEMPLATE = {
  [SHEET_NAMES.CONFIG]: [...CONFIG_HEADERS],
  [SHEET_NAMES.CATEGORIAS]: [...CATEGORIAS_HEADERS],
  [SHEET_NAMES.LANCAMENTOS]: [...LANCAMENTOS_HEADERS],
  [SHEET_NAMES.LOG]: [...LOG_HEADERS],
} as const;

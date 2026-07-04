import type { TipoLancamento } from "./types";

export interface DefaultCategory {
  nome: string;
  tipo: TipoLancamento;
  ordem: number;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { nome: "Alimentação", tipo: "despesa", ordem: 1 },
  { nome: "Lazer", tipo: "despesa", ordem: 2 },
  { nome: "Transporte", tipo: "despesa", ordem: 3 },
  { nome: "Moradia", tipo: "despesa", ordem: 4 },
  { nome: "Saúde", tipo: "despesa", ordem: 5 },
  { nome: "Educação", tipo: "despesa", ordem: 6 },
  { nome: "Outros", tipo: "despesa", ordem: 7 },
];

export function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

export function findCategoryByName<T extends { nome: string }>(
  categories: T[],
  name: string
): T | undefined {
  const normalized = normalizeCategoryName(name);
  return categories.find((c) => normalizeCategoryName(c.nome) === normalized);
}

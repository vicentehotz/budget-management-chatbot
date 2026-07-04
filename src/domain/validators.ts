import { getEnv } from "../config/env";

export function parseBrazilianNumber(input: string): number | null {
  const cleaned = input
    .replace(/R\$\s?/gi, "")
    .replace(/\s/g, "")
    .trim();

  if (!cleaned) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  let normalized: string;
  if (hasComma && hasDot) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    normalized = cleaned.replace(",", ".");
  } else {
    normalized = cleaned;
  }

  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function getCurrentMonth(timezone?: string): string {
  const tz = timezone ?? getEnv().TZ;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "0000";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

export function getTodayDate(timezone?: string): string {
  const tz = timezone ?? getEnv().TZ;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getPreviousMonth(month: string): string {
  const [yearStr, monthStr] = month.split("-");
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  date.setMonth(date.getMonth() - 1);
  const year = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${m}`;
}

export function isValidMonth(month: string): boolean {
  return /^\d{4}-\d{2}$/.test(month);
}

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

export function isAffirmative(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return ["sim", "s", "yes", "y", "confirmo", "confirmar", "ok"].includes(normalized);
}

export function isNegative(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return ["nao", "não", "n", "no", "cancelar", "corrigir"].includes(normalized);
}

export function isSkip(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return ["pular", "skip", "0", "zero"].includes(normalized);
}

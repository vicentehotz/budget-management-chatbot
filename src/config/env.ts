import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const envSchema = z.object({
  SPREADSHEET_ID: z.string().min(1),
  GOOGLE_SERVICE_ACCOUNT_PATH: z.string().min(1),
  AUTHORIZED_PHONE: z.string().min(10),
  LLM_PROVIDER: z.enum(["openai", "anthropic", "openai-compatible"]).default("openai"),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default("gpt-4o-mini"),
  LLM_BASE_URL: z.string().optional(),
  TZ: z.string().default("America/Sao_Paulo"),
  CONFIRMATION_THRESHOLD: z.coerce.number().default(500),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function isAuthorizedPhone(phone: string): boolean {
  const env = getEnv();
  const normalized = normalizePhone(phone);
  const authorized = normalizePhone(env.AUTHORIZED_PHONE);
  return normalized === authorized || normalized.endsWith(authorized) || authorized.endsWith(normalized);
}

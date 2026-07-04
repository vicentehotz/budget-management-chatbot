import { getSheetsClient } from "../sheets/client";
import { logToRow } from "../sheets/mappers";

function truncatePayload(payload: unknown, maxLength = 500): string {
  const json = JSON.stringify(payload);
  return json.length > maxLength ? `${json.slice(0, maxLength)}...` : json;
}

export async function logAction(
  acao: string,
  payload: unknown,
  sucesso: boolean,
  erro?: string
): Promise<void> {
  try {
    const client = getSheetsClient();
    await client.appendLog(
      logToRow({
        timestamp: new Date().toISOString(),
        acao,
        payloadResumo: truncatePayload(payload),
        sucesso,
        erro,
      })
    );
  } catch (error) {
    console.error("[logAction] Failed to write log:", error);
  }
}

export function logInfo(message: string, meta?: Record<string, unknown>): void {
  const suffix = meta ? ` ${JSON.stringify(meta)}` : "";
  console.log(`[info] ${message}${suffix}`);
}

export function logError(message: string, error?: unknown): void {
  console.error(`[error] ${message}`, error);
}

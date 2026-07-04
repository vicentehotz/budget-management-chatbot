import { createHash } from "crypto";

export function buildIdempotencyKey(
  messageId: string,
  toolName: string,
  params: Record<string, unknown>
): string {
  const canonical = JSON.stringify({ messageId, toolName, params });
  return createHash("sha256").update(canonical).digest("hex").slice(0, 32);
}

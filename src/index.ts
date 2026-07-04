import "dotenv/config";
import { registerAllTools } from "./contracts";
import { getSheetsClient } from "./sheets/client";
import { logInfo, logError } from "./utils/logger";
import { createWhatsAppClient } from "./whatsapp/client";
import { handleIncomingMessage } from "./whatsapp/handler";

async function main(): Promise<void> {
  logInfo("Starting budget management chatbot...");

  registerAllTools();

  const sheets = getSheetsClient();
  await sheets.ensureTemplate();
  logInfo("Google Sheets template verified");

  const client = createWhatsAppClient(handleIncomingMessage);
  await client.initialize();

  const shutdown = async (signal: string) => {
    logInfo(`Received ${signal}, shutting down...`);
    try {
      await client.destroy();
    } catch (error) {
      logError("Error during shutdown", error);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  logError("Fatal error", error);
  process.exit(1);
});

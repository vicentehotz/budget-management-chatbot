import "dotenv/config";
import { getSheetsClient } from "../src/sheets/client";
import { logInfo } from "../src/utils/logger";

async function main(): Promise<void> {
  logInfo("Initializing spreadsheet template...");
  const client = getSheetsClient();
  await client.ensureTemplate();
  logInfo("Spreadsheet template ready.");
  logInfo("Sheets created/verified: Config, Categorias, Lancamentos, Log");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

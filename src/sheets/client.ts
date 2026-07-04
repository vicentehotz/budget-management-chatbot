import { readFileSync } from "fs";
import { google, sheets_v4 } from "googleapis";
import { getEnv } from "../config/env";
import {
  CATEGORIAS_HEADERS,
  CONFIG_HEADERS,
  LANCAMENTOS_HEADERS,
  LOG_HEADERS,
  SHEET_NAMES,
  SHEET_TEMPLATE,
} from "./ranges";

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error: unknown): boolean {
  const status = (error as { code?: number; response?: { status?: number } })?.code
    ?? (error as { response?: { status?: number } })?.response?.status;
  return status === 429 || (typeof status === "number" && status >= 500);
}

export class SheetsClient {
  private sheets: sheets_v4.Sheets;
  private spreadsheetId: string;

  constructor() {
    const env = getEnv();
    this.spreadsheetId = env.SPREADSHEET_ID;
    const credentials = JSON.parse(readFileSync(env.GOOGLE_SERVICE_ACCOUNT_PATH, "utf-8"));
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    this.sheets = google.sheets({ version: "v4", auth });
  }

  private async withRetry<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        if (!isRetryableError(error) || attempt === MAX_RETRIES - 1) {
          throw error;
        }
        await sleep(BASE_DELAY_MS * Math.pow(2, attempt));
      }
    }
    throw lastError;
  }

  async ensureTemplate(): Promise<void> {
    const spreadsheet = await this.withRetry(() =>
      this.sheets.spreadsheets.get({ spreadsheetId: this.spreadsheetId })
    );
    const existingSheets = spreadsheet.data.sheets ?? [];
    const existingTitles = new Set(existingSheets.map((s) => s.properties?.title));

    const requests: sheets_v4.Schema$Request[] = [];

    for (const [sheetName, headers] of Object.entries(SHEET_TEMPLATE)) {
      if (!existingTitles.has(sheetName)) {
        requests.push({
          addSheet: {
            properties: { title: sheetName },
          },
        });
      }
    }

    if (requests.length > 0) {
      await this.withRetry(() =>
        this.sheets.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: { requests },
        })
      );
    }

    for (const [sheetName, headers] of Object.entries(SHEET_TEMPLATE)) {
      await this.withRetry(() =>
        this.sheets.spreadsheets.values.update({
          spreadsheetId: this.spreadsheetId,
          range: `${sheetName}!A1`,
          valueInputOption: "RAW",
          requestBody: { values: [[...headers]] },
        })
      );
    }
  }

  async getConfigRow(): Promise<string[] | null> {
    const response = await this.withRetry(() =>
      this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.CONFIG}!A2:F2`,
      })
    );
    const row = response.data.values?.[0];
    return row && row[0] ? row : null;
  }

  async writeConfigRow(values: string[]): Promise<void> {
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.CONFIG}!A2`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      })
    );
  }

  async getCategorias(): Promise<string[][]> {
    const response = await this.withRetry(() =>
      this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.CATEGORIAS}!A2:F`,
      })
    );
    return (response.data.values ?? []).filter((row) => row[0]);
  }

  async appendCategorias(rows: string[][]): Promise<void> {
    if (!rows.length) return;
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.CATEGORIAS}!A:F`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: rows },
      })
    );
  }

  async updateCategoriaRow(rowIndex: number, values: string[]): Promise<void> {
    const sheetRow = rowIndex + 2;
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.CATEGORIAS}!A${sheetRow}:F${sheetRow}`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      })
    );
  }

  async getLancamentos(): Promise<string[][]> {
    const response = await this.withRetry(() =>
      this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.LANCAMENTOS}!A2:K`,
      })
    );
    return (response.data.values ?? []).filter((row) => row[0]);
  }

  async appendLancamento(values: string[]): Promise<void> {
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.LANCAMENTOS}!A:K`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [values] },
      })
    );
  }

  async updateLancamentoRow(rowIndex: number, values: string[]): Promise<void> {
    const sheetRow = rowIndex + 2;
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.LANCAMENTOS}!A${sheetRow}:K${sheetRow}`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      })
    );
  }

  async appendLog(values: string[]): Promise<void> {
    await this.withRetry(() =>
      this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `${SHEET_NAMES.LOG}!A:E`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [values] },
      })
    );
  }

  getHeaders() {
    return {
      config: CONFIG_HEADERS,
      categorias: CATEGORIAS_HEADERS,
      lancamentos: LANCAMENTOS_HEADERS,
      log: LOG_HEADERS,
    };
  }
}

let clientInstance: SheetsClient | null = null;

export function getSheetsClient(): SheetsClient {
  if (!clientInstance) {
    clientInstance = new SheetsClient();
  }
  return clientInstance;
}

export function resetSheetsClient(): void {
  clientInstance = null;
}

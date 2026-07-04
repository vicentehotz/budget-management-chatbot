import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

export type SessionMode = "idle" | "setup" | "awaiting_confirmation" | "awaiting_high_value_confirmation";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface PendingAction {
  toolName: string;
  input: Record<string, unknown>;
}

export interface SessionState {
  mode: SessionMode;
  chatHistory: ChatMessage[];
  pendingAction?: PendingAction;
  updatedAt: string;
}

export interface SetupState {
  step: "welcome" | "renda" | "categorias" | "confirm" | "done";
  rendaMensal?: number;
  categorias: Array<{ nome: string; limiteMensal: number; tipo: "despesa" | "receita" }>;
  currentCategoryIndex: number;
  updatedAt: string;
}

const DATA_DIR = join(process.cwd(), "data");
const SESSION_FILE = join(DATA_DIR, "session-state.json");
const SETUP_FILE = join(DATA_DIR, "setup-state.json");

function ensureDataDir(): void {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile<T>(path: string, fallback: T): T {
  ensureDataDir();
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(path: string, data: T): void {
  ensureDataDir();
  writeFileSync(path, JSON.stringify(data, null, 2), "utf-8");
}

export class SessionStore {
  private session: SessionState;
  private setup: SetupState;

  constructor() {
    this.session = readJsonFile<SessionState>(SESSION_FILE, {
      mode: "idle",
      chatHistory: [],
      updatedAt: new Date().toISOString(),
    });
    this.setup = readJsonFile<SetupState>(SETUP_FILE, {
      step: "welcome",
      categorias: [],
      currentCategoryIndex: 0,
      updatedAt: new Date().toISOString(),
    });
  }

  getSession(): SessionState {
    return this.session;
  }

  getSetup(): SetupState {
    return this.setup;
  }

  setMode(mode: SessionMode): void {
    this.session.mode = mode;
    this.session.updatedAt = new Date().toISOString();
    this.persistSession();
  }

  setPendingAction(action: PendingAction | undefined): void {
    this.session.pendingAction = action;
    this.session.updatedAt = new Date().toISOString();
    this.persistSession();
  }

  addChatMessage(role: "user" | "assistant", content: string): void {
    this.session.chatHistory.push({ role, content });
    if (this.session.chatHistory.length > 20) {
      this.session.chatHistory = this.session.chatHistory.slice(-20);
    }
    this.session.updatedAt = new Date().toISOString();
    this.persistSession();
  }

  getChatHistory(): ChatMessage[] {
    return [...this.session.chatHistory];
  }

  clearChatHistory(): void {
    this.session.chatHistory = [];
    this.persistSession();
  }

  updateSetup(partial: Partial<SetupState>): void {
    this.setup = { ...this.setup, ...partial, updatedAt: new Date().toISOString() };
    this.persistSetup();
  }

  resetSetup(): void {
    this.setup = {
      step: "welcome",
      categorias: [],
      currentCategoryIndex: 0,
      updatedAt: new Date().toISOString(),
    };
    this.persistSetup();
  }

  completeSetup(): void {
    this.setup.step = "done";
    this.setMode("idle");
    this.persistSetup();
  }

  private persistSession(): void {
    writeJsonFile(SESSION_FILE, this.session);
  }

  private persistSetup(): void {
    writeJsonFile(SETUP_FILE, this.setup);
  }
}

let storeInstance: SessionStore | null = null;

export function getSessionStore(): SessionStore {
  if (!storeInstance) {
    storeInstance = new SessionStore();
  }
  return storeInstance;
}

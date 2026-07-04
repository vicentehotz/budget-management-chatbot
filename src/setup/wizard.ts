import { DEFAULT_CATEGORIES } from "../domain/categories";
import { ContractError } from "../domain/types";
import { isAffirmative, isNegative, isSkip, parseBrazilianNumber } from "../domain/validators";
import { salvarPerfilInicial } from "../contracts/setup";
import { getSessionStore } from "../session/store";
import {
  SETUP_CONFIRM_INVALID,
  SETUP_CORRECTION,
  SETUP_LIMITE_INVALID,
  SETUP_RENDA_INVALID,
  SETUP_SAVED,
  SETUP_WELCOME,
  setupCategoryPrompt,
  setupSummary,
} from "./questions";

export class SetupWizard {
  async handleMessage(message: string): Promise<string> {
    const store = getSessionStore();
    const setup = store.getSetup();

    switch (setup.step) {
      case "welcome":
        store.updateSetup({ step: "renda" });
        return SETUP_WELCOME;

      case "renda": {
        const renda = parseBrazilianNumber(message);
        if (renda === null || renda <= 0) {
          return SETUP_RENDA_INVALID;
        }
        store.updateSetup({
          step: "categorias",
          rendaMensal: renda,
          categorias: [],
          currentCategoryIndex: 0,
        });
        return setupCategoryPrompt(DEFAULT_CATEGORIES[0].nome);
      }

      case "categorias": {
        const index = setup.currentCategoryIndex;
        const defaultCat = DEFAULT_CATEGORIES[index];
        if (!defaultCat) {
          store.updateSetup({ step: "confirm" });
          return setupSummary(setup.rendaMensal ?? 0, setup.categorias);
        }

        let limite = 0;
        if (!isSkip(message)) {
          const parsed = parseBrazilianNumber(message);
          if (parsed === null) {
            return SETUP_LIMITE_INVALID;
          }
          limite = parsed;
        }

        const categorias = [
          ...setup.categorias,
          {
            nome: defaultCat.nome,
            limiteMensal: limite,
            tipo: defaultCat.tipo as "despesa" | "receita",
          },
        ];

        const nextIndex = index + 1;
        if (nextIndex < DEFAULT_CATEGORIES.length) {
          store.updateSetup({
            categorias,
            currentCategoryIndex: nextIndex,
          });
          return setupCategoryPrompt(DEFAULT_CATEGORIES[nextIndex].nome);
        }

        store.updateSetup({
          categorias,
          currentCategoryIndex: nextIndex,
          step: "confirm",
        });
        return setupSummary(setup.rendaMensal ?? 0, categorias);
      }

      case "confirm": {
        if (isNegative(message)) {
          store.resetSetup();
          store.updateSetup({ step: "renda" });
          return SETUP_CORRECTION;
        }

        if (!isAffirmative(message)) {
          return SETUP_CONFIRM_INVALID;
        }

        try {
          await salvarPerfilInicial({
            rendaMensal: setup.rendaMensal ?? 0,
            categorias: setup.categorias,
          });
          store.completeSetup();
          return SETUP_SAVED;
        } catch (error) {
          if (error instanceof ContractError) {
            return `Erro ao salvar perfil: ${error.message}`;
          }
          throw error;
        }
      }

      case "done":
        return "Setup já concluído. Envie um comando financeiro (ex: saldo, gastei 50 em lazer).";

      default:
        store.updateSetup({ step: "welcome" });
        return SETUP_WELCOME;
    }
  }
}

export function formatSetupResumeMessage(): string {
  const setup = getSessionStore().getSetup();
  if (setup.step === "done") return SETUP_SAVED;
  if (setup.step === "confirm") {
    return setupSummary(setup.rendaMensal ?? 0, setup.categorias);
  }
  if (setup.step === "categorias") {
    const cat = DEFAULT_CATEGORIES[setup.currentCategoryIndex];
    if (cat) {
      return `Retomando setup. ${setupCategoryPrompt(cat.nome)}`;
    }
  }
  if (setup.step === "renda") {
    return SETUP_WELCOME;
  }
  return SETUP_WELCOME;
}

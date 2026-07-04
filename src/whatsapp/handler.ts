import { Message } from "whatsapp-web.js";
import { isAuthorizedPhone, normalizePhone } from "../config/env";
import { obterPerfil } from "../contracts/setup";
import { isAffirmative, isNegative } from "../domain/validators";
import { createOrchestrator } from "../ai/orchestrator";
import { SetupWizard, formatSetupResumeMessage } from "../setup/wizard";
import { getSessionStore } from "../session/store";
import { sendReply } from "./client";
import { logInfo } from "../utils/logger";

const setupWizard = new SetupWizard();
const orchestrator = createOrchestrator();

export async function handleIncomingMessage(message: Message): Promise<void> {
  if (message.fromMe) return;
  if (!message.body?.trim()) return;

  const contact = await message.getContact();
  const phone = normalizePhone(contact.number || message.from || "");

  if (!isAuthorizedPhone(phone)) {
    logInfo("Ignored message from unauthorized phone", { phone });
    return;
  }

  const text = message.body.trim();
  const store = getSessionStore();
  const session = store.getSession();

  if (session.mode === "awaiting_high_value_confirmation" && session.pendingAction) {
    if (isAffirmative(text)) {
      const reply = await orchestrator.executePendingAction(
        session.pendingAction,
        message.id._serialized
      );
      store.setPendingAction(undefined);
      store.setMode("idle");
      store.addChatMessage("user", text);
      store.addChatMessage("assistant", reply);
      await sendReply(message, reply);
      return;
    }

    if (isNegative(text)) {
      store.setPendingAction(undefined);
      store.setMode("idle");
      await sendReply(message, "Lançamento cancelado.");
      return;
    }

    await sendReply(message, "Responda *sim* para confirmar ou *não* para cancelar.");
    return;
  }

  const perfil = await obterPerfil();

  if (!perfil.setupCompleto || store.getSetup().step !== "done") {
    if (store.getSetup().step !== "done" && store.getSetup().step !== "welcome") {
      store.setMode("setup");
    } else if (!perfil.setupCompleto) {
      store.setMode("setup");
      if (store.getSetup().step === "done") {
        store.resetSetup();
      }
    }

    if (!perfil.setupCompleto) {
      const reply = await setupWizard.handleMessage(text);
      await sendReply(message, reply);
      return;
    }
  }

  if (session.mode === "setup") {
    const reply =
      store.getSetup().step === "welcome"
        ? await setupWizard.handleMessage(text)
        : formatSetupResumeMessage();
    await sendReply(message, reply);
    return;
  }

  store.addChatMessage("user", text);

  const response = await orchestrator.process(text, {
    messageId: message.id._serialized,
    chatHistory: store.getChatHistory().slice(0, -1),
    pendingAction: session.pendingAction,
  });

  if (response.requiresConfirmation && response.pendingAction) {
    store.setPendingAction(response.pendingAction);
    store.setMode("awaiting_high_value_confirmation");
    store.addChatMessage("assistant", response.text);
    await sendReply(message, response.text);
    return;
  }

  store.addChatMessage("assistant", response.text);
  await sendReply(message, response.text);
}

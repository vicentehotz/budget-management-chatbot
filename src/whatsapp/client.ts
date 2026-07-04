import { Client, LocalAuth, Message } from "whatsapp-web.js";
import qrcode from "qrcode-terminal";
import { join } from "path";
import { logInfo } from "../utils/logger";

export type MessageHandler = (message: Message) => Promise<void>;

export function createWhatsAppClient(onMessage: MessageHandler): Client {
  const client = new Client({
    authStrategy: new LocalAuth({
      dataPath: join(process.cwd(), "data", ".wwebjs_auth"),
    }),
    puppeteer: {
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    },
  });

  client.on("qr", (qr) => {
    logInfo("Scan QR code to authenticate WhatsApp");
    qrcode.generate(qr, { small: true });
  });

  client.on("ready", () => {
    logInfo("WhatsApp client ready");
  });

  client.on("authenticated", () => {
    logInfo("WhatsApp authenticated");
  });

  client.on("auth_failure", (msg) => {
    console.error("[whatsapp] Auth failure:", msg);
  });

  client.on("disconnected", (reason) => {
    console.error("[whatsapp] Disconnected:", reason);
  });

  client.on("message", async (message) => {
    try {
      await onMessage(message);
    } catch (error) {
      console.error("[whatsapp] Error handling message:", error);
    }
  });

  return client;
}

export async function sendReply(message: Message, text: string): Promise<void> {
  await message.reply(text);
}

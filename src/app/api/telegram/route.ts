import { webhookCallback } from "grammy";
import { getBot } from "@/lib/telegram";

export const maxDuration = 60;

/** Telegram webhook. Set it with `npm run tg:webhook` after deploying. */
export async function POST(req: Request) {
  const bot = getBot();
  if (!bot) return new Response("bot not configured", { status: 503 });
  const handle = webhookCallback(bot, "std/http", { secretToken: process.env.TELEGRAM_WEBHOOK_SECRET || undefined, timeoutMilliseconds: 55_000, onTimeout: "return" });
  return handle(req);
}

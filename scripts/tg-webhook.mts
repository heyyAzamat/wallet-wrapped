// Points the Telegram bot at the deployed webhook and sets its command menu.
// Usage: npm run tg:webhook            (uses NEXT_PUBLIC_SITE_URL)
import { Bot } from "grammy";

const token = process.env.TELEGRAM_BOT_TOKEN;
const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
if (!token || !site?.startsWith("https://")) {
  console.error("Need TELEGRAM_BOT_TOKEN and an https NEXT_PUBLIC_SITE_URL");
  process.exit(1);
}
const bot = new Bot(token);
await bot.api.setWebhook(`${site}/api/telegram`, { secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined, allowed_updates: ["message"] });
await bot.api.setMyCommands([
  { command: "now", description: "This week right away" },
  { command: "currency", description: "Change currency, e.g. /currency kzt" },
  { command: "lang", description: "Language: en, ru, kk" },
  { command: "stop", description: "Stop and delete my address" },
]);
const me = await bot.api.getMe();
console.log(`Webhook set for @${me.username} → ${site}/api/telegram`);

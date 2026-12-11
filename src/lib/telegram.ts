/* Telegram bot (grammY): subscribe with a wallet address, get a weekly digest. Webhook mode on Vercel. */
import { Bot, InlineKeyboard } from "grammy";
import { botCopy } from "@/i18n/bot";
import type { Lang } from "@/i18n/format";
import { cg, fiatRates } from "./coingecko";
import { summary } from "./blink";
import { getReport } from "./report-cache";
import { isAddress } from "./solana";
import { delSub, getSub, putSub, type Sub } from "./subscribers";
import { USD } from "@/i18n/format";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const guessLang = (code?: string): Lang => (code?.startsWith("kk") ? "kk" : code?.startsWith("ru") ? "ru" : "en");

/** Build and send one digest: square card image + plain-words caption + link to the story. */
export async function sendDigest(bot: Bot, s: Sub) {
  const c = botCopy(s.lang);
  const [report, rates] = await Promise.all([getReport(s.address), fiatRates(cg()).catch(() => new Map())]);
  const fiat = rates.get(s.cur) ?? USD;
  const q = `cur=${fiat.code}&lang=${s.lang}`;
  const caption = `${c.weekly} · ${short(s.address)}\n\n${summary(report, fiat, s.lang)}\n\nData provided by CoinGecko`;
  const kb = new InlineKeyboard().url(c.open, `${siteUrl()}/w/${s.address}?${q}`);
  const photo = `${siteUrl()}/api/og/${s.address}?shape=square&${q}&w=${Math.floor(report.t1 / 3.6e6)}`;
  try {
    await bot.api.sendPhoto(s.chatId, photo, { caption, reply_markup: kb });
  } catch {
    // image fetch can fail (e.g. local dev URL) → text only
    await bot.api.sendMessage(s.chatId, caption, { reply_markup: kb });
  }
}

let bot: Bot | null = null;
export function getBot(): Bot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  if (bot) return bot;
  const b = new Bot(token);

  const subscribe = async (chatId: number, address: string, lang: Lang) => {
    const prev = await getSub(chatId);
    const s: Sub = { chatId, address, cur: prev?.cur ?? (lang === "kk" ? "kzt" : lang === "ru" ? "rub" : "usd"), lang: prev?.lang ?? lang, since: Date.now() };
    await putSub(s);
    return s;
  };

  b.command("start", async (ctx) => {
    const lang = guessLang(ctx.from?.language_code);
    const arg = ctx.match?.trim();
    if (arg && isAddress(arg)) {
      const s = await subscribe(ctx.chat.id, arg, lang);
      await ctx.reply(botCopy(s.lang).subscribed(short(arg)));
      return;
    }
    await ctx.reply(botCopy(lang).hello);
  });

  b.command("stop", async (ctx) => {
    const s = await getSub(ctx.chat.id);
    await delSub(ctx.chat.id);
    await ctx.reply(botCopy(s?.lang ?? guessLang(ctx.from?.language_code)).stopped);
  });

  b.command("currency", async (ctx) => {
    const s = await getSub(ctx.chat.id);
    const lang = s?.lang ?? guessLang(ctx.from?.language_code);
    if (!s) return void (await ctx.reply(botCopy(lang).notSub));
    const code = (ctx.match ?? "").trim().toLowerCase();
    const rates = await fiatRates(cg()).catch(() => new Map());
    if (!rates.has(code) && code !== "usd") return void (await ctx.reply(botCopy(lang).curBad));
    await putSub({ ...s, cur: code });
    await ctx.reply(botCopy(lang).cur(code));
  });

  b.command("lang", async (ctx) => {
    const s = await getSub(ctx.chat.id);
    const code = (ctx.match ?? "").trim().toLowerCase() as Lang;
    if (!["en", "ru", "kk"].includes(code)) return void (await ctx.reply(botCopy(s?.lang ?? "en").langBad));
    if (!s) return void (await ctx.reply(botCopy(code).notSub));
    await putSub({ ...s, lang: code });
    await ctx.reply(botCopy(code).lang);
  });

  b.command("now", async (ctx) => {
    const s = await getSub(ctx.chat.id);
    if (!s) return void (await ctx.reply(botCopy(guessLang(ctx.from?.language_code)).notSub));
    await ctx.reply(botCopy(s.lang).working);
    try {
      await sendDigest(b, s);
    } catch {
      await ctx.reply(botCopy(s.lang).fail);
    }
  });

  b.on("message:text", async (ctx) => {
    const text = ctx.message.text.trim();
    const lang = guessLang(ctx.from?.language_code);
    if (!isAddress(text)) return void (await ctx.reply(botCopy(lang).bad));
    const s = await subscribe(ctx.chat.id, text, lang);
    await ctx.reply(botCopy(s.lang).subscribed(short(text)));
  });

  bot = b;
  return b;
}

import { allSubs } from "@/lib/subscribers";
import { getBot, sendDigest } from "@/lib/telegram";

export const maxDuration = 300;

/** Vercel Cron (Mondays 09:00 UTC) → send every subscriber their week. Protected by CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("unauthorized", { status: 401 });
  const bot = getBot();
  if (!bot) return Response.json({ error: "TELEGRAM_BOT_TOKEN not set" }, { status: 503 });
  const subs = await allSubs();
  let sent = 0;
  const failed: number[] = [];
  for (const s of subs) {
    try {
      await sendDigest(bot, s);
      sent++;
    } catch {
      failed.push(s.chatId);
    }
  }
  return Response.json({ subscribers: subs.length, sent, failed: failed.length });
}

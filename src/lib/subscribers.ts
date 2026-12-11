/* Weekly-digest subscribers. Upstash Redis when configured (UPSTASH_REDIS_REST_* or KV_REST_API_*),
   otherwise a local JSON file for development. Only subscribers' addresses are ever stored. */
import { Redis } from "@upstash/redis";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Lang } from "@/i18n/format";

export type Sub = { chatId: number; address: string; cur: string; lang: Lang; since: number };
const KEY = "ww:subs";

const hasRedis = () => !!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL);
let redis: Redis | null = null;
const r = () => (redis ??= Redis.fromEnv());

const FILE = join(process.cwd(), ".data", "subscribers.json");
async function readLocal(): Promise<Record<string, Sub>> {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}
async function writeLocal(all: Record<string, Sub>) {
  await mkdir(join(process.cwd(), ".data"), { recursive: true });
  await writeFile(FILE, JSON.stringify(all, null, 2));
}

export async function getSub(chatId: number): Promise<Sub | null> {
  if (hasRedis()) return (await r().hget<Sub>(KEY, String(chatId))) ?? null;
  return (await readLocal())[chatId] ?? null;
}
export async function putSub(s: Sub) {
  if (hasRedis()) return void (await r().hset(KEY, { [String(s.chatId)]: s }));
  const all = await readLocal();
  all[s.chatId] = s;
  await writeLocal(all);
}
export async function delSub(chatId: number) {
  if (hasRedis()) return void (await r().hdel(KEY, String(chatId)));
  const all = await readLocal();
  delete all[chatId];
  await writeLocal(all);
}
export async function allSubs(): Promise<Sub[]> {
  if (hasRedis()) return Object.values((await r().hgetall<Record<string, Sub>>(KEY)) ?? {});
  return Object.values(await readLocal());
}
export const storeKind = () => (hasRedis() ? "upstash" : "local-file");

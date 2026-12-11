import type { Lang } from "./format";

const en = {
  hello: "Hi! I send a short story about a Solana wallet every Monday — what you own, what changed and why, in plain words.\n\nSend me a wallet address to start. Read-only: I never ask for keys.",
  bad: "That doesn't look like a Solana wallet address (32–44 letters and numbers). Try again?",
  subscribed: (a: string) => `Done! Every Monday at 9:00 UTC I'll send the week for ${a}.\n\n/now — this week right away\n/currency kzt — change currency\n/lang ru — language (en, ru, kk)\n/stop — stop and forget the address`,
  stopped: "Stopped. I've deleted your wallet address.",
  notSub: "You're not subscribed yet. Send me a wallet address.",
  cur: (c: string) => `Currency set to ${c.toUpperCase()}.`,
  curBad: "Unknown currency. Try: usd, eur, kzt, rub, gbp, try, inr…",
  lang: "Language set to English.",
  langBad: "Use: /lang en, /lang ru or /lang kk",
  working: "Reading the wallet… about 10 seconds.",
  fail: "I couldn't read this wallet right now. I'll try again next week — or send /now later.",
  open: "Open the full story",
  weekly: "Your week in crypto",
};
const ru: typeof en = {
  hello: "Привет! Каждый понедельник я присылаю короткую историю о Solana-кошельке — что у вас есть, что изменилось и почему, простыми словами.\n\nПришлите адрес кошелька, чтобы начать. Только чтение: ключи я никогда не прошу.",
  bad: "Это не похоже на адрес Solana-кошелька (32–44 буквы и цифры). Попробуете ещё раз?",
  subscribed: (a: string) => `Готово! Каждый понедельник в 9:00 UTC буду присылать неделю для ${a}.\n\n/now — эта неделя прямо сейчас\n/currency kzt — сменить валюту\n/lang en — язык (en, ru, kk)\n/stop — отписаться и удалить адрес`,
  stopped: "Отписал. Адрес кошелька удалён.",
  notSub: "Вы ещё не подписаны. Пришлите адрес кошелька.",
  cur: (c: string) => `Валюта: ${c.toUpperCase()}.`,
  curBad: "Не знаю такую валюту. Например: usd, eur, kzt, rub, uah…",
  lang: "Язык: русский.",
  langBad: "Используйте: /lang en, /lang ru или /lang kk",
  working: "Читаю кошелёк… около 10 секунд.",
  fail: "Не получилось прочитать кошелёк. Попробую на следующей неделе — или отправьте /now позже.",
  open: "Открыть историю",
  weekly: "Ваша неделя в крипте",
};
const kk: typeof en = {
  hello: "Сәлем! Әр дүйсенбі Solana әмияны туралы қысқа әңгіме жіберемін — не бар, не өзгерді және неге, қарапайым тілмен.\n\nБастау үшін әмиян мекенжайын жіберіңіз. Тек оқу: кілт ешқашан сұрамаймын.",
  bad: "Бұл Solana әмиян мекенжайына ұқсамайды (32–44 әріп пен сан). Қайталайсыз ба?",
  subscribed: (a: string) => `Дайын! Әр дүйсенбі 9:00 UTC-де ${a} үшін аптаны жіберемін.\n\n/now — осы апта қазір\n/currency kzt — валютаны өзгерту\n/lang ru — тіл (en, ru, kk)\n/stop — тоқтату және мекенжайды жою`,
  stopped: "Тоқтаттым. Әмиян мекенжайы жойылды.",
  notSub: "Сіз әлі жазылмадыңыз. Әмиян мекенжайын жіберіңіз.",
  cur: (c: string) => `Валюта: ${c.toUpperCase()}.`,
  curBad: "Мұндай валютаны білмеймін. Мысалы: kzt, usd, eur, rub…",
  lang: "Тіл: қазақша.",
  langBad: "Пайдаланыңыз: /lang en, /lang ru немесе /lang kk",
  working: "Әмиянды оқып жатырмын… шамамен 10 секунд.",
  fail: "Әмиянды оқи алмадым. Келесі аптада қайталаймын — немесе кейін /now жіберіңіз.",
  open: "Толық әңгімені ашу",
  weekly: "Криптодағы аптаңыз",
};
export const botCopy = (lang: Lang) => ({ en, ru, kk })[lang];

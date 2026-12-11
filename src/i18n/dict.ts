/**
 * All user-facing words. Plain language first: no "PnL", no "7d", no jargon.
 * Each reason/takeaway code from the report has a sentence in every language.
 */
import type { Reason } from "@/lib/explain";
import type { Takeaway } from "@/lib/report";
import type { Lang } from "./format";
import { pct } from "./format";

type P = (x: number | null, o?: { sign?: boolean }) => string;

const up = (x: number) => x >= 0;

export type Dict = ReturnType<typeof en>;

function en(p: P) {
  return {
    langName: "English",
    tagline: "Your Solana wallet’s week, as a short story.",
    sub: "Paste a wallet address and see what you own, what went up or down and why — in plain words and your own money.",
    inputPh: "Paste a Solana wallet address",
    go: "Show my week",
    demo: "Try a demo wallet",
    demo2: "Try an active trader",
    connect: "Connect wallet",
    readOnly: "Read-only. We never ask for keys and don't store your address unless you subscribe.",
    badAddress: "That doesn't look like a Solana wallet address. It's 32–44 letters and numbers.",
    currency: "Currency",
    language: "Language",
    theme: "Theme",
    howLink: "How we calculate",
    loading: {
      balances: "Counting your coins…",
      tokens: "Looking up your tokens…",
      history: "Reading this week's activity…",
      prices: "Checking last week's prices…",
      explain: "Working out why things moved…",
      done: "Ready!",
    },
    loadingNote: "Big wallets take a little longer. Usually 5–20 seconds.",
    error: "We couldn't read this wallet right now. Please try again in a minute.",
    retry: "Try again",
    tapHint: "Tap the right side to go on, left side to go back",
    pause: "Pause",
    play: "Play",
    share: "Share",
    shareX: "Post on X",
    download: "Save image",
    copyLink: "Copy link",
    copied: "Copied",
    close: "Close",
    next: "Next",
    prev: "Back",
    attribution: "Data provided by CoinGecko",
    disclaimer: "For information only. Not financial advice.",
    card1Title: "Your week in crypto",
    worthNow: "Your wallet is worth",
    now: "right now",
    tokensCount: (n: number) => `${n} token${n === 1 ? "" : "s"} with a price`,
    trades: (n: number) => (n === 0 ? "No trades this week." : n === 1 ? "You made 1 trade this week." : `You made ${n} trades this week.`),
    grew: "Your money grew by",
    shrank: "Your money shrank by",
    same: "Your money stayed the same",
    forWeek: (x: number | null) => `That's ${p(x, { sign: true })} for the week.`,
    ifNothing: "If you had done nothing",
    yourTrades: "Your own trades and fees",
    youAdded: "You added",
    youTook: "You took out",
    notCounted: "Money you added or took out is not counted as profit or loss.",
    own: "What you own",
    more: (n: number) => `and ${n} more`,
    cantPrice: (n: number) => `${n} token${n === 1 ? "" : "s"} we can't price yet`,
    hiddenJunk: (n: number) => `${n} junk token${n === 1 ? "" : "s"} hidden`,
    showHidden: "Show",
    best: "Your best",
    heldUp: "Held up best",
    worst: "Your worst",
    fellLeast: "Fell the least",
    onlyOne: "Only one token moved enough to compare.",
    noMovers: "None of your tokens moved enough to compare this week.",
    whyTitle: "What moved your wallet",
    market: "The market this week",
    followsSol: (x: number) => `${Math.round(x)}% of your money moves together with Solana's price.`,
    biggest: (sym: string, res: string) => `The biggest change came from ${sym}: ${res}.`,
    riskTitle: "How risky is your mix",
    riskStable: "Dollar coins",
    riskSol: "Solana",
    riskBig: "Bigger tokens",
    riskSmall: "Small, risky tokens",
    riskLine: (x: number) => `${Math.round(x)}% of your money is in small, risky tokens.`,
    riskNone: "None of your money is in small, risky tokens.",
    takeawayTitle: "This week in one line",
    subscribe: "Get it every Monday",
    cleanDust: (n: number) => `Clean up ${n} tiny leftover${n === 1 ? "" : "s"}`,
    another: "See another wallet",
    sources: "Where these numbers come from",
    weekNote: "Last 7 days, converted at today's exchange rate.",
    tip: {
      token: "A token is a coin that lives on the Solana network — like SOL, USDC or a memecoin.",
      stable: "A coin designed to stay worth about $1, like USDC.",
      longTail: "Tokens that CoinGecko doesn't list, that are less than 30 days old, or that have less than $250,000 ready for trading. Their price can jump or crash in hours.",
      liquidity: "How much money is ready to buy or sell a token. Low means the price can move a lot from a small trade.",
      cantPrice: "We couldn't find a reliable price for these tokens (no CoinGecko price or too little trading). They are left out of the totals.",
      junk: "Tokens sent to you without asking, fake copies of famous coins, and tokens CoinGecko has never seen. Often scams — don't interact with them.",
      trades: "Swaps you made this week, network fees, and coins you bought this week.",
      ifNothing: "What your coins from 7 days ago would have gained or lost if you had just held them.",
    },
    reason: (r: Reason, sym: string): string => {
      switch (r.code) {
        case "flat": return `${sym} barely moved (${p(r.change, { sign: true })}).`;
        case "stable": return `${sym} is tied to the US dollar, so its price stays put.`;
        case "is_sol": return `Solana ${up(r.sol) ? "rose" : "fell"} ${p(Math.abs(r.sol))} this week${r.withBtc && r.btc !== null ? `, together with the whole crypto market — Bitcoin ${up(r.btc) ? "rose" : "fell"} ${p(Math.abs(r.btc))}.` : "."}`;
        case "with_sol": return `It moved mostly because Solana ${up(r.sol) ? "rose" : "fell"} ${p(Math.abs(r.sol))} — ${sym} usually moves together with Solana.`;
        case "category": return `Tokens like it (${r.category}) ${up(r.categoryChange) ? "rose" : "fell"} ${p(Math.abs(r.categoryChange))} on average this week.`;
        case "more_trading": return `Trading in ${sym} jumped by ${p(r.volumeChange)} compared with the week before — more people were buying and selling.`;
        case "less_trading": return `Trading in ${sym} dropped by ${p(Math.abs(r.volumeChange))} compared with the week before — fewer people were buying.`;
        case "against_sol": return `It went the other way from Solana (${p(r.sol, { sign: true })}), so this move was its own.`;
        case "unclear": return "No clear reason in the data.";
      }
    },
    moved: (sym: string, x: number | null) => (x === null ? sym : `${sym} ${x >= 0 ? "went up" : "went down"} ${p(Math.abs(x ?? 0))}.`),
    takeaway: (t: Takeaway): string => {
      switch (t.code) {
        case "empty": return "This wallet is empty right now. Try the demo wallet to see how it works.";
        case "mostly_long_tail": return `${Math.round(t.pct)}% of your money is in small, risky tokens. They can swing a lot in a single day.`;
        case "mostly_stable": return `${Math.round(t.pct)}% of your money is in dollar coins, so your wallet barely changes with the market.`;
        case "followed_sol": return `Your wallet mostly moves with Solana. This week Solana ${up(t.sol) ? "rose" : "fell"} ${p(Math.abs(t.sol))}, and your wallet followed.`;
        case "dust": return `You have ${t.count} tiny leftovers worth almost nothing. You can clean them up in one go.`;
        case "best_token": return `${t.symbol} was your star this week: ${p(t.change, { sign: true })}.`;
        case "quiet": return "A quiet week for your wallet.";
      }
    },
  };
}

function ru(p: P): Dict {
  return {
    ...en(p),
    langName: "Русский",
    tagline: "Неделя вашего Solana-кошелька — короткой историей.",
    sub: "Вставьте адрес кошелька и узнайте, что у вас есть, что выросло или упало и почему — простыми словами и в вашей валюте.",
    inputPh: "Вставьте адрес Solana-кошелька",
    go: "Показать мою неделю",
    demo: "Демо-кошелёк",
    demo2: "Активный трейдер",
    connect: "Подключить кошелёк",
    readOnly: "Только чтение. Мы не просим ключи и не храним адрес, если вы не подписались.",
    badAddress: "Это не похоже на адрес Solana-кошелька: в нём 32–44 буквы и цифры.",
    currency: "Валюта",
    language: "Язык",
    theme: "Тема",
    howLink: "Как мы считаем",
    loading: {
      balances: "Считаем ваши монеты…",
      tokens: "Узнаём, что это за токены…",
      history: "Читаем операции за неделю…",
      prices: "Смотрим цены недельной давности…",
      explain: "Разбираемся, почему всё двигалось…",
      done: "Готово!",
    },
    loadingNote: "Большие кошельки грузятся чуть дольше. Обычно 5–20 секунд.",
    error: "Сейчас не получилось прочитать кошелёк. Попробуйте через минуту.",
    retry: "Ещё раз",
    tapHint: "Нажмите справа — дальше, слева — назад",
    pause: "Пауза",
    play: "Дальше",
    share: "Поделиться",
    shareX: "Опубликовать в X",
    download: "Сохранить картинку",
    copyLink: "Скопировать ссылку",
    copied: "Скопировано",
    close: "Закрыть",
    next: "Дальше",
    prev: "Назад",
    attribution: "Данные предоставлены CoinGecko",
    disclaimer: "Только для информации. Не финансовый совет.",
    card1Title: "Ваша неделя в крипте",
    worthNow: "Ваш кошелёк стоит",
    now: "прямо сейчас",
    tokensCount: (n: number) => `Токенов с ценой: ${n}`,
    trades: (n: number) => (n === 0 ? "На этой неделе сделок не было." : `Сделок за неделю: ${n}.`),
    grew: "Ваши деньги выросли на",
    shrank: "Ваши деньги уменьшились на",
    same: "Ваши деньги не изменились",
    forWeek: (x: number | null) => `Это ${p(x, { sign: true })} за неделю.`,
    ifNothing: "Если бы вы ничего не делали",
    yourTrades: "Ваши сделки и комиссии",
    youAdded: "Вы пополнили",
    youTook: "Вы вывели",
    notCounted: "Пополнения и выводы не считаются ни прибылью, ни убытком.",
    own: "Что у вас есть",
    more: (n: number) => `и ещё ${n}`,
    cantPrice: (n: number) => `Пока без цены: ${n}`,
    hiddenJunk: (n: number) => `Скрыто мусорных токенов: ${n}`,
    showHidden: "Показать",
    best: "Ваш лучший",
    heldUp: "Держался лучше всех",
    worst: "Ваш худший",
    fellLeast: "Упал меньше всех",
    onlyOne: "Сравнивать не с чем: заметно двигался только один токен.",
    noMovers: "На этой неделе ни один токен не двигался заметно.",
    whyTitle: "Что двигало вашим кошельком",
    market: "Рынок за неделю",
    followsSol: (x: number) => `${Math.round(x)}% ваших денег движутся вместе с ценой Solana.`,
    biggest: (sym: string, res: string) => `Больше всего изменений дал ${sym}: ${res}.`,
    riskTitle: "Насколько рискован ваш набор",
    riskStable: "Долларовые монеты",
    riskSol: "Solana",
    riskBig: "Крупные токены",
    riskSmall: "Мелкие рискованные токены",
    riskLine: (x: number) => `${Math.round(x)}% ваших денег — в мелких рискованных токенах.`,
    riskNone: "В мелких рискованных токенах денег нет.",
    takeawayTitle: "Неделя в одной строке",
    subscribe: "Присылать каждый понедельник",
    cleanDust: (n: number) => `Убрать мелкие остатки (${n})`,
    another: "Посмотреть другой кошелёк",
    sources: "Откуда эти цифры",
    weekNote: "Последние 7 дней, пересчёт по сегодняшнему курсу.",
    tip: {
      token: "Токен — это монета в сети Solana: например, SOL, USDC или мемкоин.",
      stable: "Монета, которая стоит примерно $1, например USDC.",
      longTail: "Токены, которых нет в каталоге CoinGecko, которым меньше 30 дней или на которые для торговли выставлено меньше $250 000. Их цена может взлететь или рухнуть за часы.",
      liquidity: "Сколько денег готово купить или продать токен. Если мало — даже небольшая сделка сильно двигает цену.",
      cantPrice: "Для этих токенов нет надёжной цены (нет цены на CoinGecko или слишком мало торгов). В итоги они не входят.",
      junk: "Токены, присланные без спроса, подделки известных монет и токены, которых CoinGecko никогда не видел. Часто это мошенничество — не взаимодействуйте с ними.",
      trades: "Обмены за неделю, комиссии сети и монеты, купленные на этой неделе.",
      ifNothing: "Сколько заработали бы или потеряли ваши монеты недельной давности, если бы вы просто держали их.",
    },
    reason: (r: Reason, sym: string): string => {
      switch (r.code) {
        case "flat": return `${sym} почти не изменился (${p(r.change, { sign: true })}).`;
        case "stable": return `${sym} привязан к доллару США, поэтому его цена почти не меняется.`;
        case "is_sol": return `Solana ${up(r.sol) ? "выросла" : "упала"} на ${p(Math.abs(r.sol))} за неделю${r.withBtc && r.btc !== null ? ` вместе со всем крипторынком: Bitcoin ${up(r.btc) ? "вырос" : "упал"} на ${p(Math.abs(r.btc))}.` : "."}`;
        case "with_sol": return `В основном потому, что Solana ${up(r.sol) ? "выросла" : "упала"} на ${p(Math.abs(r.sol))}: ${sym} обычно движется вместе с Solana.`;
        case "category": return `Похожие токены (${r.category}) в среднем ${up(r.categoryChange) ? "выросли" : "упали"} на ${p(Math.abs(r.categoryChange))} за неделю.`;
        case "more_trading": return `Торговля ${sym} выросла на ${p(r.volumeChange)} по сравнению с прошлой неделей — больше людей покупали и продавали.`;
        case "less_trading": return `Торговля ${sym} упала на ${p(Math.abs(r.volumeChange))} по сравнению с прошлой неделей — покупателей стало меньше.`;
        case "against_sol": return `Он двигался против Solana (${p(r.sol, { sign: true })}), так что это его собственное движение.`;
        case "unclear": return "В данных нет явной причины.";
      }
    },
    moved: (sym: string, x: number | null) => (x === null ? sym : `${sym} ${x >= 0 ? "вырос" : "упал"} на ${p(Math.abs(x ?? 0))}.`),
    takeaway: (t: Takeaway): string => {
      switch (t.code) {
        case "empty": return "Этот кошелёк сейчас пуст. Откройте демо-кошелёк, чтобы посмотреть, как всё работает.";
        case "mostly_long_tail": return `${Math.round(t.pct)}% ваших денег — в мелких рискованных токенах. Они могут сильно скакать за один день.`;
        case "mostly_stable": return `${Math.round(t.pct)}% ваших денег — в долларовых монетах, поэтому кошелёк почти не зависит от рынка.`;
        case "followed_sol": return `Ваш кошелёк в основном движется вместе с Solana. На этой неделе Solana ${up(t.sol) ? "выросла" : "упала"} на ${p(Math.abs(t.sol))} — и кошелёк за ней.`;
        case "dust": return `У вас ${t.count} мелких остатков почти без цены. Их можно убрать за один раз.`;
        case "best_token": return `${t.symbol} — звезда недели: ${p(t.change, { sign: true })}.`;
        case "quiet": return "Спокойная неделя для вашего кошелька.";
      }
    },
  };
}

function kk(p: P): Dict {
  return {
    ...en(p),
    langName: "Қазақша",
    tagline: "Solana әмияныңыздың аптасы — қысқа әңгіме түрінде.",
    sub: "Әмиян мекенжайын қойыңыз: не бар екенін, не өсіп, не түскенін және неге екенін — қарапайым тілмен әрі өз валютаңызда көресіз.",
    inputPh: "Solana әмиянының мекенжайын қойыңыз",
    go: "Аптамды көрсету",
    demo: "Демо әмиян",
    demo2: "Белсенді трейдер",
    connect: "Әмиянды қосу",
    readOnly: "Тек оқу. Біз кілт сұрамаймыз және жазылмасаңыз мекенжайды сақтамаймыз.",
    badAddress: "Бұл Solana әмиянының мекенжайына ұқсамайды: онда 32–44 әріп пен сан болады.",
    currency: "Валюта",
    language: "Тіл",
    theme: "Тақырып",
    howLink: "Қалай есептейміз",
    loading: {
      balances: "Монеталарыңызды санап жатырмыз…",
      tokens: "Токендеріңізді анықтап жатырмыз…",
      history: "Осы аптадағы операцияларды оқып жатырмыз…",
      prices: "Бір апта бұрынғы бағаларды тексеріп жатырмыз…",
      explain: "Неге өзгергенін анықтап жатырмыз…",
      done: "Дайын!",
    },
    loadingNote: "Үлкен әмияндар сәл ұзағырақ жүктеледі. Әдетте 5–20 секунд.",
    error: "Қазір әмиянды оқу мүмкін болмады. Бір минуттан кейін қайталап көріңіз.",
    retry: "Қайталау",
    tapHint: "Оң жақты басыңыз — әрі қарай, сол жақты — артқа",
    pause: "Кідірту",
    play: "Жалғастыру",
    share: "Бөлісу",
    shareX: "X-те жариялау",
    download: "Суретті сақтау",
    copyLink: "Сілтемені көшіру",
    copied: "Көшірілді",
    close: "Жабу",
    next: "Әрі қарай",
    prev: "Артқа",
    attribution: "Деректерді CoinGecko ұсынған",
    disclaimer: "Тек ақпарат үшін. Қаржылық кеңес емес.",
    card1Title: "Криптодағы аптаңыз",
    worthNow: "Әмияныңыздың құны",
    now: "дәл қазір",
    tokensCount: (n: number) => `Бағасы бар токендер: ${n}`,
    trades: (n: number) => (n === 0 ? "Бұл аптада мәміле болған жоқ." : `Осы аптадағы мәмілелер: ${n}.`),
    grew: "Ақшаңыз өсті:",
    shrank: "Ақшаңыз азайды:",
    same: "Ақшаңыз өзгерген жоқ",
    forWeek: (x: number | null) => `Бұл апта ішінде ${p(x, { sign: true })}.`,
    ifNothing: "Ештеңе істемегенде",
    yourTrades: "Өз мәмілелеріңіз бен комиссиялар",
    youAdded: "Салғаныңыз",
    youTook: "Шығарғаныңыз",
    notCounted: "Салған немесе шығарған ақша пайда да, шығын да болып есептелмейді.",
    own: "Сізде не бар",
    more: (n: number) => `және тағы ${n}`,
    cantPrice: (n: number) => `Әзірге бағасы жоқ: ${n}`,
    hiddenJunk: (n: number) => `Жасырылған қоқыс токендер: ${n}`,
    showHidden: "Көрсету",
    best: "Ең жақсысы",
    heldUp: "Ең жақсы ұсталғаны",
    worst: "Ең нашары",
    fellLeast: "Ең аз түскені",
    onlyOne: "Салыстыруға ештеңе жоқ: тек бір токен айтарлықтай өзгерді.",
    noMovers: "Бұл аптада бірде-бір токен айтарлықтай өзгермеді.",
    whyTitle: "Әмияныңызды не қозғады",
    market: "Нарық осы аптада",
    followsSol: (x: number) => `Ақшаңыздың ${Math.round(x)}%-ы Solana бағасымен бірге қозғалады.`,
    biggest: (sym: string, res: string) => `Ең үлкен өзгеріс ${sym} токенінен: ${res}.`,
    riskTitle: "Жиынтығыңыз қаншалықты тәуекелді",
    riskStable: "Долларлық монеталар",
    riskSol: "Solana",
    riskBig: "Ірі токендер",
    riskSmall: "Ұсақ, тәуекелді токендер",
    riskLine: (x: number) => `Ақшаңыздың ${Math.round(x)}%-ы ұсақ, тәуекелді токендерде.`,
    riskNone: "Ұсақ, тәуекелді токендерде ақшаңыз жоқ.",
    takeawayTitle: "Апта бір жолда",
    subscribe: "Әр дүйсенбі сайын алу",
    cleanDust: (n: number) => `Ұсақ қалдықтарды тазалау (${n})`,
    another: "Басқа әмиянды көру",
    sources: "Бұл сандар қайдан алынды",
    weekNote: "Соңғы 7 күн, бүгінгі бағам бойынша.",
    tip: {
      token: "Токен — Solana желісіндегі монета: мысалы, SOL, USDC немесе мемкоин.",
      stable: "Құны шамамен $1 болатын монета, мысалы USDC.",
      longTail: "CoinGecko тізімінде жоқ, 30 күннен жас немесе саудаға $250 000-нан аз ақша қойылған токендер. Бағасы бірнеше сағатта күрт өсуі не құлауы мүмкін.",
      liquidity: "Токенді сатып алуға не сатуға дайын ақша көлемі. Аз болса, шағын мәміленің өзі бағаны қатты қозғайды.",
      cantPrice: "Бұл токендердің сенімді бағасы табылмады (CoinGecko-да бағасы жоқ немесе саудасы тым аз). Олар қорытындыға кірмейді.",
      junk: "Сұраусыз жіберілген токендер, атақты монеталардың жалған көшірмелері және CoinGecko ешқашан көрмеген токендер. Көбіне алаяқтық — оларға тиіспеңіз.",
      trades: "Осы аптадағы айырбастар, желі комиссиялары және осы аптада сатып алынған монеталар.",
      ifNothing: "Бір апта бұрынғы монеталарыңызды жай ұстап тұрсаңыз, қанша табар не жоғалтар едіңіз.",
    },
    reason: (r: Reason, sym: string): string => {
      switch (r.code) {
        case "flat": return `${sym} бағасы дерлік өзгермеді (${p(r.change, { sign: true })}).`;
        case "stable": return `${sym} АҚШ долларына байланған, сондықтан бағасы өзгермейді.`;
        case "is_sol": return `Solana осы аптада ${p(Math.abs(r.sol))} ${up(r.sol) ? "өсті" : "түсті"}${r.withBtc && r.btc !== null ? `, бүкіл крипто нарықпен бірге: Bitcoin ${p(Math.abs(r.btc))} ${up(r.btc) ? "өсті" : "түсті"}.` : "."}`;
        case "with_sol": return `Негізінен Solana ${p(Math.abs(r.sol))} ${up(r.sol) ? "өскендіктен" : "түскендіктен"}: ${sym} әдетте Solana-мен бірге қозғалады.`;
        case "category": return `Ұқсас токендер (${r.category}) осы аптада орта есеппен ${p(Math.abs(r.categoryChange))} ${up(r.categoryChange) ? "өсті" : "түсті"}.`;
        case "more_trading": return `${sym} саудасы өткен аптамен салыстырғанда ${p(r.volumeChange)} өсті — сатып алушы мен сатушы көбейді.`;
        case "less_trading": return `${sym} саудасы өткен аптамен салыстырғанда ${p(Math.abs(r.volumeChange))} азайды — сатып алушылар азайды.`;
        case "against_sol": return `Ол Solana-ға қарама-қарсы қозғалды (${p(r.sol, { sign: true })}), яғни бұл өз қозғалысы.`;
        case "unclear": return "Деректерде анық себеп жоқ.";
      }
    },
    moved: (sym: string, x: number | null) => (x === null ? sym : `${sym} ${p(Math.abs(x ?? 0))} ${x >= 0 ? "өсті" : "түсті"}.`),
    takeaway: (t: Takeaway): string => {
      switch (t.code) {
        case "empty": return "Бұл әмиян қазір бос. Қалай жұмыс істейтінін көру үшін демо әмиянды ашыңыз.";
        case "mostly_long_tail": return `Ақшаңыздың ${Math.round(t.pct)}%-ы ұсақ, тәуекелді токендерде. Олар бір күнде қатты құбылуы мүмкін.`;
        case "mostly_stable": return `Ақшаңыздың ${Math.round(t.pct)}%-ы долларлық монеталарда, сондықтан әмияныңыз нарыққа аз тәуелді.`;
        case "followed_sol": return `Әмияныңыз негізінен Solana-мен бірге қозғалады. Осы аптада Solana ${p(Math.abs(t.sol))} ${up(t.sol) ? "өсті" : "түсті"}, әмияныңыз да соған ілесті.`;
        case "dust": return `Сізде құны жоқтың қасы ${t.count} ұсақ қалдық бар. Оларды бір рет тазалауға болады.`;
        case "best_token": return `${t.symbol} — аптаның жұлдызы: ${p(t.change, { sign: true })}.`;
        case "quiet": return "Әмияныңыз үшін тыныш апта.";
      }
    },
  };
}

export function getDict(lang: Lang): Dict {
  const p: P = (x, o) => pct(x, lang, o);
  return lang === "ru" ? ru(p) : lang === "kk" ? kk(p) : en(p);
}

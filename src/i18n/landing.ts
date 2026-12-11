import type { Lang } from "./format";

const en = {
  eyebrow: "Weekly recap for Solana wallets",
  titleA: "Your wallet’s week,",
  titleB: "as a short story.",
  howTitle: "Three steps. No crypto words.",
  steps: [
    ["Paste an address", "Or connect a wallet. We only read public data — no keys, no signatures."],
    ["We do the math", "Prices at the exact hour of every move, deposits and withdrawals taken out."],
    ["Watch your story", "Seven short cards: what you own, what changed, why, and one clear takeaway."],
  ],
  bentoTitle: "Made for people who don’t speak crypto.",
  bento: {
    money: ["In your own money", "Tenge, euro, rupee — 60+ currencies, so “+3,200 ₸” means something."],
    why: ["The “why”, in plain words", "Only from real numbers: Solana’s move, the token’s group, trading activity. If the data is unclear, we say so."],
    share: ["Share any card", "Every card is an image for X. The whole story is a Blink."],
    weekly: ["Every Monday", "Get a fresh story in Telegram. Stop any time."],
    dust: ["Clean up leftovers", "Turn tiny balances into USDC. You see the result first and sign yourself."],
    privacy: ["Read-only", "We never store your address unless you subscribe."],
  },
  whyBubble: "SOL fell 6%, and your tokens followed it.",
  ctaTitle: "See how your week went.",
  ctaSub: "Takes about ten seconds.",
  sample: { week: "Your week", worth: "Your wallet is worth", grew: "Your money grew by", grewSub: "+0.8% this week", best: "Held up best", bestWhy: "More people traded it this week.", own: "What you own", why: "Why it moved", risky: "How risky", riskyLine: "10% in small, risky tokens.", line: "Your wallet mostly moves with Solana.", monday: "Every Monday", ready: "Your new week is ready:" },
};

const ru: typeof en = {
  eyebrow: "Недельный обзор Solana-кошелька",
  titleA: "Неделя вашего кошелька —",
  titleB: "короткой историей.",
  howTitle: "Три шага. Без крипто-жаргона.",
  steps: [
    ["Вставьте адрес", "Или подключите кошелёк. Мы читаем только открытые данные — без ключей и подписей."],
    ["Мы всё посчитаем", "Цены на час каждой операции, пополнения и выводы учтены отдельно."],
    ["Смотрите историю", "Семь коротких карточек: что у вас есть, что изменилось, почему и главный вывод."],
  ],
  bentoTitle: "Для тех, кто не говорит на языке крипты.",
  bento: {
    money: ["В вашей валюте", "Тенге, рубли, евро — 60+ валют, чтобы «+3 200 ₸» было понятно."],
    why: ["«Почему» простыми словами", "Только из реальных цифр: движение Solana, группа токена, объём торгов. Если причина неясна — так и пишем."],
    share: ["Делитесь карточками", "Каждая карточка — картинка для X. Вся история — Blink."],
    weekly: ["Каждый понедельник", "Новая история в Telegram. Отписаться можно в любой момент."],
    dust: ["Уберите мелочь", "Крошечные остатки → USDC. Сначала видите результат, подписываете сами."],
    privacy: ["Только чтение", "Мы не храним адрес, если вы не подписались."],
  },
  whyBubble: "SOL упал на 6%, и ваши токены пошли за ним.",
  ctaTitle: "Посмотрите, как прошла ваша неделя.",
  ctaSub: "Это займёт около десяти секунд.",
  sample: { week: "Ваша неделя", worth: "Ваш кошелёк стоит", grew: "Ваши деньги выросли на", grewSub: "+0,8% за неделю", best: "Лучше всех", bestWhy: "Им больше торговали на этой неделе.", own: "Что у вас есть", why: "Почему изменилось", risky: "Насколько рискованно", riskyLine: "10% — в мелких рискованных токенах.", line: "Ваш кошелёк в основном движется вместе с Solana.", monday: "Каждый понедельник", ready: "Ваша новая неделя готова:" },
};

const kk: typeof en = {
  eyebrow: "Solana әмиянының апталық шолуы",
  titleA: "Әмияныңыздың аптасы —",
  titleB: "қысқа әңгіме түрінде.",
  howTitle: "Үш қадам. Крипто-жаргонсыз.",
  steps: [
    ["Мекенжайды қойыңыз", "Немесе әмиянды қосыңыз. Тек ашық деректерді оқимыз — кілтсіз, қолтаңбасыз."],
    ["Біз есептейміз", "Әр операция сағатындағы баға, толықтыру мен шығару бөлек ескеріледі."],
    ["Әңгімені қараңыз", "Жеті қысқа карточка: не бар, не өзгерді, неге және басты қорытынды."],
  ],
  bentoTitle: "Крипто тілін білмейтіндерге арналған.",
  bento: {
    money: ["Өз валютаңызда", "Теңге, рубль, еуро — 60+ валюта, «+3 200 ₸» түсінікті болу үшін."],
    why: ["«Неге» — қарапайым тілмен", "Тек нақты сандардан: Solana қозғалысы, токен тобы, сауда көлемі. Себеп анық болмаса — солай жазамыз."],
    share: ["Карточкамен бөлісіңіз", "Әр карточка — X үшін сурет. Бүкіл әңгіме — Blink."],
    weekly: ["Әр дүйсенбі", "Telegram-да жаңа әңгіме. Кез келген уақытта тоқтатуға болады."],
    dust: ["Ұсақ қалдықтарды тазалаңыз", "Кішкентай қалдықтар → USDC. Алдымен нәтижені көресіз, өзіңіз қол қоясыз."],
    privacy: ["Тек оқу", "Жазылмасаңыз, мекенжайды сақтамаймыз."],
  },
  whyBubble: "SOL 6%-ға түсті, токендеріңіз соның артынан ерді.",
  ctaTitle: "Аптаңыз қалай өткенін көріңіз.",
  ctaSub: "Шамамен он секунд.",
  sample: { week: "Сіздің аптаңыз", worth: "Әмияныңыздың құны", grew: "Ақшаңыз өсті:", grewSub: "Аптада +0,8%", best: "Ең жақсысы", bestWhy: "Бұл аптада көбірек саудаланды.", own: "Сізде не бар", why: "Неге өзгерді", risky: "Қаншалықты тәуекелді", riskyLine: "10% — ұсақ тәуекелді токендерде.", line: "Әмияныңыз негізінен Solana-мен бірге қозғалады.", monday: "Әр дүйсенбі", ready: "Жаңа аптаңыз дайын:" },
};

export const landingCopy = (lang: Lang) => ({ en, ru, kk })[lang];

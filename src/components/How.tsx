"use client";
import { useSettings } from "./Settings";
import { Footer, TopBar } from "./Chrome";
import { THRESHOLDS } from "@/lib/explain";

type Section = { h: string; p: string[] };

const CONTENT: Record<"en" | "ru" | "kk", { title: string; intro: string; sections: Section[] }> = {
  en: {
    title: "How we calculate",
    intro: "Everything here is read from the Solana blockchain and priced with CoinGecko data. Nothing is guessed. If we can't tell, we say so.",
    sections: [
      { h: "1. What you own now", p: ["We read your wallet's SOL and every token account (including the newer Token-2022 kind) straight from the Solana blockchain.", "We hide NFTs and junk tokens (fake copies of famous coins, tokens sent without asking, tokens CoinGecko has never seen). Tokens with no reliable price are listed as \"can't price yet\" and left out of totals — never counted as zero."] },
      { h: "2. What you owned a week ago", p: ["We read every transaction from the last 7 days and undo them, one by one, from today's balances. That gives your balances exactly 7 days ago."] },
      { h: "3. Prices at the right moment", p: ["Each token is priced by CoinGecko at the right hour: the price 7 days ago for your start, today's price for your end, and the price at the time of each transfer. Coins CoinGecko lists use its market price; smaller tokens use their trading price on Solana exchanges (GeckoTerminal data, also from CoinGecko)."] },
      { h: "4. Your result", p: ["Result = value now − value a week ago − (money you added − money you took out).", "Adding money is not profit and taking money out is not a loss. Swaps inside your wallet are not counted as money in or out.", "The percentage uses the Modified Dietz method: money added late in the week counts less than money that was there all week.", "\"If you had done nothing\" = what your coins from a week ago would have gained or lost. \"Your own trades and fees\" is everything else: swaps, timing, network fees and new buys."] },
      { h: "5. Why something moved", p: [`We compare each token with Solana's price hour by hour. If they move together (correlation of ${THRESHOLDS.corrMin} or more) and Solana's move explains at least half of the token's move, we say it moved with Solana.`, `We check how the token's group on CoinGecko (for example \"Solana Meme\") did this week — if the group moved ${THRESHOLDS.categoryMinPct}% or more in the same direction, we say so.`, `We compare trading this week with last week (more than double on a rise, or half or less on a fall).`, "If none of these fit, we write \"No clear reason in the data\". We never make up news."] },
      { h: "6. Small, risky tokens", p: ["A token counts as small and risky if CoinGecko doesn't list it, if it is less than 30 days old, or if less than $250,000 is ready for trading it."] },
      { h: "7. Your currency", p: ["All maths is done in US dollars and converted at today's exchange rate from CoinGecko. CoinGecko has no price history in some currencies (for example tenge), so we use today's rate for all of them — this way changes in the currency itself don't show up as gains or losses in your coins."] },
      { h: "Limits", p: ["We look at the last 7 days only. Very large wallets: we check up to 300 tokens and 400 transactions. Staked SOL in separate stake accounts is not included. Tiny tokens can have patchy price history.", "Read-only: we never ask for keys. We don't store your address unless you subscribe to the weekly digest.", "For information only. Not financial advice."] },
    ],
  },
  ru: {
    title: "Как мы считаем",
    intro: "Всё здесь прочитано из блокчейна Solana и оценено по данным CoinGecko. Мы ничего не угадываем. Если не знаем — так и пишем.",
    sections: [
      { h: "1. Что у вас есть сейчас", p: ["Мы читаем SOL и все токен-счета кошелька (включая новый тип Token-2022) прямо из блокчейна Solana.", "NFT и мусорные токены (подделки известных монет, присланные без спроса, неизвестные CoinGecko) мы скрываем. Токены без надёжной цены показываем как «пока без цены» и не включаем в итоги — но и не считаем нулём."] },
      { h: "2. Что было неделю назад", p: ["Мы читаем все операции за 7 дней и по очереди «откатываем» их от сегодняшних балансов. Так получаются точные балансы 7 дней назад."] },
      { h: "3. Цены в нужный момент", p: ["Каждый токен оценивается по CoinGecko в нужный час: цена 7 дней назад — для начала, сегодняшняя — для конца, и цена в момент каждого перевода. Для монет из каталога CoinGecko берём рыночную цену, для мелких токенов — цену торгов на биржах Solana (данные GeckoTerminal, тоже от CoinGecko)."] },
      { h: "4. Ваш результат", p: ["Результат = стоимость сейчас − стоимость неделю назад − (пополнения − выводы).", "Пополнение — не прибыль, вывод — не убыток. Обмены внутри кошелька не считаются ни пополнением, ни выводом.", "Процент считается методом Modified Dietz: деньги, добавленные в конце недели, весят меньше, чем те, что были всю неделю.", "«Если бы вы ничего не делали» — сколько заработали бы или потеряли ваши монеты недельной давности. «Ваши сделки и комиссии» — всё остальное: обмены, момент сделок, комиссии сети и новые покупки."] },
      { h: "5. Почему что-то двигалось", p: [`Мы сравниваем каждый токен с ценой Solana по часам. Если они движутся вместе (корреляция от ${THRESHOLDS.corrMin}) и движение Solana объясняет хотя бы половину движения токена — пишем, что он двигался вместе с Solana.`, `Смотрим, как за неделю сходила группа токена на CoinGecko (например, «Solana Meme»): если группа сдвинулась на ${THRESHOLDS.categoryMinPct}% и больше в ту же сторону — пишем об этом.`, "Сравниваем объём торгов с прошлой неделей (больше чем вдвое при росте или вдвое меньше при падении).", "Если ничего не подходит, пишем «В данных нет явной причины». Новости мы не выдумываем."] },
      { h: "6. Мелкие рискованные токены", p: ["Токен считается мелким и рискованным, если его нет в каталоге CoinGecko, ему меньше 30 дней или на торговлю им выставлено меньше $250 000."] },
      { h: "7. Ваша валюта", p: ["Все расчёты идут в долларах США и переводятся по сегодняшнему курсу CoinGecko. Для некоторых валют (например, тенге) у CoinGecko нет истории цен, поэтому для всех валют используем сегодняшний курс — так колебания самой валюты не выглядят прибылью или убытком в монетах."] },
      { h: "Ограничения", p: ["Смотрим только последние 7 дней. Очень большие кошельки: проверяем до 300 токенов и 400 операций. SOL в отдельных стейкинг-счетах не учитывается. У совсем мелких токенов история цен бывает неполной.", "Только чтение: ключи мы не просим. Адрес не храним, если вы не подписались на еженедельную рассылку.", "Только для информации. Не финансовый совет."] },
    ],
  },
  kk: {
    title: "Қалай есептейміз",
    intro: "Мұндағының бәрі Solana блокчейнінен оқылады және CoinGecko деректерімен бағаланады. Ештеңе болжанбайды. Білмесек — солай жазамыз.",
    sections: [
      { h: "1. Қазір сізде не бар", p: ["Әмиянның SOL-ын және барлық токен шоттарын (жаңа Token-2022 түрін қоса) тікелей Solana блокчейнінен оқимыз.", "NFT мен қоқыс токендерді (атақты монеталардың жалған көшірмелері, сұраусыз жіберілгендер, CoinGecko білмейтіндер) жасырамыз. Сенімді бағасы жоқ токендер «әзірге бағасы жоқ» деп көрсетіледі және қорытындыға кірмейді — нөл деп те саналмайды."] },
      { h: "2. Бір апта бұрын не болды", p: ["Соңғы 7 күндегі барлық операцияларды оқып, бүгінгі баланстан біртіндеп кері шегереміз. Осылай 7 күн бұрынғы нақты баланс шығады."] },
      { h: "3. Дәл сол сәттегі бағалар", p: ["Әр токен CoinGecko бойынша керекті сағатта бағаланады: басы үшін 7 күн бұрынғы баға, соңы үшін бүгінгі баға және әр аударым сәтіндегі баға. CoinGecko тізіміндегі монеталарға нарықтық баға, ұсақ токендерге Solana биржаларындағы сауда бағасы алынады (GeckoTerminal деректері, бұл да CoinGecko-дан)."] },
      { h: "4. Нәтижеңіз", p: ["Нәтиже = қазіргі құн − бір апта бұрынғы құн − (салғаныңыз − шығарғаныңыз).", "Ақша салу — пайда емес, шығару — шығын емес. Әмиян ішіндегі айырбастар салу да, шығару да болып саналмайды.", "Пайыз Modified Dietz әдісімен есептеледі: апта соңында салынған ақша апта бойы тұрған ақшадан аз салмақ береді.", "«Ештеңе істемегенде» — бір апта бұрынғы монеталарыңыз қанша табар не жоғалтар еді. «Өз мәмілелеріңіз бен комиссиялар» — қалғанының бәрі: айырбастар, уақыты, желі комиссиялары және жаңа сатып алулар."] },
      { h: "5. Неге қозғалды", p: [`Әр токенді Solana бағасымен сағат сайын салыстырамыз. Бірге қозғалса (корреляция ${THRESHOLDS.corrMin} не одан жоғары) және Solana қозғалысы токен қозғалысының кемінде жартысын түсіндірсе — Solana-мен бірге қозғалды деп жазамыз.`, `Токеннің CoinGecko-дағы тобы (мысалы, «Solana Meme») аптада қалай өзгергенін қараймыз: топ сол бағытта ${THRESHOLDS.categoryMinPct}% не одан көп өзгерсе — соны жазамыз.`, "Сауда көлемін өткен аптамен салыстырамыз (өскенде екі еседен көп, түскенде екі есе аз).", "Ешқайсысы сай келмесе, «Деректерде анық себеп жоқ» деп жазамыз. Жаңалық ойдан шығармаймыз."] },
      { h: "6. Ұсақ, тәуекелді токендер", p: ["Токен CoinGecko тізімінде болмаса, 30 күннен жас болса немесе саудаға $250 000-нан аз ақша қойылса, ол ұсақ әрі тәуекелді болып саналады."] },
      { h: "7. Валютаңыз", p: ["Барлық есеп АҚШ долларымен жүргізіліп, CoinGecko-ның бүгінгі бағамымен аударылады. Кейбір валюталар (мысалы, теңге) үшін CoinGecko-да баға тарихы жоқ, сондықтан барлық валютаға бүгінгі бағамды қолданамыз — осылай валютаның өз ауытқуы монеталардағы пайда не шығын болып көрінбейді."] },
      { h: "Шектеулер", p: ["Тек соңғы 7 күнді қараймыз. Өте үлкен әмияндарда 300 токенге және 400 операцияға дейін тексереміз. Бөлек стейкинг шоттарындағы SOL есепке кірмейді. Өте ұсақ токендердің баға тарихы толық болмауы мүмкін.", "Тек оқу: кілт сұрамаймыз. Апталық таратылымға жазылмасаңыз, мекенжайыңызды сақтамаймыз.", "Тек ақпарат үшін. Қаржылық кеңес емес."] },
    ],
  },
};

export function How() {
  const { lang } = useSettings();
  const c = CONTENT[lang];
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-10 pt-6">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{c.title}</h1>
        <p className="mt-4 text-lg text-muted">{c.intro}</p>
        <div className="mt-8 space-y-8">
          {c.sections.map((s) => (
            <section key={s.h}>
              <h2 className="font-display text-xl font-bold">{s.h}</h2>
              {s.p.map((x, i) => (
                <p key={i} className="mt-2 leading-relaxed">{x}</p>
              ))}
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

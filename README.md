# Wallet Wrapped

**Your Solana wallet's week, as a short story.** Paste any wallet address and get seven swipeable cards: what you own, how much your money grew or shrank, your best and worst token and *why* in plain words, how much sits in small risky tokens, and one clear takeaway. Shown in your own currency (tenge, euro, rupee and 60+ more), in English, Russian or Kazakh.

Built for the Long Tail hackathon (CoinGecko API × Superteam), Consumer Apps track.

**Live:** https://wallet-wrapped-nine.vercel.app · **Telegram:** [@walletwrappedbot](https://t.me/walletwrappedbot) · **Demo video:** _coming soon_

| Landing | Story card | Share card (RU, KZT) |
|---|---|---|
| ![Landing](docs/screens/landing.jpg) | ![Best and worst token](docs/screens/story-best-worst.jpg) | ![Share card](docs/screens/share-card-ru-kzt.png) |

## What it does

- **One input, one flow.** Paste an address, connect a wallet, or try a demo wallet. It's read-only: no keys or signatures are needed to see your week.
- **Plain words.** The cards say "Your money grew by 3,200 ₸", not "PnL +0.8%". A "?" next to a term explains it in one sentence.
- **Honest "why".** Explanations come only from computed facts (see below). When the data shows no clear cause, the card says so.
- **Share.** Every card is a 1200×630 image for X. The whole week is a **Blink** (Solana Action) that unfurls in blink-aware clients.
- **Clean up leftovers.** Swap balances under $1 into USDC through Jupiter, and close empty token accounts to get their ~0.002 SOL deposit back. You see the expected result first and sign each step in your own wallet. Nothing trades automatically.
- **Every Monday.** A Telegram bot sends the new week's card and summary (`/start <address>`, `/currency kzt`, `/lang ru`, `/stop`).
- **Mobile-first.** Dark and light themes, keyboard and screen-reader friendly, respects reduced motion.

## Setup (≤ 5 minutes)

```bash
git clone https://github.com/heyyAzamat/wallet-wrapped && cd wallet-wrapped
npm install
cp .env.example .env.local     # fill in COINGECKO_API_KEY at least; everything else is optional
npm run dev                    # http://localhost:3000
npm run typecheck && npm test  # types + unit tests (balances, PnL, prices, explanations, Blink, dust)
npm run wrapped -- <address>   # print a wallet's report in the terminal
```

Without any keys the app still runs. It uses CoinGecko's keyless public API (on-chain data via the public GeckoTerminal API) and the public Solana RPC. We tested this from a fresh clone: the demo wallet's report took about 4 minutes instead of about 10 seconds. It is also less complete, because hourly prices of unlisted tokens need a key, so more tokens show as "can't price yet". With a CoinGecko key and a free [Helius](https://helius.dev) RPC URL in `SOLANA_RPC_URL`, the same report takes about 10 seconds.

**Deploy (Vercel):** import the repo and set the env vars from `.env.example`. For the weekly digest, add Upstash Redis from the Vercel Marketplace and a `TELEGRAM_BOT_TOKEN`, then run `npm run tg:webhook` once. The cron job in `vercel.json` runs Mondays at 09:00 UTC.

## How the CoinGecko API is used

| Endpoint | What for |
|---|---|
| `/onchain/networks/solana/tokens/multi/{mints}?include=top_pools` | Names, logos, DEX price, liquidity, 24h volume and pool age for every token in the wallet (up to 30 per call). This is what lets us price long-tail tokens that aren't listed. |
| `/simple/price` | Current price and 24h change of listed coins |
| `/coins/{id}/market_chart/range` | Hourly prices of listed coins over the last two weeks (price at each transaction, start-of-week value, correlation with SOL) |
| `/onchain/networks/solana/tokens/{mint}/ohlcv/hour` | Hourly prices and volume of unlisted tokens, from their DEX pools |
| `/coins/{id}`, `/coins/categories/list`, `/coins/markets?category=` | A token's group (e.g. "Liquid Staking") and how that group did this week |
| `/global` | Whole-market context |
| `/exchange_rates` | Converting USD into 60+ local currencies, including KZT and UZS, which `/simple/supported_vs_currencies` doesn't list |

All calls go through one client (`src/lib/coingecko.ts`) with:
- an in-memory TTL cache and de-duplication of identical in-flight requests
- a request pacer
- retries with backoff on 429/5xx that honour `retry-after`

If the key is rejected (for example, a trial key expiring), the client switches to the keyless public API (and GeckoTerminal for on-chain data) at a slower pace instead of failing. "Data provided by CoinGecko" appears on every screen and every share image.

## How Solana is used

- **Reading the wallet** over plain JSON-RPC (any provider works):
  - `getBalance` and `getTokenAccountsByOwner` for both the Token and Token-2022 programs
  - `getSignaturesForAddress` + `getTransaction` (jsonParsed) for the week's activity

  Incoming SPL transfers don't include the owner's address in the transaction, so the token accounts of priced holdings are scanned as well.
- **Blink / Solana Actions:**
  - `/actions.json` maps `/w/<address>` to `/api/actions/wrapped/<address>`
  - GET returns the week's card (square image, title, plain-words description)
  - two `external-link` actions: open the story; see your own week (takes an address parameter)
  - an optional `transaction` action: a Memo transaction that saves the week's result in your wallet history; the user pays only the network fee, and it chains to a `completed` state
  - CORS and `X-Action-Version` / `X-Blockchain-Ids` headers per the Actions spec
- **Wallet Adapter** (Wallet Standard auto-detection) to connect and sign.
- **Jupiter Swap API v2** for leftovers:
  - `/order` → the user signs the returned transaction → `/execute`
  - the output is fixed to USDC
  - quotes with price impact over 5% are skipped
  - a fresh quote is fetched right before each signature
- **Empty accounts** are closed with SPL Token `CloseAccount` instructions (up to 20 per transaction). This covers classic SPL accounts only; frozen accounts and accounts controlled by another close authority are skipped.

## How the weekly result is calculated

The week is the last 7 days. All math is in USD with historical hourly prices, then converted to your currency at today's rate.

1. **Balances at the start of the week** = balances now − every change in this week's transactions (fees and rent included).
2. **Start value V0** = start balances × prices one week ago. **End value V1** = balances now × prices now.
3. **Money in/out**: deposits and withdrawals, valued at the price at that hour. Swaps between two priced tokens are not flows. A swap into or out of a token we can't price counts as money out or in. Flows under $0.01 (spam airdrops) are ignored.
4. **Result = V1 − V0 − (money in − money out).** Adding $100 is not "profit".
5. **Percent** uses the Modified Dietz method, which weights each flow by how long it was in the wallet.
6. **Split:**
   - "If you had done nothing" = Σ start balance × (price now − price a week ago)
   - "Your own trades and fees" = the rest

**Why it moved** (rules in `src/lib/explain.ts`, thresholds on the in-app "How we calculate" page):
- *followed Solana* when hourly correlation with SOL is ≥ 0.5 and β-weighted SOL share ≥ 0.5
- *its group moved* when the token's CoinGecko category moved ≥ 5% the same way
- *more/less trading* when volume changed by +100% / −50% versus the previous week
- *against Solana*
- otherwise *"no clear reason in the data"*

**Small, risky tokens** are tokens that meet any of these:
- not listed on CoinGecko
- under $250k pool liquidity
- a pool younger than 30 days

**Hidden:** NFTs, spam (no market data, look-alike names of famous tokens, hidden Unicode tricks) and empty accounts. They are counted, not valued. Tokens with no reliable price show "can't price yet".

## Limitations (honest)

- One week only, ending now (rolling 7 days, not calendar weeks).
- Very active wallets: we read up to 400 transactions and the top 40 token accounts. When this cap is hit, the result can be incomplete and the coverage numbers in the report show it.
- Prices are hourly. A trade and its round trip within the same hour can look slightly off.
- Tokens without a CoinGecko on-chain price or with under $1k liquidity can't be valued, and their swaps count as money in/out.
- Explanations are correlations, not proof. They describe what moved together, not what caused it.
- Staking, lending and LP positions inside protocols aren't valued; only wallet balances are.
- The Telegram digest needs a bot token and a subscriber store (Upstash) to run in production.
- "Clean up leftovers" was built against the Jupiter v2 API and is meant to be tried with cents first.
- Not financial advice.

## Privacy

Read-only by default. Addresses are not stored anywhere unless you subscribe to the Telegram digest. Reports are cached in memory for 10 minutes, keyed by a hash of the address. `/stop` deletes your address.

## Project layout

```
src/lib/        coingecko · solana · wallet · history · pnl · prices · explain · report · blink · dust · jupiter · telegram
src/app/        pages (/, /w/[address], /how, /dust) and API routes (wrapped, og, actions, dust, telegram, cron)
src/components/ Story cards, share sheet, landing, settings (currency/language/theme)
src/i18n/       en / ru / kk texts and money formatting
tests/          vitest unit tests
docs/           DEMO_SCRIPT.md, screenshots
```

## Credits

Market and on-chain data provided by [CoinGecko](https://www.coingecko.com/en/api). Swaps by [Jupiter](https://jup.ag). Font: Inter Tight (SIL OFL 1.1, see `assets/fonts/OFL.txt`).

License: MIT

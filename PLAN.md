# Wallet Wrapped — PLAN

Track: **Consumer Apps** · Long Tail hackathon (CoinGecko API × Superteam, Solana) · deadline **15 Dec 2026 23:59 UTC**.
Today: 11 Dec, so about 4.5 days.

> Your Solana wallet's week as a 6-card story, in plain words and in your own currency. Comes back every Monday.

No LLM in the product. Every sentence comes from computed facts through templates (EN/RU/KZ). That means it needs no AI key and can't make up a reason.

---

## 0. What I verified (11 Dec, live calls with the hackathon key)

Base `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. The key allows 500 req/min and has ~476k of 500k monthly credits left (shared with TailGuard and Rug Radar).

| Endpoint | Result | Used for |
|---|---|---|
| `GET /simple/price?ids=…&vs_currencies=usd,eur,kzt,rub&include_24hr_change=true` | 200, **KZT works** | current prices of CoinGecko-listed coins (SOL, majors) |
| `GET /simple/supported_vs_currencies` | 200 | list of 63 fiats. It **does not include KZT/UZS** |
| `GET /exchange_rates` | 200, **includes KZT ₸, UZS, RUB, EUR…** (BTC-based rates, with name and unit symbol) | fiat conversion and currency picker (name and symbol) |
| `GET /coins/{id}/market_chart?vs_currency=kzt` | **400 invalid vs_currency** | so historical prices are fetched in USD and converted to the local currency (see §3) |
| `GET /simple/token_price/solana?contract_addresses=…&vs_currencies=usd` | 200 | prices by mint for listed tokens |
| `GET /onchain/simple/networks/solana/token_price/{mints,…}` | 200 | prices of long-tail tokens (DEX price) |
| `GET /onchain/networks/solana/tokens/multi/{mints}?include=top_pools` | 200 | batch metadata: name, symbol, image, decimals, `coingecko_coin_id`, liquidity, 24h volume |
| `GET /onchain/networks/solana/tokens/{mint}/info` | 200 | categories, GT score, holders, used for the "risky long-tail" label |
| `GET /coins/solana/contract/{mint}/market_chart/range?vs_currency=usd&from&to` | 200 (hourly) | **historical** prices of listed tokens at tx timestamps and at the week start |
| `GET /onchain/networks/solana/tokens/{mint}/ohlcv/hour?before_timestamp&limit` | 200 | **historical** prices of long-tail tokens (hourly candles) |
| `GET /coins/{id}` (no tickers or market data) | 200, `categories: ["Meme","Solana Meme",…]` | category of listed coins |
| `GET /coins/markets?vs_currency=usd&category=…&price_change_percentage=7d` | 200 | **7-day category performance** for "why it moved" |
| `GET /coins/{id}/market_chart?vs_currency=usd&days=7` (solana, bitcoin) | 200 | SOL/BTC benchmark for correlation |
| `GET /global` | 200 | total market change |

Docs read: CoinGecko reference (endpoints above plus OHLCV/token info), Solana Actions spec types (`@solana/actions-spec` 2.4.2), and **Jupiter Swap V2** (`https://api.jup.ag/swap/v2`):
- `GET /order?inputMint&outputMint&amount&taker` returns a base64 v0 tx plus `requestId`, `outAmount`, `priceImpact`, `errorCode`
- `POST /execute {signedTransaction, requestId}` returns `status`, `signature`, `totalOutputAmount`
- one swap per order; keyless 0.5 rps, free key 1 rps
- error codes 1/2/3 mean no funds, no SOL for gas, or below the gasless minimum

Solana RPC methods: `getBalance`, `getTokenAccountsByOwner` (called twice: SPL Token `Tokenkeg…` and **Token-2022** `TokenzQd…`, `jsonParsed`), `getSignaturesForAddress` (paged with `before`), `getParsedTransaction(s)` (`maxSupportedTransactionVersion: 0`). These are standard methods; I'll test them live in stage 1.

**Attribution:** "Data provided by CoinGecko" linking to `https://www.coingecko.com/en/api` (GeckoTerminal wording for onchain prices). It goes on every story card, every share image, the Blink card, the footer and the "How we calculate" page.

---

## 1. User flow (one flow, nothing else)

```
Landing:  [ paste wallet address ]  [Try a demo wallet]  [Connect wallet]   currency ▾  EN/RU/KZ  ☀/☾
   ↓  friendly loading story ("Counting your coins… Checking last week's prices…") with real progress
Story (tap/swipe, keyboard ←/→, 6–7 cards, progress bars like Instagram stories):
 1. "This week your wallet is worth 412,300 ₸"        (+ how much that changed, one big number)
 2. "Your money grew by 3,200 ₸" / "…shrank by …"     real result after deposits/withdrawals; "Prices did +X, you added Y"
 3. "What you own"                                     top holdings as a simple bar, "can't price yet" group, hidden spam count
 4. "Your best: WIF +18%" · "Your worst: BONK −9%"     each with WHY in one plain sentence
 5. "Why it moved"                                     the week's 1–2 drivers: "Most of your tokens followed Solana, which fell 6%." etc.
 6. "How risky is your mix"                            share in "long-tail" tokens (plain definition with a ? tooltip)
 7. "Takeaway"                                         one line plus actions: Share · Get it every week · Clean up dust
```

Every card has a **Share** button (PNG for X via OG route, also native share sheet) and a "?" tooltip for any unavoidable term.

---

## 2. Architecture

```
Next.js (App Router, TS, Tailwind, Framer Motion) on Vercel
 ├─ app/                       landing, /w/[address] story, /how, /subscribe, /dust
 ├─ app/api/wrapped/[address]  → builds WrappedReport (JSON, cached 10 min per address+week)
 ├─ app/api/og/[address]/[card] → share image per card (next/og, 1200×675 for X, 1080×1920 story)
 ├─ app/api/actions/*  + /actions.json   Solana Actions (Blink)
 ├─ app/api/dust/*             Jupiter quote/execute proxy (keeps optional key server-side)
 ├─ app/api/telegram           grammY webhook: /start, /wrapped <addr>, /stop
 └─ app/api/cron/weekly        Vercel Cron, Monday 09:00 UTC → send digests
lib/
 ├─ coingecko.ts   typed REST client: throttle 400 rpm, retry 429/5xx (retry-after), LRU+TTL cache,
 │                 keyless public-API fallback + "partial data" flag when the key fails/expires
 ├─ solana.ts      RPC client (SOLANA_RPC_URL; optional HELIUS_API_KEY for faster history), retries
 ├─ wallet.ts      balances (SOL + SPL + Token-2022), NFT/spam filter
 ├─ history.ts     this week's txs → per-mint balance deltas → flows (deposit/withdraw/swap)
 ├─ prices.ts      price-at-time for any mint (CG listed → market_chart/range; else onchain OHLCV)
 ├─ fx.ts          USD → local currency (exchange_rates; historical FX proxy, see §3)
 ├─ pnl.ts         pure PnL math (unit-tested)
 ├─ explain.ts     facts → plain sentences (pure, i18n templates, unit-tested)
 └─ store.ts       subscribers only (Upstash Redis or Postgres via env; in-memory file fallback locally)
```

- **Privacy**: read-only by default. Wallet addresses are not stored unless the user subscribes. Report caching is in memory and keyed by a hash of the address. The landing page and "How we calculate" say this.
- **Huge wallets**: cap at 300 token accounts and 1,000 transactions for the week. Fetch and price in parallel batches (multi endpoints take 30 mints per call). If time runs out, the story shows what's ready and says "Big wallet — we checked your top 50 tokens". Requests run in a streaming route so the loading story shows real progress.
- **Empty wallet**: a friendly empty story plus "try the demo wallet".

---

## 3. PnL method (also the "How we calculate" page in plain words)

Window: the last 7 days, [T0 = now − 7d, T1 = now] (weekly digest: Monday to Monday UTC).

1. **End balances B1** come from RPC now (SOL + all token accounts).
2. **This week's transactions** come from `getSignaturesForAddress(owner)` back to T0, **plus** `getSignaturesForAddress(tokenAccount)` for each token account. Incoming SPL transfers touch only the token account, not the owner, so plain RPC misses them otherwise. Helius, if a key is set, replaces this with one enhanced-history call.
3. For each tx, the **owner's balance change per mint** = `postTokenBalances − preTokenBalances` filtered by `owner`, plus SOL change (`postBalances − preBalances` for the owner, with the fee counted as a cost).
4. **Classify** each tx:
   - some mints go up and others go down → **swap/trade** (stays inside the wallet, not a flow)
   - only increases → **deposit (money in)**
   - only decreases → **withdrawal (money out)**
   - fee-only → cost
5. **Start balances B0** = B1 − sum of deltas since T0, per mint.
6. **Values** in USD use prices at the right times: P(mint, T0) for start, current price for end, and P(mint, tx time) for each flow. Each price is the nearest hourly close: CoinGecko `market_chart/range` for listed tokens, onchain token OHLCV otherwise.
7. **Result** = V1 − V0 − (deposits − withdrawals).
   **Weekly return %** = Result / (V0 + time-weighted net flows) (Modified Dietz).
   Split: "**prices moved your money by X**" vs "**you added/removed Y**".
8. **Per token** gives the contribution to the result and the token's own 7-day price change. Best and worst tokens come from this.
9. **Local currency**: everything is computed in USD, then converted.
   - CoinGecko has no KZT historical charts (verified: 400), so the conversion uses **today's rate from `/exchange_rates`** for all values.
   - The page says "we convert at today's rate". A fiat's own weekly move would otherwise look like a gain or loss in your coins.
   - For the 63 currencies in `supported_vs_currencies` I can optionally use real historical rates, from BTC in USD vs BTC in that currency. Decision: **today's rate for all currencies**, so they're consistent and simple, and the page says so.
10. **Can't price**: tokens with no CoinGecko price, or a pool with liquidity under $1k, go into "can't price yet". They're excluded from totals and the excluded count is shown, never counted as zero silently.

**Spam/NFT filter (hidden by default, toggle to show):**
- NFTs: decimals 0 and amount 1, or not on CoinGecko onchain.
- Spam: unsolicited deposits of unpriced tokens, tokens whose name contains a URL or "claim/airdrop", or value < $0.01 with no liquidity.

**Edge cases that get fixture tests:** wrapped SOL (`So111…`) merged with native SOL; closed token accounts during the week (balance went to 0, still counted in B0); stablecoins (price ≈ 1, no noise); Token-2022 accounts; failed txs (`meta.err` means skip, but the fee still counts); a token bought this week (B0 = 0); and the airdrop case.

## 4. "Why it moved" (facts only)

For each meaningful holding (≥ 5% of the wallet, or a best/worst token), computed in `explain.ts`:
- **7-day price change**, and **correlation and β with SOL** from hourly returns
- Share of the move explained by SOL: β × SOL change
- **Category 7-day change**: `/coins/markets?category=` with 7d change, market-cap weighted over the top 20, then compared with the token
- **Volume change**: last 7d vs previous 7d from daily OHLCV
- **Liquidity**: pool reserve now, from `tokens/multi` top_pools. A low reserve leads to the "risky long-tail" label.

Rules pick the strongest supported driver. Its threshold must pass; otherwise the text is "**No clear reason in the data.**" Template examples (EN shown; RU/KZ the same):
- "WIF went up 18%. Most of it came with Solana's rise; Solana-style memecoins as a group rose 12%."
- "BONK fell 9% while the market was flat. Trading volume dropped by half, so fewer people were buying."
- "No clear reason in the data for XYZ's move."

Each sentence links to its facts (the "How we know" popover: numbers, source endpoint, time, "Data provided by CoinGecko").

**Risky long-tail** = not CoinGecko-listed, or pool liquidity < $250k, or token age < 30 days. The rule is shown on the card.

---

## 5. Solana integration
- **Onchain reading** (§3), with Solscan links for any tx shown.
- **Wallet Adapter** (Phantom, Solflare, Backpack via the Wallet Standard) is an alternative to pasting an address, and it's required for dust cleanup.
- **Blink "My Wallet Wrapped"** (Actions spec 2.4, `@solana/actions` headers: CORS, `X-Action-Version`, `X-Blockchain-Ids`, OPTIONS):
  - `/actions.json` maps `/w/*` to `/api/actions/wrapped/*`
  - GET: `icon` = the summary card PNG (result + best/worst, local currency, CoinGecko attribution); `title`/`description` in plain words
  - Linked actions:
    1. **"Get your own Wrapped"**: a wallet-address parameter → `external-link` to `/w/{address}` (no signature)
    2. **"Get it every Monday"**: a Memo tx `wrapped:v1:subscribe` signed by the user (fee only). The chained `links.next` verifies the signature on-chain, then adds a subscription and shows the Telegram deep link.
  - X unfurl needs Dialect registry approval. I'll submit it on day 3; `dial.to/?action=solana-action:…` works meanwhile.
- **Clean up dust** (`/dust`, connected wallet only):
  - Balances worth under $1 (adjustable) with a Jupiter route show as a list with the **expected USDC out**, price impact, fee and "you'll sign N transactions".
  - Each swap is a separate `/order` → wallet `signTransaction` → `/execute`, with live status, results from `totalOutputAmount`, and Solscan links.
  - Tokens with no route, or with price impact > 5%, are skipped and the reason is shown. If the wallet has under ~0.005 SOL for fees, the page says so plainly.
  - Never automatic. **You test it with a few cents of dust from your wallet**, and I document the result.
  - Optional *close empty token accounts* to recover rent: SOL back, plain-language win. If there's time.

## 6. Weekly loop
- **Telegram bot** (grammY webhook on Vercel). `/start` → "send your wallet address" → subscribes → instant first Wrapped. It sends every Monday after that: text summary + card image + "open full story" link. `/currency KZT`, `/lang ru`, `/stop`.
- **Vercel Cron** `0 9 * * 1` hits `/api/cron/weekly` (protected with `CRON_SECRET`). It fans out in batches, retries, and logs sent/failed.
- **Storage**: subscribers only (chat id, address, currency, language). Upstash Redis via Vercel Marketplace; locally a JSON file, so judges need nothing.
- Email (Resend) is optional and only if time allows. It's not in the core plan.

## 7. Design
- Mobile-first story cards (9:16 on phone, centered card on desktop), big numbers, a clean sans font (Inter or Geist), no emoji.
- Dark and light themes from `prefers-color-scheme` with a toggle, plus a "reduce motion" option.
- Framer Motion: card transitions, count-up numbers, bar growth. Keyboard ←/→/Space, focus rings, WCAG AA contrast checked.
- i18n: EN default, RU, KZ (dictionary JSON, numbers via `Intl.NumberFormat` with the currency symbol from `/exchange_rates`; KZT is formatted as "412 300 ₸").
- **Distinct from my other entries**: Rug Radar (B&W mosaic) and TailGuard (dark/lime). The design and code here are written from scratch, and I won't open or copy the Builder Kit recipes.

## 8. Tests (vitest)
- `wallet.test.ts`: balance parsing from recorded RPC fixtures (SPL + Token-2022 + wSOL + NFT + spam)
- `history.test.ts`: tx → deltas → classification (swap, deposit, withdrawal, failed tx, closed account)
- `pnl.test.ts`: hand-computed fixture wallets (buy-and-hold, deposit mid-week, swap, new token, all-unpriced), Modified Dietz, FX conversion
- `prices.test.ts`: nearest-candle lookup, CG-listed vs onchain fallback, cache, retry on 429, keyless degradation
- `explain.test.ts`: each rule, the threshold edge, "no clear reason", RU/EN templates
- `actions.test.ts`: GET/POST/OPTIONS shapes and headers, memo tx
- GitHub Actions: `npm test` + `next build` with no keys

## 9. Stages & schedule

| # | Stage | Done when | Day |
|---|---|---|---|
| 1 | Data layer (CG + RPC clients, cache, retries) | live smoke test on the demo wallet | 11 Dec |
| 2 | Wallet parsing + history + PnL | fixtures pass; CLI `npm run wrapped -- <addr>` prints the report; numbers checked by hand against Solscan for the demo wallet | 11–12 Dec |
| 3 | Explanations + i18n | sentences for 3 real wallets, "no clear reason" path | 12 Dec |
| 4 | Story UI (landing, loading story, 7 cards, currency/lang/theme) | works on phone width; deployed to Vercel | 12–13 Dec |
| 5 | Share cards (OG per card) | PNGs render with attribution | 13 Dec |
| 6 | Blink | GET/POST valid in dial.to; you sign one subscribe Memo | 13 Dec |
| 7 | Dust cleanup (Jupiter) | quote list works; one real cleanup on your wallet with cents | 14 Dec |
| 8 | Weekly digest (bot + cron) | `/start` → instant Wrapped; cron dry run sends to you | 14 Dec |
| 9 | README, screenshots, DEMO_SCRIPT, fresh-clone test | clean clone → running in ≤ 5 min | 14–15 Dec |

**Demo wallet:** a public, active wallet with a varied mix (majors + memes + an xStock + dust + a spam airdrop). Candidate: `5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9` (already a "sample" in TailGuard, ~100 tokens). I'll pick the final one in stage 2 by checking it has trades this week, and it will be a public address only.

## 10. Risks
| Risk | Mitigation |
|---|---|
| Plain RPC misses incoming SPL transfers | also scan signatures per token account (bounded); Helius when the key is set |
| RPC rate limits on public mainnet (history = many calls) | batch `getParsedTransactions`, concurrency limit, cache per address+week; use the Helius RPC you already have (TailGuard) on Vercel |
| No KZT history on CoinGecko | today's rate, said in plain words |
| Long-tail tokens with no price at T0 (pool created this week) | price from first candle; if none, "can't price yet" |
| Shared CG credits | cache report 10 min; batch multi endpoints (~30–60 credits per fresh report) |
| Jupiter keyless 0.5 rps for dust | sequential quotes with progress; use your Jupiter key (TailGuard) if OK |
| Blink not unfurling before Dialect approval | submit early; demo via dial.to |
| Usability test with newcomers | I can't do it myself. If you show it to 3–5 people and tell me what they said, I'll add only that real feedback; otherwise the section is left out |

## 11. What I need from you
1. **Keys**: OK to reuse the shared CoinGecko key, the **Helius RPC** and the **Jupiter key** from TailGuard (`C:\tgx\worker\.dev.vars`)? They'd go only into this project's `.env.local` and Vercel env, never into git.
2. **TELEGRAM_BOT_TOKEN** from @BotFather (name e.g. `WalletWrappedBot`) for the weekly loop.
3. **Storage for subscribers**: OK to add Upstash Redis through Vercel Marketplace (free)?
4. **GitHub/Vercel**: public repo `heyyAzamat/wallet-wrapped`, commits as heyyAzamat **without the Claude co-author line** (as with your other entries), deploy to your Vercel team. Push only after your OK.
5. **Dust test**: around stage 7 you'll need to connect your wallet and sign a test swap of a few cents.

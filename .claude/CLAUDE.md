# rabbit

Portfolio + PoC app at www.jaylabs.xyz. Next.js 14 App Router, TypeScript, Prisma,
deployed to GCP Cloud Run (`scripts/deploy.sh`). Repo root **is** the app (flattened
from a former `rabbit/` subdirectory). Static local docs (workspace index, PoCs
catalogue, Algorithms/Math curriculum) live under `docs/` and are generated from
single-source data — see "Docs generation" below.

## Docs generation (anti-drift)

- `lib/poc-cards.ts` (`POC_CARDS`, typed as `DemoCard[]`) is the **only** source for
  the PoCs catalogue — both the live `/poc` pages and the static `docs/pocs.html` /
  `docs/index.html` PoCs section are generated from it. Never hand-edit the generated
  HTML directly; edit `lib/poc-cards.ts` and run `pnpm docs:pocs`.
- `docs/knowledge/dev-100-curriculum.md` and `docs/knowledge/math-50-curriculum.md`
  are the source for the Algorithms/Math sections; run `pnpm docs:curriculum` after
  editing them.
- After any docs generation, verify: `npx tsc --noEmit`, and check the generated HTML
  for balanced tags and zero broken local links (a quick Python/regex sweep is enough
  — this caught real bugs before, see `docs/history/2026-08-12-rabbit-history.md`).

## PoC card status rule — marking a card "done"

- `DemoCard.status` is `"live" | "soon" | "done"`. `sortDemoCards()` in
  `lib/demo-cards.ts` ranks `live` → `done` → `soon`, and *within* the same status
  sorts by `date` descending (newest first).
- **When changing a card's status to `"done"`, always set/bump its `date` field to
  the day the work actually finished.** (jay, 2026-08-13) — that's what makes it sort
  ahead of previously-done cards; a stale or missing `date` on a newly-done card will
  bury it behind older ones instead of surfacing it first. Do not just flip `status`
  without touching `date`.
- `date` means "the day the demo/thought-experiment actually became real," not the
  day the card was authored — see the comment above `DemoCard.date` in
  `lib/demo-cards.ts`.

## Investment & economy conversations — use the CryptoQuant MCP

- **Any conversation about investing, markets, crypto or the economy must be grounded
  in the CryptoQuant MCP (`mcp__CryptoQuant__*`), not answered from memory.** (jay,
  2026-12-10) This includes chat questions, market reads, and code/strategy work such
  as the agent's threshold-strategy rules.
- Workflow: `discover_endpoints` → `get_endpoint_info` (some endpoints require
  `exchange` / `token` / `symbol`) → `query_data`. Use `describe_metric` for an
  indicator's interpretation thresholds (MVRV, SOPR, NUPL, …). For "how's the market /
  outlook" questions, call **both** `recent_research` and `recent_quicktake`
  (research is the more authoritative of the two).
- Always state the time range (and window) of the data you used.
- Coverage limits: CryptoQuant is crypto only — BTC, ETH, XRP, stablecoins, ERC20, TRX
  (market data, derivatives, exchange/miner flows, on-chain indicators, funds/ETF
  demand). It has **no** traditional macro or equity data (rates, CPI, FX, stock
  indices). For those, still check CryptoQuant first for any crypto-side angle, then say
  plainly that the rest is outside its coverage rather than inventing figures.
- Plan: Professional — 120 req/min, 1 year of history (v2 10min/min windows: 3 months).

## Git workflow — small docs/config changes go straight to main

- **Docs/config-only changes are committed and pushed directly to `main`: no branch, no
  PR.** (jay, 2026-12-10) This is standing permission and overrides a cloud session's
  default "develop on your assigned `claude/*` branch" rule for these changes.
- Counts as docs/config: `.claude/`, `docs/`, `README.md` and other markdown, i.e. files
  that don't change what the app builds or runs.
- A push to `main` runs `.github/workflows/pages.yml`, which republishes `docs/` to GitHub
  Pages. That's expected. It does not deploy the Cloud Run app (that stays manual via
  `scripts/deploy.sh`).
- Everything else (app code, `lib/`, Prisma schema, dependencies, scripts, workflows)
  still goes branch → PR → merge. The repo allows **rebase merge only**.
- After pushing to `main`, fast-forward the session's assigned branch to `main` too, so it
  doesn't drift.

## Context window: tell jay when to raise auto-compact

- The default stays `auto` (on 1M models it compacts at about 367k tokens). **Before
  starting a task, judge from the request and the code it will touch whether one session
  will outgrow that. If so, say so in one line before starting: suggest
  `/autocompact 600k` or `/autocompact 1M`, and `/autocompact auto` once the task is
  done.** (jay, 2026-12-23) Claude can't run slash commands, so jay makes the change.
- Suggest raising when the task is one long piece of work in a single session (a
  multi-hour refactor, migration or cross-cutting feature) **and** the files it must
  read add up to roughly 150k+ tokens. Estimate tokens as bytes / 4 (`wc -c`). This is a
  rough heuristic, not a number from the docs.
- Calibration (2026-12-23): `app/` + `lib/` + `scripts/` come to about 1.6M tokens, and
  `lib/poc-cards.ts` alone is about 630k. Never read that file whole: grep it or read it
  in parts. If a task truly needs most of it, suggest `/autocompact 1M`.
- Don't suggest raising for short or mixed tasks (Q&A, market reads, small fixes, docs
  edits). For those, `auto` plus `/clear` or a new session between tasks works better.
- Claude can't see exact context usage; jay can check it with `/context`. Docs:
  https://code.claude.com/docs/en/model-config.md#compaction-near-400k-on-a-1m-model

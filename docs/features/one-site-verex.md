# One site: Verex

Verex is the prediction market of Jayverse. Its visitor screens move into this site under `/live/verex`. This file lists what moves, what stays, and which API paths this site is allowed to pass on. Taken on 2026-12-20 from the `verex` repo at `ec007af` and the live site.

The rule: a visitor who starts on this site never lands on another `*.jaylabs.xyz` address, and the browser never calls the Verex API itself. It calls `/api/verex/…` here, and this site's server passes the request on.

## Pages

Website pages are under `packages/web/src/app` in the `verex` repo.

| Verex page | Page here | Note |
| --- | --- | --- |
| `/` | `/live/verex` | Markets, groups, categories, search |
| `/market/[slug]` | `/live/verex/market/[slug]` | Chart, order book, trades, trade panel |
| `/group/[slug]` | `/live/verex/group/[slug]` | One question with several outcomes |
| `/portfolio` | `/live/verex/portfolio` | Balance, positions, open orders, redeem |
| `/funding` | `/live/verex/funding` | Test card payment, demo wallets only |
| `/docs` | `/live/verex/docs` | Opens the first document |
| `/docs/[slug]` | `/live/verex/docs/[slug]` | Seven documents: `how-to`, `overview`, `hybrid-amm-clob`, `resolution-uma`, `settlement`, `chain`, `name`. The old `networks` and `wallets` are folded into `how-to` and `chain`, and the forward sends both to `how-to` |
| `/how-to` | `/live/verex/docs/how-to` | The old page is already a forward |
| `/backend/[...path]` | `/api/verex/[...path]` | Here only the paths below are passed on |
| `/create` | stays on Verex | Operator |
| `/admin/mm` | stays on Verex | Operator |

Creating and editing markets, and the steps of the oracle, also stay on Verex. Here a market that uses the oracle shows the state of the oracle and no buttons.

Resolving works here too since 2026-12-24, on the market and group pages. The panel shows only when the connected wallet is the operator that `/config` names. See "Resolving with the operator's wallet" below.

## What the gate passes on

The list is `RULES` in `lib/verex-gate.ts`. A path that is not on it gets 404. An operator path gets 403.

| Method and path | Screen that needs it |
| --- | --- |
| `GET /config` | Every screen: chain, contracts, whether trading is paused |
| `GET /categories`, `/markets`, `/market-groups` | Market list |
| `GET /markets/:slug` and its `/history`, `/trades`, `/book`, `/uma` | Market page |
| `GET /market-groups/:slug` and its `/history` | Group page |
| `GET /wallet/:who`, `/wallet/:who/history` | Wallet box, portfolio |
| `GET /wallet/:index/redeems`, `/redeems/pending` | Portfolio |
| `GET /orders`, `DELETE /orders/:id` | Open orders |
| `POST /orders` | Trade panel, a wallet that signs for itself |
| `POST /trade` | Trade panel, demo wallet |
| `POST /redeem` | Portfolio |
| `GET /jobs/:id` | Settlement line after a trade or a redeem |
| `GET /funding/balance/:who`, `/funding/ledger/:who`, `POST /funding/checkout` | Add funds |
| `POST /faucet` | Faucet button |
| `GET /relayer/status`, `POST /relayer/7702/setup`, `/relayer/7702/redeem`, `/relayer/safe/create`, `/relayer/safe/exec` | Smart wallets whose gas the service pays |
| `POST /aa/paymaster`, `/aa/bundler` | Smart accounts (ERC-4337) |

Not passed on: everything under `/admin`, `POST /market-groups`, every `resolve` (but see the next part), `uma-resolve`, `uma-propose`, `uma-dispute`, `uma-vote`, `uma-finalize`, every `PATCH`, `/funding/settle`, and account number 0, which is the operator. `/health` and `/webhooks/stripe` are not for a browser, so they get 404.

The paths that spend the service's money (relayer, paymaster, bundler, faucet, checkout) are counted for each visitor and for the whole site.

## Resolving with the operator's wallet

The Verex API takes account number 0 as the operator and asks for no proof, so the gate still refuses every request that names account 0. One path of this site's own does the job instead: `POST /api/verex/operator/resolve`, with `{ slug, outcome, deadline, signature }`.

1. The page asks the wallet to sign a short text (`personal_sign`). It names the question, the result, the market, the condition, the site, the chain and a time limit of five minutes.
2. The server reads the operator's address and the market from Verex, builds the same text again and checks that the operator signed it. If not, the answer is 403 and nothing reaches Verex.
3. Only then does the server call Verex's own `resolve` as account 0. For a market in a group it calls the group's, with this answer as the winner, and Verex resolves the rest as No.

So a signature can't be used for another result, market, site or chain. A UMA market gets 400: the oracle decides it. The rules are in `lib/verex-resolve.ts`, the panel in `app/live/verex/_ui/Resolve.tsx`, and `scripts/verex-resolve.test.mts` checks them.

## Code this site needs

| Part | Where it comes from | Why |
| --- | --- | --- |
| Signing and building what is signed | `vendor/verex-wallet`, a copy of `packages/wallet` | One copy of the logic. Never pasted into this repo |
| ABIs, order types | `vendor/verex-sdk` | The same |
| Words on the screens | `lib/verex-words.ts`, taken from the website's word list | The wallet package asks for 43 of them by name |
| Screens | Written again in `app/live/verex` | Verex uses Tailwind, this site plain CSS |

## Three answers

1. **Is trading on?** Yes. `curl https://verex.jaylabs.xyz/backend/config` answers chain 313370 (Jayverse Devnet) with `tradingEnabled: true`, `localWalletAllowed: true` and the relayer on.
2. **Who can act as the operator?** Only the operator's own wallet, and only to resolve a market (the part above). The gate refuses account number 0, in the path, in the query and in the body. `scripts/verex-gate.test.mts` checks it.
3. **What does the old site keep in a visitor's browser?** `grep -rn "localStorage\|_KEY = \"" packages/web/src packages/wallet/src` finds `verex-account`, `verex-wallet`, `verex-trade-from`, `verex-local-key`, `verex-local-delegations:<owner>:<exchange>`, `verex-locale` and `verex-welcome-seen`. Browser storage belongs to one address, so these do not move. The only one a visitor can lose is `verex-local-key`, the key of a wallet made in the browser. The old site shows how to export it before it forwards anyone.

## Moving the old address

The Verex website reads two settings in its middleware (`packages/web/src/middleware.ts` and `packages/web/src/lib/jayverse-move.ts` in the `verex` repo):

- `JAYVERSE_VEREX_URL`: where the pages live now, for example `https://www.jaylabs.xyz/live/verex`.
- `JAYVERSE_MOVE`: unset changes nothing, `notice` shows a line that says the site is moving, and `forward` sends each visitor page to the same page here. Operator pages and the API path are never forwarded.

The plan is `notice` for two weeks, then `forward`. The notice tells a visitor with a wallet made in the browser to export its key first.

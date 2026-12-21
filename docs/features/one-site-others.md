# One site: the other Jayverse services

An inventory of the seven Jayverse services other than Verex, taken on 2026-12-20 from each repo's `origin/main`, the live sites and read-only chain calls. It was the list to build from. **What was built** comes first; the rest is the inventory as it was before the work, kept for the reasons behind each choice.

File paths in a service's section are relative to that service's own repo. Paths marked "(rabbit)" are in this repo. Numbers in brackets are line counts. Contract addresses are never copied here; each section names the file that holds them.

## What was built (2026-12-20)

A visitor who starts on this site now reaches every service without leaving it. The old addresses still answer.

| Page | What a visitor can do | Different from the inventory below |
| --- | --- | --- |
| `/live/exchange`, `/live/exchange/simulation` | Get test jUSD, buy and sell JYVE on Sepolia; run the bridge simulation | Nothing |
| `/live/wallet` | Preview a transaction, then sign it; three examples that need no wallet | The preview runs in the browser, so there is no API route. The double ETH line is fixed |
| `/live/defi` | Deposit, wrap, unwrap, ask to withdraw, collect a day later | No rate chart and no history route: the pool has never had a reward. A practice pool shows how rewards and losses move the rate, with made-up numbers and no chain |
| `/live/hole` | Watch the Unity street, with its panel and playback buttons | Uses the September 2026 build in `public/rabbit-hole/` (5.8 MB), not the one in `public/game-view/` |
| `/live/street` | Watch the 3D street and open the settlement screen inside it | A static export in `public/street-game/` (1.7 MB), framed. `scripts/sync-street.sh` rebuilds it from a jayverse-game checkout |
| `/live/chains`, `/live/chains/devnet` | Add the devnet, ask the faucet, look up a block, a transaction or an address | The look-up pages are new. They replace the links to the explorer on the devnet host |
| Number | Nothing | No visitor link anywhere; its box stays on the map |

Shared parts:

- `app/live/_sepolia/` is the page frame, the wallet hook and the styles for the Sepolia pages. `lib/sepolia-wallet.ts` checks before each send that the wallet's Sepolia is the public one, by comparing a block hash with the public node, because a private copy answers with the same chain id.
- `lib/exchange.ts`, `lib/supply-sim.ts`, `lib/defi.ts` and `lib/wallet-preview.ts` hold the addresses, ABIs and math. `lib/service-scenarios.ts` holds the test scenarios shown beside each page. `scripts/services.test.mts` tests them.
- `lib/devnet-public.ts` holds the devnet's public address. `lib/devnet.ts` reads all 49 Registry names in one call.

**Why Rabbit Hole uses the older Unity build.** The newer build drops Unity's default GUI skin, and the street's panel and buttons are drawn with it, so they come out empty. Game View is not affected because it brings its own styles. Once the street's overlay has its own styles and is rebuilt in Unity, one build can serve both pages and `public/rabbit-hole/` can go.

**Not done here.** The old addresses of these services do not forward yet. Each forward is a change in that service's own repo.

## Summary

| Service | Build in rabbit | Size of the work |
| --- | --- | --- |
| Rabbit Hole | `/live/hole`, a second loader page for a Unity build rabbit already serves | Very small, no new download weight |
| Exchange | `/live/exchange` and `/live/exchange/simulation` | Small |
| Devnet page | No new page. Two buttons on `/live/chains`: add the network, ask the faucet | Small |
| DeFi | `/live/defi`, one page with three panels | Medium: the reading code needs two repairs |
| Wallet | `/live/wallet`, the preview-then-sign screen | Medium: one shared library, maybe one API route |
| Street game | `/live/settlement` first; the 3D street only if it is still wanted next to Rabbit Hole | Small for settlement, medium for the street |
| Number | Nothing. Take its links off the visitor pages | Very small |

Suggested order: Rabbit Hole, Exchange, Devnet buttons, DeFi, Wallet, settlement, Number links.

## What applies to every service

**Framework gap.** Rabbit is Next 14.2, React 18.3, viem 2.55, three 0.185, `@react-three/fiber` 8, plain CSS. Exchange, Wallet and Street are Next 16 with React 19; DeFi is Vite with React 19. None of the code listed below as "copy" uses a React 19 or Next 16 feature. The only npm package any of them needs that rabbit lacks is `@react-three/drei` (Street game only).

**Sub-paths.** Exchange, Wallet, DeFi and Number are built for the root of a domain (`/_next/...` or `/assets/...`), so they cannot be proxied or framed under `/live/<name>` as they are. They have to be rebuilt as rabbit pages. Street can be exported under a sub-path. Rabbit Hole uses relative paths and works anywhere.

**Language.** Rabbit pages speak Korean and English (`getLang`, `pick`). Every service screen is English only, except the settlement screen, which already has both.

**Public access (rabbit `middleware.ts`).** Every `/live/*` page is public already. A new API route is not: add it to `PUBLIC_PATHS` or `DEMO_APIS`. A new static folder under `public/` must be added to the exclusion list in `config.matcher`, next to `game-view/`.

**Names.** Taken under `/live`: 7702, aa, agent, ap2, auditor, bridge, chains, combo, docs, game, hooks, jkrw, memory-poison, metaverse, office, protocols, shan-shui, stack, toss, trader, universe, weekend. `/live/swap` is reserved by the Swap Agent plan. Free: exchange, wallet, defi, street, settlement, hole.

**Wallet connection.** The service sites use only `window.ethereum`. Rabbit's `useWallet()` in `lib/store-wallet.ts` (rabbit) finds wallets by EIP-6963 and falls back to `window.ethereum`, so use that one, with `explain()` and `Told`. Do not reuse `openWallet()` or `settled()` from the same file: they are tied to the local fork. Sepolia pages need their own small helper that switches the wallet to chain 11155111 and reads through the public Sepolia node.

**The local fork has the same chain id as Sepolia.** Both answer 11155111, so a chain id check alone does not prove which one the wallet is on. Before sending, read the target contract's code through the wallet's own provider, and compare the block number with the public node.

**"jUSD" is not one token.** The Exchange pool, Verex, the devnet and the local store each have their own jUSD contract. Test jUSD from the Exchange page cannot be spent in Verex. Say so on the page.

**Where the links to the old addresses live (all rabbit).**

| File | What to change | Note |
| --- | --- | --- |
| `lib/jayverse.ts` | `url` and `localPort` per project | `projectUrl()` passes a relative `url` through, but `localPort` wins on a local copy, so drop it at the same time |
| `app/Nav.tsx` | `site("wallet")`, `site("token")`, `site("defi")`, `site("hole")` | Make them plain items like `/live/chains`; no new tab, no arrow |
| `app/live/stack/jayverse.ts` | `url` and `local` on the boxes wallet, exchange, bridge, defi, street, number, devnet | See the next line before making any of them relative |
| `app/live/stack/JayverseMap.tsx` | `linkOf` (line 143) and the URL row (line 542) | `linkOf` calls `new URL(h)`, which throws on a relative path. Change to `new URL(h, origin)` and give same-site boxes an inside link |
| `app/home/page.tsx` | Nothing for most services | Its cards follow `lib/jayverse.ts` and already turn a relative `url` into an inside link. `app/projects/page.tsx` links only to Verex |
| `lib/devnet.ts` | `SERVICES[].url`, shown as links on `/live/chains` | Also the "status page" link there |
| `lib/cloud.ts` | Nothing | These are health checks of the old addresses; keep while the hosts run |

## 1. Exchange

Repo `jayverse-token`, folder `app/`. Next 16.3.4, React 19, viem. Lives at `exchange.jaylabs.xyz`. Chain: Sepolia.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` swap: price, pool reserves, balances, swap form, test jUSD button. `app/app/page.tsx` (52), `app/components/SwapClient.tsx` (327) | Exchange `getPrice()`, `jyveReserve()`, `usdcReserve()`; `balanceOf` on JYVE and jUSD. Every 5 s, browser to the public Sepolia node | `approve(exchange, amountIn)`, then `swapUsdcForJyve(jusdIn, minJyveOut)` or `swapJyveForUsdc(jyveIn, minJusdOut)`; `mint(account, 1,000 jUSD)`; `wallet_switchEthereumChain` / `wallet_addEthereumChain`. viem `createWalletClient` over `window.ethereum` |
| `/simulation` supply-integrity simulation: peg in, mint bug, invariant check, redeem, reset. `app/app/simulation/page.tsx` (40), `app/components/InvariantSim.tsx` (110), `app/lib/invariant-sim.ts` (102) | Nothing. A pure reducer in the browser | Nothing |

Notes

- **Logic that builds or sends transactions:** `app/components/SwapClient.tsx`, functions `swap`, `mintTestJusd`, `switchToConfiguredChain`, `amountOut`. The quote is computed in the browser: constant product, 0.3% fee (997/1000), 1% slippage floor. The approval is for the exact amount, before every swap.
- **ABI:** `app/lib/exchange.ts` (121): `exchangeAbi`, `erc20Abi`, and the name constants `FN_JUSD_RESERVE`, `FN_SWAP_JYVE_FOR_JUSD`, `FN_SWAP_JUSD_FOR_JYVE`.
- **Addresses:** `addresses.sepolia.json` at the repo root; read by `app/lib/config.ts` (30). Chain object: `app/lib/chain.ts` (19).
- **Units:** `getPrice()` is raw jUSD (6 decimals) for 1e18 JYVE.
- **The names differ by chain.** The Sepolia contract was deployed before the rename, so on chain it has `usdcReserve`, `swapUsdcForJyve` and `swapJyveForUsdc`. `contracts/src/Exchange.sol` and the devnet copy have `jusdReserve`, `swapJusdForJyve` and `swapJyveForJusd`. Checked by call: each chain reverts on the other's reserve name. Use `app/lib/exchange.ts`, never an ABI generated from the current contract source.
- **State today (Sepolia):** price 0.25 jUSD, reserves 1,000,000 JYVE and 250,000 jUSD, exactly the seed, so no swap has moved the pool yet.
- **Not the same pool as Bridge & Swap.** `/live/bridge` uses its own jUSD/WETH pool. The planned `/live/swap` does use the JYVE Exchange, with the newer names.
- npm packages missing in rabbit: none. API route: none. Browser storage: none. Styles: `app/app/globals.css` (189).
- **Links out:** `wallet.jaylabs.xyz` and `wallet.jaylabs.xyz/bridge` (`app/app/page.tsx` lines 19 and 20), Etherscan.
- **A visitor loses if the address closes:** only the bookmark and the wallet's "connected site" permission. Tokens are on chain.

**Recommendation**

1. Build `/live/exchange` (swap) and `/live/exchange/simulation`.
2. Copy as plain TypeScript: `app/lib/exchange.ts`, `app/lib/chain.ts`, `app/lib/invariant-sim.ts`, and `app/lib/config.ts` as constants filled from `addresses.sepolia.json`.
3. Move `swap`, `mintTestJusd`, `switchToConfiguredChain` and `amountOut` out of `SwapClient.tsx` into a lib file, and use rabbit's `useWallet()`.
4. Rebuild `SwapClient.tsx` and `InvariantSim.tsx` as rabbit components with both languages.
5. Catch: the old function names above, and the visitor needs a little Sepolia ETH for gas.

## 2. Wallet

Repo `jayverse-wallet`. Next 16.3.4, React 19, viem. Lives at `wallet.jaylabs.xyz`. It is two things: a website, and a separate browser extension (`extension/`), which is a developer tool and does not move.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` `app/page.tsx` (15) | Nothing; redirects to `/sepolia` or `/accounts` by a build setting | Nothing |
| `/sepolia` the visitor screen: connect, preview, send Sepolia ETH. `app/sepolia/page.tsx` (406) | `getBalance` on the public Sepolia node; `POST /api/simulate` | One plain ETH transfer, after the preview, signed in the visitor's wallet (viem over `window.ethereum`); switches or adds Sepolia and checks `eth_chainId` first |
| `/bridge` `app/bridge/page.tsx` (178) | Nothing; a "phase 2, not active" placeholder | Nothing |
| `/demo` "Lab": five preset transactions, previewed then signed. `app/demo/page.tsx` (310), `components/JayverseSign.tsx` (484) | `POST /api/simulate` on the selected network | Deploys and mints a mock ERC-20 (`lib/demo-token.ts`) on a test chain; presets: send 0.5 ETH, approve 10, transfer 25, unlimited approve, a call that reverts |
| `/accounts` (85), `/accounts/[address]` (140), `/traded` (106), `/network` (145) | Balances, nonce, last 300 blocks, saved networks, on the selected test network | Developer tools for a local chain; ETH transfers between test accounts |

Notes

- **API route:** `app/api/simulate/route.ts` (95), `POST /api/simulate`. Takes `SimulateRequest` and returns `SimulateResult` (both in `lib/simulate/types.ts`). It runs the transaction with viem `simulateCalls` (`eth_simulateV1`), turns the logs into asset changes and approvals, and adds warnings. It keeps nothing.
- **Preview library, all plain TypeScript on viem:** `lib/simulate/simulate.ts` (141, `simulate()`), `decode.ts` (148, `decodeLogs`, `decodeRevert`), `classify.ts` (65), `abi.ts` (30), `types.ts` (86), `lib/address-book.ts` (61).
- **Logic that signs:** `send()` inside `app/sepolia/page.tsx`; `lib/wallet.ts` (296, `useJayverseWallet`) and `lib/local-accounts.ts` for the developer screens. `lib/vault.ts` (119) and `lib/delegation.ts` (47) are not called by any page.
- **Chain files:** `lib/sepolia.ts` (7), `lib/chain.ts` (95), `lib/jayverse-devnet.ts` (83), `lib/networks.ts` (108).
- **The preview shows a plain ETH transfer twice on Sepolia.** The node now returns an ERC-20 style `Transfer` log for plain ETH moves, from the pseudo address `0xfffffffffffffffffffffffffffffffffffffffe`. Checked by running `simulate()` against the public node: a 0.001 ETH transfer comes back as `-0.001 ETH` and again as `-0.001 ???`, and the "value drain" warning lists both. When copying, make `decodeLogs` skip that address.
- **A route may not be needed.** The public Sepolia node allows browser calls from any site and answers `eth_simulateV1`, so `simulate()` can run in the browser.
- **The address book needs a clean-up:** it has a placeholder entry for a Verex exchange, and two token entries labelled jUSD that are really Circle's USDC on Base and Ethereum. Fill it from `lib/devnet.ts` (rabbit) instead.
- **Name clash:** rabbit already has `lib/simulate.ts` and a `/simulate` page for something else. Use `lib/wallet-preview/` and, if a route is kept, `/api/wallet/simulate`.
- npm packages missing in rabbit: none (esbuild is for the extension only).
- **Browser storage (localStorage):** `jayverse.activeAccount`, `jayverse.networks`, `jayverse.activeNetwork`. `jayverse-wallet-vault` is defined but no page writes it. `/sepolia` stores nothing.
- **Links out:** `exchange.jaylabs.xyz` (`components/TopNav.tsx` line 72, `app/bridge/page.tsx` line 67), the devnet RPC and explorer.
- **A visitor loses if the address closes:** a saved list of custom networks and the selected account, both used only by the developer screens.

**Recommendation**

1. Build `/live/wallet` from `app/sepolia/page.tsx`: connect, preview, then sign. Add the five presets as preview-only examples if a richer page is wanted.
2. Copy `lib/simulate/*.ts`, `lib/address-book.ts` and `lib/sepolia.ts` into `lib/wallet-preview/` (rabbit).
3. Run the preview in the browser for Sepolia. If a route is kept, let the caller choose a chain by name (`sepolia` or `devnet`), not by RPC address, and add it to `PUBLIC_PATHS`.
4. Replace the bridge placeholder with one line that links to `/live/bridge`. Do not move `/accounts`, `/traded`, `/network` or `/demo`; they stay tools for a local copy.
5. Once the library is here, Exchange and DeFi can show the same preview before their own transactions.
6. Catch: the double ETH line above must be fixed in the copy.

## 3. DeFi

Repo `jayverse-defi`, folder `web/`. Vite 8, React 19, viem; a static site at `defi.jaylabs.xyz`. Liquid restaking: deposit ETH, get jeETH, wrap it to jweETH, withdraw after a delay.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` connect, then the three panels. `web/dev/main.tsx` (161), `web/dev/styles.css` (26) | Nothing until a wallet is connected | Chain switch |
| Position panel: balances, rate, rate chart. `web/src/PositionPanel.tsx` (59) | Pool `exchangeRate`, `totalPooledETH`, `totalShares`, `avs`; jeETH `balanceOf`, `sharesOf`; jweETH `balanceOf`; events `RewardsAdded`, `Slashed`, `Deposited` | Nothing |
| Deposit panel: deposit, wrap all, unwrap all, request withdrawal, claim. `web/src/DepositPanel.tsx` (104) | Pool `WITHDRAW_DELAY`, `withdrawQueueLength`, `withdrawQueue(id)`; jeETH `allowance` | Pool `deposit()` with ETH, `requestWithdraw(shares)`, `claim(id)`; jeETH `approve(jweETH, amount)`; jweETH `wrap`, `unwrap`. viem over `window.ethereum` |
| Math panel: the formulas with live numbers. `web/src/MathPanel.tsx` (38) | The same state | Nothing |

Notes

- **Logic:** `web/src/defi.ts` (154): `fetchDefiState`, `useDefiState` (every 3 s), `previewDeposit`, `doDeposit`, `doWrap`, `doUnwrap`, `doRequestWithdraw`, `doClaim`, and `run()`, which simulates each call before it is written. The panels take a `DefiClients` object (`pub`, `wallet`, `addresses`) and know nothing about their host; they were written to be imported by rabbit.
- **ABI:** `web/src/abi.ts` (43): `poolAbi`, `jeEthAbi`, `jweEthAbi`, type `DefiAddresses`. Contracts: `src/LiquidityPool.sol` (190), `src/JeETH.sol`, `src/JweETH.sol`, `src/MockAVS.sol`. `WITHDRAW_DELAY` is one day.
- **Addresses:** `addresses.sepolia.json` (also holds `deploymentBlock`). Do not use `addresses.devnet.json`: the devnet has been reseeded since, and the current addresses are in its on-chain Registry under `LiquidityPool`, `jeETH`, `jweETH`, `MockAVS`.
- **The live page does not work today, for two separate reasons.** First, the published build carries the devnet addresses but talks to Sepolia, where nothing is deployed at them. Second, even with the right addresses the history read fails: the public Sepolia node refuses a log query over 50,000 blocks, and the deployment is about 690,000 blocks back.
- **The pool is empty** on Sepolia (0 ETH, 0 shares, no queue). Rewards come from an operator call, so a visitor would see a rate of 1.0 and a flat chart until someone deposits and rewards are added.
- npm packages missing in rabbit: none. API route: none. Browser storage: none. Links to other `*.jaylabs.xyz` addresses: none.
- The operator controls in `web/dev/main.tsx` are for a local chain. Leave them out.
- The repo's README says rabbit already shows these panels at `/jayverse/defi`. No such page exists here.
- **A visitor loses if the address closes:** nothing. Balances are on chain, and there are none yet.

**Recommendation**

1. Build `/live/defi`, one page with the three panels.
2. Copy `web/src/abi.ts`, `web/src/defi.ts`, `web/src/PositionPanel.tsx`, `DepositPanel.tsx` and `MathPanel.tsx`, then restyle and add Korean. Addresses from `addresses.sepolia.json`.
3. Split `fetchDefiState` in two: pool state, which needs no wallet, and account state. It now reads `wallet.account.address` first, so nothing shows before connecting.
4. Fetch the history separately, in steps of at most 49,000 blocks (about 14 calls today, growing with time), ideally in a server route with a cache. It must not hold up the rest of the page.
5. Catch: with an empty pool the page looks idle. Seed one deposit and one reward on Sepolia, or explain the flat line. That is a transaction, so it is a separate decision.

## 4. Street game

Repo `jayverse-game`. Next 16.3.4 static export, React 19, `@react-three/fiber` 9.3, `@react-three/drei` 10.7, three 0.180. Lives at `game.jaylabs.xyz`.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` intro and a link to the street. `app/page.tsx` (39) | Nothing | Nothing |
| `/street` a 3D street where an agent's trading run is replayed. `app/street/page.tsx` (29), `components/GameClient.tsx` (203), `Scene` (230), `Board` (200), `Agent` (108), `Dancer` (272), `Gate` (97), `Jay` (130), `Overlay` (520), `SpaceJump` (71) | The bundled file `data/sample-journal.json` (22 steps), through `lib/journal.ts` (111) and `lib/player.ts` (79) | Nothing |
| `/settlement` how a trade settles, step by step, in SVG. `app/settlement/page.tsx` (11), `components/SettlementFlow.tsx` (458), `lib/settlement.ts` (292) | Nothing; the steps are in `lib/settlement.ts`, English and Korean | Nothing |

Notes

- No wallet, no signing, no API route, no browser storage, no links to other `*.jaylabs.xyz` addresses.
- It replays a sample file. Rabbit's card text for it (`lib/jayverse.ts`) says it shows live Verex markets, which it does not.
- **npm packages missing in rabbit:** `@react-three/drei`, used only for `OrbitControls`, `Html` and `Text`. With rabbit's React 18 and fiber 8 it would have to be drei 9, so the 3D files cannot be copied without changes.
- **Sub-path:** supported by its own `next.config.ts` with the build settings `EXPORT_STATIC=1` and `NEXT_PUBLIC_BASE_PATH=/<path>`. The export on disk and the live one are built for the root, so a new export is needed.
- **Size of the existing export (`out/`):** 1.9 MB; the largest script is 1.0 MB before compression.
- The export writes `street.html`, not a folder, so a frame must point at `.../street.html`. Moves inside the game (intro to street, street to settlement) go to addresses without `.html`, which rabbit's `public/` folder does not resolve. They need a rewrite or `trailingSlash`.
- Rabbit used to carry this game as a submodule and dropped it in September (commit `e7f357f`). Follow the copied-build way of `scripts/sync-game-view.sh` (rabbit), not a submodule.
- **A visitor loses if the address closes:** nothing.

**Recommendation**

1. Build `/live/settlement` first: copy `components/SettlementFlow.tsx` and `lib/settlement.ts`. They need only React, have both languages, and take one prop, `onBack`. Two things to change: the root style is `position: fixed` over the whole window, which would cover rabbit's menu, and the language is its own button starting in English, so start it from `getLang()`.
2. Rabbit Hole replays the same sample run on the same street, and the top menu already lists only that one. So the 3D street can be left out, with its links pointing at `/live/hole`.
3. If the street is still wanted: export it with base path `/street-game`, copy it to `public/street-game/` with a script like `scripts/sync-game-view.sh`, add the folder to `config.matcher`, and frame it at `/live/street` with the `mv-stage` and `gv-frame` classes, as `app/live/game/page.tsx` does.
4. Catch: do not name the page and the static folder the same, and solve the missing `.html` moves before shipping it.

## 5. Rabbit Hole

Repo `rabbit-hole`. Unity 6000.4 WebGL, static files at `hole.jaylabs.xyz`.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` the same street as above, drawn by Unity. `Assets/Scripts/Bootstrap.cs` builds it at start | `StreamingAssets/sample-journal.json` | Nothing |
| `/?view=bird` Bird View. `Assets/Scripts/BirdGame.cs` | Nothing | Nothing; its buttons open `/live/...` pages on the same host |

Notes

- **Rabbit already serves this build.** `public/game-view/` (rabbit) holds the same Unity output that `/live/game` shows. One build has both modes, and the files are identical to the newest build in the Rabbit Hole repo, which is newer than the one on the live hole site.
- Only the loader page decides the mode: `public/game-view/index.html` (rabbit) sets `view=bird`, so the street never shows.
- **Size:** 5.8 MB in `public/game-view/` (WebAssembly 4.96 MB, data 0.98 MB, framework 0.09 MB, loader 0.05 MB). The live hole site serves about 6.0 MB. Extra weight for rabbit: none.
- **Sub-path:** works. The loader uses relative paths (`Build/...`, `StreamingAssets`).
- The build has its own decompression fallback, so it needs no special response headers.
- No npm packages, API route, browser storage or links to other `*.jaylabs.xyz` addresses. Text inside Unity is English only, because the built-in font has no Korean letters.
- **A visitor loses if the address closes:** nothing.

**Recommendation**

1. Build `/live/hole` as a copy of `app/live/game/page.tsx` (rabbit) with its own title and text.
2. Add a second loader page, for example `public/game-view/street.html`: a copy of `index.html` without `view=bird`. The frame points at it.
3. Nothing else to copy. `scripts/sync-game-view.sh` replaces only `Build` and `StreamingAssets`, so the second loader survives an update.
4. Catch: two pages now depend on one build, so check both after every sync.

## 6. Number

Repo `jayverse-number`. Next 14.2, React 18. Lives at `number.jaylabs.xyz`.

| Screen | Reads | Sends |
| --- | --- | --- |
| `/` three cards and a "Scaffold" note. `app/page.tsx` (36) | Nothing | Nothing |

Notes

- A placeholder for a personal portfolio tool. The real pages (`/portfolio`, `/invest`, `/dashboard`, `/simulate`) never left rabbit and are for the signed-in owner.
- No API route, browser storage, extra packages or links to other addresses.
- **A visitor loses if the address closes:** nothing.

**Recommendation**

1. Build nothing.
2. Take the Number card off the visitor pages: drop `url` and `localPort` for the key `number` in `lib/jayverse.ts` (the home page skips a project without an address), or filter it in `app/home/page.tsx` (line 89).
3. Keep its box on the Jayverse map without `url` and `local`.

## 7. Devnet page

Repo `jayverse-devnet`. One static page, `status/index.html` (208), in front of the chain's own host `devnet.jaylabs.xyz`. The proxy is `proxy/src/server.js` (359). Chain id 313370.

| Part of the page | Reads | Sends |
| --- | --- | --- |
| Chain: health, latest block, uptime | `GET /status` every 5 s | Nothing |
| Connect: copy the RPC address, "Add to wallet" | Nothing | `wallet_addEthereumChain` through `window.ethereum` |
| Faucet: test ETH for an address | Faucet account, limit and remaining budget from `GET /status` | `POST /faucet` with `{ address }`; the visitor signs nothing |
| Address book: contract names and addresses | `registry.contracts` from `GET /status` | Nothing |
| Explorer link | Nothing | Nothing; `/explorer` forwards to `explorer.devnet.jaylabs.xyz` |

Notes

- **`/live/chains` (rabbit) already has most of it:** health, chain id, RPC and copy button, latest block, block time, uptime, the faucet's remaining budget, recent blocks, endpoints, and contract names read from the on-chain Registry (`app/live/chains/page.tsx`, `lib/devnet.ts`, `lib/chains.ts`).
- **It lacks three things:** the "Add to wallet" button, the faucet form, and the full address list (it shows the names in `REGISTRY_NAMES`, a subset).
- `/status`, `/faucet` and `/rpc` allow browser calls from any site, so rabbit pages can call them directly.
- The devnet page says the block time is 1 s; it is really 12 s. `/live/chains` is right.
- The map note in `app/live/stack/jayverse.ts` (line 248, rabbit) says the explorer is down. It answers now.
- No browser storage, packages or API route of rabbit's own needed.
- **What would be lost if the address closed:** a lot. `/rpc`, `/ws`, `/status`, `/faucet` and the explorer are used by rabbit itself, by Verex, and by every wallet that has added the network. The host stays. Only its `/` page can forward here.

**Recommendation**

1. No new page. Add two small client components to the devnet card on `/live/chains`: `AddNetwork` (rabbit's `useWallet()` plus `wallet_addEthereumChain`, values from `lib/devnet.ts`) and `Faucet` (an address field and a button).
2. Show the full Registry list from `GET /status` under a fold.
3. The faucet form must call the devnet host from the browser. The faucet counts requests per caller, so if rabbit's server forwarded them, all visitors would share one limit.
4. Link the faucet from `app/live/aa/SessionKeyDemo.tsx` (rabbit, line 384), which now shows a command line instead.
5. Catch: keep the host running, and forward only `/` to `/live/chains`, as the very last step.

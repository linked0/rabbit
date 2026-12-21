import type { VerexDoc } from "@/lib/verex-docs";

export const chain: VerexDoc = {
  slug: "chain",
  group: "technical",
  content: {
    en: {
      title: "Architecture: screens, API and chain",
      summary: "The four layers between a click and a transaction, the contracts involved, and who signs what.",
      lead: "Everything the other technical documents describe (splits, order matching, resolution) ends up in a handful of contracts on a test chain. This document maps the way there: which layer talks to which, what each contract does, and which signature is yours.",
      sections: [
        {
          id: "stack",
          heading: "Four layers, one direction",
          blocks: [
            {
              p: "A request only ever flows one way, from your browser down to the chain, and each layer knows only the one below it:"
            },
            {
              table: {
                head: [
                  "Layer",
                  "What it is",
                  "Role"
                ],
                rows: [
                  [
                    "**Screens**",
                    "These pages on the Jayverse site",
                    "Show markets, books and your portfolio, and ask your wallet to sign. They call only this site."
                  ],
                  [
                    "**Gate**",
                    "A small part of the Jayverse server",
                    "Passes on the calls a visitor may make and refuses the rest, so the pages never need to know where the Verex API lives."
                  ],
                  [
                    "**Verex API**",
                    "A Fastify server with a Postgres database",
                    "Keeps the order book, matches orders, runs the market maker and sends the settlement transactions."
                  ],
                  [
                    "**Contracts**",
                    "Solidity on a test chain",
                    "Hold the money and the outcome tokens, and pay out when a market resolves."
                  ]
                ]
              }
            },
            {
              p: "The database is a *mirror*, not the source of truth. Balances and positions are read from the chain (one `balanceOfBatch` call over every outcome token); the database holds what the chain cannot: order books, price history, wording and categories."
            }
          ]
        },
        {
          id: "contracts",
          heading: "The specific contracts",
          blocks: [
            {
              p: "Five contracts make up an environment. Two are third-party primitives used unmodified — the same ones Polymarket runs on mainnet — and three are written for Verex:",
            },
            {
              table: {
                head: ["Contract", "Origin", "What it does"],
                rows: [
                  [
                    "**ConditionalTokens** (CTF)",
                    "Gnosis, unmodified",
                    "The custody core. Registers conditions (`prepareCondition`), splits $1 of collateral into a full outcome set (`splitPosition`), merges it back, records the result (`reportPayouts`), and pays winners (`redeemPositions`). Positions are ERC-1155 tokens.",
                  ],
                  [
                    "**CTFExchange**",
                    "Polymarket, unmodified",
                    "Atomic settlement. Takes two signed EIP-712 orders that the off-chain book matched and swaps outcome tokens against collateral in one transaction (`matchOrders`).",
                  ],
                  [
                    "**JUSD**",
                    "Verex",
                    "The demo dollar — an ERC-20 with 6 decimals that can be minted freely, so a wallet can be funded at once.",
                  ],
                  [
                    "**UmaCtfAdapter**",
                    "Verex (UMA's design)",
                    "Bridges UMA's Optimistic Oracle to the CTF: registers the question (`initialize`), and once the oracle settles, translates the answer into the payout vector (`resolve`). It — not the operator — is the oracle address of UMA markets.",
                  ],
                  [
                    "**MockOptimisticOracleV2**",
                    "Verex",
                    "A faithful mock of UMA's propose/dispute/vote lifecycle where the demo wallets sit as the jury — so the full dispute flow is walkable without real UMA tokens. Used on test deployments only.",
                  ],
                ],
              },
            },
            {
              note: "The split matters for trust: the contracts that hold money (CTF, exchange) are unmodified, audited primitives. The contracts written for Verex are the demo scaffolding around them.",
            },
          ],
        },
        {
          id: "addresses",
          heading: "Which chain this is",
          blocks: [
            {
              p: "The public site runs on the **Jayverse devnet** (chain id `313370`), a test chain of Jayverse's own. When the site runs on a developer's machine it uses a local copy of the Sepolia test network instead. Either way the tokens are test tokens with no real value."
            },
            {
              p: "Each network has its own set of these contracts. The addresses are listed on the [Chains](/live/chains) page. Your wallet shows the exchange's address again when it asks you to sign, so you can compare the two."
            }
          ]
        },
        {
          id: "who-signs",
          heading: "Who signs what",
          blocks: [
            {
              p: "You trade with your own wallet. An order is a message (EIP-712) that your wallet signs; signing costs no gas and the key never leaves the wallet. Cancelling works the same way: you sign the cancel, and the book only accepts it from the wallet that placed the order."
            },
            {
              p: "Matched orders are settled by the operator, which submits both signed orders to the exchange contract. The contract checks the signatures itself, so the operator can settle only what both sides signed: not another price, not another amount."
            },
            {
              p: "The operator's transactions go through one queue. The API answers at once, adds a job, and a single worker runs the jobs one at a time. Jobs are claimed atomically, retried with a growing delay and safe to run twice, so a crash in the middle of a settlement does no harm."
            },
            {
              note: "Two exceptions exist for testing. On a local chain the wallet menu also offers **demo wallets**, whose keys the API holds, so a trade needs no signature from you. And the **Verex wallet** keeps a test key inside your browser; never put real funds in it."
            }
          ]
        },
        {
          id: "flows",
          heading: "Which layer makes which call",
          blocks: [
            {
              p: "The three chain-touching flows, end to end — the mechanisms are covered in their own documents; this is the map of who calls what:",
            },
            {
              ol: [
                "**Create**: the operator writes the question; the API derives the question id and calls `prepareCondition` (operator markets) or the adapter's `initialize` (UMA markets). The condition id comes back derived, not assigned. See [Custody & on-chain settlement](/live/verex/docs/settlement).",
                "**Trade**: your wallet signs the order and the page sends it on; the API matches it in the book at once, then a `SETTLE_MATCH` job submits both signed orders to the exchange's `matchOrders`. The *settling on-chain…* chip is that job on its way.",
                "**Resolve & redeem**: the operator calls `reportPayouts` directly; a UMA market runs propose → dispute → vote on the oracle and the adapter copies the settled answer in. Either way, redeeming is the holder's own `redeemPositions` call. See [Resolution & the UMA oracle](/live/verex/docs/resolution-uma).",
              ],
            },
            {
              p: "Reads follow the same discipline: the portfolio page asks the API, the API asks the chain — one `balanceOfBatch` across every outcome token, netted against fills that are still settling, so what you see immediately after a trade equals what the chain confirms a block later.",
            },
          ],
        },
      ],
    },
    ko: {
      title: "아키텍처: 화면, API, 체인",
      summary: "클릭 한 번이 트랜잭션이 되기까지의 네 계층, 관련 컨트랙트, 그리고 누가 무엇에 서명하는가.",
      lead: "다른 기술 문서들이 설명하는 분할, 주문 체결, 결과 확정은 모두 테스트 체인 위의 몇 개 컨트랙트에서 끝납니다. 이 문서는 거기까지 가는 길을 보여 줍니다. 어느 계층이 어느 계층과 이야기하는지, 각 컨트랙트가 무엇을 하는지, 그리고 내 서명이 필요한 곳은 어디인지.",
      sections: [
        {
          id: "stack",
          heading: "네 계층, 한 방향",
          blocks: [
            {
              p: "요청은 브라우저에서 체인 쪽으로 한 방향으로만 흐르고, 각 계층은 바로 아래 계층만 압니다."
            },
            {
              table: {
                head: [
                  "계층",
                  "정체",
                  "역할"
                ],
                rows: [
                  [
                    "**화면**",
                    "Jayverse 사이트의 이 페이지들",
                    "마켓, 호가창, 포트폴리오를 보여 주고 지갑에 서명을 요청합니다. 이 사이트만 호출합니다."
                  ],
                  [
                    "**게이트**",
                    "Jayverse 서버의 작은 부분",
                    "방문자가 할 수 있는 요청만 넘기고 나머지는 거절합니다. 그래서 화면은 Verex API가 어디 있는지 알 필요가 없습니다."
                  ],
                  [
                    "**Verex API**",
                    "Postgres 데이터베이스를 가진 Fastify 서버",
                    "호가창을 관리하고, 주문을 체결하고, 마켓메이커를 돌리고, 정산 트랜잭션을 보냅니다."
                  ],
                  [
                    "**컨트랙트**",
                    "테스트 체인 위의 Solidity",
                    "돈과 결과 토큰을 보관하고, 마켓 결과가 확정되면 지급합니다."
                  ]
                ]
              }
            },
            {
              p: "데이터베이스는 진실의 원천이 아니라 *거울*입니다. 잔고와 포지션은 체인에서 읽고(모든 결과 토큰을 `balanceOfBatch` 한 번으로 조회합니다), 데이터베이스는 체인이 담을 수 없는 호가창, 가격 기록, 문구, 카테고리를 담습니다."
            }
          ]
        },
        {
          id: "contracts",
          heading: "실제 컨트랙트들",
          blocks: [
            {
              p: "하나의 환경은 다섯 개의 컨트랙트로 구성됩니다. 둘은 수정 없이 쓰는 서드파티 원시 요소 — Polymarket이 메인넷에서 돌리는 것과 동일 — 이고, 셋은 Verex를 위해 작성되었습니다.",
            },
            {
              table: {
                head: ["컨트랙트", "출처", "하는 일"],
                rows: [
                  [
                    "**ConditionalTokens** (CTF)",
                    "Gnosis, 무수정",
                    "보관의 핵심. 조건을 등록하고(`prepareCondition`), 담보 $1을 결과 한 세트로 분할하고(`splitPosition`), 다시 병합하고, 결과를 기록하고(`reportPayouts`), 승자에게 지급합니다(`redeemPositions`). 포지션은 ERC-1155 토큰입니다.",
                  ],
                  [
                    "**CTFExchange**",
                    "Polymarket, 무수정",
                    "원자적 정산. 오프체인 호가창이 매칭한 서명된 EIP-712 주문 두 건을 받아 결과 토큰과 담보를 한 트랜잭션에서 교환합니다(`matchOrders`).",
                  ],
                  [
                    "**JUSD**",
                    "Verex",
                    "데모 달러. 소수점 6자리의 ERC-20이고 자유롭게 발행할 수 있어서 지갑에 바로 넣을 수 있습니다.",
                  ],
                  [
                    "**UmaCtfAdapter**",
                    "Verex (UMA의 설계)",
                    "UMA의 낙관적 오라클을 CTF에 잇는 다리. 질문을 등록하고(`initialize`), 오라클이 확정되면 답을 지급 벡터로 번역합니다(`resolve`). UMA 마켓의 오라클 주소는 운영자가 아니라 이 어댑터입니다.",
                  ],
                  [
                    "**MockOptimisticOracleV2**",
                    "Verex",
                    "UMA의 제안/분쟁/투표 수명주기를 충실히 본뜬 목(mock)으로, 데모 지갑들이 배심원이 됩니다 — 실제 UMA 토큰 없이 분쟁 흐름 전체를 걸어볼 수 있습니다. 테스트 배포에서만 씁니다.",
                  ],
                ],
              },
            },
            {
              note: "이 구분이 신뢰에서 중요합니다. 돈을 보관하는 컨트랙트(CTF, 거래소)는 무수정의 감사받은 원시 요소이고, Verex가 작성한 컨트랙트는 그 주변의 데모 골조입니다.",
            },
          ],
        },
        {
          id: "addresses",
          heading: "어느 체인에서 도는가",
          blocks: [
            {
              p: "공개 사이트는 Jayverse가 직접 운영하는 테스트 체인인 **Jayverse 데브넷**(체인 id `313370`)에서 돕니다. 개발자 컴퓨터에서 돌릴 때는 Sepolia 테스트 네트워크의 로컬 복사본을 씁니다. 어느 쪽이든 토큰은 실제 가치가 없는 테스트 토큰입니다."
            },
            {
              p: "네트워크마다 이 컨트랙트들이 한 벌씩 따로 있습니다. 주소는 [Chains](/live/chains) 페이지에 정리돼 있습니다. 지갑이 서명을 요청할 때도 거래소 주소가 나오니 둘을 비교해 볼 수 있습니다."
            }
          ]
        },
        {
          id: "who-signs",
          heading: "누가 무엇에 서명하는가",
          blocks: [
            {
              p: "거래는 자기 지갑으로 합니다. 주문은 지갑이 서명하는 메시지(EIP-712)입니다. 서명에는 가스비가 들지 않고 키는 지갑 밖으로 나가지 않습니다. 취소도 같습니다. 취소에 서명하면, 호가창은 그 주문을 낸 지갑의 서명일 때만 받아들입니다."
            },
            {
              p: "체결된 주문은 운영자가 정산합니다. 운영자는 양쪽이 서명한 주문을 거래소 컨트랙트에 제출하고, 서명은 컨트랙트가 직접 확인합니다. 그래서 운영자는 양쪽이 서명한 그대로만 정산할 수 있고 가격이나 수량을 바꿀 수 없습니다."
            },
            {
              p: "운영자의 트랜잭션은 모두 하나의 대기열을 거칩니다. API는 바로 응답한 뒤 작업을 추가하고, 작업자 하나가 한 번에 하나씩 실행합니다. 작업은 중복 없이 가져가고, 실패하면 간격을 늘려 다시 시도하며, 두 번 실행돼도 안전합니다. 정산 도중에 멈춰도 문제가 없습니다."
            },
            {
              note: "테스트를 위한 예외가 두 가지 있습니다. 로컬 체인에서는 지갑 메뉴에 **데모 지갑**도 나오는데, 키를 API가 갖고 있어서 서명 없이 거래됩니다. **Verex 지갑**은 테스트용 키를 브라우저 안에 보관합니다. 실제 자금은 절대 넣지 마세요."
            }
          ]
        },
        {
          id: "flows",
          heading: "어느 계층이 어떤 호출을 하는가",
          blocks: [
            {
              p: "체인을 건드리는 세 가지 흐름의 처음부터 끝 — 메커니즘은 각자의 문서에서 다루므로, 여기는 누가 무엇을 호출하는지의 지도입니다.",
            },
            {
              ol: [
                "**생성**: 운영자가 질문을 쓰면 API가 질문 id를 계산하고 `prepareCondition`(운영자 마켓)이나 어댑터의 `initialize`(UMA 마켓)를 호출합니다. 조건 id는 누가 정해 주는 것이 아니라 계산으로 나옵니다. [보관과 온체인 정산](/live/verex/docs/settlement)을 보세요.",
                "**거래**: 지갑이 주문에 서명하면 화면이 전달합니다. API가 호가창에서 바로 체결하고, 이어서 `SETTLE_MATCH` 작업이 서명된 주문 두 건을 거래소의 `matchOrders`에 제출합니다. *온체인 정산 중…* 표시가 바로 이 작업입니다.",
                "**확정과 상환**: 운영자 마켓은 `reportPayouts`를 직접 호출하고, UMA 마켓은 오라클에서 제안, 분쟁, 투표를 거친 뒤 어댑터가 확정된 답을 옮겨 옵니다. 어느 쪽이든 상환은 보유자가 직접 `redeemPositions`를 호출하는 일입니다. [결과 확정과 UMA 오라클](/live/verex/docs/resolution-uma)을 보세요.",
              ],
            },
            {
              p: "읽기도 같은 규율을 따릅니다. 포트폴리오 페이지는 API에 묻고, API는 체인에 묻습니다 — 모든 결과 토큰에 걸친 `balanceOfBatch` 한 번을, 아직 정산 중인 체결과 상계해서요. 그래서 거래 직후 보이는 숫자와 한 블록 뒤 체인이 확정하는 숫자가 같습니다.",
            },
          ],
        },
      ],
    },
  },
};

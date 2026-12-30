# What is real and what is not

Jayverse mixes working code with made-up money and made-up companies. This page says which is which.

## The short version

- **The code is real.** The contracts run on test chains, the signatures are checked, and the limits hold.
- **The money is not.** jUSD, jKRW and JYVE are test tokens. You can't turn any of them into real dollars or won.
- **The institutions are not.** The bank, the stock exchange and the sanctions list in the demos are made up. Jayverse has no link to any real bank, exchange or authority.

## Part by part

| Part | Real | Made up |
|---|---|---|
| jUSD, jKRW, JYVE | The token contracts on test chains | Their value |
| Verex | The order book, the matching and the settlement on the devnet | The money, and the trading volume shown on each market |
| jKRW demo | The contract and the signed transfers | The bank, the won, the sanctions list and the screening rules |
| JYSE | The page, and the price feed the demos read | The exchange, every company and every price |
| Bridge & Swap | Our contracts, using the interface of Chainlink CCIP | Chainlink's network: a relay we wrote carries the messages |
| Hook Trap | Uniswap v4 pools with two bad hooks, on a local chain | The coins. The bad hooks never leave that local chain |
| Combo Vault | The ticket contract and the published price formula | The markets, the chances and the money |
| Weekend Price | The five price rules and New York trading hours | Every price |
| JBacked | The token, the share feed and the desk contracts, and the rule that the token refuses to mint more than the reported shares | The company, the broker, the custodian, the shares and every price |
| Card payments (Stripe, Toss) | The checkout screens | The payments: both run in test mode |
| The agents | The signatures, and the limits the chain enforces | The money. They run only on a local chain |

## What you can try on this site

- **You can use** the map, the docs, the chat, JYSE, Verex, the Wallet, the Coin Exchange and DeFi. The last three need your own wallet to send anything.
- **You can read about, but not run**, the newest demos: Bridge & Swap, jKRW, Hook Trap, Combo Vault, Weekend Price and JBacked. They need a test chain on the developer's own computer.

## Two cautions

- **The chat can be wrong.** jayi and Claude are AI models. They read these docs before they answer, but check anything that matters.
- **Nothing here is financial advice.** Verex questions and prices are for testing.

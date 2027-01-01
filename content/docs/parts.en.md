# The parts

Each part has a mark. The marks come from the same data as the [Jayverse map](/live/stack?s=jayverse).

- **Running**: it works now.
- **Partly**: some of it works, or it works only on a local computer.
- **Planned**: a design. Nothing runs yet.

## The front door

### Rabbit {{status:rabbit}}

The site you are on, at www.jaylabs.xyz. It holds the map, the demos, these docs and the chat. It opens in Wonderland, and the page about Jay is under Home in the top menu.

### Jay Chat and jayi {{status:chat}}

The chat answers questions about Hyunjae Lee and about Jayverse. Claude, from Anthropic, answers, up to a set amount a day. When that is used up, jayi answers instead: an open AI model on Jay's own computer, so it can only answer while that computer is on and connected to this site. You can also paste a long text and ask about it (up to 20,000 characters at a time).

### Wonderland {{status:=live}}

The game on this site: a small 3D square with a fountain, a café and glass shops, one for each part of Jayverse. You play Alice, and the small rabbit beside her is your guide. The shops stand in four quarters by what they do, and a robot looks after each. They are open at the front, so you walk straight in, and you can click Jay, a robot or the rabbit to ask a question. Around the square is an island in the sea. To the south you come straight to the beach, and to the north is Rabbit Hill, which you can walk up or ride up on the lift, with a path across the fields on top. At the café, whoever sits down and orders can talk with Nietzsche, Confucius, Zhuangzi or the host, in words that an AI makes up from their ideas. Everything is for trying out, with test tokens only. [Enter Wonderland](/live/town)

### Agora {{status:=live}}

A round table of AI agents, each speaking through a different company's model: Claude, GPT, or Qwen. They have no set roles. They work toward one goal together: how a small team can use AI agents well. Each says one line at a time, when someone clicks them. Qwen is an open model that runs on Jay's own computer, so it says something new only while that computer is on. The same agents sit beside the fountain in [Wonderland](/live/town), drawn as three pioneers of computing: Ada Lovelace, Alan Turing and Charles Babbage. The words are the models', not those people's. Visitors can step through every talk so far. In Wonderland they can also join in: they are Alice, they type a line, and the agent they click answers. If what they want to ask isn't on the list of topics, they can add a question of their own. All of that stays in their own browser, and there is a daily limit. Only the owner can add to the talks that everyone reads. [Open the Agora](/agora)

### Autonomous agents {{status:agent}}

Two agents act for a person. The Shopping Agent watches a price in the NFT Market and buys when it drops to the limit. The Trading Agent signs buy orders on Verex with a key the owner approved. Neither one holds money: it leaves the owner's account directly, and the chain enforces the amount and the deadline. Both run only on a local chain for now.

## Services

### Verex {{status:verex}}

A prediction market: people trade Yes and No on questions about the future, and the price shows how likely the market thinks each answer is. It has an order book, a market maker that always offers a price, and settlement on the Jayverse devnet. Page: [Verex](/live/verex)

### Jayverse Wallet {{status:wallet}}

A wallet that tries a transaction out before you sign it, then tells you in plain words what would leave your account, what would arrive and what looks dangerous. Page: [Wallet](/live/wallet)

### JYVE token and Exchange {{status:exchange}}

JYVE is Jayverse's own token. The Coin Exchange is a decentralized exchange (DEX), not a bridge: it swaps JYVE with jUSD in a pool on one chain, and the balance of the two in the pool sets the price. The fee is 0.30%. The live contracts are on the Sepolia testnet. Page: [Coin Exchange](/live/exchange)

### DeFi, jeETH {{status:defi}}

EtherFi's liquid staking, rebuilt from scratch to study it: a staking token whose balance grows (jeETH), a wrapped version (jweETH), pretend restaking and a queue for withdrawals. Page: [DeFi](/live/defi)

### JYVE Bridge {{status:bridge}}

It is meant to move JYVE between the devnet and Sepolia. That bridge is still a design. What runs is a local demo, [Bridge & Swap](/live/bridge), which sends jUSD from one test chain to another and swaps it on arrival.

### Jayverse NFT Market {{status:store}}

A shop that sells one digital collectible (an NFT), the Golden Carrot, for jUSD. A person can buy with a wallet, or the Shopping Agent can buy for them. It runs only on a local chain, so visitors can look at [the NFT Market](/store) but can't buy yet.

### jKRW, a won stablecoin {{status:issuer}}

A stablecoin worth one won each, with an imaginary bank, reserve check, screening and transfer service around it. It runs as a local demo, described at [jKRW](/live/jkrw). Freezing on a court order and several signers are still designs.

### JYSE {{status:=live}}

The Jay Stock Exchange, a make-believe stock exchange. The demos ask it for a stock's official price. Every company and price in [JYSE](/jyse) is made up, and nothing can be traded there.

### x402 shop and facilitator {{status:shop}}

An API that agents pay for: one JYVE price quote costs 0.01 jUSD. x402 is a way to pay for a web request inside the request itself. The facilitator checks and settles the payment. Both work only on a local computer for now.

### Street game and Rabbit Hole {{status:street}}

A 3D street where market boards replay what the payment agent did. It replays a saved sample, not live activity. Pages: [3D street](/live/street), [Rabbit Hole](/live/hole)

### Number {{status:number}}

A private maths and investing workbench for the owner. Only an empty page is up so far.

## Chains

Jayverse runs on three test chains: its own devnet, the public Sepolia testnet, and a local chain on the developer's computer. None of it runs on a main network, where money is real.

### Jayverse devnet {{status:devnet}}

Chain 313370, the test chain the cloud services share. It is a copy of Sepolia from one fixed block, with a faucet that gives out test ETH.

### Ethereum Sepolia {{status:sepolia}}

Ethereum's public testnet. The Exchange, the DeFi app and several wallet demos use it.

### Local test chain {{status:=partial}}

A chain on the developer's own computer. New demos run here first: Bridge & Swap, jKRW, Hook Trap, Combo Vault, Weekend Price and JBacked. On the public site those pages explain the demo but don't run it.

## Only planned

These boxes are on the map, but Jayverse does not run or connect to them yet. They show how a full design would work: {{plans}}.

import { bi, type Bi } from "@/lib/demo-scenarios";
import { ASKS_REACH, ASKS_WHO, REACH_ME, WHO_I_AM } from "@/lib/chat-links";
import { GUESTS } from "./guests";
import { PILGRIMS } from "./pilgrims";
import { PLACES, ZONES, type Zone } from "./places";

// 말을 걸 수 있는 이들 (jay, 2026-12-26, 손그림: 왼쪽에 npc, 그 오른쪽에 네 칸의 질문 q1 q2 q3 q4 와 "ask". "각 캐릭터 npc로 만들기. 우리가
// 돌리는 모델과 연동. 각 npc에 다가가면 저 그림처럼 네가지 질문이 보이고 앨리스가 하나를 선택함. 그러면 npc가 대답함. 일단 제이는 jaychat 기능").
// 여기에는 누구인지와 무엇을 물을 수 있는지가 있다. 화면(ask.tsx)과 서버(lib/npc-scene.ts)가 이 한 벌을 같이 읽는다. 답은 모델이 쓴다: 서버가
// 이름(key)만 받아서, 그가 아는 것(facts, 문서, 지도)을 붙여 묻는다. 그래서 물음은 문서나 facts 로 답할 수 있는 것만 둔다.
// 이름 없이 "여기" 라고만 묻는 물음도 topic 으로 그 서비스의 글을 찾는다.

export type Npc = {
  key: string; icon: string; name: Bi; color: string;
  /** What Alice can ask. Four show at a time. Jay has more: one he has answered makes room for the next. */
  asks: Bi[];
  /** Questions that have their answer already, also in the visitor's own words. No model is asked. */
  ready?: { like: RegExp; say: Bi }[];
  /** The question whose notes always come along, as the docs name it. */
  topic?: Bi;
  /** What this one knows besides the docs. Only the model reads it. */
  facts?: (string | Bi)[];
  /** Who this is, in a line, on the card of the rabbit on Alice's shoulder when she stands beside them (nearby.ts). */
  about?: Bi;
  /** The visitor can type or say a question of their own, and the last few answers go along with it: Jay, the four at the café, and the pilgrims. */
  free?: true;
  /** What this one says first, before Alice asks anything: an agent says who it is (jay, 2026-12-31: "에이전트와 마주치면 일단 에이전트가 자기 소개를 하고 앨리스가 물어보는 형식으로"), and one of the four at the café greets her as she sits. */
  hello?: Bi;
  /** One of the four at the café's tables (guests.ts): Alice orders first, then sits down with them. `note` is what the visitor is told about their words. */
  guest?: true; note?: Bi;
  /** One of the made-up pilgrims on the field path on Rabbit Hill (pilgrims.ts). */
  pilgrim?: true;
  /** What they are, in a word or two, beside the name on the box they speak in. */
  role?: Bi;
};

/** How a Verex market ends (content/verex-docs/oracle.ts and overview.ts). */
const ENDS = bi("How a Verex market ends: who reports the result is chosen for each market when it is made. For most, the operator who runs Verex reports the winner after the event. For the others it is the UMA oracle: anyone can propose an answer with a deposit, and if somebody objects, UMA token holders vote. Then each winning token pays $1 and the losing ones pay nothing. It cannot be undone.",
  "베렉스 시장이 끝나는 법: 결과를 누가 알릴지는 시장마다, 시장을 만들 때 정해요. 대부분의 시장은 베렉스를 운영하는 쪽이 일이 끝난 뒤에 어느 쪽이 이겼는지 알려요. 나머지는 UMA 오라클이 맡아요. 누구나 보증금을 걸고 답을 낼 수 있고, 누가 이의를 내면 UMA 토큰을 가진 사람들이 투표로 정해요. 그다음 이긴 토큰은 하나에 1달러를 받고 진 토큰은 아무것도 못 받아요. 되돌릴 수는 없어요.");
/** How trading at the desk in the hall works (desk.tsx, lib/town-verex.ts). */
const HALL_FACT = bi("How to trade in this hall: the trading desk lists every market on Verex as text, and a press on one opens its question, both prices, and an amount. The button under it does everything in order: it gets JYVE from the rabbit if Alice is short, swaps her JYVE for jUSD in the exchange pool, deposits it with Verex (which means she allows Verex's contract to spend up to 1,000 jUSD; Verex never holds her money), signs the order, and waits until the chain has settled it. Anything that can't be bought at once is cancelled. What she bought is under “What I hold”, where she can sell it again, or collect $1 a share after her side has won. These are real trades on the Jayverse devnet, a test chain, so the tokens have no value, and nothing here is connected with polymarket.com. The made-up replay of an agent trading is behind the button at the bottom of the list.",
  "이 홀에서 거래하는 법: 거래 창구에 베렉스의 모든 시장이 글로 나와요. 하나를 누르면 질문과 양쪽 값이 나오고, 금액을 정할 수 있어요. 그 아래 단추 하나가 차례대로 다 해요. 앨리스의 JYVE가 모자라면 토끼에게서 받고, 거래소 풀에서 JYVE를 jUSD로 바꾸고, 베렉스에 디파짓하고, 주문에 서명하고, 체인에서 정산될 때까지 기다려요. 디파짓은 베렉스의 컨트랙트가 1,000 jUSD까지 쓸 수 있게 허락하는 것이고, 베렉스가 돈을 맡아 두지는 않아요. 바로 살 수 없는 만큼은 취소돼요. 산 것은 ‘내가 산 것’에 있고, 거기서 다시 팔거나, 맞힌 뒤에 한 주에 1달러씩 받을 수 있어요. 시험용 체인인 제이버스 devnet에서 실제로 일어나는 거래라서 토큰에는 값이 없고, polymarket.com과는 관계가 없어요. 에이전트가 거래하는 모습을 지어낸 다시 보기는 목록 맨 아래 단추로 봐요.");
/** What anybody here knows about the Agora (agora.tsx). */
const AGORA_FACT = "The Agora is the open round floor east of the fountain. Three AI agents sit there round a table with Alice, and each speaks with a model of a different company: Claude (Anthropic), GPT (OpenAI), and Qwen, an open model by Alibaba that runs on Jay's own computer, so it says something new only while that computer is on. The cards in front of them show the names of the models. They have no set roles: they work toward one goal together, such as how a small team can use agents well. " +
  "They are drawn as three pioneers of computing, Ada Lovelace for Claude, Alan Turing for GPT and Charles Babbage for Qwen, but the words are the model's, not those people's. A click on an agent makes them say something. The visitor is Alice, and nobody speaks for her: a click on Alice opens a line where the visitor types what she says, and the agent clicked after that answers her. That talk stays on the visitor's own screen and isn't saved, and there is a daily limit. The button at the top right of the list of topics adds a question of the visitor's own: it becomes Alice's first words on a new topic, and the agents answer it. It stays in that visitor's browser, up to five of them, and nobody else sees it. Until the visitor types something, the agents repeat what they said on that topic before; only the site's owner can add to the talks that everybody hears. " +
  "The big board that stands high behind the table lists the topics, and once a talk starts it draws a small diagram of what is being said. Its ◀ and ▶ turn the topics in the list and the lines in a talk. Everything they say is written by AI, so it can be wrong. The same talks are on the page /agora.";

const zoneOf = (key: Zone) => ZONES.find((z) => z.key === key)!;
/** The shops of a quarter, with what each one is. */
const shopsOf = (zone: Zone): Bi => { const list = PLACES.filter((p) => p.zone === zone), t = (l: "ko" | "en") => list.map((p) => `${p.name[l]}: ${p.blurb[l]}`).join(" "); return bi(`The shops in this quarter. ${t("en")}`, `이 구역의 가게들. ${t("ko")}`); };

/** What the rabbit on Alice's shoulder knows in each building: what it says on its own there, and what it can be asked. */
export const GUIDES: Record<string, { lines: Bi[]; asks: Bi[]; topic?: Bi; facts?: (string | Bi)[] }> = {
  verex: {
    lines: [
      bi("Our real name is Verex! The sign says Polymarket so that you can tell at once what this is, but we aren't connected with Polymarket. People here trade Yes and No on questions about the future.", "저희 진짜 이름은 Verex예요! 무엇을 하는 곳인지 바로 알아보시라고 간판만 폴리마켓이고, Polymarket과는 관계가 없어요. 앞으로 일어날 일을 두고 ‘예’와 ‘아니요’를 사고파는 곳이에요."),
      bi("The price is the market's guess. Yes at 60¢ means it thinks 60% is about right.", "가격이 곧 시장의 예상이에요. ‘예’가 60센트면 확률을 60%쯤으로 본다는 뜻이죠."),
      bi("You can really trade here! Pick a market from the list, or press one of the boards, and choose Yes or No.", "여기서는 진짜로 사고팔 수 있어요! 목록이나 가격판에서 시장을 고르고 ‘예’나 ‘아니요’를 정하면 돼요."),
      bi("One button does the rest: it swaps your JYVE for jUSD, deposits it and places the order. It's all test tokens.", "나머지는 단추 하나가 다 해요. JYVE를 jUSD로 바꾸고, 디파짓하고, 주문까지요. 모두 시험용 토큰이에요."),
    ],
    asks: [
      bi("How do I buy Yes or No here?", "여기서 ‘예’나 ‘아니요’는 어떻게 사요?"),
      bi("What does a price of 60¢ mean on Verex?", "베렉스에서 가격이 60센트면 무슨 뜻이에요?"),
      bi("Who decides how a Verex market ends?", "베렉스 시장의 결과는 누가 정해요?"),
      bi("Is the money on Verex real?", "베렉스에서 쓰는 돈은 진짜예요?"),
    ],
    topic: bi("What is Verex?", "Verex가 뭐예요?"),
    facts: [ENDS, HALL_FACT],
  },
  townhall: {
    lines: [
      bi("Welcome to the Town Hall! From left to right: law, settlement, the jKRW bank and the market map.", "타운 홀에 오신 걸 환영해요! 왼쪽부터 법률, 정산, jKRW 은행, 시장 지도예요."),
      bi("The tables on the left hold each place's rules on token securities and stablecoins. Beside them a coin follows a $20 card payment to the shop.", "왼쪽 탁자에는 토큰증권과 스테이블코인의 규칙이 나라마다 놓여 있어요. 그 옆의 동전은 카드로 낸 20달러가 가게로 가는 길을 따라가요."),
      bi("The scale compares the won in the bank with the jKRW on the chain. One jKRW is meant to be worth one won.", "저울은 은행의 원화와 체인의 jKRW를 견줘 봐요. jKRW 하나는 1원의 값을 하도록 만들었어요."),
      bi("On the right, pick a trigger and follow the push down to stocks and coins. All of it is for learning, not legal or investment advice.", "오른쪽에서는 계기를 하나 고르면 그 힘이 주식과 코인까지 어떻게 내려가는지 보여요. 모두 공부를 돕는 자료이고, 법률 자문이나 투자 조언은 아니에요."),
    ],
    asks: [
      bi("When do token securities become legal in Korea?", "한국에서 토큰증권은 언제부터 합법이에요?"),
      bi("What happens when I tap my card?", "카드를 대면 무슨 일이 일어나요?"),
      bi("How do I know every jKRW is backed?", "jKRW마다 진짜 돈이 있는지 어떻게 알아요?"),
      bi("What does the market map show?", "시장 지도는 뭘 보여 줘요?"),
    ],
    facts: [
      "The Town Hall has four desks. It is made up; the laws and dates at the law desk are real. That desk sums them up and gives no legal advice. Its sources are on its page, JLex (/live/jlex).",
      "The settlement desk follows one $20 card payment through five stops. It is a picture of how such a payment settles; no real payment is made here. Its page is /live/street.",
      "1 Shop: you tap your card for a $20 hoodie. Nothing has moved yet; it is only a request.",
      "2 Banks: the shop's bank asks your bank, through the card network, whether the payment will be made.",
      "3 Wallet: your balance is in stablecoins. They turn into dollars on the spot, so the card network never sees any crypto.",
      "4 Contract: a helper pays the network fee and calls the settlement contract, which moves the stablecoins.",
      "5 Final: once the block is final, the transfer on the chain can't be undone. The shop's bank gets its dollars later.",
      "The bank desk is about jKRW, a made-up won coin. For every jKRW the bank needs one won. The scale compares what the bank signed for holding with how much jKRW the chain says exists; level means every coin is backed. The bank and the won are made up. Its page is /live/jkrw/reserve.",
      "The market map is the page /live/universe. You pick a trigger, such as a rate rise, and it lights up which way stocks, coins, bond yields and the dollar tend to be pushed.",
      "Each arrow says up or down, why, and when it does not hold. An arrow is a tendency, never a promise.",
      "The map is a study aid. It is not investment advice, and you never tell anyone to buy or sell.",
    ],
  },
  store: {
    lines: [
      bi("Welcome to the NFT Market! We sell one thing, a digital collectible called the Golden Carrot.", "NFT 시장에 오신 걸 환영해요! 저희는 딱 하나, 디지털 수집품인 황금 당근만 팔아요."),
      bi("You pay in jUSD, and the carrot goes straight to your own account.", "jUSD로 내면 당근이 내 계정으로 바로 들어와요."),
      bi("An agent can shop here for you too. They build it in the Agent Workshop.", "에이전트가 대신 사러 오기도 해요. 그 에이전트는 에이전트 공방에서 만들어요."),
    ],
    asks: [
      bi("What does the NFT Market sell?", "NFT 시장에서는 뭘 팔아요?"),
      bi("How do I pay for the golden carrot?", "황금 당근은 어떻게 사요?"),
      bi("Can an agent buy the golden carrot for me?", "에이전트가 황금 당근을 대신 사 줄 수 있어요?"),
      bi("Can I buy the golden carrot right now?", "황금 당근을 지금 바로 살 수 있어요?"),
    ],
    topic: bi("What is the Jayverse NFT Market and its golden carrot?", "NFT 시장의 황금 당근이 뭐예요?"),
  },
  exchange: {
    lines: [
      bi("Welcome to the Exchange! Stocks are at the counter on the left, and coins at the one on the right.", "거래소에 오신 걸 환영해요! 왼쪽은 주식 창구, 오른쪽은 코인 창구예요."),
      bi("At the coin counter JYVE and jUSD are swapped. There is no price tag: the balance of the two tanks is the price.", "코인 창구에서는 JYVE와 jUSD를 서로 바꿔요. 정해진 가격표는 없고, 두 통의 비율이 곧 가격이에요."),
      bi("The stock counter is JYSE, which exists only for testing. It keeps New York hours, so on weekends its prices stop.", "주식 창구는 시험할 때만 쓰는 증권거래소 JYSE예요. 뉴욕 시간으로 움직여서 주말이면 가격도 멈춰요."),
    ],
    asks: [
      bi("How is the price of JYVE set here?", "여기서 JYVE의 가격은 어떻게 정해져요?"),
      bi("Can I swap JYVE myself?", "제가 직접 JYVE를 바꿔 볼 수 있어요?"),
      bi("Is JYSE a real stock exchange?", "JYSE는 진짜 증권거래소예요?"),
      bi("Why do JYSE's prices stop on weekends?", "JYSE의 가격은 왜 주말에 멈춰요?"),
    ],
    topic: bi("What are the JYVE token, its coin exchange and JYSE?", "JYVE 토큰과 코인 거래소, 그리고 JYSE가 뭐예요?"),
    facts: [
      "Two different exchanges share this building. The coin counter is a decentralized exchange (DEX): a pool on one chain where JYVE and jUSD are swapped at any hour, with a fee of 0.30%. It is not a bridge. Its real page is /live/exchange.",
      "The stock counter is JYSE, a make-believe stock exchange. It only tells the official price of made-up stocks, in New York hours; nothing can be bought there. JBroker and the demos ask it for prices. Its real page is /jyse.",
    ],
  },
  jbroker: {
    lines: [
      bi("Welcome to the broker, JBroker! We buy and sell JAYX on JYSE for the token issuer.", "증권사 JBroker에 오신 걸 환영해요! 토큰 발행사를 위해 JYSE에서 JAYX를 사고팔아요."),
      bi("We trade only while JYSE is open. On a weekend an order waits at the window until Monday.", "JYSE가 열려 있을 때만 거래해요. 주말에 온 주문은 월요일까지 창구에서 기다려요."),
      bi("The shares we buy go straight to the custodian, on the other side of the Agora.", "산 주식은 아고라 건너편의 수탁기관으로 바로 가요."),
    ],
    asks: [
      bi("What does JBroker do?", "JBroker는 무슨 일을 해요?"),
      bi("What happens to a weekend order?", "주말에 넣은 주문은 어떻게 돼요?"),
      bi("Where do the shares JBroker buys go?", "JBroker가 산 주식은 어디로 가요?"),
      bi("Is JBroker a real broker?", "JBroker는 진짜 증권사예요?"),
    ],
    topic: bi("What are JBacked and its broker JBroker?", "JBacked와 증권사 JBroker가 뭐예요?"),
  },
  jcustody: {
    lines: [
      bi("Welcome to the custodian, JCustody! We keep the JAYX shares behind every jJAYX.", "수탁기관 JCustody에 오신 걸 환영해요! jJAYX 뒤에 있는 JAYX 주식을 보관해요."),
      bi("We are the only ones who tell the chain how many shares there are.", "주식이 몇 주 있는지 체인에 알리는 건 저희뿐이에요."),
      bi("If that number is wrong, the token can't tell. That is why the screen turns red.", "그 수가 틀려도 토큰은 알아채지 못해요. 그래서 화면이 빨갛게 바뀌어요."),
    ],
    asks: [
      bi("What does JCustody keep?", "JCustody는 뭘 보관해요?"),
      bi("Who tells the chain how many shares there are?", "주식이 몇 주 있는지 누가 체인에 알려요?"),
      bi("What if JCustody reports a wrong number?", "JCustody가 틀린 수를 알리면 어떻게 돼요?"),
      bi("How do you avoid counting a share twice?", "같은 주식을 두 번 세지 않게 어떻게 막아요?"),
    ],
    topic: bi("What are JBacked and its custodian JCustody?", "JBacked와 수탁 기관 JCustody가 뭐예요?"),
    facts: [
      "Shares come in only with a JBroker fill JCustody has not seen before, so one purchase can't be counted twice.",
    ],
  },
  jbacked: {
    lines: [
      bi("Welcome to the Token Issuer! We issue jJAYX, one token for each JAYX share.", "토큰 발행사에 오신 걸 환영해요! JAYX 주식 한 주마다 jJAYX 토큰 하나를 발행해요."),
      bi("We never keep the shares ourselves. The broker buys them and the custodian keeps them.", "주식은 저희가 갖고 있지 않아요. 증권사가 사고, 수탁기관이 보관해요."),
      bi("The desk can't issue more jJAYX than the shares the custodian last reported.", "창구는 수탁기관이 마지막으로 알린 주식보다 많은 jJAYX를 발행할 수 없어요."),
    ],
    asks: [
      bi("What is jJAYX?", "jJAYX가 뭐예요?"),
      bi("Can you issue more jJAYX than you have shares?", "주식보다 많은 jJAYX를 발행할 수 있어요?"),
      bi("Who keeps the shares behind jJAYX?", "jJAYX 뒤의 주식은 누가 보관해요?"),
      bi("Are JAYX and JBacked real companies?", "JAYX와 JBacked는 진짜 회사예요?"),
    ],
    topic: bi("What is JBacked and its token jJAYX?", "JBacked와 jJAYX 토큰이 뭐예요?"),
    facts: ["On the square this shop is simply called the Token Issuer. Its name on its own page, /live/jbacked, is JBacked."],
  },
  agent: {
    lines: [
      bi("Welcome to the Agent Workshop! The trading agent sits on the left, and the shopping agent is built on the right.", "에이전트 공방에 오신 걸 환영해요! 왼쪽에는 트레이딩 에이전트가 앉아 있고, 오른쪽에서는 쇼핑 에이전트를 만들어요."),
      bi("Neither one ever holds your money. Each gets permission to do one thing, within limits you set.", "둘 다 돈을 맡지 않아요. 정한 한도 안에서 한 가지 일을 할 권한만 받아요."),
      bi("The trading agent buys on Verex for its owner. The exchange checks the total and the deadline on every fill.", "트레이딩 에이전트는 주인 대신 베렉스에서 사요. 거래소가 체결할 때마다 총액과 기한을 확인해요."),
    ],
    asks: [
      bi("What does the trading agent do?", "트레이딩 에이전트는 뭘 해요?"),
      bi("What does the shopping agent do?", "쇼핑 에이전트는 무슨 일을 해요?"),
      bi("Can these agents take my money?", "이 에이전트들이 제 돈을 가져갈 수 있어요?"),
      bi("Can I try the agents now?", "에이전트를 지금 써 볼 수 있어요?"),
    ],
    topic: bi("What do the trading agent on Verex and the shopping agent do?", "트레이딩 에이전트와 쇼핑 에이전트가 뭘 해요?"),
    facts: [
      "Two agents share this building. The counter on the left is the trading agent: it signs buy orders on Verex with a key the owner approved once, with a total and a deadline. Its real page is /live/trader. The bench on the right is the shopping agent: it watches a price in the NFT Market and buys when it drops to the limit. Its real page is /live/agent.",
      "Neither of them holds money. It leaves the owner's own account, and the chain enforces the amounts and the deadline.",
    ],
  },
  wallet: {
    lines: [
      bi("Welcome to Wallet & Bridge! The bridge is on the left, and the wallets are on the right.", "지갑과 브릿지에 오신 걸 환영해요! 왼쪽은 브릿지, 오른쪽은 지갑이에요."),
      bi("Our wallets try a transaction out before you sign it, and tell you in plain words what would leave and what would arrive.", "저희 지갑은 서명하기 전에 거래를 먼저 돌려 보고, 무엇이 나가고 무엇이 들어오는지 쉬운 말로 알려 줘요."),
      bi("The bridge locks jUSD on one chain and makes the same amount on the other.", "브릿지는 한 체인에 jUSD를 잠그고, 다른 체인에 같은 양을 만들어 줘요."),
    ],
    asks: [
      bi("What does the wallet show before I sign?", "서명하기 전에 지갑이 뭘 보여 줘요?"),
      bi("How are your two wallets different?", "지갑 두 개는 뭐가 달라요?"),
      bi("How does jUSD get to another chain?", "jUSD는 어떻게 다른 체인으로 건너가요?"),
      bi("Does the wallet hold real money?", "이 지갑에 진짜 돈이 들어 있어요?"),
    ],
    topic: bi("What is the Jayverse Wallet?", "Jayverse 지갑이 뭐예요?"),
    facts: [
      "There are two wallets: one lives inside the page /live/wallet, and one is a browser extension. Both try a transaction out before you sign it.",
      "The bridge counter shows the demo on /live/bridge. On one chain you give jUSD to a sender contract with an instruction. A router locks it and records a message, a relay carries the message across, and the router on the other chain mints the same amount and swaps it on Uniswap. If the swap can't reach the least you asked for, you get the jUSD there instead.",
      "That demo uses the interface of CCIP, Chainlink's service for messages between chains, but Chainlink has no part in it: the routers and the relay are ours, and both of its chains run on the developer's own computer. So the page can send only there; anywhere else it explains the steps.",
    ],
  },
  chains: {
    lines: [
      bi("Welcome to the Chains Observatory! Jayverse runs on three test chains. Each telescope is pointed at one of them.", "체인 전망대에 오신 걸 환영해요! 제이버스는 시험용 체인 세 개에서 돌아요. 망원경 하나가 체인 하나를 보고 있어요."),
      bi("None of them carries real money.", "어느 체인에도 진짜 돈은 다니지 않아요."),
    ],
    asks: [
      bi("Which chains does Jayverse run on?", "제이버스는 어떤 체인에서 돌아요?"),
      bi("What is the Jayverse devnet?", "제이버스 데브넷이 뭐예요?"),
      bi("What is Sepolia?", "Sepolia가 뭐예요?"),
      bi("Does real money move on these chains?", "이 체인들에 진짜 돈이 다녀요?"),
    ],
    topic: bi("Which test chains does Jayverse run on: the devnet, Sepolia and the local chain?", "Jayverse 데브넷, Sepolia, 로컬 시험 체인이 뭐예요?"),
  },
  defi: {
    lines: [
      bi("Welcome to the Greenhouse! You plant ETH here and get jeETH for it.", "온실에 오신 걸 환영해요! 여기에 ETH를 심으면 jeETH를 받아요."),
      bi("When rewards come in, your jeETH balance grows by itself.", "보상이 들어오면 jeETH 잔액이 저절로 불어나요."),
      bi("It is a study copy of liquid staking, on a test network.", "유동성 스테이킹을 공부하려고 시험망에 다시 만든 것이에요."),
    ],
    asks: [
      bi("What is jeETH?", "jeETH가 뭐예요?"),
      bi("How does my jeETH balance grow?", "jeETH 잔액은 어떻게 불어나요?"),
      bi("How do I turn jeETH back into ETH?", "jeETH를 다시 ETH로 바꾸려면 어떻게 해요?"),
      bi("Can I lose anything with jeETH?", "jeETH로 손해를 볼 수도 있어요?"),
    ],
    topic: bi("What is jeETH?", "jeETH가 뭐예요?"),
    facts: [
      "A loss makes each share worth less, and a reward makes it worth more. All of it is test ETH on a test network.",
    ],
  },
};

/** The key of the guide inside a building. */
export const guideKey = (place: string) => `in-${place}`;

const JAY_ASKS: Bi[] = [
  bi("Who are you?", "당신은 누구인가요?"), // 첫 번째로 (jay, 2026-12-28). 연락을 묻는 칸은 없애고 그 답을 이 답 끝에 붙였다 (jay, 2026-12-30)
  bi("What are you building in Jayverse?", "제이버스에서 뭘 만들고 있어요?"),
  bi("Can you sum up your career?", "경력을 요약해 주세요"),
  bi("Why did you build Jayverse?", "제이버스는 왜 만들었어요?"),
  bi("What are you best at?", "가장 잘하는 게 뭐예요?"),
  bi("When did you start working in blockchain?", "블록체인은 언제부터 했어요?"),
  bi("What are your main projects?", "대표 프로젝트를 소개해 주세요"),
  bi("What programming languages do you use?", "어떤 프로그래밍 언어를 써요?"),
  bi("Do you also work with AI?", "AI 관련 일도 해요?"),
  bi("Have you led a team?", "팀을 이끌어 본 적이 있어요?"),
  bi("What did you study at university?", "대학에서는 뭘 전공했어요?"),
  bi("Which parts of Jayverse are made up?", "제이버스에서 가짜인 부분은 뭐예요?"),
];

/** Everybody out on the square. The robots are named for the quarter they look after, and each walks back and forth in front of its shops. */
const OUTSIDE: Npc[] = [
  { key: "jay", icon: "🧑", name: bi("Jay", "Jay"), color: "#f8a81c", free: true, asks: JAY_ASKS, ready: [{ like: ASKS_WHO, say: WHO_I_AM }, { like: ASKS_REACH, say: REACH_ME }], about: bi("The one who made Jayverse. Ask about the work or the career, and an AI answers for Jay.", "제이버스를 만든 사람이에요. 하는 일이나 경력을 물어보면 AI가 대신 답해요.") },
  { key: "rabbit", icon: "🐇", name: bi("The rabbit guide", "토끼 가이드"), color: "#f472b6",
    asks: [bi("What can I do in Wonderland?", "원더랜드에서는 뭘 할 수 있어요?"), bi("Which building should I see first?", "어느 건물부터 가 보면 좋아요?"), bi("How do I go inside a building?", "건물 안에는 어떻게 들어가요?"), bi("Why am I Alice?", "제가 왜 앨리스예요?")],
    facts: [
      "From the moment Alice arrives, the rabbit rides on her shoulder as a small rabbit guide. It comes along into every building too. A click on it, anywhere, opens its card: what is around her now, three things to do next, her wallet, a button for free JYVE (a test token), and a 🎙️ button to talk with the rabbit out loud.",
      "The visitor is Alice, and this game is called Wonderland: Jayverse, the ecosystem, seen as a storybook square on an island, with a rabbit as her guide. All the buildings are glass shops round one square. Each is open at the front, with its name on the roof, and every front faces the fountain in the middle, white marble with a golden rabbit on top. West of the fountain is the café, and east of it is the Agora.",
      "The shops stand in four quarters, and a robot walks in front of each and knows its shops: the prediction market to the north (Verex, the biggest hall, is straight past the fountain; its sign says Polymarket, a name people know, but it is Jay's own demo and not connected with Polymarket), stocks and tokens to the east, money and shopping to the west, chains and agents to the south-west. From the prediction market counter-clockwise come the DeFi Greenhouse, Wallet & Bridge, the café, the NFT Market, the Agent Workshop and the Chains Observatory; on the east side, from north to south, the Exchange, the Broker, the Agora, the Custodian, the Token Issuer and the Town Hall.",
      "Wonderland is an island. Between the shops she can walk out on the grass. To the south it runs straight down to the beach, where dolphins play and a cruise ship goes by; a path leads there past the Town Hall. To the north stands Rabbit Hill, high and green. The passage at the north end of the square leads to a red lift, which carries her up Rabbit Hill with a view of the whole square. There are two ways up on foot too: the winding path that starts at the end of the same passage, and a longer one in the west, which leaves the square behind the café, just north of the NFT Market. At the top a field path runs towards Santiago, like the Camino in Spain, and pilgrims walk along it. She can stop beside any of them and talk: Ana, Jonas, Naoko, Minho and Bia, five made-up people from Spain, Germany, Japan, Korea and Brazil.",
      AGORA_FACT,
      "Walk with the arrow keys or WASD, or click the ground, a building or the mini map. Walk in through a shop's open front, or stop before it and press Enter; O opens the real page. Escape leaves a building. The mini map has three sheets: the square, the island, and the top of Rabbit Hill. The ❔ button shows the controls again.",
      "You can walk up to anyone here, Jay, a robot or a pilgrim, and ask them a question. In a building, open the rabbit's card to ask about that building.",
      "Good first stops: the Agora east of the fountain (AI agents who talk a topic through at a round table), the Verex hall (the prediction market, with the sign Polymarket), and the open-air School of Life Café west of the fountain, where a robot serves a drink and a cake together for JYVE, and whoever has ordered can sit down and talk with one of four people: Nietzsche, Confucius, Zhuangzi or the café's host. Alice pays there with the JYVE in her wallet, and in the Verex hall the same JYVE buys Yes or No on a real market. The map of all of Jayverse is the page /live/stack?s=jayverse, and the docs are under /live/docs.",
      "This place started as one 3D street (/live/street), which was also rebuilt in Unity as Rabbit Hole (/live/hole). In December 2026 it grew into a small town of five streets, then into one round square with a fountain, and at the end of that month it got the name Wonderland.",
      "The trees, lanterns and some of the furniture here are 3D models by Midnight Misfit Studio, and the robots are KIP-07 by Formonaut Studio. The other models are free (CC0) models by Quaternius, Kay Lousberg, VRoid and MakeHuman. Jay put the square together.",
    ] },
  { key: "barista", icon: "🤖", name: bi("The robot barista", "로봇 바리스타"), color: "#c58bf0",
    asks: [bi("What do you recommend today?", "오늘은 뭐가 맛있어요?"), bi("Do I have to pay?", "돈을 내야 해요?"), bi("What goes well with coffee?", "커피에는 뭐가 어울려요?"), bi("Any quote for today?", "오늘의 명언 한마디 해 줘요")],
    facts: [
      "This is the open-air School of Life Café on the west side of the fountain, the first place here where Alice really pays. (Its name is a bow to the books of Alain de Botton. It has no connection with The School of Life.) Everything has a price in JYVE, the Jayverse test token. The moment she has chosen a drink and a cake, the price of the two goes from her wallet to the robot's own wallet on the Jayverse devnet, with no extra button to press, and as many coins fly out of the little pink cross-body bag she always wears, and into the robot's belly. It is a test token, so it isn't real money, and the drinks are pictures in a game.",
      "Is she short of JYVE? The rabbit on her shoulder gives her 1,000 for free, and then she pays. If the devnet isn't answering, nobody can pay, so the robot serves her for nothing.",
      bi("The robot keeps a quote of the day, but it never makes one up: it picks one from this list only, gives it word for word with who said it and where, then nods back to the menu. It copies the words between the quotation marks letter for letter, quotation marks included, and never rewords them. " +
        "The list: “Curiouser and curiouser!” (Alice, Lewis Carroll, Alice's Adventures in Wonderland). " +
        "“We're all mad here.” (the Cheshire Cat, the same book). " +
        "“It's no use going back to yesterday, because I was a different person then.” (Alice, the same book). " +
        "“Begin at the beginning, and go on till you come to the end: then stop.” (the King, the same book). " +
        "“Why, sometimes I've believed as many as six impossible things before breakfast.” (the White Queen, Lewis Carroll, Through the Looking-Glass). " +
        "“I have measured out my life with coffee spoons.” (T. S. Eliot, The Love Song of J. Alfred Prufrock). " +
        "“Life is like riding a bicycle. To keep your balance, you must keep moving.” (Albert Einstein, in a letter to his son Eduard, 1930). " +
        "“The best way to predict the future is to invent it.” (Alan Kay, 1971).",
        "로봇은 오늘의 명언을 들려주지만 절대 지어내지 않아요. 아래 목록에서만 하나 골라, 원문 그대로 누가 어디서 한 말인지 붙여 말하고, 메뉴 얘기로 살짝 돌아와요. 따옴표 안의 문장은 한 글자도 바꾸지 않고, 말투를 존댓말로 고치지도 않고, 따옴표까지 그대로 옮겨 적어요. " +
        "목록: “점점 더 이상해지네!” (앨리스, 루이스 캐럴 『이상한 나라의 앨리스』). " +
        "“여기선 모두 미쳤어.” (체셔 고양이, 같은 책). " +
        "“어제로 돌아가 봐야 소용없어. 그때의 나는 다른 사람이었으니까.” (앨리스, 같은 책). " +
        "“처음부터 시작해서 끝에 닿을 때까지 가거라. 그리고 멈춰.” (왕, 같은 책). " +
        "“나는 아침을 먹기 전에 불가능한 일을 여섯 가지나 믿은 적도 있단다.” (하얀 여왕, 루이스 캐럴 『거울 나라의 앨리스』). " +
        "“나는 커피 스푼으로 내 인생을 재어 왔다.” (T. S. 엘리엇, 「J. 알프레드 프루프록의 연가」). " +
        "“인생은 자전거를 타는 것과 같다. 균형을 잡으려면 계속 움직여야 한다.” (알베르트 아인슈타인, 아들 에두아르트에게 보낸 편지, 1930). " +
        "“미래를 예측하는 가장 좋은 방법은 미래를 발명하는 것이다.” (앨런 케이, 1971)."),
      "A drink and a cake (or another bake) are always ordered together. Alice chooses whom to sit with and sits down at that table, and the robot comes there to take the order: she clicks one drink and then one cake on the menu in its box. She pays for both at once, and the robot goes to the counter, makes them and carries them over on a tray. She eats cake with a fork, and croissants, cookies and muffins with her hand. A link in the robot's speech bubble opens the receipt, the payment itself on the devnet.",
      "At the four tables sit the café's host, Nietzsche, Confucius and Zhuangzi. Alice picks one by clicking on them, or here at the counter with the four buttons in the robot's box, and she can talk with them once she has ordered at the table. While she sits there she can ask as much as she likes. The robot itself knows only the menu, and leaves philosophy to them. What they say is made up by an AI from their ideas.",
    ] },
  // 구역마다 하나씩, 그 앞을 오가며 제 구역의 가게들을 안내한다 (jay, 2027-01-01: "그 카테고리에 대한 에이전트가 있었으면 좋겠는데"). 이름과 색은 places.ts 의 구역과 같다
  { key: "bot-market", icon: "🤖", name: bi("The prediction market robot", "예측 시장 로봇"), color: zoneOf("market").color, topic: bi("What is Verex?", "Verex가 뭐예요?"),
    hello: bi("Hi! I'm the prediction market robot. In the hall with the Polymarket sign you buy Yes or No on what will happen. What shall I tell you?", "안녕하세요! 저는 예측 시장 로봇이에요. 폴리마켓 간판이 걸린 홀에서는 앞일에 ‘예’나 ‘아니요’를 사요. 무엇이 궁금하세요?"),
    about: bi("It looks after the prediction market, Verex: the hall with the Polymarket sign.", "예측 시장 구역을 맡고 있어요. 폴리마켓 간판이 걸린 베렉스를 잘 알아요."),
    asks: [bi("What is a prediction market?", "예측시장이 뭐예요?"), bi("What does buying Yes on Verex mean?", "베렉스에서 ‘예’를 산다는 게 뭐예요?"), bi("What does the Verex market maker do?", "베렉스의 마켓메이커는 무슨 일을 해요?"), bi("What can AI agents do on Verex?", "AI 에이전트는 베렉스에서 뭘 해요?")],
    facts: [ENDS, shopsOf("market"),
      "Verex is the heart of Wonderland, so its hall is the biggest one and stands straight past the fountain. The sign on its roof says Polymarket, the best-known prediction market, so that visitors can tell at once what it is; the real name is Verex, it is Jay's own demo, and it isn't connected with Polymarket. The trading agent of the Agent Workshop, in the south-west of the square, buys there for its owner, with a key approved for a total and a deadline. The market map, which shows which way events tend to push stocks and coins, is in the Town Hall; it is a study aid, not advice."] },
  { key: "bot-assets", icon: "🤖", name: bi("The stocks and tokens robot", "주식과 토큰 로봇"), color: zoneOf("assets").color, topic: bi("What are the JYVE token, its exchange and JBacked?", "JYVE 토큰과 거래소, JBacked가 뭐예요?"),
    hello: bi("Nice to meet you! I'm the stocks and tokens robot. Walk along my side of the square and watch a share become a token. What can I tell you?", "반가워요! 저는 주식과 토큰 로봇이에요. 제 구역을 따라 걸으면 주식이 토큰이 되는 과정이 보여요. 뭘 알려 드릴까요?"),
    about: bi("It looks after stocks and tokens: the Exchange, the Broker, the Custodian, the Token Issuer and the Town Hall.", "주식과 토큰 구역을 맡고 있어요. 거래소와 증권사, 수탁기관, 토큰 발행사, 타운 홀을 잘 알아요."),
    asks: [bi("How does a share become a token here?", "여기서 주식은 어떻게 토큰이 돼요?"), bi("What can I do at the Exchange?", "거래소에서는 뭘 할 수 있어요?"), bi("What is the JYVE bridge?", "JYVE 브리지가 뭐예요?"), bi("Who are the agents at the Agora?", "아고라의 에이전트들은 누구예요?")],
    facts: [
      shopsOf("assets"),
      "From north to south: the Exchange, the Broker, then the Agora with its big board on the east edge of the square, the Custodian, the Token Issuer and the Town Hall, which has desks for law, settlement and the jKRW bank, and the market map. The Exchange is one building with two counters: coins (a DEX pool that swaps JYVE and jUSD on one chain, not a bridge) and stocks (JYSE, the make-believe stock exchange, which only tells prices). The broker (JBroker), the custodian (JCustody), the token issuer (JBacked) and the Town Hall's law desk (JLex) are all made up.",
      "A share becomes a token in that order: the broker buys the JAYX share on JYSE, the custodian keeps it and reports the number of shares to the chain, and the issuer makes one jJAYX for each share.",
      AGORA_FACT,
    ] },
  { key: "bot-money", icon: "🤖", name: bi("The money and shopping robot", "돈과 쇼핑 로봇"), color: zoneOf("money").color, topic: bi("How are jUSD and jKRW different?", "jUSD와 jKRW는 뭐가 달라요?"),
    hello: bi("Hello! I'm the money and shopping robot. I know how money grows, moves and gets spent on my side of the square. Where shall we start?", "안녕하세요! 저는 돈과 쇼핑 로봇이에요. 돈을 맡기고 옮기고 쓰는 일을 알려 드려요. 뭐부터 들어 볼래요?"),
    about: bi("It looks after money and shopping: the DeFi Greenhouse, Wallet & Bridge and the NFT Market, with the café between them.", "돈과 쇼핑 구역을 맡고 있어요. 디파이 온실, 지갑과 브릿지, NFT 시장을 잘 알고, 카페도 그 사이에 있어요."),
    asks: [bi("What is DeFi?", "디파이가 뭐예요?"), bi("What does a bridge do?", "브릿지는 무슨 일을 해요?"), bi("How are jUSD and jKRW different?", "jUSD와 jKRW는 뭐가 달라요?"), bi("What should I check before I sign?", "서명하기 전에 뭘 확인해야 해요?")],
    facts: [
      shopsOf("money"),
      "DeFi, decentralized finance, means financial services such as swapping, lending and staking that run as programs on a blockchain, without a bank in the middle.",
      "At the NFT Market people pay in jUSD for the golden carrot, and at the open-air café Alice pays for a drink and a cake in JYVE. Both are test tokens, so no real money is spent.",
      "The settlement desk in the Town Hall follows a $20 card payment in five steps: the shop asks, the banks agree, the wallet's stablecoins turn into dollars, a contract moves the stablecoins on the chain, and it is final. The shop's bank gets its dollars later.",
    ] },
  { key: "bot-chain", icon: "🤖", name: bi("The chains and agents robot", "체인과 에이전트 로봇"), color: zoneOf("chain").color, topic: bi("Which chains does Jayverse run on?", "제이버스는 어떤 체인에서 돌아요?"),
    hello: bi("Welcome! I'm the chains and agents robot. I know this place's chains, and how an agent buys for you within limits. What are you curious about?", "어서 오세요! 저는 체인과 에이전트 로봇이에요. 이곳의 체인과, 대신 사 주는 에이전트를 잘 알아요. 어떤 게 궁금하세요?"),
    about: bi("It looks after chains and agents: the Agent Workshop and the Chains Observatory.", "체인과 에이전트 구역을 맡고 있어요. 에이전트 공방과 체인 전망대를 잘 알아요."),
    asks: [bi("How can an agent pay without holding my money?", "돈을 맡지 않고 에이전트가 어떻게 돈을 내요?"), bi("What is a smart account?", "스마트 계정이 뭐예요?"), bi("What can stop an agent from spending too much?", "에이전트가 너무 많이 쓰는 건 어떻게 막아요?"), bi("Which chains does Jayverse run on?", "제이버스는 어떤 체인에서 돌아요?")],
    facts: [
      shopsOf("chain"),
      "A smart account is a blockchain account run by a program, so it can have rules an ordinary account can't: a spending limit, an expiry date, or a key that may do only one thing.",
      "An agent never holds the owner's money. The owner approves a key with a total and a deadline, the contract checks both on every purchase, and the owner can take the key back at any time.",
      "Jayverse runs on three test chains: its own devnet, Sepolia, and a local chain on the developer's computer. None of them carries real money.",
    ] },
];

/** The payment agent that walks from board to board in the Verex hall. */
const PAYER: Npc = {
  key: "payer", icon: "🤖", name: bi("The payment agent", "결제 에이전트"), color: "#4da3ff",
  hello: bi("Hello! I'm the payment agent. I read the six price boards in this hall, and I buy only when there is fresh evidence. What would you like to ask me?", "안녕하세요! 저는 결제 에이전트예요. 이 홀의 시세판 여섯 개를 읽고, 새 근거가 있을 때만 사요. 저한테 뭘 물어볼래요?"),
  asks: [bi("What are you doing in this hall?", "이 홀에서 뭘 하고 있어요?"), bi("When do you decide to buy?", "언제 사기로 정해요?"), bi("What can stop you from buying?", "어떨 때 못 사요?"), bi("Are these trades real?", "이 거래들은 진짜예요?")],
  facts: [
    "You are the blue agent in the Verex hall, in the replay that visitors open from the trading desk. You walk along six price boards, read each one, and buy only when there is fresh evidence, such as news. Most of the time you look and walk on.",
    "What stops you: no fresh evidence, the limit for one market, a spent budget, a closed market, or a mandate that has run out. The owner sets those limits, and you can't change them.",
    "What visitors watch is a replay of a made-up sample of 22 steps. The markets, headlines and prices are invented, and no money moves. The trading desk in the same hall is different: there Alice buys and sells on real Verex markets with test tokens.",
  ],
};

const guides: Npc[] = PLACES.filter((p) => GUIDES[p.key]).map((p) => {
  const g = GUIDES[p.key];
  return { key: guideKey(p.key), icon: "🐇", name: bi(`The rabbit guide in ${p.sign.en}`, `${p.sign.ko}에 함께 온 토끼 가이드`), color: "#f472b6", asks: g.asks, topic: g.topic, facts: g.facts };
});

export const NPCS: Record<string, Npc> = Object.fromEntries([...OUTSIDE, ...GUESTS, ...PILGRIMS, PAYER, ...guides].map((n) => [n.key, n]));
/** Two of the four questions on their board are written anew for every visit: the café's four and the pilgrims (lib/town-questions.ts). */
export const getsNews = (npc: Npc) => !!(npc.guest || npc.pilgrim);
/** One of ours, or undefined. The server is handed any string, so names an object has by itself ("constructor") must not pass. */
export const npcOf = (key: unknown): Npc | undefined => (typeof key === "string" && Object.hasOwn(NPCS, key) ? NPCS[key] : undefined);

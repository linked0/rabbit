import { bi, type Bi } from "@/lib/demo-scenarios";
import { ASKS_REACH, REACH_ME } from "@/lib/chat-links";
import { PLACES } from "./places";

// 말을 걸 수 있는 이들 (jay, 2026-12-26, 손그림: 왼쪽에 npc, 그 오른쪽에 네 칸의 질문 q1 q2 q3 q4 와 "ask". "각 캐릭터 npc로 만들기. 우리가
// 돌리는 모델과 연동. 각 npc에 다가가면 저 그림처럼 네가지 질문이 보이고 앨리스가 하나를 선택함. 그러면 npc가 대답함. 일단 제이는 jaychat 기능").
// 여기에는 누구인지와 무엇을 물을 수 있는지가 있다. 화면(ask.tsx)과 서버(lib/npc-scene.ts)가 이 한 벌을 같이 읽는다. 답은 모델이 쓴다: 서버가
// 이름(key)만 받아서, 그가 아는 것(facts, 문서, 지도)을 붙여 묻는다. 그래서 물음은 문서나 facts 로 답할 수 있는 것만 둔다.
// 이름 없이 "여기" 라고만 묻는 물음도 topic 으로 그 서비스의 글을 찾는다.

/** A question Alice can ask. The model answers it, and `then` is added under the answer, word for word. */
export type Ask = Bi & { then?: Bi };

export type Npc = {
  key: string; icon: string; name: Bi; color: string;
  /** What Alice can ask. Four show at a time. Jay has more: one he has answered makes room for the next. */
  asks: Ask[];
  /** A question in the visitor's own words that has its answer already. No model is asked. */
  ready?: { like: RegExp; say: Bi };
  /** The question whose notes always come along, as the docs name it. */
  topic?: Bi;
  /** What this one knows besides the docs. Only the model reads it. */
  facts?: (string | Bi)[];
  /** Who this is, in a line, on the card of the rabbit on Alice's shoulder when she stands beside them (nearby.ts). */
  about?: Bi;
};

/** How a Verex market ends (content/verex-docs/oracle.ts and overview.ts). */
const ENDS = bi("How a Verex market ends: who reports the result is chosen for each market when it is made. For most, the operator who runs Verex reports the winner after the event. For the others it is the UMA oracle: anyone can propose an answer with a deposit, and if somebody objects, UMA token holders vote. Then each winning token pays $1 and the losing ones pay nothing. It cannot be undone.",
  "베렉스 시장이 끝나는 법: 결과를 누가 알릴지는 시장마다, 시장을 만들 때 정해요. 대부분의 시장은 베렉스를 운영하는 쪽이 일이 끝난 뒤에 어느 쪽이 이겼는지 알려요. 나머지는 UMA 오라클이 맡아요. 누구나 보증금을 걸고 답을 낼 수 있고, 누가 이의를 내면 UMA 토큰을 가진 사람들이 투표로 정해요. 그다음 이긴 토큰은 하나에 1달러를 받고 진 토큰은 아무것도 못 받아요. 되돌릴 수는 없어요.");
/** What the rabbit on Alice's shoulder knows in each building: what it says on its own there, and what it can be asked. */
export const GUIDES: Record<string, { lines: Bi[]; asks: Bi[]; topic?: Bi; facts?: (string | Bi)[] }> = {
  verex: {
    lines: [
      bi("Welcome to Verex! People here trade Yes and No on questions about the future.", "베렉스에 오신 걸 환영해요! 앞으로 일어날 일을 두고 ‘예’와 ‘아니요’를 사고파는 곳이에요."),
      bi("The price is the market's guess. Yes at 60¢ means it thinks 60% is about right.", "가격이 곧 시장의 예상이에요. ‘예’가 60센트면 확률을 60%쯤으로 본다는 뜻이죠."),
      bi("The big screen at the top shows markets that are open right now.", "맨 위 큰 화면에는 지금 열려 있는 시장이 나와요."),
      bi("The six boards below it are a replay. The blue agent buys, or gets stopped, on a made-up sample.", "그 아래 가격판 여섯 개는 다시 보기예요. 파란 에이전트가 지어낸 예시 기록대로 사기도 하고 막히기도 해요."),
    ],
    asks: [
      bi("What can I do on Verex?", "베렉스에서는 뭘 할 수 있어요?"),
      bi("What does a price of 60¢ mean on Verex?", "베렉스에서 가격이 60센트면 무슨 뜻이에요?"),
      bi("Who decides how a Verex market ends?", "베렉스 시장의 결과는 누가 정해요?"),
      bi("Is the money on Verex real?", "베렉스에서 쓰는 돈은 진짜예요?"),
    ],
    topic: bi("What is Verex?", "Verex가 뭐예요?"),
    facts: [ENDS],
  },
  office: {
    lines: [
      bi("Welcome to the Agent Office! Shh, a meeting is going on.", "에이전트 오피스에 오신 걸 환영해요! 쉿, 지금 회의 중이에요."),
      bi("Each agent takes one side of the topic, and a coordinator pulls it together.", "에이전트마다 한쪽 입장을 맡고, 조율자가 이야기를 모아요."),
      bi("Press ▶ below to follow the talk one line at a time. To hear another topic, pick one from the list on the right wall.", "아래의 ▶를 누르면 이야기를 한 마디씩 따라갈 수 있어요. 다른 주제가 궁금하면 오른쪽 벽의 목록에서 골라 보세요."),
    ],
    asks: [
      bi("What do the agents do in this office?", "에이전트들은 이 사무실에서 뭘 해요?"),
      bi("How do I hear another topic?", "다른 주제의 대화는 어떻게 들어요?"),
      bi("Can I start a new talk here?", "제가 새 대화를 시작할 수 있어요?"),
      bi("Can I trust what the agents say?", "에이전트들이 하는 말은 믿어도 돼요?"),
    ],
    topic: bi("What is Agent Office?", "Agent Office가 뭐예요?"),
    facts: [
      "In this room the ▶ button under the talk plays it one line at a time, and the list on the right wall (or the ☰ button) changes the topic.",
      "A visitor can read every past talk. Only the site's owner can start a talk or add a line.",
      "Every line is written by an AI model, so it can be wrong. It is a discussion, not advice.",
      "The same talks are on the page /office.",
    ],
  },
  map: {
    lines: [
      bi("Welcome to Town Hall! This is where you see all of Jayverse at once.", "시청에 오신 걸 환영해요! 제이버스 전체를 한눈에 보는 곳이에요."),
      bi("The screen counts what works now, what partly works and what is only planned.", "화면에는 지금 돌아가는 것, 일부만 되는 것, 아직 계획인 것이 나와요."),
    ],
    asks: [
      bi("What is Jayverse?", "제이버스가 뭐예요?"),
      bi("Which parts of Jayverse work now?", "제이버스에서 지금 돌아가는 건 뭐예요?"),
      bi("Which parts of Jayverse are only plans?", "제이버스에서 아직 계획뿐인 건 뭐예요?"),
      bi("How do the Jayverse services connect?", "제이버스 서비스들은 서로 어떻게 이어져요?"),
    ],
    topic: bi("What is Jayverse?", "Jayverse가 뭐예요?"),
    facts: [
      "The map itself is the page /live/stack?s=jayverse. Clicking a box there shows what the service calls and what calls it.",
    ],
  },
  docs: {
    lines: [
      bi("Welcome to the Library! These books explain Jayverse and the ideas behind it.", "도서관에 오신 걸 환영해요! 이 책들이 제이버스와 그 바탕이 된 생각들을 설명해 줘요."),
      bi("Stand at a book to open it. The chat rabbit reads these same pages before it answers.", "책 앞에 서면 펼칠 수 있어요. 채팅하는 토끼도 답하기 전에 이 글들을 읽어요."),
    ],
    asks: [
      bi("Where should I start in Jayverse?", "제이버스는 어디부터 보면 좋아요?"),
      bi("Why was Jayverse built?", "제이버스는 왜 만들었어요?"),
      bi("Which parts of Jayverse are made up?", "제이버스에서 가짜인 부분은 뭐예요?"),
      bi("What is Chainlink CRE?", "Chainlink CRE가 뭐예요?"),
    ],
    topic: bi("What is Jayverse and where do I start?", "Jayverse는 어디부터 보면 좋아요?"),
    facts: [
      "The books in this room are the pages under /live/docs.",
    ],
  },
  jlex: {
    lines: [
      bi("Welcome to JLex! We follow the laws and bills on token securities and stablecoins.", "제이렉스 규제연구소에 오신 걸 환영해요! 토큰증권과 스테이블코인을 다루는 법과 법안을 살펴요."),
      bi("Each desk holds one place: Korea, the US, the EU, Japan, Hong Kong with Singapore, and the UK.", "탁자마다 한 곳씩 맡아요. 한국, 미국, EU, 일본, 홍콩과 싱가포르, 영국이에요."),
      bi("It is a summary, not legal advice. Laws change, so check the sources on our page.", "요약일 뿐 법률 조언은 아니에요. 법은 바뀌니 저희 페이지의 출처를 꼭 확인하세요."),
    ],
    asks: [
      bi("When do token securities become legal in Korea?", "한국에서 토큰증권은 언제부터 합법이에요?"),
      bi("Where does Korea's won-stablecoin bill stand?", "원화 스테이블코인 법안은 어디까지 왔어요?"),
      bi("What does the US stablecoin law say?", "미국의 스테이블코인 법은 어떤 내용이에요?"),
      bi("How do the EU and Japan treat stablecoins?", "EU와 일본은 스테이블코인을 어떻게 다뤄요?"),
    ],
    facts: [
      "The institute is made up; the laws and dates are real. It sums them up and gives no legal advice. Sources are on the page /live/jlex.",
    ],
  },
  store: {
    lines: [
      bi("Welcome to the Store! We sell one thing: the Golden Carrot.", "스토어에 오신 걸 환영해요! 저희는 딱 하나, 황금 당근만 팔아요."),
      bi("You pay in jUSD, and the carrot goes straight to your own account.", "jUSD로 내면 당근이 내 계정으로 바로 들어와요."),
      bi("An agent can shop here for you too. They build it in the Workshop.", "에이전트가 대신 사러 오기도 해요. 그 에이전트는 공방에서 만들어요."),
    ],
    asks: [
      bi("What does the Store sell?", "스토어에서는 뭘 팔아요?"),
      bi("How do I pay for the golden carrot?", "황금 당근은 어떻게 사요?"),
      bi("Can an agent buy the golden carrot for me?", "에이전트가 황금 당근을 대신 사 줄 수 있어요?"),
      bi("Can I buy the golden carrot right now?", "황금 당근을 지금 바로 살 수 있어요?"),
    ],
    topic: bi("What is the Jayverse Store and its golden carrot?", "Jayverse 스토어의 황금 당근이 뭐예요?"),
  },
  universe: {
    lines: [
      bi("Welcome to the Observatory! From here you watch what moves the markets.", "전망대에 오신 걸 환영해요! 무엇이 시장을 움직이는지 내다보는 곳이에요."),
      bi("Pick a trigger and follow the push, step by step, down to stocks and coins.", "계기를 하나 고르면 그 힘이 주식과 코인까지 어떻게 내려가는지 따라갈 수 있어요."),
    ],
    asks: [
      bi("What does the market map show?", "시장 지도는 뭘 보여 줘요?"),
      bi("What tends to happen when rates go up?", "금리가 오르면 보통 어떻게 돼요?"),
      bi("How do I read an arrow on the map?", "지도의 화살표는 어떻게 읽어요?"),
      bi("Can I invest by following this map?", "이 지도를 보고 투자해도 돼요?"),
    ],
    facts: [
      "The market map is the page /live/universe. You pick a trigger, such as a rate rise, and it lights up which way stocks, coins, bond yields and the dollar tend to be pushed.",
      "Each arrow says up or down, why, and when it does not hold. An arrow is a tendency, never a promise.",
      "It is a study aid. It is not investment advice, and you never tell anyone to buy or sell.",
    ],
  },
  arcade: {
    lines: [
      bi("Welcome to the Arcade! Before J-Square there was one street, and you can still play it.", "오락실에 오신 걸 환영해요! 제이스퀘어가 생기기 전에는 거리가 하나뿐이었어요. 지금도 해 볼 수 있어요."),
      bi("The left machine is the Unity version. The right one is the first 3D street.", "왼쪽은 Unity로 만든 것이고, 오른쪽은 처음 만든 3D 거리예요."),
    ],
    asks: [
      bi("What is Rabbit Hole?", "토끼굴은 어떤 게임이에요?"),
      bi("How are the two machines different?", "두 오락기는 뭐가 달라요?"),
      bi("How did J-Square start?", "제이스퀘어는 어떻게 시작됐어요?"),
      bi("Who made the houses and trees here?", "여기 집과 나무는 누가 만들었어요?"),
    ],
    topic: bi("What are the street game and Rabbit Hole?", "거리 게임과 Rabbit Hole이 뭐예요?"),
    facts: [
      "The left machine is Rabbit Hole, one street rebuilt in Unity (/live/hole). The right one is the first 3D street (/live/street). In both, a payment agent walks from price board to price board; it replays a saved, made-up sample.",
      "That one street grew into a small town of five streets, J-Town, which opened in December 2026 with a building for every Jayverse service. At the end of that month it was rebuilt as one round square with a fountain in the middle, and got the name J-Square.",
      "The village's houses, trees and lanterns are 3D models by Midnight Misfit Studio. The other models are free (CC0) models by Quaternius and Kay Lousberg. Jay put the square together.",
    ],
  },
  street: {
    lines: [
      bi("Welcome to the Settlement room! Watch the coin: that is a $20 card payment.", "정산실에 오신 걸 환영해요! 저 동전을 보세요. 카드로 낸 20달러예요."),
      bi("Stand at any stop to hear what happens there.", "자리마다 서 보면 거기서 무슨 일이 일어나는지 들려 드려요."),
    ],
    asks: [
      bi("What happens when I tap my card?", "카드를 대면 무슨 일이 일어나요?"),
      bi("When does the shop get its money?", "가게는 돈을 언제 받아요?"),
      bi("What do stablecoins do in this payment?", "이 결제에서 스테이블코인은 무슨 일을 해요?"),
      bi("Can this payment be undone?", "이 결제는 되돌릴 수 있어요?"),
    ],
    facts: [
      "The room follows one $20 card payment through five stops. It is a picture of how such a payment settles; no real payment is made here.",
      "1 Shop: you tap your card for a $20 hoodie. Nothing has moved yet; it is only a request.",
      "2 Banks: the shop's bank asks your bank, through the card network, whether the payment will be made.",
      "3 Wallet: your balance is in stablecoins. They turn into dollars on the spot, so the card network never sees any crypto.",
      "4 Contract: a helper pays the network fee and calls the settlement contract, which moves the stablecoins.",
      "5 Final: once the block is final, the transfer on the chain can't be undone. The shop's bank gets its dollars later.",
    ],
  },
  exchange: {
    lines: [
      bi("Welcome to the Exchange! Here you swap JYVE and jUSD.", "거래소에 오신 걸 환영해요! 여기서는 JYVE와 jUSD를 서로 바꿔요."),
      bi("There is no price tag. The balance of these two tanks is the price.", "정해진 가격표는 없어요. 이 두 통의 비율이 곧 가격이에요."),
      bi("Take JYVE out and put jUSD in, and JYVE gets dearer. Each swap leaves 0.30% in the tanks.", "JYVE를 꺼내고 jUSD를 넣으면 JYVE가 비싸져요. 바꿀 때마다 0.30%가 통에 남아요."),
    ],
    asks: [
      bi("What is JYVE?", "JYVE가 뭐예요?"),
      bi("How is the price of JYVE set here?", "여기서 JYVE의 가격은 어떻게 정해져요?"),
      bi("What does a JYVE swap cost?", "JYVE를 바꿀 때 수수료는 얼마예요?"),
      bi("Can I swap JYVE myself?", "제가 직접 JYVE를 바꿔 볼 수 있어요?"),
    ],
    topic: bi("What are the JYVE token and its exchange?", "JYVE 토큰과 거래소가 뭐예요?"),
  },
  jyse: {
    lines: [
      bi("Welcome to JYSE! It is a stock exchange that exists only for testing.", "증권거래소 JYSE에 오신 걸 환영해요! 시험할 때만 쓰는 거래소예요."),
      bi("It keeps New York hours. On weekends the prices stop, like the real ones do.", "뉴욕 시간으로 움직여요. 주말이면 진짜 거래소처럼 가격도 멈춰요."),
    ],
    asks: [
      bi("Is JYSE a real stock exchange?", "JYSE는 진짜 증권거래소예요?"),
      bi("What is JYSE used for?", "JYSE는 어디에 쓰여요?"),
      bi("Why do JYSE's prices stop on weekends?", "JYSE의 가격은 왜 주말에 멈춰요?"),
      bi("Can I buy stocks on JYSE?", "JYSE에서 주식을 살 수 있어요?"),
    ],
    topic: bi("What is JYSE?", "JYSE가 뭐예요?"),
  },
  jkrw: {
    lines: [
      bi("Welcome to the jKRW Bank! One jKRW is meant to be worth one won.", "jKRW 은행에 오신 걸 환영해요! jKRW 하나는 1원의 값을 하도록 만들었어요."),
      bi("For that to hold, the bank needs a won for every jKRW. The scale compares the two.", "그러려면 jKRW 하나마다 은행에 1원이 있어야 해요. 저울이 둘을 견줘 봐요."),
    ],
    asks: [
      bi("What is jKRW?", "jKRW가 뭐예요?"),
      bi("How do I know every jKRW is backed?", "jKRW마다 진짜 돈이 있는지 어떻게 알아요?"),
      bi("Can I change jKRW into real won?", "jKRW를 진짜 원화로 바꿀 수 있어요?"),
      bi("What if the bank has too little won?", "은행에 원화가 모자라면 어떻게 돼요?"),
    ],
    topic: bi("What is jKRW?", "jKRW가 뭐예요?"),
  },
  jbroker: {
    lines: [
      bi("Welcome to JBroker! We buy and sell JAYX on JYSE for JBacked.", "증권사 JBroker에 오신 걸 환영해요! JBacked를 위해 JYSE에서 JAYX를 사고팔아요."),
      bi("We trade only while JYSE is open. On a weekend an order waits at the window until Monday.", "JYSE가 열려 있을 때만 거래해요. 주말에 온 주문은 월요일까지 창구에서 기다려요."),
      bi("The shares we buy go straight to JCustody, next door.", "산 주식은 바로 옆 수탁기관 JCustody로 가요."),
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
      bi("Welcome to JCustody! We keep the real JAYX shares behind every jJAYX.", "수탁기관 JCustody에 오신 걸 환영해요! jJAYX 뒤에 있는 진짜 JAYX 주식을 보관해요."),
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
      bi("Welcome to JBacked! We issue jJAYX, one token for each JAYX share.", "제이백트에 오신 걸 환영해요! JAYX 주식 한 주마다 jJAYX 토큰 하나를 발행해요."),
      bi("We never keep the shares ourselves. JBroker buys them and JCustody keeps them.", "주식은 저희가 갖고 있지 않아요. 증권사가 사고, 수탁기관이 보관해요."),
      bi("The desk can't issue more jJAYX than the shares JCustody last reported.", "창구는 수탁기관이 마지막으로 알린 주식보다 많은 jJAYX를 발행할 수 없어요."),
    ],
    asks: [
      bi("What is jJAYX?", "jJAYX가 뭐예요?"),
      bi("Can you issue more jJAYX than you have shares?", "주식보다 많은 jJAYX를 발행할 수 있어요?"),
      bi("Who keeps the shares behind jJAYX?", "jJAYX 뒤의 주식은 누가 보관해요?"),
      bi("Are JAYX and JBacked real companies?", "JAYX와 JBacked는 진짜 회사예요?"),
    ],
    topic: bi("What is JBacked and its token jJAYX?", "JBacked와 jJAYX 토큰이 뭐예요?"),
  },
  agent: {
    lines: [
      bi("Welcome to the Workshop! We build an agent that shops for you.", "공방에 오신 걸 환영해요! 대신 장을 봐 주는 에이전트를 만드는 곳이에요."),
      bi("It never holds your money. It only gets permission to buy one thing, within limits you set.", "에이전트는 돈을 맡지 않아요. 정한 한도 안에서 한 가지를 살 권한만 받아요."),
    ],
    asks: [
      bi("What does the shopping agent do?", "쇼핑 에이전트는 무슨 일을 해요?"),
      bi("Does the shopping agent hold my money?", "쇼핑 에이전트가 제 돈을 맡아요?"),
      bi("What stops the agent from overspending?", "에이전트가 너무 많이 쓰면 어떡해요?"),
      bi("Can I try the shopping agent now?", "쇼핑 에이전트를 지금 써 볼 수 있어요?"),
    ],
    topic: bi("What does the shopping agent do?", "쇼핑 에이전트가 뭐예요?"),
  },
  wallet: {
    lines: [
      bi("Welcome to the Wallet shop! Our wallets try a transaction out before you sign it.", "지갑 가게에 오신 걸 환영해요! 저희 지갑은 서명하기 전에 거래를 먼저 돌려 봐요."),
      bi("Then they tell you in plain words what would leave, what would arrive and what looks dangerous.", "그리고 무엇이 나가고 무엇이 들어오는지, 위험해 보이는 것은 없는지 쉬운 말로 알려 줘요."),
    ],
    asks: [
      bi("What is special about the Jayverse wallet?", "제이버스 지갑은 뭐가 달라요?"),
      bi("What does the wallet show before I sign?", "서명하기 전에 지갑이 뭘 보여 줘요?"),
      bi("How are your two wallets different?", "지갑 두 개는 뭐가 달라요?"),
      bi("Does the wallet hold real money?", "이 지갑에 진짜 돈이 들어 있어요?"),
    ],
    topic: bi("What is the Jayverse Wallet?", "Jayverse 지갑이 뭐예요?"),
    facts: [
      "There are two wallets: one lives inside the page /live/wallet, and one is a browser extension. Both try a transaction out before you sign it.",
    ],
  },
  chains: {
    lines: [
      bi("Welcome to Chain Station! Jayverse runs on three test chains, one per platform.", "체인 역에 오신 걸 환영해요! 제이버스는 시험용 체인 세 개에서 돌아요. 승강장마다 하나씩이에요."),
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
  trader: {
    lines: [
      bi("Welcome! The Trading Agent works at that desk, buying on Verex for its owner.", "어서 오세요! 트레이딩 에이전트가 저 책상에서 주인 대신 베렉스에서 사요."),
      bi("The owner approves its key once, with a total and a deadline. The exchange checks both on every fill.", "주인은 총액과 기한을 정해 키를 한 번만 승인해요. 거래소는 체결할 때마다 둘 다 확인해요."),
    ],
    asks: [
      bi("What does the trading agent do?", "트레이딩 에이전트는 뭘 해요?"),
      bi("Can the trading agent take my money?", "트레이딩 에이전트가 제 돈을 가져갈 수 있어요?"),
      bi("What limits does the trading agent have?", "트레이딩 에이전트에는 어떤 한도가 있어요?"),
      bi("Can I use the trading agent now?", "트레이딩 에이전트를 지금 써 볼 수 있어요?"),
    ],
    topic: bi("What does the trading agent do on Verex?", "트레이딩 에이전트가 Verex에서 뭘 해요?"),
  },
};

/** The key of the guide inside a building. */
export const guideKey = (place: string) => `in-${place}`;

const JAY_ASKS: Ask[] = [
  { ...bi("Who are you?", "당신은 누구인가요?"), then: REACH_ME }, // 첫 번째로 (jay, 2026-12-28). 연락을 묻는 칸은 없애고 그 답을 여기에 붙였다 (jay, 2026-12-30)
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

/** Everybody out on the square. The robots are named for what they know, and each walks back and forth in front of its shops. */
const OUTSIDE: Npc[] = [
  { key: "jay", icon: "🧑", name: bi("Jay", "Jay"), color: "#f8a81c", asks: JAY_ASKS, ready: { like: ASKS_REACH, say: REACH_ME }, about: bi("The one who made Jayverse. Ask about the work or the career, and an AI answers for Jay.", "제이버스를 만든 사람이에요. 하는 일이나 경력을 물어보면 AI가 대신 답해요.") },
  { key: "rabbit", icon: "🐇", name: bi("The rabbit guide", "토끼 가이드"), color: "#f472b6",
    asks: [bi("What can I do in J-Square?", "제이스퀘어에서는 뭘 할 수 있어요?"), bi("Which building should I see first?", "어느 건물부터 가 보면 좋아요?"), bi("How do I go inside a building?", "건물 안에는 어떻게 들어가요?"), bi("Why am I Alice?", "제가 왜 앨리스예요?")],
    facts: [
      "From the moment Alice arrives, the rabbit rides on her shoulder as a small rabbit guide. It comes along into every building too. A click on it, anywhere, opens its card: what is around her now, three things to do next, her wallet, a button for free JYVE (a test token), and a 🎙️ button to talk with the rabbit out loud.",
      "The visitor is Alice, and J-Square is her Wonderland: Jayverse seen as a storybook square, with a rabbit as her guide. All the buildings stand round one square with a boat-shaped fountain in the middle.",
      "Walk with the arrow keys or WASD, or click the ground, a building or the mini map. Stop at a door and press Enter to go inside, or O to open the real page. Escape leaves a building. V shows the square from above.",
      "You can walk up to anyone here, Jay or a robot, and ask them a question. In a building, open the rabbit's card to ask about that building.",
      "Good first stops: Town Hall (all of Jayverse on one map), the Verex hall (the prediction market), and the open-air café on the west side of the square, where a robot serves a drink and a cake together for JYVE. It is the one place on the square where Alice pays with the JYVE in her wallet.",
    ] },
  { key: "barista", icon: "🤖", name: bi("The robot barista", "로봇 바리스타"), color: "#c58bf0",
    asks: [bi("What do you recommend today?", "오늘은 뭐가 맛있어요?"), bi("Do I have to pay?", "돈을 내야 해요?"), bi("What goes well with coffee?", "커피에는 뭐가 어울려요?"), bi("Any quote for today?", "오늘의 명언 한마디 해 줘요")],
    facts: [
      "This is the open-air Rabbit Hole Café on the west side of the square, the first place here where Alice really pays. Everything has a price in JYVE, the Jayverse test token. The moment she has chosen a drink and a cake, the price of the two goes from her wallet to the robot's own wallet on the Jayverse devnet, with no extra button to press, and as many coins fly out of the little pink cross-body bag she always wears, and into the robot's belly. It is a test token, so it isn't real money, and the drinks are pictures in a game.",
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
      "A drink and a cake (or another bake) are always ordered together. To order, Alice clicks one drink and then one cake on the menu in the robot's own box. She pays for both at once, sits down at a table, and the robot makes them and carries them over on a tray. She eats cake with a fork, and croissants, cookies and muffins with her hand. A link in the robot's speech bubble opens the receipt, the payment itself on the devnet.",
    ] },
  { key: "bot-verex", icon: "🤖", name: bi("The Verex robot", "베렉스 로봇"), color: "#4da3ff", topic: bi("What is Verex?", "Verex가 뭐예요?"),
    about: bi("It knows how a prediction market works, and what buying Yes or No means on Verex.", "예측시장이 어떻게 돌아가는지, 베렉스에서 ‘예’와 ‘아니요’가 무슨 뜻인지 알려 줘요."), asks: [bi("What is a prediction market?", "예측시장이 뭐예요?"), bi("What does buying Yes on Verex mean?", "베렉스에서 ‘예’를 산다는 게 뭐예요?"), bi("What does the Verex market maker do?", "베렉스의 마켓메이커는 무슨 일을 해요?"), bi("What is jUSD?", "jUSD가 뭐예요?")], facts: [ENDS] },
  { key: "bot-agent", icon: "🤖", name: bi("The agent robot", "에이전트 로봇"), color: "#f8b62d", topic: bi("What do the autonomous agents in Jayverse do?", "Jayverse의 자율 에이전트가 뭐예요?"),
    about: bi("It knows what AI agents can do here, and how they pay for things by themselves.", "AI 에이전트가 여기서 무슨 일을 하고, 돈은 어떻게 스스로 내는지 알려 줘요."), asks: [bi("What can AI agents do in Jayverse?", "제이버스에서 AI 에이전트는 뭘 해요?"), bi("What is an x402 payment?", "x402 결제가 뭐예요?"), bi("How can an agent pay without holding my money?", "돈을 맡지 않고 에이전트가 어떻게 돈을 내요?"), bi("What is jayi?", "jayi가 뭐예요?")] },
  { key: "bot-exchange", icon: "🤖", name: bi("The exchange robot", "거래소 로봇"), color: "#ef4444", topic: bi("What are the JYVE token, its exchange and JBacked?", "JYVE 토큰과 거래소, JBacked가 뭐예요?"),
    about: bi("It knows the money side of the square: JYVE, jUSD, jKRW, and shares that become tokens.", "광장 동쪽의 돈 이야기를 잘 알아요. JYVE와 jUSD, jKRW, 그리고 주식이 토큰이 되는 과정이요."), asks: [bi("What is on the east side of the square?", "광장 동쪽에는 뭐가 있어요?"), bi("How does a share become a token here?", "여기서 주식은 어떻게 토큰이 돼요?"), bi("How are jUSD and jKRW different?", "jUSD와 jKRW는 뭐가 달라요?"), bi("What is the JYVE bridge?", "JYVE 브리지가 뭐예요?")],
    facts: [
      "The east side of the square is about money and shares. From north to south: the jKRW Bank, the Exchange (JYVE and jUSD), the big guide board, JYSE, the make-believe stock exchange, and then three made-up companies: JBroker, JCustody and JBacked.",
      "A share becomes a token in that order: JBroker buys the JAYX share on JYSE, JCustody keeps it and reports the number of shares to the chain, and JBacked issues one jJAYX for each share.",
    ] },
  { key: "bot-defi", icon: "🤖", name: bi("The DeFi robot", "디파이 로봇"), color: "#22c55e", topic: bi("What is jeETH in the DeFi app?", "DeFi, jeETH가 뭐예요?"),
    about: bi("It knows DeFi: swapping, lending and staking with no bank in the middle.", "은행 없이 바꾸고 빌리고 맡기는 디파이를 잘 알아요."), asks: [bi("What is DeFi?", "디파이가 뭐예요?"), bi("What is liquid staking?", "리퀴드 스테이킹이 뭐예요?"), bi("How are jeETH and jweETH different?", "jeETH와 jweETH는 뭐가 달라요?"), bi("What does Hook Trap show?", "Hook Trap은 뭘 보여 줘요?")],
    facts: ["DeFi, decentralized finance, means financial services such as swapping, lending and staking that run as programs on a blockchain, without a bank in the middle."] },
  { key: "bot-wallet", icon: "🤖", name: bi("The wallet robot", "지갑 로봇"), color: "#a855f7", topic: bi("What is the Jayverse Wallet?", "Jayverse 지갑이 뭐예요?"),
    about: bi("It knows wallets: what a smart account can do, and what to check before you sign.", "지갑을 잘 알아요. 스마트 계정으로 무엇을 할 수 있는지, 서명하기 전에 무엇을 봐야 하는지요."), asks: [bi("What is a smart account?", "스마트 계정이 뭐예요?"), bi("What should I check before I sign?", "서명하기 전에 뭘 확인해야 해요?"), bi("Do I need my own wallet in Jayverse?", "제이버스를 쓰려면 제 지갑이 있어야 해요?"), bi("What is Bridge & Swap?", "Bridge & Swap이 뭐예요?")],
    facts: ["A smart account is a blockchain account run by a program, so it can have rules an ordinary account can't: a spending limit, an expiry date, or a key that may do only one thing."] },
];

/** The payment agent that walks from board to board in the Verex hall. */
const PAYER: Npc = {
  key: "payer", icon: "🤖", name: bi("The payment agent", "결제 에이전트"), color: "#4da3ff",
  asks: [bi("What are you doing in this hall?", "이 홀에서 뭘 하고 있어요?"), bi("When do you decide to buy?", "언제 사기로 정해요?"), bi("What can stop you from buying?", "어떨 때 못 사요?"), bi("Are these trades real?", "이 거래들은 진짜예요?")],
  facts: [
    "You are the blue agent in the Verex hall. You walk along six price boards, read each one, and buy only when there is fresh evidence, such as news. Most of the time you look and walk on.",
    "What stops you: no fresh evidence, the limit for one market, a spent budget, a closed market, or a mandate that has run out. The owner sets those limits, and you can't change them.",
    "What visitors watch is a replay of a made-up sample of 22 steps. The markets, headlines and prices are invented, and no money moves.",
  ],
};

const guides: Npc[] = PLACES.filter((p) => GUIDES[p.key]).map((p) => {
  const g = GUIDES[p.key];
  return { key: guideKey(p.key), icon: "🐇", name: bi(`The rabbit guide in ${p.sign.en}`, `${p.sign.ko}에 함께 온 토끼 가이드`), color: "#f472b6", asks: g.asks, topic: g.topic, facts: g.facts };
});

export const NPCS: Record<string, Npc> = Object.fromEntries([...OUTSIDE, PAYER, ...guides].map((n) => [n.key, n]));
/** One of ours, or undefined. The server is handed any string, so names an object has by itself ("constructor") must not pass. */
export const npcOf = (key: unknown): Npc | undefined => (typeof key === "string" && Object.hasOwn(NPCS, key) ? NPCS[key] : undefined);

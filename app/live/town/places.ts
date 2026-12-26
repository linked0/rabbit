import { bi, type Bi } from "@/lib/demo-scenarios";
import { shellFront, shellOf } from "./village";

// J-Town (jay, 2026-12-21, 손그림: "Rabbit Hole to J-Town", "I want the town of streets including verex, agent office, DeFi"):
// 제이버스 서비스마다 건물이 하나씩 있는 동네. 3D 화면(TownScene)과, 3D 를 그릴 수 없을 때 나오는 건물 목록(page)이 이 한 벌을 같이 읽는다.
// 좌표는 (x, z) — x 는 동쪽, z 는 남쪽으로 커진다. 1 은 약 1m. 갈라지는 거리의 서비스 건물은 길 북쪽에 있고 문이 남쪽으로 난다.
// 길 남쪽은 서비스가 없는 집들이다(land.tsx 의 COTTAGES). 거래소 거리 남쪽만 예외로, JYSE 의 주식이 토큰이 되는 회사 셋이 북쪽을 보고 선다.

export type StreetKey = "plaza" | "verex" | "exchange" | "agents" | "wallet" | "defi";
export type Rect = [x0: number, z0: number, x1: number, z1: number];

// 걸을 수 있는 길. 베렉스 거리가 남북으로 뻗고, 나머지 네 거리가 사거리 두 곳에서 만난다: 거래소 거리 + 에이전트 거리, 지갑 거리 + 디파이 거리.
// 거리와 거리는 언제나 걸어서 이어진다. 순간 이동하는 문이나 굴은 두지 않는다 (jay, 2026-12-21: "the connection will be a street cross road
// not quantum moving hole").
export const STREETS: { key: StreetKey; name: Bi; rect: Rect; axisZ?: number }[] = [
  { key: "plaza", name: bi("J-Town Square", "제이타운 광장"), rect: [-12, 28, 12, 44] },
  { key: "verex", name: bi("Verex Street", "베렉스 거리"), rect: [-4, -60, 4, 30] },
  { key: "exchange", name: bi("Exchange Street", "거래소 거리"), rect: [4, 4, 48, 12], axisZ: 8 },
  { key: "agents", name: bi("Agent Street", "에이전트 거리"), rect: [-34, 4, -4, 12], axisZ: 8 },
  { key: "wallet", name: bi("Wallet Street", "지갑 거리"), rect: [4, -32, 48, -24], axisZ: -28 },
  { key: "defi", name: bi("DeFi Street", "디파이 거리"), rect: [-48, -32, -4, -24], axisZ: -28 },
];

// 광장에서 베렉스 거리로 들어가는 문. Jay 와 토끼가 그 앞에 서 있다
export const ARCH: [number, number] = [0, 28.5];
// 방문자가 서는 첫 자리와, 광장에서 방문자를 맞는 둘 (Jay 는 왼쪽, 춤추는 토끼는 오른쪽)
export const START: [number, number] = [0, 35];
/** The big guide board on the grass east of the square (board.tsx): its middle, the way its face looks, its size and how high its lower edge is (m). */
export const BOARD = { at: [18.6, 32.2] as [number, number], turn: -0.45, w: 14.5, h: 9.6, low: 4.8 };
export const JAY: [number, number] = [-4.4, 30.6];
export const RABBIT: [number, number] = [4.7, 30.3];

// 입구 앞 광장의 왼쪽(서쪽) 잔디에 있는 노천카페 (jay, 2026-12-23: "Can you create a cafe in front of the Gate on the grass that is open-air cafe.
// One agent can receive an order from Alice ... Than Agent brings the ordered menu and Alice can enjoy it,all of which is jut for fun", 같은 날
// "I want the cafe to be left front site from the gate", "on the left side from where I'm looking. Not in front of the gate"). 왼쪽은 광장에서
// 입구를 바라보는 방문자의 왼쪽, Jay 가 선 쪽이다. 광장에서 돌길이 서쪽으로 뻗어 카운터(가판대, 앞이 동쪽)에 닿고, 탁자 넷이 돌길 양옆 잔디에
// 놓인다. 의자는 탁자의 남북에, 파라솔은 탁자 서쪽 곁에 선다. 앨리스는 북쪽 의자에 앉아 남쪽을 보고 먹고, 카메라는 남동쪽에서 가까이
// 앞 의자를 비켜 그 얼굴과 탁자를 본다. 그림과 주문은 cafe.tsx.
type XZ = [x: number, z: number];
export const CAFE = {
  rect: [-28.5, 29, -10.5, 43] as Rect, // 걸을 수 있는 땅. 광장(x -12 까지)과 겹쳐서 이어진다
  counter: [-25.2, 36] as XZ, // 가판대의 가운데. 앞(카운터)이 동쪽, 광장을 본다
  home: [-23.45, 35.3] as XZ, // 바리스타 로봇이 서는 자리, 카운터 바로 앞
  look: Math.PI / 2, // 로봇이 제자리에서 보는 쪽(동쪽, 광장)
  // 주문하는 자리: 돌길 위, 제자리의 로봇 바로 앞 1.7 m. 여기서 얼굴을 마주 보고 선다 (jay, 2026-12-23: "카페 에이전트를 만날때 정면에서 마주하도록 해").
  // 여기서 ORDER_NEAR 안이면 메뉴가 뜬다. TownScene 의 meet 가 같은 자리를 home 과 look 으로 다시 셈한다(1.7 m 는 meet 의 기본 거리)
  order: [-23.45 + 1.7, 35.3] as XZ,
  path: [-23.9, 34.6, -13, 37.4] as Rect, // 광장에서 카운터까지의 돌길
  tables: [[-14.6, 31.4], [-21, 31.4], [-14.6, 40.6], [-21, 40.6]] as XZ[],
};
export const ORDER_NEAR = 3.2;
/** Alice's place at a table: the north chair, looking south across the table (`chair`), the open ground just east of it where she walks to
 *  and stands up again (`at`), and the way the camera looks there (`face`: from the south-east, past the empty chair, so it sees her face and the table). */
export const seatAt = (i: number): { at: XZ; face: number; chair: { x: number; z: number; heading: number } } => {
  const [x, z] = CAFE.tables[i];
  return { at: [x + 1.4, z - 1.05], face: 0.65, chair: { x, z: z - 1.1, heading: 0 } };
};
// 탁자와 의자 둘(남 · 북), 파라솔 기둥, 그리고 가판대는 밟지 않는다
const CAFE_BLOCKS: Rect[] = [
  ...CAFE.tables.flatMap(([x, z]): Rect[] => [[x - 0.75, z - 1.55, x + 0.75, z + 1.55], [x - 1.9, z - 0.3, x - 1.3, z + 0.3]]),
  [CAFE.counter[0] - 2, CAFE.counter[1] - 2.6, CAFE.counter[0] + 1.5, CAFE.counter[1] + 2.6],
];
export type Face = "n" | "s" | "e" | "w"; // 문이 난 쪽 — 거리를 본다
export type Shape = "hall" | "box" | "tower" | "bank" | "dome" | "station" | "office" | "gate";
export type Place = {
  key: string; street: StreetKey; href: string; icon: string; shape: Shape;
  name: Bi; blurb: Bi;
  sign: Bi; // 문 위 간판에 쓰는 짧은 이름
  at: [x: number, z: number]; size: [w: number, h: number, d: number]; face: Face;
  color: string; roof: string; trim: string; awning?: string; // 벽 · 지붕 · 창틀과 문 · 차양의 줄무늬
};

export const PLACES: Place[] = [
  // 베렉스 거리 — 큰길
  {
    key: "verex", street: "verex", href: "/live/verex", icon: "🏛️", shape: "hall", at: [-11, -11], size: [12, 9, 16], face: "e", color: "#e4e0ec", roof: "#a99be3", trim: "#9b8be0", awning: "#f8d648",
    sign: bi("Verex", "베렉스"),
    name: bi("Verex Market Hall", "베렉스 마켓 홀"),
    blurb: bi("The prediction market: an order book, a market maker, and settlement on the chain.", "예측 시장입니다. 호가창과 마켓메이커가 있고, 정산은 체인에서 합니다."),
  },
  {
    key: "map", street: "verex", href: "/live/stack?s=jayverse", icon: "🗺️", shape: "tower", at: [10, -10], size: [10, 11, 12], face: "w", color: "#fdf0da", roof: "#ef5148", trim: "#5b9fe3", awning: "#8fc6f5",
    sign: bi("Town Hall", "시청"),
    name: bi("Town Hall", "시청"),
    blurb: bi("The Jayverse map: how every service connects to the others.", "제이버스 지도입니다. 서비스들이 서로 어떻게 이어지는지 보여 줍니다."),
  },
  {
    // 도서관은 입구 곁 자리를 규제연구소(JLex)에 내주고 한 블록 더 안쪽, 시청과 지갑 거리 사이로 옮겼다 (jay, 2026-12-23: "Library를 좀 더 안쪽 스토어로 옮기고")
    key: "docs", street: "verex", href: "/live/docs", icon: "📚", shape: "box", at: [9, -19.5], size: [8, 8.8, 7], face: "w", color: "#f9d5d8", roof: "#ee5a72", trim: "#8f7fdc", awning: "#a99be3",
    sign: bi("Library", "도서관"),
    name: bi("Library", "도서관"),
    blurb: bi("The Jayverse docs: what each service is and how it works.", "제이버스 문서입니다. 서비스마다 무엇이고 어떻게 움직이는지 적혀 있습니다."),
  },
  {
    // 토큰증권과 스테이블코인의 법과 법안을 정리한 연구소 (jay, 2026-12-23: "Gate 근처에 법률 사무소 하나 만들어서 … 법안들에 대해서 좀 알려줘").
    // 조언하는 법률사무소도, 판결하는 법원도 아니라서 연구소다. 이름의 Lex 는 라틴어로 법. 내용은 lib/jlex.ts 하나에 있고 /live/jlex 와 방이 같이 읽는다
    key: "jlex", street: "verex", href: "/live/jlex", icon: "⚖️", shape: "box", at: [9, 18.5], size: [8, 8.8, 8], face: "w", color: "#e6efdf", roof: "#5f8f6a", trim: "#7a5a3a", awning: "#c9b27a",
    sign: bi("JLex", "제이렉스"),
    name: bi("JLex Policy Institute", "제이렉스 규제연구소"),
    blurb: bi("A made-up institute that sums up the laws and bills on token securities and stablecoins, in Korea and abroad.", "지어낸 연구소입니다. 한국과 해외에서 토큰증권과 스테이블코인을 다루는 법과 법안을 정리해 둡니다."),
  },
  {
    key: "store", street: "verex", href: "/store", icon: "🛍️", shape: "box", at: [-9, 17.5], size: [8, 8.6, 8], face: "e", color: "#fdf0da", roof: "#f07059", trim: "#5b9fe3", awning: "#f3a6cc",
    sign: bi("Store", "스토어"),
    name: bi("Store", "스토어"),
    blurb: bi("Collectibles you buy with jUSD. What you buy goes straight to your own account.", "jUSD로 사는 수집품 가게입니다. 산 아이템은 내 계정으로 바로 들어옵니다."),
  },
  {
    key: "universe", street: "verex", href: "/live/universe", icon: "🔭", shape: "dome", at: [9, -44], size: [8, 9.8, 8], face: "w", color: "#d3e6ff", roof: "#5b8fe8", trim: "#a99be3", awning: "#f8d648",
    sign: bi("Observatory", "전망대"),
    name: bi("Observatory", "전망대"),
    blurb: bi("The market map: pick a trigger, such as a rate move, and see which way it pushes stocks and coins.", "시장 지도입니다. 금리 인상 같은 계기를 고르면 주식과 코인을 어느 쪽으로 미는지 보여 줍니다."),
  },
  {
    key: "street", street: "verex", href: "/live/street", icon: "🚪", shape: "gate", at: [0, -61], size: [10, 8, 2], face: "s", color: "#fff29a", roof: "#ef5148", trim: "#a99be3",
    sign: bi("Settlement", "정산"),
    name: bi("Settlement Gate", "정산 문"),
    blurb: bi("The street J-Town grew from, as it was. Its gate shows how a card payment settles.", "J-Town이 시작된 옛 거리입니다. 그 거리 끝의 문에서는 카드 결제가 어떻게 정산되는지 보여 줍니다."),
  },
  {
    key: "arcade", street: "verex", href: "/live/hole", icon: "🕹️", shape: "box", at: [-9, -44], size: [8, 8.8, 8], face: "e",
    color: "#e4e0ec", roof: "#a99be3", trim: "#e8506e", awning: "#ee5a72",
    sign: bi("Arcade", "오락실"),
    name: bi("Arcade", "오락실"),
    blurb: bi("Verex Street rebuilt in Unity. This is the old Rabbit Hole screen.", "베렉스 거리를 Unity로 다시 만든 것입니다. 예전 토끼굴 화면이에요."),
  },

  // 거래소 거리
  {
    key: "exchange", street: "exchange", href: "/live/exchange", icon: "🔄", shape: "hall", at: [13, -0.5], size: [10, 8, 7], face: "s", color: "#d2f3e0", roof: "#f08a3a", trim: "#2fa58a", awning: "#f07059",
    sign: bi("Exchange", "거래소"),
    name: bi("Exchange", "거래소"),
    blurb: bi("Trade JYVE and jUSD against each other in one pool. The pool sets the price.", "JYVE와 jUSD를 한 풀에서 서로 바꿉니다. 값은 풀이 정합니다."),
  },
  {
    key: "jyse", street: "exchange", href: "/jyse", icon: "📈", shape: "tower", at: [40, -1.5], size: [10, 12, 9], face: "s", color: "#f9d5d8", roof: "#e8506e", trim: "#5b9fe3", awning: "#f8d648",
    sign: bi("JYSE", "증권거래소"),
    name: bi("JYSE", "증권거래소"),
    blurb: bi("A make-believe stock exchange for testing. Every company and price is made up.", "시험용 가짜 증권거래소입니다. 회사도 값도 모두 지어낸 것입니다."),
  },
  {
    key: "jkrw", street: "exchange", href: "/live/jkrw/reserve", icon: "🏦", shape: "bank", at: [26, -0.5], size: [10, 8, 7], face: "s", color: "#fff29a", roof: "#f08a3a", trim: "#d9774f",
    sign: bi("Bank", "은행"),
    name: bi("jKRW Bank", "jKRW 은행"),
    blurb: bi("What the bank signed for holding, against how much jKRW the chain says exists.", "은행이 가지고 있다고 서명한 금액과, 체인에 발행된 jKRW의 양을 나란히 보여 줍니다."),
  },

  // 거래소 거리 남쪽: 주식이 토큰이 되는 길 (jay, 2026-12-23: alice docs/tasks/plan-rabbit-stock-token-entities.md 를 "apply this in the J-Town").
  // JYSE 맞은편에서 서쪽으로 증권사, 수탁기관, 발행사가 선다. 주식이 지나가는 순서라, 그 앞을 걸으면 이야기가 읽힌다. 간판은 위 메뉴의 이름이다.
  // 발행사 서쪽의 빈집 자리(x 17.4, COTTAGES)는 코인거래소(JCEX, /jcex)가 생기면 쓴다
  {
    key: "jbroker", street: "exchange", href: "/jbroker", icon: "💼", shape: "box", at: [43.6, 16.5], size: [7.5, 8.6, 7], face: "n", color: "#d3e6ff", roof: "#5b8fe8", trim: "#5b9fe3", awning: "#8fc6f5",
    sign: bi("JBroker", "증권사"),
    name: bi("JBroker", "증권사"),
    blurb: bi("A make-believe broker. It buys and sells JAYX on JYSE for JBacked, only while JYSE is open.", "지어낸 증권사입니다. JYSE가 열려 있을 때만 JBacked를 위해 JAYX를 사고팝니다."),
  },
  {
    key: "jcustody", street: "exchange", href: "/jcustody", icon: "🔐", shape: "box", at: [34.9, 16.5], size: [7.5, 8.6, 7], face: "n", color: "#e4e0ec", roof: "#7d93ad", trim: "#4b4458", awning: "#a99be3",
    sign: bi("JCustody", "수탁기관"),
    name: bi("JCustody", "수탁기관"),
    blurb: bi("A make-believe custodian. It keeps the shares behind jJAYX and reports their number to the chain.", "지어낸 수탁 기관입니다. jJAYX 뒤의 주식을 보관하고, 그 수를 체인에 알립니다."),
  },
  {
    key: "jbacked", street: "exchange", href: "/live/jbacked", icon: "🪙", shape: "box", at: [26.1, 16.5], size: [7.5, 8.6, 7], face: "n", color: "#ffdfae", roof: "#f07059", trim: "#3fae93", awning: "#f8d648",
    sign: bi("JBacked", "제이백트"),
    name: bi("JBacked", "제이백트"),
    blurb: bi("A make-believe issuer. One jJAYX for each share its custodian holds.", "지어낸 발행사입니다. 수탁 기관이 보관한 주식 한 주마다 jJAYX 하나를 발행합니다."),
  },

  // 에이전트 거리
  {
    key: "office", street: "agents", href: "/office", icon: "🏢", shape: "office", at: [-14, 0.25], size: [10, 9, 5.5], face: "s", color: "#dfe9f7", roof: "#5b7fd6", trim: "#5b7fd6", awning: "#8fc6f5",
    sign: bi("Agent Office", "에이전트 오피스"),
    name: bi("Agent Office", "에이전트 오피스"),
    blurb: bi("An office where AI agents talk one topic through, each from their own side.", "AI 에이전트들이 저마다의 입장에서 한 주제를 끝까지 이야기하는 사무실입니다."),
  },
  {
    key: "agent", street: "agents", href: "/live/agent", icon: "🤖", shape: "box", at: [-28, -1], size: [8, 8.6, 8], face: "s", color: "#fff29a", roof: "#ef5148", trim: "#f08a3a", awning: "#8fd98a",
    sign: bi("Workshop", "공방"),
    name: bi("Agent Workshop", "에이전트 공방"),
    blurb: bi("A shopping agent that watches the Store's price and buys for you, within your limits.", "스토어의 가격을 지켜보다가 대신 사 주는 에이전트입니다. 내가 정한 한도 안에서만 삽니다."),
  },

  // 지갑 거리
  {
    key: "wallet", street: "wallet", href: "/live/wallet", icon: "👛", shape: "box", at: [16, -36], size: [8, 8.8, 8], face: "s", color: "#ffdfae", roof: "#f0633f", trim: "#3fae93", awning: "#f8d648",
    sign: bi("Wallet", "지갑"),
    name: bi("Wallet", "지갑 가게"),
    blurb: bi("A wallet inside the page and a browser extension. Both show what a transaction will do before you sign it.", "페이지 안의 지갑과 브라우저 확장입니다. 둘 다 서명하기 전에 거래가 무엇을 하는지 보여 줍니다."),
  },
  {
    key: "chains", street: "wallet", href: "/live/chains", icon: "🚉", shape: "station", at: [34, -37.5], size: [16, 7.6, 9], face: "s", color: "#d3e6ff", roof: "#5b8fe8", trim: "#ef6a5a",
    sign: bi("Station", "체인 역"),
    name: bi("Chain Station", "체인 역"),
    blurb: bi("The networks Jayverse runs on, side by side.", "제이버스가 도는 네트워크들을 나란히 보여 줍니다."),
  },

  // 디파이 거리
  {
    key: "defi", street: "defi", href: "/live/defi", icon: "🌱", shape: "dome", at: [-22, -38], size: [11, 9.8, 10], face: "s", color: "#fdf0da", roof: "#6fcb84", trim: "#3f9d6e", awning: "#8fd98a",
    sign: bi("DeFi", "디파이"),
    name: bi("DeFi Greenhouse", "디파이 온실"),
    blurb: bi("jeETH: deposit ETH and it grows with staking rewards.", "jeETH입니다. ETH를 맡기면 스테이킹 보상으로 불어납니다."),
  },
  {
    key: "trader", street: "defi", href: "/live/trader", icon: "💹", shape: "box", at: [-39, -36], size: [8, 8.8, 8], face: "s", color: "#f9d5d8", roof: "#ee5a72", trim: "#a99be3", awning: "#f3a6cc",
    sign: bi("Trading Agent", "트레이딩 에이전트"),
    name: bi("Trading Agent", "트레이딩 에이전트"),
    blurb: bi("An agent that buys on Verex from your own account, up to a total and a deadline.", "내 계정으로 베렉스에서 사 주는 에이전트입니다. 정한 총액과 시각까지만 삽니다."),
  },
];

/** A building seen from its own front: width along the street, depth, and height. */
export const frame = (p: Place) => { const [x, H, z] = p.size, side = p.face === "e" || p.face === "w"; return { W: side ? z : x, D: side ? x : z, H }; };
/** A building's door (`w` by `h`, its middle at `y`, `z` in front of the building's centre), and the wall over it: the sign hangs there,
 *  from `up` to the roof (jay, 2026-12-21: "over the gate and under the roof"), `out` in front of the centre and no wider than `wide`.
 *  Every door has the size of the kit's round door (DOOR in houses.ts); upper floors lean out over the street, so the sign does too. */
export function frontOf(p: Place): { w: number; h: number; y: number; z: number; up: number; out: number; wide: number } {
  const { W, D } = frame(p), f = D / 2, door = { w: 1.62, h: 3.06, y: 1.53, z: f, up: 3.45 }, sh = shellOf(p.key);
  if (sh) { const { h, up, out } = shellFront(sh, f); return { ...door, w: Math.min(1.62, h * 0.62), h, y: h / 2, up, out, wide: sh.wide }; } // 산 모델로 지은 집 (village.ts)
  switch (p.shape) {
    case "hall": return { ...door, out: f + 1.05, wide: W > 13 ? 7 : 5.6 };
    case "bank": return { ...door, out: f + 1.3, wide: 6 };
    case "tower": return { ...door, out: f + 0.3, wide: 5.2 };
    case "station": return { ...door, z: D * 0.1, up: 4.05, out: f + 0.1, wide: 7 };
    case "office": return { ...door, out: f + 0.75, wide: 7 };
    case "gate": return { w: 4.6, h: 3.7, y: 1.85, z: 0, up: 6.7, out: 0.85, wide: 5.4 };
    case "dome": return { ...door, out: f + (p.key === "defi" ? 0.95 : 0.3), wide: 6 };
    default: return { ...door, out: f + 0.75, wide: 7 }; // box
  }
}
export const placeOf = (key: string | null | undefined) => PLACES.find((p) => p.key === key);

/** The spot in front of a building's door, on the street. */
export function doorOf(p: Place): [number, number] {
  const [x, z] = p.at, [w, , d] = p.size, out = 1.8;
  if (p.face === "e") return [x + w / 2 + out, z];
  if (p.face === "w") return [x - w / 2 - out, z];
  if (p.face === "s") return [x, z + d / 2 + out];
  return [x, z - d / 2 - out];
}

/** Just past a building's door, where the visitor goes when they walk in. A station's door is under its roof, further back. */
export function sill(p: Place): [number, number] {
  const [x, z] = p.at, deep = p.face === "e" || p.face === "w" ? p.size[0] : p.size[2];
  const k = (p.shape === "station" && !shellOf(p.key) ? deep * 0.1 : p.shape === "gate" ? 0 : deep / 2) - 1.3;
  return p.face === "e" ? [x + k, z] : p.face === "w" ? [x - k, z] : [x, p.face === "s" ? z + k : z - k];
}

const inRect = ([x0, z0, x1, z1]: Rect, x: number, z: number, m = 0) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;
const EDGE = 0.7; // 방문자의 반지름 — 길 가장자리에서 이만큼 안쪽까지만 걷는다
const sides = STREETS.filter((s) => s.axisZ !== undefined);

/** Which street a spot is on. A side street starts where Verex Street ends. */
export function streetAt(x: number, z: number): StreetKey {
  const side = sides.find((s) => (x > 4 || x < -4) && inRect(s.rect, x, z));
  return side?.key ?? (z > 30 || Math.abs(x) > 4 ? "plaza" : "verex");
}

export const inCafe = (x: number, z: number, m = 0) => inRect(CAFE.rect, x, z, m);
export function walkable(x: number, z: number): boolean {
  if (STREETS.some((s) => inRect(s.rect, x, z, EDGE))) return true;
  if (inCafe(x, z, EDGE)) return !CAFE_BLOCKS.some((b) => inRect(b, x, z, -0.5));
  // 길과 길이 만나는 틈 — 갈림길과 광장 어귀
  return Math.abs(x) <= 4 + EDGE && (sides.some((s) => Math.abs(z - s.axisZ!) <= 4 - EDGE) || (z >= 27 && z <= 31 && Math.abs(x) <= 4 - EDGE));
}

/** Step around Jay and the rabbit in the square instead of through them. */
export function around(x: number, z: number): [number, number] {
  for (const [px, pz] of [JAY, RABBIT]) {
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d < 1.4) return d > 0.01 ? [px + (dx / d) * 1.4, pz + (dz / d) * 1.4] : [px + 1.4, pz];
  }
  return [x, z];
}

/** The nearest spot you can stand on. */
export function toStreet(x: number, z: number): [number, number] {
  if (walkable(x, z)) return [x, z];
  let best: [number, number] = START, d = Infinity;
  for (const [x0, z0, x1, z1] of [...STREETS.map((s) => s.rect), CAFE.rect]) {
    const cx = Math.min(Math.max(x, x0 + EDGE), x1 - EDGE), cz = Math.min(Math.max(z, z0 + EDGE), z1 - EDGE);
    const k = (cx - x) ** 2 + (cz - z) ** 2;
    if (k < d && walkable(cx, cz)) { d = k; best = [cx, cz]; } // 카페에서는 탁자 위가 아닌 자리만
  }
  return best;
}

/** Corners to turn at on the way from one spot to another. Side streets only meet on Verex Street. */
export function route(from: [number, number], to: [number, number]): [number, number][] {
  const a = streetAt(...from), b = streetAt(...to), axis = (k: StreetKey) => STREETS.find((s) => s.key === k)?.axisZ;
  const out: [number, number][] = [];
  const za = axis(a), zb = axis(b);
  if (a !== b) {
    if (za !== undefined) out.push([from[0], za], [0, za]);
    if (a === "plaza" || b === "plaza") out.push([0, 29]);
    if (zb !== undefined) out.push([0, zb], [to[0], zb]);
  } else if (za !== undefined && Math.abs(to[0] - from[0]) > 3) {
    out.push([from[0], za], [to[0], za]); // 갈라진 거리 안에서는 길 가운데로 걷는다
  }
  out.push(to);
  return out;
}

export const NEAR = 4.5; // 문에서 이 거리 안이면 건물 카드가 뜬다
export function nearest(x: number, z: number): Place | null {
  let best: Place | null = null, d = NEAR;
  for (const p of PLACES) {
    const [dx, dz] = doorOf(p), k = Math.hypot(dx - x, dz - z);
    if (k < d) { d = k; best = p; }
  }
  return best;
}

import { bi, type Bi } from "@/lib/demo-scenarios";
import { shellFront, shellOf } from "./village";

// J-Square (jay, 2026-12-26, 손그림: "골목으로 돌아다니는게 너무 복잡해서 그냥 그림같은 광장이 좋을 듯 j-town이 아니라 j-square. 완전히 revamp"):
// 모서리가 둥근 광장 하나를 제이버스의 가게들이 둘러싼다. 한가운데에 배 모양 분수가 있고, 그 앞에 Jay(왼쪽)와 토끼(오른쪽)가 선다. 북쪽과 남쪽에만
// 짧은 골목이 하나씩 있다 (jay, 같은 날: "약간 들어가는 골목은 괜찮은데. 너무 깊숙히 들어갈 필요 없음"). 그전에는 거리 다섯이 만나는 동네, J-Town 이었다.
// 3D 화면(TownScene)과, 3D 를 그릴 수 없을 때 나오는 건물 목록(page)이 이 한 벌을 같이 읽는다. 파일과 주소(/live/town)의 이름은 그대로 둔다.
// 좌표는 (x, z): x 는 동쪽, z 는 남쪽으로 커지고 광장 한가운데가 (0, 0) 이다. 1 은 약 1m. 방향은 라디안: 0 이 남쪽, π/2 가 동쪽을 본다.

type XZ = [x: number, z: number];
export type Rect = [x0: number, z0: number, x1: number, z1: number];
export const SQUARE_NAME = bi("J-Square", "제이스퀘어");
/** The square's four sides: the guide board, the list of buildings and the rabbit name the shops side by side. */
export type Side = "north" | "east" | "south" | "west";
export const SIDES: { key: Side; name: Bi }[] = [
  { key: "north", name: bi("North side", "북쪽") }, { key: "east", name: bi("East side", "동쪽") }, { key: "south", name: bi("South side", "남쪽") }, { key: "west", name: bi("West side", "서쪽") },
];

/** The paved square: `half` its width, with corners of radius `round`. The shops' fronts stand 1 m behind its edge. */
export const SQUARE = { half: 32, round: 17 };
/** The two short lanes that lead off it, north and south. The Settlement Gate closes the north one. */
export const LANES: Rect[] = [[-4, -44, 4, -28], [-4, 28, 4, 44]];
/** The fountain's pool, an oval in the middle of the square: half its length and half its width. The boat in it is fountain.tsx. */
export const POOL = { a: 10, b: 5.6 };
/** How far outside the square's edge a spot is (m). Inside it is negative. `grow` moves the edge out. */
export function beyond(x: number, z: number, grow = 0) {
  const r = SQUARE.round + grow, k = SQUARE.half - SQUARE.round, qx = Math.abs(x) - k, qz = Math.abs(z) - k;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
/** The spot `s` metres along the square's edge, moved out by `grow`, and the way that points out of the square there. It runs from the middle of the
 *  north side, clockwise as the map shows it; a negative `s` runs the other way. */
export function edgeAt(s: number, grow = 0): { x: number; z: number; out: number } {
  const m = s < 0 ? -1 : 1, r = SQUARE.round + grow, k = SQUARE.half - SQUARE.round, arc = (Math.PI * r) / 2;
  let d = Math.abs(s), x: number, z: number, nx: number, nz: number;
  const bend = (a: number, cz: number) => { nx = Math.sin(a); nz = -Math.cos(a); x = k + r * nx; z = cz + r * nz; };
  if (d <= k) { x = d; z = -k - r; nx = 0; nz = -1; } else if ((d -= k) <= arc) bend(d / r, -k); else if ((d -= arc) <= 2 * k) { x = k + r; z = d - k; nx = 1; nz = 0; }
  else if ((d -= 2 * k) <= arc) bend(Math.PI / 2 + d / r, k); else { x = k - (d - arc); z = k + r; nx = 0; nz = 1; }
  return { x: m * x!, z: z!, out: Math.atan2(m * nx!, nz!) };
}
/** Half the way round the square's edge. */
export const halfEdge = (grow = 0) => 4 * (SQUARE.half - SQUARE.round) + Math.PI * (SQUARE.round + grow);

// 방문자가 서는 첫 자리와, 분수 앞에서 방문자를 맞는 둘 (jay 의 그림: 분수 앞 왼쪽에 J, 오른쪽에 rabbit)
export const START: XZ = [0, 15.5];
export const JAY: XZ = [-4.6, 9.4];
export const RABBIT: XZ = [4.9, 9.1];
/** The big guide board on the east side (board.tsx): its middle, the way its face looks, its size and how high its lower edge is (m). */
export const BOARD = { at: [34, 2.8] as XZ, turn: -1.36, w: 10, h: 6.62, low: 3.3 };
/** The round flower beds in the square's four corners: middle and radius. */
export const BEDS: [x: number, z: number, r: number][] = [[-17.5, -18, 2.6], [17.5, -18, 2.6], [17.5, 18, 2.6], [-17.5, 18, 2.6]];
/** Benches that look at the fountain, and food stalls beside the south lane: the middle, the way each looks, and how much room it takes. */
export const BENCHES: { at: XZ; turn: number }[] = [[-11.6, 7], [11.6, 7], [-11.6, -7], [11.6, -7]].map(([x, z]) => ({ at: [x, z], turn: Math.atan2(-x, -z) }));
export const STALLS: { p: "ramen" | "taiyaki" | "foodstall" | "vegstall"; at: XZ; turn: number; s: number }[] = [
  { p: "ramen", at: [-7.6, 30.4], turn: Math.PI, s: 1.4 }, { p: "vegstall", at: [-11.6, 30.4], turn: Math.PI, s: 1.3 }, { p: "taiyaki", at: [7.6, 30.4], turn: Math.PI, s: 1.4 }, { p: "foodstall", at: [11.8, 30.5], turn: Math.PI, s: 1.35 },
];

// 광장 서쪽의 노천카페 (jay, 2026-12-23: "Can you create a cafe … on the grass that is open-air cafe. One agent can receive an order from Alice …
// Than Agent brings the ordered menu and Alice can enjoy it,all of which is jut for fun", 같은 날 "I want the cafe to be left front site", "on the left side
// from where I'm looking"). 처음 자리에서 분수를 보는 방문자의 왼쪽, Jay 가 선 쪽이다. 가게들 사이에 가판대가 서고, 그 앞 광장에 잔디를 깔아 탁자 넷을
// 놓았다. 돌길이 광장에서 카운터(가판대, 앞이 동쪽)에 닿는다. 의자는 탁자의 남북에, 파라솔은 탁자 서쪽 곁에 선다. 앨리스는 북쪽 의자에 앉아 남쪽을 보고
// 먹고, 카메라는 남동쪽에서 가까이 앞 의자를 비켜 그 얼굴과 탁자를 본다. 그림과 주문은 cafe.tsx.
const CAFE_Z = -4;
export const CAFE = {
  rect: [-32, CAFE_Z - 7, -17.6, CAFE_Z + 7] as Rect, // 잔디. 광장 안에 있어서 어느 쪽으로든 걸어 들어간다
  counter: [-33, CAFE_Z] as XZ, // 가판대의 가운데. 앞(카운터)이 동쪽, 분수를 본다
  home: [-31.25, CAFE_Z - 0.7] as XZ, // 바리스타 로봇이 서는 자리, 카운터 바로 앞
  look: Math.PI / 2, // 로봇이 제자리에서 보는 쪽(동쪽, 분수)
  // 주문하는 자리: 돌길 위, 제자리의 로봇 바로 앞 1.7 m. 여기서 얼굴을 마주 보고 선다 (jay, 2026-12-23: "카페 에이전트를 만날때 정면에서 마주하도록 해").
  // 여기서 ORDER_NEAR 안이면 메뉴가 뜬다. TownScene 의 meet 가 같은 자리를 home 과 look 으로 다시 셈한다(1.7 m 는 meet 의 기본 거리)
  order: [-31.25 + 1.7, CAFE_Z - 0.7] as XZ,
  path: [-31.7, CAFE_Z - 1.4, -17.6, CAFE_Z + 1.4] as Rect, // 광장에서 카운터까지의 돌길
  tables: [[-21, CAFE_Z - 4.6], [-27.2, CAFE_Z - 4.6], [-21, CAFE_Z + 4.6], [-27.2, CAFE_Z + 4.6]] as XZ[],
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
export type Shape = "hall" | "box" | "tower" | "bank" | "dome" | "station" | "office" | "gate";
export type Place = {
  key: string; side: Side; href: string; icon: string; shape: Shape;
  name: Bi; blurb: Bi;
  sign: Bi; // 문 위 간판에 쓰는 짧은 이름
  /** The middle, and the way the door looks (radians, 0 is south). `size` is the building's own: across its front, up, and deep. */
  at: XZ; turn: number; size: [w: number, h: number, d: number];
  color: string; roof: string; trim: string; awning?: string; // 벽 · 지붕 · 창틀과 문 · 차양의 줄무늬
};

// 북쪽 골목에서 시계 방향으로: 시청, 도서관, 은행, 거래소, (안내판), 증권거래소, 증권사, 수탁기관, 발행사, 남쪽 골목(제이렉스 · 스토어), 지갑, 체인 역, 디파이,
// 트레이딩 에이전트, (카페), 공방, 에이전트 오피스, 베렉스, 북쪽 골목(오락실 · 정산 문 · 전망대). 돈과 주식은 동쪽에, 에이전트는 서쪽에 모았다.
// 자리는 서로 겹치지 않게 한 바퀴를 고르게 나눠 구한 값이다. scripts/town-square.test.mts 가 겹침과 문 앞 자리, 걸어가는 길을 확인한다

export const PLACES: Place[] = [
  // 북쪽: 분수 너머 정면. 가장 큰 베렉스 홀이 왼쪽, 시청이 오른쪽이고, 그 사이 짧은 골목 끝에 정산 문이 있다
  {
    key: "verex", side: "north", href: "/live/verex", icon: "🏛️", shape: "hall", at: [-23.1, -37.6], turn: 0.34, size: [15, 9, 12], color: "#e4e0ec", roof: "#a99be3", trim: "#9b8be0", awning: "#f8d648",
    sign: bi("Verex", "베렉스"),
    name: bi("Verex Market Hall", "베렉스 마켓 홀"),
    blurb: bi("The prediction market: an order book, a market maker, and settlement on the chain.", "예측 시장입니다. 호가창과 마켓메이커가 있고, 정산은 체인에서 합니다."),
  },
  {
    key: "arcade", side: "north", href: "/live/hole", icon: "🕹️", shape: "box", at: [-9, -37.6], turn: Math.PI / 2, size: [8, 8.8, 8],
    color: "#e4e0ec", roof: "#a99be3", trim: "#e8506e", awning: "#ee5a72",
    sign: bi("Arcade", "오락실"),
    name: bi("Arcade", "오락실"),
    blurb: bi("Verex Street rebuilt in Unity. This is the old Rabbit Hole screen.", "베렉스 거리를 Unity로 다시 만든 것입니다. 예전 토끼굴 화면이에요."),
  },
  {
    key: "street", side: "north", href: "/live/street", icon: "🚪", shape: "gate", at: [0, -45.5], turn: 0, size: [10, 8, 2], color: "#fff29a", roof: "#ef5148", trim: "#a99be3",
    sign: bi("Settlement", "정산"),
    name: bi("Settlement Gate", "정산 문"),
    blurb: bi("The street J-Square grew from, as it was. Its gate shows how a card payment settles.", "제이스퀘어가 시작된 옛 거리입니다. 그 거리 끝의 문에서는 카드 결제가 어떻게 정산되는지 보여 줍니다."),
  },
  {
    key: "universe", side: "north", href: "/live/universe", icon: "🔭", shape: "dome", at: [9, -37.8], turn: -Math.PI / 2, size: [8, 9.8, 8], color: "#d3e6ff", roof: "#5b8fe8", trim: "#a99be3", awning: "#f8d648",
    sign: bi("Observatory", "전망대"),
    name: bi("Observatory", "전망대"),
    blurb: bi("The market map: pick a trigger, such as a rate move, and see which way it pushes stocks and coins.", "시장 지도입니다. 금리 인상 같은 계기를 고르면 주식과 코인을 어느 쪽으로 미는지 보여 줍니다."),
  },
  {
    key: "map", side: "north", href: "/live/stack?s=jayverse", icon: "🗺️", shape: "tower", at: [20.8, -37.3], turn: -0.25, size: [12, 11, 10], color: "#fdf0da", roof: "#ef5148", trim: "#5b9fe3", awning: "#8fc6f5",
    sign: bi("Town Hall", "시청"),
    name: bi("Town Hall", "시청"),
    blurb: bi("The Jayverse map: how every service connects to the others.", "제이버스 지도입니다. 서비스들이 서로 어떻게 이어지는지 보여 줍니다."),
  },
  {
    key: "docs", side: "north", href: "/live/docs", icon: "📚", shape: "box", at: [31.5, -29.6], turn: -0.85, size: [7, 8.8, 8], color: "#f9d5d8", roof: "#ee5a72", trim: "#8f7fdc", awning: "#a99be3",
    sign: bi("Library", "도서관"),
    name: bi("Library", "도서관"),
    blurb: bi("The Jayverse docs: what each service is and how it works.", "제이버스 문서입니다. 서비스마다 무엇이고 어떻게 움직이는지 적혀 있습니다."),
  },

  // 동쪽: 돈과 주식. 안내판 아래로는 주식이 토큰이 되는 순서대로 선다 (jay, 2026-12-23: alice docs/tasks/plan-rabbit-stock-token-entities.md 를
  // "apply this in the J-Town"): 증권거래소, 증권사, 수탁기관, 발행사. 그 앞을 걸으면 이야기가 읽힌다
  {
    key: "jkrw", side: "east", href: "/live/jkrw/reserve", icon: "🏦", shape: "bank", at: [36.1, -19.2], turn: -1.38, size: [10, 8, 7], color: "#fff29a", roof: "#f08a3a", trim: "#d9774f",
    sign: bi("Bank", "은행"),
    name: bi("jKRW Bank", "jKRW 은행"),
    blurb: bi("What the bank signed for holding, against how much jKRW the chain says exists.", "은행이 가지고 있다고 서명한 금액과, 체인에 발행된 jKRW의 양을 나란히 보여 줍니다."),
  },
  {
    key: "exchange", side: "east", href: "/live/exchange", icon: "🔄", shape: "hall", at: [36.5, -8.1], turn: -Math.PI / 2, size: [10, 8, 7], color: "#d2f3e0", roof: "#f08a3a", trim: "#2fa58a", awning: "#f07059",
    sign: bi("Exchange", "거래소"),
    name: bi("Exchange", "거래소"),
    blurb: bi("Trade JYVE and jUSD against each other in one pool. The pool sets the price.", "JYVE와 jUSD를 한 풀에서 서로 바꿉니다. 값은 풀이 정합니다."),
  },
  {
    key: "jyse", side: "east", href: "/jyse", icon: "📈", shape: "tower", at: [37.5, 14.2], turn: -Math.PI / 2, size: [10, 12, 9], color: "#f9d5d8", roof: "#e8506e", trim: "#5b9fe3", awning: "#f8d648",
    sign: bi("JYSE", "증권거래소"),
    name: bi("JYSE", "증권거래소"),
    blurb: bi("A make-believe stock exchange for testing. Every company and price is made up.", "시험용 가짜 증권거래소입니다. 회사도 값도 모두 지어낸 것입니다."),
  },
  {
    key: "jbroker", side: "east", href: "/jbroker", icon: "💼", shape: "box", at: [33.7, 25.5], turn: -2.08, size: [7.5, 8.6, 7], color: "#d3e6ff", roof: "#5b8fe8", trim: "#5b9fe3", awning: "#8fc6f5",
    sign: bi("JBroker", "증권사"),
    name: bi("JBroker", "증권사"),
    blurb: bi("A make-believe broker. It buys and sells JAYX on JYSE for JBacked, only while JYSE is open.", "지어낸 증권사입니다. JYSE가 열려 있을 때만 JBacked를 위해 JAYX를 사고팝니다."),
  },
  {
    key: "jcustody", side: "east", href: "/jcustody", icon: "🔐", shape: "box", at: [27.1, 32.8], turn: -2.54, size: [7.5, 8.6, 7], color: "#e4e0ec", roof: "#7d93ad", trim: "#4b4458", awning: "#a99be3",
    sign: bi("JCustody", "수탁기관"),
    name: bi("JCustody", "수탁기관"),
    blurb: bi("A make-believe custodian. It keeps the shares behind jJAYX and reports their number to the chain.", "지어낸 수탁 기관입니다. jJAYX 뒤의 주식을 보관하고, 그 수를 체인에 알립니다."),
  },
  {
    key: "jbacked", side: "east", href: "/live/jbacked", icon: "🪙", shape: "box", at: [18, 36.3], turn: -3, size: [7.5, 8.6, 7], color: "#ffdfae", roof: "#f07059", trim: "#3fae93", awning: "#f8d648",
    sign: bi("JBacked", "제이백트"),
    name: bi("JBacked", "제이백트"),
    blurb: bi("A make-believe issuer. One jJAYX for each share its custodian holds.", "지어낸 발행사입니다. 수탁 기관이 보관한 주식 한 주마다 jJAYX 하나를 발행합니다."),
  },

  // 남쪽: 처음 자리의 등 뒤. 짧은 골목 양옆에 제이렉스와 스토어가 있다
  {
    // 토큰증권과 스테이블코인의 법과 법안을 정리한 연구소 (jay, 2026-12-23: "Gate 근처에 법률 사무소 하나 만들어서 … 법안들에 대해서 좀 알려줘").
    // 조언하는 법률사무소도, 판결하는 법원도 아니라서 연구소다. 이름의 Lex 는 라틴어로 법. 내용은 lib/jlex.ts 하나에 있고 /live/jlex 와 방이 같이 읽는다
    key: "jlex", side: "south", href: "/live/jlex", icon: "⚖️", shape: "box", at: [9, 37.9], turn: -Math.PI / 2, size: [8, 8.8, 8], color: "#e6efdf", roof: "#5f8f6a", trim: "#7a5a3a", awning: "#c9b27a",
    sign: bi("JLex", "제이렉스"),
    name: bi("JLex Policy Institute", "제이렉스 규제연구소"),
    blurb: bi("A made-up institute that sums up the laws and bills on token securities and stablecoins, in Korea and abroad.", "지어낸 연구소입니다. 한국과 해외에서 토큰증권과 스테이블코인을 다루는 법과 법안을 정리해 둡니다."),
  },
  {
    key: "store", side: "south", href: "/store", icon: "🛍️", shape: "box", at: [-9, 37.6], turn: Math.PI / 2, size: [8, 8.6, 8], color: "#fdf0da", roof: "#f07059", trim: "#5b9fe3", awning: "#f3a6cc",
    sign: bi("Store", "스토어"),
    name: bi("Store", "스토어"),
    blurb: bi("Collectibles you buy with jUSD. What you buy goes straight to your own account.", "jUSD로 사는 수집품 가게입니다. 산 아이템은 내 계정으로 바로 들어옵니다."),
  },
  {
    key: "wallet", side: "south", href: "/live/wallet", icon: "👛", shape: "box", at: [-18.4, 36.7], turn: 2.99, size: [8, 8.8, 8], color: "#ffdfae", roof: "#f0633f", trim: "#3fae93", awning: "#f8d648",
    sign: bi("Wallet", "지갑"),
    name: bi("Wallet", "지갑 가게"),
    blurb: bi("A wallet inside the page and a browser extension. Both show what a transaction will do before you sign it.", "페이지 안의 지갑과 브라우저 확장입니다. 둘 다 서명하기 전에 거래가 무엇을 하는지 보여 줍니다."),
  },
  {
    key: "chains", side: "south", href: "/live/chains", icon: "🚉", shape: "station", at: [-31, 30.9], turn: 2.35, size: [13, 7.6, 9], color: "#d3e6ff", roof: "#5b8fe8", trim: "#ef6a5a",
    sign: bi("Station", "체인 역"),
    name: bi("Chain Station", "체인 역"),
    blurb: bi("The networks Jayverse runs on, side by side.", "제이버스가 도는 네트워크들을 나란히 보여 줍니다."),
  },

  // 서쪽: 에이전트들. 카페(CAFE)가 그 사이에 있다
  {
    key: "defi", side: "west", href: "/live/defi", icon: "🌱", shape: "dome", at: [-37.9, 16.5], turn: 1.64, size: [11, 9.8, 10], color: "#fdf0da", roof: "#6fcb84", trim: "#3f9d6e", awning: "#8fd98a",
    sign: bi("DeFi", "디파이"),
    name: bi("DeFi Greenhouse", "디파이 온실"),
    blurb: bi("jeETH: deposit ETH and it grows with staking rewards.", "jeETH입니다. ETH를 맡기면 스테이킹 보상으로 불어납니다."),
  },
  {
    key: "trader", side: "west", href: "/live/trader", icon: "💹", shape: "box", at: [-37, 5.6], turn: Math.PI / 2, size: [8, 8.8, 8], color: "#f9d5d8", roof: "#ee5a72", trim: "#a99be3", awning: "#f3a6cc",
    sign: bi("Trading Agent", "트레이딩 에이전트"),
    name: bi("Trading Agent", "트레이딩 에이전트"),
    blurb: bi("An agent that buys on Verex from your own account, up to a total and a deadline.", "내 계정으로 베렉스에서 사 주는 에이전트입니다. 정한 총액과 시각까지만 삽니다."),
  },
  {
    key: "agent", side: "west", href: "/live/agent", icon: "🤖", shape: "box", at: [-37, -13.6], turn: Math.PI / 2, size: [8, 8.6, 8], color: "#fff29a", roof: "#ef5148", trim: "#f08a3a", awning: "#8fd98a",
    sign: bi("Workshop", "공방"),
    name: bi("Agent Workshop", "에이전트 공방"),
    blurb: bi("A shopping agent that watches the Store's price and buys for you, within your limits.", "스토어의 가격을 지켜보다가 대신 사 주는 에이전트입니다. 내가 정한 한도 안에서만 삽니다."),
  },
  {
    key: "office", side: "west", href: "/office", icon: "🏢", shape: "office", at: [-33.4, -24.6], turn: 1.09, size: [10, 9, 5.5], color: "#dfe9f7", roof: "#5b7fd6", trim: "#5b7fd6", awning: "#8fc6f5",
    sign: bi("Agent Office", "에이전트 오피스"),
    name: bi("Agent Office", "에이전트 오피스"),
    blurb: bi("An office where AI agents talk one topic through, each from their own side.", "AI 에이전트들이 저마다의 입장에서 한 주제를 끝까지 이야기하는 사무실입니다."),
  },
];

/** A building seen from its own front: width, depth, and height. */
export const frame = (p: Place) => { const [W, H, D] = p.size; return { W, D, H }; };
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

const ahead = (p: Place, m: number): XZ => [p.at[0] + Math.sin(p.turn) * m, p.at[1] + Math.cos(p.turn) * m];
/** The spot in front of a building's door, on the square. */
export const doorOf = (p: Place): XZ => ahead(p, p.size[2] / 2 + 1.8);
/** Just past a building's door, where the visitor goes when they walk in. A station's door is under its roof, further back. */
export const sill = (p: Place): XZ => ahead(p, (p.shape === "station" && !shellOf(p.key) ? p.size[2] * 0.1 : p.shape === "gate" ? 0 : p.size[2] / 2) - 1.3);

/** Inside a building's footprint, or within `m` metres of it. */
export function inPlace({ at: [cx, cz], turn, size: [w, , d] }: Place, x: number, z: number, m = 0) {
  const dx = x - cx, dz = z - cz, c = Math.cos(turn), k = Math.sin(turn);
  return Math.abs(dx * c - dz * k) < w / 2 + m && Math.abs(dx * k + dz * c) < d / 2 + m;
}
const inRect = ([x0, z0, x1, z1]: Rect, x: number, z: number, m = 0) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;
const EDGE = 0.7; // 방문자의 반지름. 광장 가장자리에서 이만큼 안쪽까지만 걷는다

export const inCafe = (x: number, z: number, m = 0) => inRect(CAFE.rect, x, z, m);
// 밟지 않는 둥근 자리: 꽃밭, 벤치, 노점 (노점은 옆으로 길어 둥근 자리 둘로 막는다)
const ROUNDS: [x: number, z: number, r: number][] = [...BEDS, ...BENCHES.map(({ at: [x, z] }): [number, number, number] => [x, z, 0.8]), ...STALLS.flatMap(({ at: [x, z] }): [number, number, number][] => [[x - 0.9, z, 1], [x + 0.9, z, 1]])];
const inPool = (x: number, z: number, m: number) => (x / (POOL.a + m)) ** 2 + (z / (POOL.b + m)) ** 2 < 1;
export function walkable(x: number, z: number): boolean {
  if (beyond(x, z) > -EDGE && !LANES.some((l) => inRect(l, x, z, EDGE))) return false;
  return !inPool(x, z, EDGE) && !CAFE_BLOCKS.some((b) => inRect(b, x, z, -0.5)) && !ROUNDS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.5);
}

/** Step around Jay and the rabbit instead of through them. */
export function around(x: number, z: number): XZ {
  for (const [px, pz] of [JAY, RABBIT]) {
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d < 1.4) return d > 0.01 ? [px + (dx / d) * 1.4, pz + (dz / d) * 1.4] : [px + 1.4, pz];
  }
  return [x, z];
}

/** The nearest spot you can stand on. */
export function toGround(x: number, z: number): XZ {
  for (let r = 0; r < 120; r += 0.25) for (let i = 0, n = r ? 24 : 1; i < n; i++) {
    const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    if (walkable(px, pz)) return [px, pz];
  }
  return START;
}

/* ── the way from one spot to another ── */

// 광장은 트여 있으니 곧장 걷고, 분수와 꽃밭, 카페 탁자, 골목 어귀만 돌아간다. 돌아갈 만한 자리(TURNS)를 미리 정해 두고, 서로 보이는 자리끼리 이어
// 가장 짧은 길을 고른다
const ring = (cx: number, cz: number, a: number, b: number, n: number): XZ[] => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2, k = 1 / Math.cos(Math.PI / n); return [cx + Math.sin(t) * a * k, cz + Math.cos(t) * b * k]; });
const TURNS: XZ[] = [
  ...ring(0, 0, POOL.a + EDGE + 0.15, POOL.b + EDGE + 0.15, 14), ...ROUNDS.flatMap(([x, z, r]) => ring(x, z, r + 0.6, r + 0.6, 8)),
  ...CAFE_BLOCKS.flatMap(([x0, z0, x1, z1]): XZ[] => [[x0 - 0.6, z0 - 0.6], [x1 + 0.6, z0 - 0.6], [x1 + 0.6, z1 + 0.6], [x0 - 0.6, z1 + 0.6]]),
  ...[-1, 1].flatMap((k): XZ[] => [[-3.2, k * 31.2], [3.2, k * 31.2]]),
].filter(([x, z]) => walkable(x, z));
const apart = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Can you walk straight from one to the other? */
const clear = (a: XZ, b: XZ) => { const n = Math.ceil(apart(a, b) / 0.2); for (let i = 1; i < n; i++) if (!walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
const links: [to: number, m: number][][] = []; // 처음 지나갈 때 한 번만 센다
const linksOf = (i: number) => (links[i] ??= TURNS.flatMap((b, j): [number, number][] => (j !== i && clear(TURNS[i], b) ? [[j, apart(TURNS[i], b)]] : [])));
/** Where to turn on the way from one spot to another, ending there: the shortest way round whatever is between them. */
export function route(from: XZ, to: XZ): XZ[] {
  if (clear(from, to)) return [to];
  const far = TURNS.map((t) => (clear(from, t) ? apart(from, t) : Infinity)), by = TURNS.map(() => -1), left = new Set(TURNS.keys()), home = TURNS.map((t) => (clear(t, to) ? apart(t, to) : Infinity));
  let end = -1, best = Infinity;
  while (left.size) {
    let i = -1; for (const k of left) if (i < 0 || far[k] < far[i]) i = k;
    if (far[i] >= best) break;
    left.delete(i);
    if (far[i] + home[i] < best) { best = far[i] + home[i]; end = i; }
    for (const [j, m] of linksOf(i)) if (far[i] + m < far[j]) { far[j] = far[i] + m; by[j] = i; }
  }
  const out: XZ[] = [to];
  for (let i = end; i >= 0; i = by[i]) out.unshift(TURNS[i]);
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

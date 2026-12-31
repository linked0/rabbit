import { bi, type Bi } from "@/lib/demo-scenarios";

// 원더랜드의 광장 (jay, 2026-12-26, 손그림: "골목으로 돌아다니는게 너무 복잡해서 그냥 그림같은 광장이 좋을 듯"): 모서리가 둥근 광장 하나를 제이버스의
// 가게들이 둘러싼다. 처음에는 거리 다섯이 만나는 동네 J-Town 이었고, 나흘 동안은 J-Square 라고 불렀다. 이제 게임의 이름은 원더랜드, 생태계의 이름은
// 제이버스다 (jay, 2026-12-30: "Our ecosystem is jverse but the game is worderland").
// 2026-12-30 의 두 번째 그림(square-new.png)에 맞춰 다시 놓았다: 한가운데에 분수, 그 왼쪽에 카페, 오른쪽에 에이전트들의 아고라, 앞에 Jay. 오락실 · 시청 · 도서관은
// 치웠고("I want to clear unnecessary mess in the land"), 가게마다 문이 분수를 똑바로 본다("the gate of all the store should be face the fountain").
// 3D 화면(TownScene)과, 3D 를 그릴 수 없을 때 나오는 건물 목록(page)이 이 한 벌을 같이 읽는다. 파일과 주소(/live/town)의 이름은 그대로 둔다.
// 좌표는 (x, z): x 는 동쪽, z 는 남쪽으로 커지고 광장 한가운데가 (0, 0) 이다. 1 은 약 1m. 방향은 라디안: 0 이 남쪽, π/2 가 동쪽을 본다.

type XZ = [x: number, z: number];
export type Rect = [x0: number, z0: number, x1: number, z1: number];
export const SQUARE_NAME = bi("Wonderland", "원더랜드");
/** The square's four sides: the guide board, the list of buildings and the rabbit name the shops side by side. */
export type Side = "north" | "east" | "south" | "west";
export const SIDES: { key: Side; name: Bi }[] = [
  { key: "north", name: bi("North side", "북쪽") }, { key: "east", name: bi("East side", "동쪽") }, { key: "south", name: bi("South side", "남쪽") }, { key: "west", name: bi("West side", "서쪽") },
];

/** The paved square: `half` its width, with corners of radius `round`. The shops' fronts stand 1 m behind its edge. */
export const SQUARE = { half: 32, round: 22 };
/** The short lane that leads off it to the north. The Settlement Gate closes it. */
export const LANES: Rect[] = [[-4, -44, 4, -28]];
/** The fountain's pool, an oval in the middle of the square: half its length and half its width. What stands in it is fountain.tsx. */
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

// 방문자가 서는 첫 자리와, 분수 앞 왼쪽에서 방문자를 맞는 Jay. 오른쪽에 있던 토끼는 이제 앨리스의 어깨에 타고 다닌다
export const START: XZ = [0, 15.5];
export const JAY: XZ = [-3.6, 9.2];
/** The big guide board on the east side (board.tsx): its middle, the way its face looks, its size and how high its lower edge is (m). */
export const BOARD = { at: [34.4, 9.2] as XZ, turn: -1.83, w: 10, h: 6.62, low: 3.3 };
/** The round flower beds in the square's four corners: middle and radius. */
export const BEDS: [x: number, z: number, r: number][] = [[-17.5, -18, 2.6], [17.5, -18, 2.6], [17.5, 18, 2.6], [-17.5, 18, 2.6]];
/** Benches that look at the fountain: the middle, and the way each looks. */
export const BENCHES: { at: XZ; turn: number }[] = [[-11.6, 7], [11.6, 7]].map(([x, z]) => ({ at: [x, z], turn: Math.atan2(-x, -z) }));

// 아고라: 여러 회사의 AI 모델이 앨리스와 둥근 탁자에 둘러앉아 이야기하는 자리 (jay, 2026-12-30: "create an advisor place like the image and move the Rabbit cafe and
// Agent Office that will be revamped to Advisor near the fountain", "we name the place where advisors is called agora", "탁자 같은데서 앉아서 하면 좋은데"). 분수 오른쪽의
// 트인 둥근 바닥이다. 그림은 agora.tsx, 대화는 talk.ts, 누가 어느 회사의 모델인지는 lib/office/spec.ts.
// 2026-12-31 에 분수를 바라보게 돌리고, 없어진 증권거래소 앞으로 옮겼다 (jay: "아고라가 분수를 바라보도록 배치해주고, 증권거래소가 없어지니까, 그 앞에 아고라를 옮기고 까페같은 위치 선정을
// 해줘. 그러니까, 약간 앞으로 나온 형태"). 분수를 사이에 두고 카페와 마주 보며, 둘 다 가게들보다 조금 앞에 있다.
// PLAN 은 아고라만의 자리표다: x 는 앞에 선 사람이 보기에 오른쪽, z 는 앞(분수) 쪽이다. 왼쪽에 탁자가, 오른쪽에 게시판이 있다. 그림은 이 자리표로 그려 통째로 돌리고, 걷고 앉는 자리는 onFloor 로 광장의 자리로 바꾼다.
const AX = 25, AZ = -1, FACES = -Math.PI / 2;
const PLAN = { table: [-1.5, 1.5] as XZ, stand: [-5.1, 2] as XZ, board: [4.2, -0.9] as XZ, columns: [[-5.1, -3.4], [-1.9, -5.8], [1.9, -5.8], [5.1, -3.4]] as XZ[] };
/** A spot of the Agora's own plan, on the square. */
export const onFloor = ([x, z]: XZ): XZ => [AX + x * Math.cos(FACES) + z * Math.sin(FACES), AZ - x * Math.sin(FACES) + z * Math.cos(FACES)];
export const AGORA = {
  at: [AX, AZ] as XZ, r: 6.5, turn: FACES, plan: PLAN, // turn: 앞이 보는 쪽(서쪽, 분수). 0 은 남쪽
  table: { at: onFloor(PLAN.table), r: 1.7, seat: 2.08, clear: 2.75 }, // 둥근 탁자. seat 은 가운데에서 의자까지, clear 는 의자까지 넣어 밟지 않는 반지름
  stand: onFloor(PLAN.stand), // 앨리스가 의자에 앉기 전과 일어난 뒤에 서는 자리, 왼쪽 끝 의자 곁
  board: { at: onFloor(PLAN.board), turn: FACES - 0.36, w: 4.6, h: 5, low: 0.4 },
  columns: PLAN.columns.map(onFloor),
};
/** The chairs round the table for Alice and `agents` more, on the Agora's own plan. Everybody sits on the far half of it, so that the camera in front sees all the faces.
 *  Alice has the first chair, at the left end, and the others follow from left to right. `heading` is the way they look: over the table's middle. */
export const chairsOf = (agents: number) => Array.from({ length: agents + 1 }, (_, i) => {
  const a = (-86 + (172 * i) / Math.max(1, agents)) * (Math.PI / 180), [x, z] = PLAN.table, { seat } = AGORA.table;
  return { x: x + Math.sin(a) * seat, z: z - Math.cos(a) * seat, heading: -a };
});
/** The same chairs on the square. */
export const seatsOf = (agents: number) => chairsOf(agents).map((c) => { const [x, z] = onFloor([c.x, c.z]); return { x, z, heading: c.heading + FACES }; });
export const AGORA_NAME = bi("The Agora", "아고라"), AGORA_ICON = "🗣️";
export const inAgora = (x: number, z: number, m = 0) => Math.hypot(x - AX, z - AZ) < AGORA.r + m;

// 광장 서쪽의 노천카페 (jay, 2026-12-23: "Can you create a cafe … on the grass that is open-air cafe. One agent can receive an order from Alice …
// Than Agent brings the ordered menu and Alice can enjoy it,all of which is jut for fun", 같은 날 "I want the cafe to be left front site", "on the left side
// from where I'm looking"). 처음 자리에서 분수를 보는 방문자의 왼쪽, Jay 가 선 쪽이다. 광장에 잔디를 깔았고, 그 서쪽 끝에 가판대가 선다. 돌길이 분수 쪽에서 카운터(가판대, 앞이 동쪽)에 닿는다.
// 2026-12-31 에 잔디를 분수 쪽에서 반으로 줄이고 (jay: "shorten the area which mean the grass takes the stree less like half of the current space in length"), 탁자를 넷으로 늘려
// 탁자마다 한 사람씩 앉혔다 (jay: "각각의 테이블에 앉아 있고, 내가 그 캐릭터와 대화를 하는데", "테이블의 4개가 되어야 겠네"). 누가 어디에 앉는지는 guests.ts 의 차례다.
// 탁자는 돌길의 북쪽과 남쪽에 둘씩이다. 손님은 탁자의 서쪽에 앉아 광장 한가운데(CAFE.face)를 바라보고, 앨리스는 그 맞은편에 앉는다. 그래서 처음 자리에서도 네 사람의 얼굴이 보인다
// (jay, 2026-12-31: 처음에 철학자들의 등만 보여서 이상하다). 마주 앉으면 카메라는 남쪽에서 두 사람을 옆에서 본다.
// 파라솔은 둘뿐이라 (jay, 2026-12-30: "두개 파라솔만 유지해줘") 나란한 두 탁자 사이에 하나씩 서서 둘을 같이 덮는다. 그림과 주문은 cafe.tsx.
const CAFE_X = -29.8, CAFE_Z = -1; // 가판대의 가운데
export const CAFE = {
  rect: [CAFE_X + 1, CAFE_Z - 7, CAFE_X + 8.6, CAFE_Z + 7] as Rect, // 잔디. 광장 안에 있어서 어느 쪽으로든 걸어 들어간다
  counter: [CAFE_X, CAFE_Z] as XZ, // 앞(카운터)이 동쪽, 분수를 본다
  home: [CAFE_X + 1.75, CAFE_Z - 0.7] as XZ, // 바리스타 로봇이 서는 자리, 카운터 바로 앞
  look: Math.PI / 2, // 로봇이 제자리에서 보는 쪽(동쪽, 분수)
  // 주문하는 자리: 돌길 위, 제자리의 로봇 바로 앞 1.7 m. 여기서 얼굴을 마주 보고 선다 (jay, 2026-12-23: "카페 에이전트를 만날때 정면에서 마주하도록 해").
  // 여기서 ORDER_NEAR 안이면 메뉴가 뜬다. TownScene 의 meet 가 같은 자리를 home 과 look 으로 다시 셈한다(1.7 m 는 meet 의 기본 거리)
  order: [CAFE_X + 1.75 + 1.7, CAFE_Z - 0.7] as XZ,
  path: [CAFE_X + 1.3, CAFE_Z - 1.4, CAFE_X + 8.6, CAFE_Z + 1.4] as Rect, // 분수 쪽에서 카운터까지의 돌길
  tables: [[3.2, -4.9], [6.8, -4.9], [3.2, 4.9], [6.8, 4.9]].map(([x, z]): XZ => [CAFE_X + x, CAFE_Z + z]),
  parasols: [-4.9, 4.9].map((z): XZ => [CAFE_X + 5, CAFE_Z + z]),
  face: [0, 8] as XZ, // 손님들이 바라보는 곳: 분수 앞, Jay와 처음의 앨리스 사이
};
export const ORDER_NEAR = 2.6;
/** The two places at a table: the guest's behind it, looking over it at the middle of the square (`guest`), Alice's opposite (`chair`), and the open ground
 *  beside her chair, on the path's side, where she walks to and stands up again (`at`). */
export const seatAt = (i: number): { at: XZ; chair: { x: number; z: number; heading: number }; guest: { x: number; z: number; heading: number } } => {
  const [x, z] = CAFE.tables[i], look = Math.atan2(CAFE.face[0] - x, CAFE.face[1] - z), dx = Math.sin(look) * 1.1, dz = Math.cos(look) * 1.1;
  return { at: [x + dx, z + dz + (z < CAFE_Z ? 1.45 : -1.45)], chair: { x: x + dx, z: z + dz, heading: look - Math.PI }, guest: { x: x - dx, z: z - dz, heading: look } };
};
// 탁자와 그 양쪽의 의자, 파라솔 기둥, 그리고 가판대는 밟지 않는다
const CAFE_BLOCKS: Rect[] = [
  ...CAFE.tables.flatMap(([x, z], i): Rect[] => { const { chair: a, guest: b } = seatAt(i); return [[x - 0.75, z - 0.75, x + 0.75, z + 0.75], ...[a, b].map((c): Rect => [c.x - 0.5, c.z - 0.5, c.x + 0.5, c.z + 0.5])]; }), ...CAFE.parasols.map(([x, z]): Rect => [x - 0.3, z - 0.3, x + 0.3, z + 0.3]),
  [CAFE.counter[0] - 2, CAFE.counter[1] - 2.6, CAFE.counter[0] + 1.5, CAFE.counter[1] + 2.6],
];
/** What a building is: a glass shop of one storey, one with an upper storey, one under a glass dome, the greenhouse, or the Settlement Gate (houses.ts). */
export type Shape = "shop" | "hall" | "dome" | "greenhouse" | "gate";
export type Place = {
  key: string; side: Side; href: string; icon: string; shape: Shape;
  name: Bi; blurb: Bi;
  sign: Bi; // 문 위 간판에 쓰는 짧은 이름
  /** The middle, and the way the door looks (radians, 0 is south). `size` is the building's own: across its front, up, and deep. */
  at: XZ; turn: number; size: [w: number, h: number, d: number];
  color: string; roof: string; trim: string; awning?: string; // 바닥 · 유리와 지도 · 문 · 곁들이는 색
  /** A second real page behind the same door, and then what the first one is called. */
  here?: Bi; also?: { href: string; text: Bi };
};

// 북쪽 골목에서 시계 방향으로: 정산 문, 시장 전망대, 은행, 거래소, (아고라), (안내판), 증권사, 수탁기관, 발행사, (트인 남쪽), 제이렉스, 스토어, 체인 전망대, 디파이,
// (카페), 지갑, 트레이딩 에이전트, 공방, 베렉스. 돈과 주식은 동쪽에, 에이전트는 서쪽에 모았다. 남쪽 한가운데는 처음 보는 카메라가 서는 자리라 비워 둔다.
// 자리는 서로 겹치지 않게 한 바퀴를 고르게 나눠 구한 값이고, 문은 저마다 광장 한가운데의 분수를 똑바로 본다(turn 은 자리에서 셈한다).
// scripts/town-square.test.mts 가 겹침과 문이 보는 쪽, 문 앞 자리, 걸어가는 길을 확인한다. 지붕 유리의 색(roof)은 옆 가게와 겹치지 않게 골랐다.

export const PLACES: Place[] = ([
  // 북쪽: 분수 너머 정면. 가장 큰 베렉스 홀이 왼쪽에 있고, 짧은 골목 끝에 정산 문이 있다
  {
    key: "verex", side: "north", href: "/live/verex", icon: "🏛️", shape: "hall", at: [-15, -38.4], size: [15, 10.5, 12], color: "#e4e0ec", roof: "#a99be3", trim: "#9b8be0", awning: "#f8d648",
    sign: bi("Verex", "베렉스"),
    name: bi("Verex Market Hall", "베렉스 마켓 홀"),
    blurb: bi("The prediction market: an order book, a market maker, and settlement on the chain.", "예측 시장입니다. 호가창과 마켓메이커가 있고, 정산은 체인에서 합니다."),
  },
  {
    key: "street", side: "north", href: "/live/street", icon: "🚪", shape: "gate", at: [0, -45.5], size: [10, 8, 2], color: "#fff29a", roof: "#ef5148", trim: "#a99be3",
    sign: bi("Settlement", "정산"),
    name: bi("Settlement Gate", "정산 문"),
    blurb: bi("The street Wonderland grew from, as it was. Its gate shows how a card payment settles.", "원더랜드가 시작된 옛 거리입니다. 그 거리 끝의 문에서는 카드 결제가 어떻게 정산되는지 보여 줍니다."),
  },
  {
    key: "universe", side: "north", href: "/live/universe", icon: "🔭", shape: "dome", at: [10.8, -37], size: [8, 9, 8], color: "#d3e6ff", roof: "#5fc4d8", trim: "#a99be3", awning: "#f8d648",
    sign: bi("Market Observatory", "시장 전망대"),
    name: bi("Market Observatory", "시장 전망대"),
    blurb: bi("The market map: pick a trigger, such as a rate move, and see which way it pushes stocks and coins.", "시장 지도입니다. 금리 인상 같은 계기를 고르면 주식과 코인을 어느 쪽으로 미는지 보여 줍니다."),
  },

  // 동쪽과 남동쪽: 돈과 주식. 안내판 아래로는 주식이 토큰이 되는 순서대로 선다 (jay, 2026-12-23: alice docs/tasks/plan-rabbit-stock-token-entities.md 를
  // "apply this in the J-Town"): 증권거래소, 증권사, 수탁기관, 발행사. 그 앞을 걸으면 이야기가 읽힌다
  {
    key: "jkrw", side: "east", href: "/live/jkrw/reserve", icon: "🏦", shape: "shop", at: [23.8, -31.7], size: [10, 8, 7], color: "#fff29a", roof: "#f2b632", trim: "#d9774f",
    sign: bi("Bank", "은행"),
    name: bi("jKRW Bank", "jKRW 은행"),
    blurb: bi("What the bank signed for holding, against how much jKRW the chain says exists.", "은행이 가지고 있다고 서명한 금액과, 체인에 발행된 jKRW의 양을 나란히 보여 줍니다."),
  },
  {
    // 코인 거래소와 증권거래소(JYSE)를 한 건물에 모았다 (jay, 2026-12-31: "한 건물로 합쳐줘"). 하는 일이 달라서 창구를 나누고, 실제 화면도 둘 다 남겨 둔다(also).
    // 무엇을 하는 거래소인지, 브리지가 아니라는 것도 그대로 적는다 (jay, 2026-12-30: "거래소도 명확해야할 것 같은데, 브릿지인지, 코인거래소인지")
    key: "exchange", side: "east", href: "/live/exchange", icon: "📊", shape: "hall", at: [37, -17.4], size: [14, 11, 9], color: "#d2f3e0", roof: "#2fa58a", trim: "#2fa58a", awning: "#f07059",
    sign: bi("Exchange", "거래소"),
    name: bi("The Exchange", "거래소"),
    blurb: bi("One building, two counters. The coin counter is a decentralized exchange (DEX) for JYVE and jUSD. The stock counter is JYSE, a make-believe stock exchange. It is not a bridge to another chain.", "한 건물에 창구가 둘입니다. 코인 창구는 JYVE와 jUSD를 서로 바꾸는 탈중앙 거래소(DEX)이고, 주식 창구는 지어낸 증권거래소 JYSE입니다. 다른 체인으로 옮기는 브리지는 아닙니다."),
    here: bi("Coin counter", "코인 창구"), also: { href: "/jyse", text: bi("Stock counter", "주식 창구") },
  },
  {
    key: "jbroker", side: "east", href: "/jbroker", icon: "💼", shape: "shop", at: [32.2, 23.3], size: [7.5, 8, 7], color: "#d3e6ff", roof: "#5b8fe8", trim: "#5b9fe3", awning: "#8fc6f5",
    sign: bi("JBroker", "증권사"),
    name: bi("JBroker", "증권사"),
    blurb: bi("A make-believe broker. It buys and sells JAYX on JYSE for JBacked, only while JYSE is open.", "지어낸 증권사입니다. JYSE가 열려 있을 때만 JBacked를 위해 JAYX를 사고팝니다."),
  },
  {
    key: "jcustody", side: "south", href: "/jcustody", icon: "🔐", shape: "shop", at: [23.3, 32.2], size: [7.5, 8, 7], color: "#e4e0ec", roof: "#7d93ad", trim: "#4b4458", awning: "#a99be3",
    sign: bi("JCustody", "수탁기관"),
    name: bi("JCustody", "수탁기관"),
    blurb: bi("A make-believe custodian. It keeps the shares behind jJAYX and reports their number to the chain.", "지어낸 수탁 기관입니다. jJAYX 뒤의 주식을 보관하고, 그 수를 체인에 알립니다."),
  },
  {
    key: "jbacked", side: "south", href: "/live/jbacked", icon: "🪙", shape: "shop", at: [11.7, 36.4], size: [7.5, 8, 7], color: "#ffdfae", roof: "#f07059", trim: "#3fae93", awning: "#f8d648",
    sign: bi("JBacked", "제이백트"),
    name: bi("JBacked", "제이백트"),
    blurb: bi("A make-believe issuer. One jJAYX for each share its custodian holds.", "지어낸 발행사입니다. 수탁 기관이 보관한 주식 한 주마다 jJAYX 하나를 발행합니다."),
  },
  {
    // 토큰증권과 스테이블코인의 법과 법안을 정리한 연구소 (jay, 2026-12-23: "Gate 근처에 법률 사무소 하나 만들어서 … 법안들에 대해서 좀 알려줘").
    // 조언하는 법률사무소도, 판결하는 법원도 아니라서 연구소다. 이름의 Lex 는 라틴어로 법. 내용은 lib/jlex.ts 하나에 있고 /live/jlex 와 방이 같이 읽는다
    key: "jlex", side: "south", href: "/live/jlex", icon: "⚖️", shape: "shop", at: [-12.1, 36.9], size: [8, 8, 8], color: "#e6efdf", roof: "#5f8f6a", trim: "#7a5a3a", awning: "#c9b27a",
    sign: bi("JLex", "제이렉스"),
    name: bi("JLex Policy Institute", "제이렉스 규제연구소"),
    blurb: bi("A made-up institute that sums up the laws and bills on token securities and stablecoins, in Korea and abroad.", "지어낸 연구소입니다. 한국과 해외에서 토큰증권과 스테이블코인을 다루는 법과 법안을 정리해 둡니다."),
  },
  {
    key: "store", side: "south", href: "/store", icon: "🛍️", shape: "shop", at: [-22.6, 33.2], size: [8, 8, 8], color: "#fdf0da", roof: "#f3a6cc", trim: "#5b9fe3", awning: "#f3a6cc",
    sign: bi("Store", "스토어"),
    name: bi("Store", "스토어"),
    blurb: bi("Collectibles you buy with jUSD. What you buy goes straight to your own account.", "jUSD로 사는 수집품 가게입니다. 산 아이템은 내 계정으로 바로 들어옵니다."),
  },

  // 서쪽과 북서쪽: 체인과 디파이, 카페(CAFE) 너머로 지갑과 에이전트들
  {
    key: "chains", side: "west", href: "/live/chains", icon: "⛓️", shape: "dome", at: [-32.5, 24.1], size: [12, 9, 9], color: "#d3e6ff", roof: "#5b8fe8", trim: "#ef6a5a",
    sign: bi("Chains Observatory", "체인 전망대"),
    name: bi("Chains Observatory", "체인 전망대"),
    blurb: bi("The networks Jayverse runs on, side by side.", "제이버스가 도는 네트워크들을 나란히 보여 줍니다."),
  },
  {
    key: "defi", side: "west", href: "/live/defi", icon: "🌱", shape: "greenhouse", at: [-38.2, 10.1], size: [11, 9.8, 10], color: "#fdf0da", roof: "#6fcb84", trim: "#3f9d6e", awning: "#8fd98a",
    sign: bi("DeFi", "디파이"),
    name: bi("DeFi Greenhouse", "디파이 온실"),
    blurb: bi("jeETH: deposit ETH and it grows with staking rewards.", "jeETH입니다. ETH를 맡기면 스테이킹 보상으로 불어납니다."),
  },
  {
    key: "wallet", side: "west", href: "/live/wallet", icon: "👛", shape: "shop", at: [-37, -9.7], size: [8, 8, 8], color: "#ffdfae", roof: "#f2b632", trim: "#3fae93", awning: "#f8d648",
    sign: bi("Wallet", "지갑"),
    name: bi("Wallet", "지갑 가게"),
    blurb: bi("A wallet inside the page and a browser extension. Both show what a transaction will do before you sign it.", "페이지 안의 지갑과 브라우저 확장입니다. 둘 다 서명하기 전에 거래가 무엇을 하는지 보여 줍니다."),
  },
  {
    key: "trader", side: "west", href: "/live/trader", icon: "💹", shape: "shop", at: [-34.4, -20.5], size: [8, 8, 8], color: "#f9d5d8", roof: "#ee5a72", trim: "#a99be3", awning: "#f3a6cc",
    sign: bi("Trading Agent", "트레이딩 에이전트"),
    name: bi("Trading Agent", "트레이딩 에이전트"),
    blurb: bi("An agent that buys on Verex from your own account, up to a total and a deadline.", "내 계정으로 베렉스에서 사 주는 에이전트입니다. 정한 총액과 시각까지만 삽니다."),
  },
  {
    key: "agent", side: "north", href: "/live/agent", icon: "🤖", shape: "shop", at: [-27.5, -29.4], size: [8, 8, 8], color: "#fff29a", roof: "#f08a3a", trim: "#f08a3a", awning: "#8fd98a",
    sign: bi("Workshop", "공방"),
    name: bi("Agent Workshop", "에이전트 공방"),
    blurb: bi("A shopping agent that watches the Store's price and buys for you, within your limits.", "스토어의 가격을 지켜보다가 대신 사 주는 에이전트입니다. 내가 정한 한도 안에서만 삽니다."),
  },
] satisfies Omit<Place, "turn">[]).map((p) => ({ ...p, turn: Math.atan2(-p.at[0], -p.at[1]) }));

/** A building seen from its own front: width, depth, and height. */
export const frame = (p: Place) => { const [W, H, D] = p.size; return { W, D, H }; };
/** A building's door (`w` by `h`, its middle at `y`, `z` in front of the building's centre), and the sign over it, whose lower edge is at `up`
 *  (jay, 2026-12-21: "over the gate and under the roof"), `out` in front of the centre and no wider than `wide`.
 *  Every door has the size of the kit's round door (DOOR in houses.ts); a gable leans out over it, so the sign does too. */
export function frontOf(p: Place): { w: number; h: number; y: number; z: number; up: number; out: number; wide: number } {
  const { W, D } = frame(p), f = D / 2;
  if (p.shape === "gate") return { w: 4.6, h: 3.7, y: 1.85, z: 0, up: 6.7, out: 0.85, wide: 5.4 };
  return { w: 1.62, h: 3.06, y: 1.53, z: f, up: 3.45, out: f + (p.shape === "dome" ? 0.35 : 0.95), wide: Math.min(W - 1, 7) };
}
export const placeOf = (key: string | null | undefined) => PLACES.find((p) => p.key === key);

const ahead = (p: Place, m: number): XZ => [p.at[0] + Math.sin(p.turn) * m, p.at[1] + Math.cos(p.turn) * m];
/** The spot in front of a building's door, on the square. */
export const doorOf = (p: Place): XZ => ahead(p, p.size[2] / 2 + 2.5);
/** Just past a building's door, where the visitor goes when they walk in. */
export const sill = (p: Place): XZ => ahead(p, (p.shape === "gate" ? 0 : p.size[2] / 2) - 1.3);

/** Inside a building's footprint, or within `m` metres of it. */
export function inPlace({ at: [cx, cz], turn, size: [w, , d] }: Place, x: number, z: number, m = 0) {
  const dx = x - cx, dz = z - cz, c = Math.cos(turn), k = Math.sin(turn);
  return Math.abs(dx * c - dz * k) < w / 2 + m && Math.abs(dx * k + dz * c) < d / 2 + m;
}
const inRect = ([x0, z0, x1, z1]: Rect, x: number, z: number, m = 0) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;
const EDGE = 0.7; // 방문자의 반지름. 광장 가장자리에서 이만큼 안쪽까지만 걷는다

export const inCafe = (x: number, z: number, m = 0) => inRect(CAFE.rect, x, z, m);
// 밟지 않는 둥근 자리: 꽃밭, 벤치, 아고라의 탁자와 의자, 기둥, 게시판 (게시판은 옆으로 길어 둥근 자리 셋으로 막는다)
const ROUNDS: [x: number, z: number, r: number][] = [
  ...BEDS, ...BENCHES.map(({ at: [x, z] }): [number, number, number] => [x, z, 0.8]), [...AGORA.table.at, AGORA.table.clear], ...AGORA.columns.map(([x, z]): [number, number, number] => [x, z, 0.45]),
  ...[-1, 0, 1].map((k): [number, number, number] => { const { at: [x, z], turn, w } = AGORA.board; return [x + Math.cos(turn) * k * w * 0.36, z - Math.sin(turn) * k * w * 0.36, 0.5]; }),
];
const inPool = (x: number, z: number, m: number) => (x / (POOL.a + m)) ** 2 + (z / (POOL.b + m)) ** 2 < 1;
export function walkable(x: number, z: number): boolean {
  if (beyond(x, z) > -EDGE && !LANES.some((l) => inRect(l, x, z, EDGE))) return false;
  return !inPool(x, z, EDGE) && !CAFE_BLOCKS.some((b) => inRect(b, x, z, -0.5)) && !ROUNDS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.5);
}

/** Step around Jay instead of through him. */
export function around(x: number, z: number): XZ {
  const [px, pz] = JAY, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
  if (d >= 1.4) return [x, z];
  return d > 0.01 ? [px + (dx / d) * 1.4, pz + (dz / d) * 1.4] : [px + 1.4, pz];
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

// 광장은 트여 있으니 곧장 걷고, 분수와 꽃밭, 카페 탁자, 아고라, 골목 어귀만 돌아간다. 돌아갈 만한 자리(TURNS)를 미리 정해 두고, 서로 보이는 자리끼리 이어
// 가장 짧은 길을 고른다
const ring = (cx: number, cz: number, a: number, b: number, n: number): XZ[] => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2, k = 1 / Math.cos(Math.PI / n); return [cx + Math.sin(t) * a * k, cz + Math.cos(t) * b * k]; });
const TURNS: XZ[] = [
  ...ring(0, 0, POOL.a + EDGE + 0.15, POOL.b + EDGE + 0.15, 14), ...ROUNDS.flatMap(([x, z, r]) => ring(x, z, r + 0.6, r + 0.6, 8)),
  ...CAFE_BLOCKS.flatMap(([x0, z0, x1, z1]): XZ[] => [[x0 - 0.6, z0 - 0.6], [x1 + 0.6, z0 - 0.6], [x1 + 0.6, z1 + 0.6], [x0 - 0.6, z1 + 0.6]]),
  [-3.2, -31.2], [3.2, -31.2],
].filter(([x, z]) => walkable(x, z)) as XZ[];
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

/** Where the café's robot stands at a table to take an order and to put it down: on the far side of it as the camera sees it, so it never stands before the two who sit there. */
export const waitAt = (i: number): XZ => [CAFE.tables[i][0], CAFE.tables[i][1] - 1.6];
/** The robot's way from where it is to `to`, round the tables and the chairs. Its place at the counter is nearer to the stall than Alice can walk, so it steps out and in. */
export function errand(from: XZ, to: XZ): XZ[] {
  if (apart(from, to) < 0.1) return [];
  const a = toGround(...from), b = toGround(...to);
  return [...(apart(a, from) > 0.01 ? [a] : []), ...route(a, b), ...(apart(b, to) > 0.01 ? [to] : [])];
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

import { bi, type Bi } from "@/lib/demo-scenarios";

// 원더랜드의 광장 (jay, 2026-12-26, 손그림: "골목으로 돌아다니는게 너무 복잡해서 그냥 그림같은 광장이 좋을 듯"): 모서리가 둥근 광장 하나를 제이버스의
// 가게들이 둘러싼다. 처음에는 거리 다섯이 만나는 동네 J-Town 이었고, 나흘 동안은 J-Square 라고 불렀다. 이제 게임의 이름은 원더랜드, 생태계의 이름은
// 제이버스다 (jay, 2026-12-30: "Our ecosystem is jverse but the game is worderland").
// 2027-01-01 에 가게들을 하는 일에 따라 네 구역으로 나누고, 구역마다 안내하는 로봇을 하나씩 두었다 (jay: "스토어들의 배치를 좀 카테고리별로 한 4개로 구획을 나눠서 정리하고, 그 카테고리에
// 대한 에이전트가 있었으면 좋겠는데", "예측시장은 내 중점 과제라서 좀 특별하게"). 그래서 예측 시장이 분수 너머 정면이고, 베렉스가 가장 크다.
// 분수는 한가운데, 카페는 그 왼쪽, 아고라는 오른쪽, Jay 는 앞에 있다. 가게마다 트인 앞이 분수를 똑바로 본다("the gate of all the store should be face the fountain").
// 이 파일은 광장의 설계도다. 그 바깥의 땅과 바다, 걷는 길은 ground.ts 에 있다. 3D 화면(TownScene)과, 3D 를 그릴 수 없을 때 나오는 건물 목록(page)이 이 한 벌을 같이 읽는다.
// 파일과 주소(/live/town)의 이름은 그대로 둔다.
// 좌표는 (x, z): x 는 동쪽, z 는 남쪽으로 커지고 광장 한가운데가 (0, 0) 이다. 1 은 약 1m. 방향은 라디안: 0 이 남쪽, π/2 가 동쪽을 본다.

export type XZ = [x: number, z: number];
export type Rect = [x0: number, z0: number, x1: number, z1: number];
export const SQUARE_NAME = bi("Wonderland", "원더랜드");
/** The square's four quarters, by what the shops in them do. The list of buildings, the map, the coloured band on the paving and the rabbit all name the shops this way.
 *  `bot` is the robot that looks after the quarter (npcs.ts). */
export type Zone = "market" | "assets" | "money" | "chain";
export const ZONES: { key: Zone; name: Bi; color: string; bot: string }[] = [
  { key: "market", name: bi("Prediction market", "예측 시장"), color: "#7b61e0", bot: "bot-market" },
  { key: "assets", name: bi("Stocks and tokens", "주식과 토큰"), color: "#e0604a", bot: "bot-assets" },
  { key: "money", name: bi("Money and shopping", "돈과 쇼핑"), color: "#e39a17", bot: "bot-money" },
  { key: "chain", name: bi("Chains and wallets", "체인과 지갑"), color: "#2f8fd8", bot: "bot-chain" },
];

/** The paved square: `half` its width, with corners of radius `round`. The shops' fronts stand 1 m behind its edge. */
export const SQUARE = { half: 37, round: 26 };
/** The passage that leads off it to the north, out to the grass, the lift and the hill (jay, 2027-01-01: "원래 정산소 자리는 그 뒤쪽으로 나아갈수 있는 통로로 만들어줘"). */
export const LANES: Rect[] = [[-4, -52, 4, -33]];
/** The fountain's pool, an oval in the middle of the square: half its length and half its width. What stands in it is fountain.tsx. */
export const POOL = { a: 10, b: 5.6 };
/** How far outside the square's edge a spot is (m). Inside it is negative. `grow` moves the edge out. */
export function beyond(x: number, z: number, grow = 0) {
  const r = SQUARE.round + grow, k = SQUARE.half - SQUARE.round, qx = Math.abs(x) - k, qz = Math.abs(z) - k;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
/** The spot `s` metres along the square's edge, moved straight out by `grow`, and the way that points out of the square there. It runs from the middle of the
 *  north side, clockwise as the map shows it; a negative `s` runs the other way. The metres are the edge's own, however far out the spot is, unless `by` gives the corners
 *  another radius to measure them on. */
export function edgeAt(s: number, grow = 0, by = SQUARE.round): { x: number; z: number; out: number } {
  const m = s < 0 ? -1 : 1, r = SQUARE.round + grow, k = SQUARE.half - SQUARE.round, arc = (Math.PI * by) / 2;
  let d = Math.abs(s), x: number, z: number, nx: number, nz: number;
  const bend = (a: number, cz: number) => { nx = Math.sin(a); nz = -Math.cos(a); x = k + r * nx; z = cz + r * nz; };
  if (d <= k) { x = d; z = -k - r; nx = 0; nz = -1; } else if ((d -= k) <= arc) bend(d / by, -k); else if ((d -= arc) <= 2 * k) { x = k + r; z = d - k; nx = 1; nz = 0; }
  else if ((d -= 2 * k) <= arc) bend(Math.PI / 2 + d / by, k); else { x = k - (d - arc); z = k + r; nx = 0; nz = 1; }
  return { x: m * x!, z: z!, out: Math.atan2(m * nx!, nz!) };
}
/** Half the way round the square's edge. */
export const halfEdge = (grow = 0) => 4 * (SQUARE.half - SQUARE.round) + Math.PI * (SQUARE.round + grow);
/** How far along the square's edge a spot outside it is: `edgeAt` the other way round. */
export function alongEdge(x: number, z: number): number {
  const m = x < 0 ? -1 : 1, a = Math.abs(x), r = SQUARE.round, k = SQUARE.half - r, arc = (Math.PI * r) / 2;
  return m * (z < -k ? (a <= k ? a : k + r * Math.atan2(a - k, -k - z)) : a > k ? (z <= k ? 2 * k + arc + z : 3 * k + arc + r * Math.atan2(z - k, a - k)) : 4 * k + 2 * arc - a);
}

// 방문자가 서는 첫 자리와, 분수 앞 왼쪽에서 방문자를 맞는 Jay. 오른쪽에 있던 토끼는 이제 앨리스의 어깨에 타고 다닌다
export const START: XZ = [0, 15.5];
export const JAY: XZ = [-3.6, 9.2];
/** The round flower beds in the square's four corners: middle and radius. */
export const BEDS: [x: number, z: number, r: number][] = [[-20.5, -21, 2.6], [20.5, -21, 2.6], [20.5, 21, 2.6], [-20.5, 21, 2.6]];
/** Benches that look at the fountain: the middle, and the way each looks. */
export const BENCHES: { at: XZ; turn: number }[] = [[-11.6, 7], [11.6, 7]].map(([x, z]) => ({ at: [x, z], turn: Math.atan2(-x, -z) }));

// 아고라: 여러 회사의 AI 모델이 앨리스와 둥근 탁자에 둘러앉아 이야기하는 자리 (jay, 2026-12-30: "create an advisor place like the image and move the Rabbit cafe and
// Agent Office that will be revamped to Advisor near the fountain", "we name the place where advisors is called agora", "탁자 같은데서 앉아서 하면 좋은데"). 분수 오른쪽의
// 트인 둥근 바닥이다. 그림은 agora.tsx, 대화는 talk.ts, 누가 어느 회사의 모델인지는 lib/office/spec.ts.
// 2026-12-31 에 분수를 바라보게 돌리고 카페와 마주 보게 놓았다 (jay: "아고라가 분수를 바라보도록 배치해주고 … 까페같은 위치 선정을 해줘. 그러니까, 약간 앞으로 나온 형태").
// 2027-01-01 에 안내판을 치우고, 그 모양 그대로의 큰 판에 주제 목록을 걸었다. 아고라는 그 판의 밑, 앞쪽에 있다 (jay: "저 안내판을 없애고 그 자리에 아고라 주제 목록을 보여줘. 그래서 안내판 보드 밑,
// 앞쪽에 아고라가 있으면 좋겠어", "질문 목록을 안내판 형태에 그대로 적용하면 좋을것 같아"). 판은 광장의 동쪽 끝에 높이 서고, 탁자는 그 앞에서 조금 왼쪽에 있다: 말풍선이 판의 왼쪽에 뜨기 때문이다.
// PLAN 은 아고라만의 자리표다: x 는 앞에 선 사람이 보기에 오른쪽, z 는 앞(분수) 쪽이다. 그림은 이 자리표로 그려 통째로 돌리고, 걷고 앉는 자리는 onFloor 로 광장의 자리로 바꾼다.
const AX = 32.2, AZ = -1, FACES = -Math.PI / 2;
const PLAN = { table: [-1.2, -1.1] as XZ, stand: [-4.9, -0.5] as XZ, board: [0, -5.9] as XZ };
/** A spot of the Agora's own plan, on the square. */
export const onFloor = ([x, z]: XZ): XZ => [AX + x * Math.cos(FACES) + z * Math.sin(FACES), AZ - x * Math.sin(FACES) + z * Math.cos(FACES)];
export const AGORA = {
  at: [AX, AZ] as XZ, r: 5.8, turn: FACES, plan: PLAN, // turn: 앞이 보는 쪽(서쪽, 분수). 0 은 남쪽
  table: { at: onFloor(PLAN.table), r: 1.7, seat: 2.08, clear: 2.75 }, // 둥근 탁자. seat 은 가운데에서 의자까지, clear 는 의자까지 넣어 밟지 않는 반지름
  stand: onFloor(PLAN.stand), // 앨리스가 의자에 앉기 전과 일어난 뒤에 서는 자리, 왼쪽 끝 의자 곁
  board: { at: onFloor(PLAN.board), turn: FACES, w: 10, h: 6.62, low: 3.3 }, // low: 판의 아랫변이 땅에서 얼마나 높은가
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
// 파라솔은 없다: 넷에서 둘로 줄였다가 (2026-12-30) 모두 치웠다 (jay, 2027-01-01: "카페에 파라솔 없애줘. 거추장스럽네"). 그림과 주문은 cafe.tsx.
const CAFE_X = -34.8, CAFE_Z = -1; // 가판대의 가운데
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
  face: [0, 8] as XZ, // 손님들이 바라보는 곳: 분수 앞, Jay와 처음의 앨리스 사이
};
export const ORDER_NEAR = 2.6;
/** The two places at a table: the guest's behind it, looking over it at the middle of the square (`guest`), Alice's opposite (`chair`), and the open ground
 *  beside her chair, on the path's side, where she walks to and stands up again (`at`). */
export const seatAt = (i: number): { at: XZ; chair: { x: number; z: number; heading: number }; guest: { x: number; z: number; heading: number } } => {
  const [x, z] = CAFE.tables[i], look = Math.atan2(CAFE.face[0] - x, CAFE.face[1] - z), dx = Math.sin(look) * 1.1, dz = Math.cos(look) * 1.1;
  return { at: [x + dx, z + dz + (z < CAFE_Z ? 1.45 : -1.45)], chair: { x: x + dx, z: z + dz, heading: look - Math.PI }, guest: { x: x - dx, z: z - dz, heading: look } };
};
// 탁자와 그 양쪽의 의자, 그리고 가판대는 밟지 않는다
export const CAFE_BLOCKS: Rect[] = [
  ...CAFE.tables.flatMap(([x, z], i): Rect[] => { const { chair: a, guest: b } = seatAt(i); return [[x - 0.75, z - 0.75, x + 0.75, z + 0.75], ...[a, b].map((c): Rect => [c.x - 0.5, c.z - 0.5, c.x + 0.5, c.z + 0.5])]; }),
  [CAFE.counter[0] - 2, CAFE.counter[1] - 2.6, CAFE.counter[0] + 1.5, CAFE.counter[1] + 2.6],
];
/** Where the café's robot stands at a table to take an order and to put it down: on the far side of it as the camera sees it, so it never stands before the two who sit there. */
export const waitAt = (i: number): XZ => [CAFE.tables[i][0], CAFE.tables[i][1] - 1.6];
/** What a building is: a glass shop of one storey, one with an upper storey, one under a glass dome, or the greenhouse (houses.ts). Every one is open at the front. */
export type Shape = "shop" | "hall" | "dome" | "greenhouse";
export type Place = {
  key: string; zone: Zone; href: string; icon: string; shape: Shape;
  name: Bi; blurb: Bi;
  sign: Bi; // 지붕 앞 간판에 쓰는 짧은 이름
  /** The middle, and the way the front looks (radians, 0 is south). `size` is the building's own: across its front, up, and deep. */
  at: XZ; turn: number; size: [w: number, h: number, d: number];
  color: string; roof: string; trim: string; // 바닥 · 유리와 지도 · 간판과 문지방
  /** A second real page behind the same front, and then what the first one is called. */
  here?: Bi; also?: { href: string; text: Bi };
};

// 북쪽 통로에서 시계 방향으로: 시장 전망대 | 거래소, 증권사, (아고라), 수탁기관, 토큰 발행사, 법률사무소 | (트인 남쪽) | 체인 전망대, 디파이, 지갑 | 스토어, (카페), 은행, 정산소 |
// 공방, 베렉스. 구역 사이는 넓게 틔워 풀밭으로 나가는 길이 되고, 남쪽 한가운데는 처음 보는 카메라가 서는 자리라 비워 둔다.
// 자리는 서로 겹치지 않게 한 바퀴를 고르게 나눠 구한 값이고, 앞은 저마다 광장 한가운데의 분수를 똑바로 본다(turn 은 자리에서 셈한다).
// scripts/town-square.test.mts 가 겹침과 앞이 보는 쪽, 앞자리, 걸어가는 길을 확인한다. 지붕 유리의 색(roof)은 옆 가게와 겹치지 않게 골랐다.

export const PLACES: Place[] = ([
  // 예측 시장: 분수 너머 정면. 가장 큰 베렉스 홀이 가운데이고, 거기서 사고파는 에이전트들의 공방이 그 왼쪽에, 시장을 내다보는 전망대가 통로 건너 오른쪽에 있다
  {
    key: "verex", zone: "market", href: "/live/verex", icon: "🏛️", shape: "hall", at: [-17.3, -43.9], size: [17, 13, 13], color: "#ece7fb", roof: "#8f7be8", trim: "#7b61e0",
    // 간판만 누구나 아는 이름이다 (jay, 2027-01-01: "베렉스는 이름을 일단 폴리마켓으로 바꿔줘. 일단 사용자가 헤깔리지 않는게 중요하지", "간판만 바꿔달라는 얘기고. 내부에 들어가면 우리 진짜 이름은 Verex라고 뜨면 돼잖아").
    // 남의 상표라서, 문 앞과 안에서는 진짜 이름이 Verex 이고 Polymarket 과 관계없는 데모라고 꼭 밝힌다 (scripts/town-square.test.mts)
    sign: bi("Polymarket", "폴리마켓"),
    name: bi("Verex Market Hall", "베렉스 마켓 홀"),
    blurb: bi("A prediction market like Polymarket. Its real name is Verex: Jay's own demo, not connected with Polymarket. It has an order book and a market maker, and settles on the chain.", "폴리마켓 같은 예측 시장입니다. 진짜 이름은 Verex이고, Polymarket과는 관계없이 Jay가 만든 데모입니다. 호가창과 마켓메이커가 있고, 정산은 체인에서 합니다."),
  },
  {
    // 에이전트 공방과 트레이딩 에이전트를 한 건물에 모았다 (jay, 2027-01-01: "공방하고 트레이딩 에이전트하고 합칠수는 없나?", "합쳐줘"). 하는 일이 달라서 창구를 나누고, 실제 화면도 둘 다 남겨 둔다(also)
    key: "agent", zone: "market", href: "/live/agent", icon: "🤖", shape: "hall", at: [-32.3, -34.2], size: [11, 10, 9], color: "#fff29a", roof: "#f08a3a", trim: "#f08a3a",
    sign: bi("Agent Workshop", "에이전트 공방"),
    name: bi("Agent Workshop", "에이전트 공방"),
    blurb: bi("One building, two counters. The trading agent buys on Verex from your own account, up to a total and a deadline. The shopping agent watches the NFT Market's price and buys for you, within your limits.", "한 건물에 창구가 둘입니다. 트레이딩 에이전트는 내 계정으로 베렉스에서 사 주는데, 정한 총액과 시각까지만 삽니다. 쇼핑 에이전트는 NFT 시장의 가격을 지켜보다가 내가 정한 한도 안에서 대신 삽니다."),
    here: bi("Shopping agent", "쇼핑 에이전트"), also: { href: "/live/trader", text: bi("Trading agent", "트레이딩 에이전트") },
  },
  {
    key: "universe", zone: "market", href: "/live/universe", icon: "🔭", shape: "dome", at: [15.5, -42.2], size: [9, 9, 9], color: "#d3e6ff", roof: "#5fc4d8", trim: "#a99be3",
    sign: bi("Market Observatory", "시장 전망대"),
    name: bi("Market Observatory", "시장 전망대"),
    blurb: bi("The market map: pick a trigger, such as a rate move, and see which way it pushes stocks and coins.", "시장 지도입니다. 금리 인상 같은 계기를 고르면 주식과 코인을 어느 쪽으로 미는지 보여 줍니다."),
  },

  // 주식과 토큰: 주식이 토큰이 되는 순서대로 선다 (jay, 2026-12-23: alice docs/tasks/plan-rabbit-stock-token-entities.md 를 "apply this in the J-Town"). 그 앞을 걸으면 이야기가 읽힌다.
  // 발행사와 법률사무소는 처음에 JBacked(제이백트), JLex(제이렉스)라고 불렀다 (jay, 2027-01-01: "제이백트와 제이렉스 이름을 그냥 일반명사로 바꿔줘"). 실제 화면의 이름은 그대로다
  {
    // 코인 거래소와 증권거래소(JYSE)를 한 건물에 모았다 (jay, 2026-12-31: "한 건물로 합쳐줘"). 하는 일이 달라서 창구를 나누고, 실제 화면도 둘 다 남겨 둔다(also).
    // 무엇을 하는 거래소인지, 브리지가 아니라는 것도 그대로 적는다 (jay, 2026-12-30: "거래소도 명확해야할 것 같은데, 브릿지인지, 코인거래소인지")
    key: "exchange", zone: "assets", href: "/live/exchange", icon: "📊", shape: "hall", at: [33.4, -33.1], size: [14, 11, 9], color: "#d2f3e0", roof: "#2fa58a", trim: "#2fa58a",
    sign: bi("Exchange", "거래소"),
    name: bi("The Exchange", "거래소"),
    blurb: bi("One building, two counters. The coin counter is a decentralized exchange (DEX) for JYVE and jUSD. The stock counter is JYSE, a make-believe stock exchange. It is not a bridge to another chain.", "한 건물에 창구가 둘입니다. 코인 창구는 JYVE와 jUSD를 서로 바꾸는 탈중앙 거래소(DEX)이고, 주식 창구는 지어낸 증권거래소 JYSE입니다. 다른 체인으로 옮기는 브리지는 아닙니다."),
    here: bi("Coin counter", "코인 창구"), also: { href: "/jyse", text: bi("Stock counter", "주식 창구") },
  },
  {
    key: "jbroker", zone: "assets", href: "/jbroker", icon: "💼", shape: "shop", at: [41, -17.7], size: [8, 8, 7.5], color: "#d3e6ff", roof: "#5b8fe8", trim: "#5b9fe3",
    sign: bi("Broker", "증권사"),
    name: bi("Broker", "증권사"),
    blurb: bi("A make-believe broker. It buys and sells JAYX on JYSE for the token issuer, only while JYSE is open.", "지어낸 증권사입니다. JYSE가 열려 있을 때만 토큰 발행사를 위해 JAYX를 사고팝니다."),
  },
  {
    key: "jcustody", zone: "assets", href: "/jcustody", icon: "🔐", shape: "shop", at: [41.3, 16], size: [8, 8, 7.5], color: "#e4e0ec", roof: "#7d93ad", trim: "#4b4458",
    sign: bi("Custodian", "수탁기관"),
    name: bi("Custodian", "수탁기관"),
    blurb: bi("A make-believe custodian. It keeps the shares behind jJAYX and reports their number to the chain.", "지어낸 수탁 기관입니다. jJAYX 뒤의 주식을 보관하고, 그 수를 체인에 알립니다."),
  },
  {
    key: "jbacked", zone: "assets", href: "/live/jbacked", icon: "🪙", shape: "shop", at: [35.8, 29.2], size: [8, 8, 7.5], color: "#ffdfae", roof: "#f07059", trim: "#3fae93",
    sign: bi("Token Issuer", "토큰 발행사"),
    name: bi("Token Issuer", "토큰 발행사"),
    blurb: bi("A make-believe issuer. One jJAYX for each share its custodian holds.", "지어낸 발행사입니다. 수탁 기관이 보관한 주식 한 주마다 jJAYX 하나를 발행합니다."),
  },
  {
    // 토큰증권과 스테이블코인의 법과 법안을 정리해 둔 곳 (jay, 2026-12-23: "Gate 근처에 법률 사무소 하나 만들어서 … 법안들에 대해서 좀 알려줘").
    // 이름은 법률사무소지만 조언은 하지 않는다. 내용은 lib/jlex.ts 하나에 있고 /live/jlex 와 방이 같이 읽는다
    key: "jlex", zone: "assets", href: "/live/jlex", icon: "⚖️", shape: "shop", at: [24.3, 39], size: [9, 8, 8], color: "#e6efdf", roof: "#5f8f6a", trim: "#7a5a3a",
    sign: bi("Law Office", "법률사무소"),
    name: bi("Law Office", "법률사무소"),
    blurb: bi("A made-up law office that sums up the laws and bills on token securities and stablecoins, in Korea and abroad. It gives no legal advice.", "지어낸 법률사무소입니다. 한국과 해외에서 토큰증권과 스테이블코인을 다루는 법과 법안을 정리해 둡니다. 법률 자문은 하지 않습니다."),
  },

  // 돈과 쇼핑: 정산소는 공방 옆, 트레이딩 에이전트가 있던 자리에 선다 (jay, 2027-01-01: "합쳐줘. 그리고 남은 자리에 정산소를 만들면 좋을 듯한데"). 카페(CAFE)도 이 구역이다
  {
    key: "street", zone: "money", href: "/live/street", icon: "🧾", shape: "shop", at: [-40.3, -21.2], size: [8, 8, 8], color: "#f9d5d8", roof: "#ee5a72", trim: "#d9774f",
    sign: bi("Settlement", "정산소"),
    name: bi("Settlement Office", "정산소"),
    blurb: bi("How the money of a card payment reaches the shop, step by step. It is told on the old street that Wonderland grew from.", "카드로 낸 돈이 어떤 단계를 거쳐 가게까지 가는지 보여 줍니다. 원더랜드가 시작된 옛 거리에서 그 과정을 볼 수 있습니다."),
  },
  {
    key: "jkrw", zone: "money", href: "/live/jkrw/reserve", icon: "🏦", shape: "shop", at: [-41.9, -9.3], size: [9.5, 8, 7.5], color: "#fff29a", roof: "#f2b632", trim: "#d9774f",
    sign: bi("Bank", "은행"),
    name: bi("jKRW Bank", "jKRW 은행"),
    blurb: bi("What the bank signed for holding, against how much jKRW the chain says exists.", "은행이 가지고 있다고 서명한 금액과, 체인에 발행된 jKRW의 양을 나란히 보여 줍니다."),
  },
  {
    key: "store", zone: "money", href: "/store", icon: "🛍️", shape: "shop", at: [-42, 8.1], size: [8, 8, 8], color: "#fdf0da", roof: "#f3a6cc", trim: "#5b9fe3",
    // 파는 것은 황금 당근 하나이고, 그것은 디지털 수집품 토큰(ERC-1155)이다. 그래서 NFT 시장이라 부른다 (jay, 2027-01-01: "스토어에를 RWA 시장 이라고 해줘", 이어서 "NFT 시장이 맞겠지?")
    sign: bi("NFT Market", "NFT 시장"),
    name: bi("NFT Market", "NFT 시장"),
    blurb: bi("A shop for NFTs, digital collectibles you buy with jUSD. What you buy goes straight to your own account.", "디지털 수집품인 NFT를 jUSD로 사는 가게입니다. 산 아이템은 내 계정으로 바로 들어옵니다."),
  },

  // 체인과 지갑
  {
    key: "wallet", zone: "chain", href: "/live/wallet", icon: "👛", shape: "shop", at: [-40.2, 21.4], size: [8, 8, 8], color: "#ffdfae", roof: "#f2b632", trim: "#3fae93",
    sign: bi("Wallet", "지갑"),
    name: bi("Wallet", "지갑 가게"),
    blurb: bi("A wallet inside the page and a browser extension. Both show what a transaction will do before you sign it.", "페이지 안의 지갑과 브라우저 확장입니다. 둘 다 서명하기 전에 거래가 무엇을 하는지 보여 줍니다."),
  },
  {
    key: "defi", zone: "chain", href: "/live/defi", icon: "🌱", shape: "greenhouse", at: [-34.6, 32.6], size: [10.5, 9.8, 10], color: "#fdf0da", roof: "#6fcb84", trim: "#3f9d6e",
    sign: bi("DeFi", "디파이"),
    name: bi("DeFi Greenhouse", "디파이 온실"),
    blurb: bi("jeETH: deposit ETH and it grows with staking rewards.", "jeETH입니다. ETH를 맡기면 스테이킹 보상으로 불어납니다."),
  },
  {
    key: "chains", zone: "chain", href: "/live/chains", icon: "⛓️", shape: "dome", at: [-22.4, 40.4], size: [11.5, 9, 9], color: "#d3e6ff", roof: "#5b8fe8", trim: "#ef6a5a",
    sign: bi("Chains Observatory", "체인 전망대"),
    name: bi("Chains Observatory", "체인 전망대"),
    blurb: bi("The networks Jayverse runs on, side by side.", "제이버스가 도는 네트워크들을 나란히 보여 줍니다."),
  },
] satisfies Omit<Place, "turn">[]).map((p) => ({ ...p, turn: Math.atan2(-p.at[0], -p.at[1]) }));

/** A building seen from its own front: width, depth, and height. */
export const frame = (p: Place) => { const [W, H, D] = p.size; return { W, D, H }; };
/** How high a building's walls are, and so its open front. */
export const eaves = (p: Place) => (p.key === "verex" ? 6.6 : p.shape === "hall" ? 4.9 : p.shape === "dome" ? 4.3 : 3.9);
/** Half the angle of the opening in a round hall's wall. 0 is the middle of its front. */
export const ROUND_GAP = 0.64;
/** A building's open front (jay, 2027-01-01: "아예 스토어를 오픈 형태로 바꿔주고, 게이트 부분의 벽을 없애고, 간판은 지붕 앞쪽에 붙여주면 좋을것 같아"): `w` by `h`, its middle at `y`, `z` in front of the
 *  building's centre. The sign is on the front of the roof: its lower edge at `up`, `out` in front of the centre, no wider than `wide` and no higher than `tall`. */
export function frontOf(p: Place): { w: number; h: number; y: number; z: number; up: number; out: number; wide: number; tall: number } {
  const { W, D } = frame(p), f = D / 2, h = eaves(p), round = p.shape === "dome", big = p.key === "verex";
  return { w: round ? W * Math.sin(ROUND_GAP) : W - 0.5, h, y: h / 2, z: round ? f * Math.cos(ROUND_GAP) : f, up: h + 0.3, out: f + (round ? 0.45 : W > 12 ? 1.75 : 0.95), wide: round ? 6.4 : big ? 9 : Math.min(W - 0.6, 7.6), tall: big ? 1.9 : 1.35 };
}
export const placeOf = (key: string | null | undefined) => PLACES.find((p) => p.key === key);

const ahead = (p: Place, m: number): XZ => [p.at[0] + Math.sin(p.turn) * m, p.at[1] + Math.cos(p.turn) * m];
/** The spot in front of a building's door, on the square. */
export const doorOf = (p: Place): XZ => ahead(p, p.size[2] / 2 + 2.5);
/** Just past a building's open front, where the visitor goes when they walk in. */
export const sill = (p: Place): XZ => ahead(p, p.size[2] / 2 - 1.3);

/** Inside a building's footprint, or within `m` metres of it. */
export function inPlace({ at: [cx, cz], turn, size: [w, , d] }: Place, x: number, z: number, m = 0) {
  const dx = x - cx, dz = z - cz, c = Math.cos(turn), k = Math.sin(turn);
  return Math.abs(dx * c - dz * k) < w / 2 + m && Math.abs(dx * k + dz * c) < d / 2 + m;
}
export const inRect = ([x0, z0, x1, z1]: Rect, x: number, z: number, m = 0) => x >= x0 + m && x <= x1 - m && z >= z0 + m && z <= z1 - m;

export const inCafe = (x: number, z: number, m = 0) => inRect(CAFE.rect, x, z, m);
export const NEAR = 4.5; // 문에서 이 거리 안이면 건물 카드가 뜬다
export function nearest(x: number, z: number): Place | null {
  let best: Place | null = null, d = NEAR;
  for (const p of PLACES) {
    const [dx, dz] = doorOf(p), k = Math.hypot(dx - x, dz - z);
    if (k < d) { d = k; best = p; }
  }
  return best;
}

/* ── the quarters ── */

const GAP = 1.6; // 구역의 띠가 그 양끝 가게보다 더 나가는 만큼 (m)
/** From where to where each quarter runs along the square's edge (the same metres as edgeAt). */
export const SPANS: Record<Zone, [from: number, to: number]> = Object.fromEntries(ZONES.map(({ key }) => {
  const ends = PLACES.filter((p) => p.zone === key).flatMap(({ at: [x, z], turn, size: [w, , d] }) => [-1, 1].map((k) => alongEdge(x + Math.cos(turn) * k * (w / 2) + Math.sin(turn) * (d / 2), z - Math.sin(turn) * k * (w / 2) + Math.cos(turn) * (d / 2))));
  return [key, [Math.min(...ends) - GAP, Math.max(...ends) + GAP]];
})) as Record<Zone, [number, number]>;

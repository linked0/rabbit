// 제이스퀘어를 산골의 동아시아 마을처럼 (jay, 2026-12-23: "Can you apply this Naruto style to our town?"): 흰 회벽에 청록 · 주황 · 황토 · 남색 지붕을 얹은
// 집들이 빽빽하고, 둥근 원통 건물과 지붕 위 물탱크가 솟고, 마을 뒤로 사암 절벽이 선다. 그림체만 빌리고, 그 만화의 표식(얼굴 바위, 불 火 자)은 쓰지 않는다.
// 절벽에는 제이스퀘어의 토끼를 새긴다.
//
// 서비스 건물이 어떤 산 모델(jp.bin, pieces.ts)로 서는지가 여기 있다. 숫자는 모델의 크기 단위(m)로 재었다: 앞벽이 어디인지(front), 문을 얼마나 높게
// 낼 수 있는지(door), 간판을 어디에 거는지(up, out). places.ts 의 frontOf 와 houses.ts 의 shopOf 가 같이 읽는다. 3D 가 아니라 숫자뿐이라 목록 페이지도 읽을 수 있다.

/** The bought models came, so the town is built with them. pieces.ts sets it once jp.bin has loaded. */
export const VILLAGE = { on: false };

/** The village's roof colours: teal, terracotta, ochre, slate blue, red, moss, plum. Walls are cream. */
export const ROOFS = ["#3f9d97", "#c8653e", "#d8a23f", "#5a7db3", "#c4473a", "#6a9b4e", "#8d6aa6"] as const;
export const WALL = "#f3e7cb";

export type Model = "machiya" | "shop" | "kura" | "teahouse" | "minka" | "servery";
/** Where things are on each model, in its own metres: the front wall (`front`, along +z), how high a door fits under the eaves (`door`), and the bottom
 *  and depth of the sign (`up`, `out`). Its middle across is `mid`. */
export const MODELS: Record<Model, { front: number; door: number; up: number; out: number; mid?: number }> = {
  machiya: { front: 2.66, door: 2.35, up: 3.02, out: 2.8 },
  shop: { front: 1.92, door: 2.2, up: 3.3, out: 2.45 },
  kura: { front: 1.96, door: 2.2, up: 2.86, out: 2.08 },
  teahouse: { front: 1.65, door: 2.2, up: 2.62, out: 2.2, mid: -0.39 },
  minka: { front: 1.68, door: 2.1, up: 2.75, out: 2.68 },
  servery: { front: 1.57, door: 2.4, up: 3.05, out: 2.02 },
};

/** A service building: a bought model, stretched by `s` (across, up, deep), with its roof in `roof`. `drum` builds a round tower instead (Buildings.tsx). */
export type Shell = { m: Model; s: [number, number, number]; roof: string; wide: number } | { drum: true; roof: string; tiers: number; wide: number };
// 처마 끝에서 끝까지의 너비가 places.ts 의 size 를 넘지 않게 늘린다. 옆 가게의 처마와 닿지 않게
export const SHELLS: Record<string, Shell> = {
  verex: { m: "teahouse", s: [2.3, 2.1, 2], roof: ROOFS[0], wide: 7 },
  map: { drum: true, roof: ROOFS[1], tiers: 2, wide: 5.6 },
  docs: { m: "machiya", s: [1.12, 1.12, 1.12], roof: ROOFS[3], wide: 5.4 },
  jlex: { m: "teahouse", s: [1.5, 1.6, 1.5], roof: ROOFS[5], wide: 5.6 }, // 규제연구소: 이끼색 지붕의 찻집 꼴. 마켓 홀(같은 찻집)보다 작다
  store: { m: "shop", s: [1.25, 1.25, 1.25], roof: ROOFS[1], wide: 6 },
  universe: { drum: true, roof: ROOFS[3], tiers: 1, wide: 5.4 },
  arcade: { m: "machiya", s: [1.12, 1.12, 1.12], roof: ROOFS[4], wide: 5.4 },
  exchange: { m: "shop", s: [1.5, 1.5, 1.1], roof: ROOFS[2], wide: 6.4 },
  jyse: { drum: true, roof: ROOFS[0], tiers: 3, wide: 5.4 },
  jkrw: { m: "kura", s: [1.8, 1.5, 1.45], roof: ROOFS[3], wide: 5.6 },
  office: { m: "machiya", s: [1.4, 1.4, 0.8], roof: ROOFS[0], wide: 6.4 },
  agent: { m: "minka", s: [0.95, 0.95, 0.95], roof: ROOFS[6], wide: 5.6 },
  wallet: { m: "kura", s: [1.5, 1.5, 1.5], roof: ROOFS[1], wide: 5.2 },
  trader: { m: "servery", s: [1.5, 1.5, 1.5], roof: ROOFS[5], wide: 5.6 },
  chains: { m: "shop", s: [1.95, 1.5, 1.38], roof: ROOFS[4], wide: 7 },
  // 광장 남동쪽 모퉁이의 세 회사. 증권사는 광장에 창을 낸 가게, 수탁기관은 높고 닫힌 마치야(은행의 곳간과 다르게), 발행사는 창구가 있는 찻집
  jbroker: { m: "shop", s: [1.15, 1.3, 1.1], roof: ROOFS[0], wide: 5.6 },
  jcustody: { m: "machiya", s: [1.05, 1.2, 1.05], roof: ROOFS[6], wide: 5.4 },
  jbacked: { m: "servery", s: [1.4, 1.4, 1.3], roof: ROOFS[1], wide: 5.6 },
};
export const shellOf = (key: string): Shell | undefined => (VILLAGE.on ? SHELLS[key] : undefined);

/** A drum tower's radius and the heights of its tiers, for a building `D` deep. The door is at the front of the bottom tier. */
export const drumOf = (D: number, tiers: number) => {
  const r = D / 2 - 0.15, out: { r: number; y: number; h: number }[] = [];
  let y = 0;
  for (let i = 0; i < tiers; i++) { const k = [1, 0.66, 0.44][i], h = [5.4, 3.4, 2.8][i]; out.push({ r: r * k, y, h }); y += h + (i === 0 ? 1.1 : 0.9); }
  return out;
};

/** Where a shell's door and sign go, as in frontOf: `f` is half the building's depth. */
export function shellFront(sh: Shell, f: number) {
  if ("drum" in sh) return { h: 3.06, up: 3.55, out: f + 0.12 };
  const m = MODELS[sh.m], dz = f - m.front * sh.s[2];
  return { h: Math.min(3.06, m.door * sh.s[1]), up: m.up * sh.s[1], out: m.out * sh.s[2] + dz + 0.04 };
}

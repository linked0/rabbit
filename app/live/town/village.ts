// 원더랜드의 뒷마을 (jay, 2026-12-23: "Can you apply this Naruto style to our town?"): 흰 회벽에 하늘색 · 주황 · 황토 · 남색 지붕을 얹은 집들이 서고, 둥근 원통 집과
// 물탱크가 솟는다. 그림체만 빌리고, 그 만화의 표식(얼굴 바위, 불 火 자)은 쓰지 않는다. 마을 뒤의 사암 절벽은 2027-01-01 에 잔디 언덕이 되었다(ground.ts).
// 광장의 가게들도 이 모델로 짓다가, 2026-12-30 에 모두 유리집으로 바꾸었다(houses.ts). 이제 여기에는 서비스가 없는 집만 남았다(land.tsx 의 BACK).

/** The bought models came, so the town is built with them. pieces.ts sets it once jp.bin has loaded. */
export const VILLAGE = { on: false };

/** The village's roof colours: sky blue, terracotta, ochre, slate blue, red, moss, plum. Walls are cream. */
export const ROOFS = ["#60b1de", "#de926d", "#edba73", "#82a4d5", "#e68076", "#88b964", "#b193ca"] as const;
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

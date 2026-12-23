// 사람과 로봇의 몸짓. 모델에는 뼈만 있고 동작이 없어서, 걷고 서고 앉고 손 흔드는 것을 여기서 뼈마다 돌려 만든다. 앨리스 · Jay · 로봇이 같이 쓴다.

/** Turns one bone, named the way VRM names it. In every model here +x swings a limb forward, and k is 1 on the left and -1 on the right. */
export type Turn = (bone: string, x: number, y?: number, z?: number) => void;
const SIDES = [["left", 1], ["right", -1]] as const;
/** How far the arms hang down from where the model holds them out. */
const HANG = 1.17;

/** Standing (`go` 0) to running (`go` 1). `t` is the step and `now` the clock. */
export function walk(turn: Turn, go: number, t: number, now: number, hang = HANG) {
  const s = Math.sin(t), c = Math.cos(t), rest = Math.sin(now * 1.7);
  for (const [side, k] of SIDES) {
    turn(`${side}UpperLeg`, k * s * 0.5 * go + 0.08 * go); turn(`${side}LowerLeg`, -(Math.max(0, k * c) * 1.25 + 0.16) * go); turn(`${side}Foot`, Math.min(0, k * s) * 0.4 * go);
    turn(`${side}UpperArm`, -k * s * 0.72 * go + 0.015 * rest, 0, k * (hang + 0.02 * rest - 0.05 * go)); turn(`${side}LowerArm`, 0, -k * (0.18 + 0.72 * go)); turn(`${side}Hand`, 0, 0, k * 0.1);
    for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`${side}${f}Proximal`, 0, 0, k * (0.2 + 0.75 * go)); turn(`${side}${f}Intermediate`, 0, 0, k * (0.2 + 0.95 * go)); } // 달릴 때는 손을 쥔다
  }
  turn("hips", -0.05 * go, s * 0.09 * go); turn("spine", -0.06 * go + 0.012 * rest, -s * 0.12 * go); turn("chest", 0.012 * rest, -s * 0.06 * go);
  turn("neck", 0.05 * go, s * 0.06 * go); turn("head", 0.05 * go - 0.01 * rest, s * 0.05 * go, Math.sin(now * 0.8) * 0.025 * (1 - go));
}

/** Sitting on a chair, hands in front. The head looks around a little. */
export function sit(turn: Turn, now: number, hang = HANG) {
  walk(turn, 0, 0, now, hang);
  for (const [side, k] of SIDES) { turn(`${side}UpperLeg`, 1.5, 0, k * -0.08); turn(`${side}LowerLeg`, -1.5); turn(`${side}UpperArm`, 0.45, 0, k * hang); turn(`${side}LowerArm`, 0, -k * 1.15); }
  turn("head", Math.sin(now * 0.9) * 0.04, Math.sin(now * 0.55) * 0.28);
}

/** Alice at a café table with nothing in her hands yet: sitting, her hands on her lap. */
export function lap(turn: Turn, now: number) {
  sit(turn, now);
  for (const [side, k] of SIDES) { turn(`${side}UpperArm`, 0.15, 0, k * 1.3); turn(`${side}LowerArm`, 0, -k); turn(`${side}Hand`, 0, 0, k * 0.3); }
}

// 왼팔 (위팔 x y z, 아래팔 x y, 손 x y z). Vivi 의 뼈 길이로 풀어서, 쥔 것의 꼭대기(빨대 끝, 잔의 테두리, 한 입)가 입에 닿는다.
// 쉴 때는 컵 바닥이 탁자에 닿는다. 카메라 쪽 손이라 왼손으로 든다.
const HOLD = {
  rest: [0.686, -0.65, 1.341, 0.551, -0.859, 0.203, 0.106, 0.067],
  straw: [0.05, -0.27, 1.34, -0.008, -2.139, 0.131, 0.236, -0.065],
  lip: [0.999, -0.09, 1.34, -0.171, -2.122, 0.339, 0.601, 0.065],
};
/** How far into a sip she is (0 to 1), `t` seconds after she took her order: the first comes after 1.5 s, then one every 5.5 s. */
export const sipOf = (t: number) => {
  const p = t < 1.5 ? -1 : (t - 1.5) % 5.5, a = p < 0 ? 0 : p < 0.6 ? p / 0.6 : p < 2 ? 1 : p < 2.6 ? 1 - (p - 2) / 0.6 : 0;
  return a * a * (3 - 2 * a);
};
/** Alice holding her order in her left hand, the right one on her lap. It rests on the table, and every few seconds she lifts it to her
 *  mouth: a straw (`straw`), or a cup's rim or a bite (`lip`), then puts it back. `t` is how long she has held it (below 0: only holding). */
export function enjoy(turn: Turn, now: number, t: number, how: "straw" | "lip") {
  lap(turn, now);
  const e = t < 0 ? 0 : sipOf(t), r = HOLD.rest, s = HOLD[how], v = r.map((x, i) => x + (s[i] - x) * e);
  turn("leftUpperArm", v[0], v[1], v[2]); turn("leftLowerArm", v[3], v[4]); turn("leftHand", v[5], v[6], v[7]);
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`left${f}Proximal`, 0, 0, 0.8); turn(`left${f}Intermediate`, 0, 0, 0.9); turn(`left${f}Distal`, 0, 0, 0.6); } // 손가락으로 감싸 쥔다
  turn("head", (how === "straw" ? 0.1 : -0.08) * e + Math.sin(now * 0.9) * 0.03 * (1 - e), Math.sin(now * 0.55) * 0.2 * (1 - e)); // 빨대는 고개를 숙여, 잔은 살짝 젖혀 마신다
}

/** Standing with the right hand up, waving. */
export function wave(turn: Turn, now: number, hang = HANG) {
  walk(turn, 0, 0, now, hang);
  turn("rightUpperArm", 0.2, 0, hang - HANG + 0.12); turn("rightLowerArm", 0, 0, 1.25 + Math.sin(now * 6.5) * 0.32); turn("rightHand", 0, 0, Math.sin(now * 6.5 - 0.6) * 0.2);
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`right${f}Proximal`, 0); turn(`right${f}Intermediate`, 0); }
  turn("head", 0, 0, -0.07 + Math.sin(now * 1.3) * 0.03);
}

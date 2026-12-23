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

/** Alice at a café table: sitting, and every few seconds lifting her right hand to her mouth for a sip or a bite, looking down at it. */
export function enjoy(turn: Turn, now: number, hang = HANG) {
  sit(turn, now, hang);
  const p = now % 5.5, a = p < 0.5 ? p / 0.5 : p < 1.7 ? 1 : p < 2.2 ? 1 - (p - 1.7) / 0.5 : 0, e = a * a * (3 - 2 * a);
  turn("rightUpperArm", 0.45 + 0.55 * e, 0, -(hang - 0.3 * e)); turn("rightLowerArm", 0, 1.15 + 1.05 * e);
  turn("head", 0.12 * e + Math.sin(now * 0.9) * 0.04, Math.sin(now * 0.55) * 0.22 * (1 - e));
}

/** Standing with the right hand up, waving. */
export function wave(turn: Turn, now: number, hang = HANG) {
  walk(turn, 0, 0, now, hang);
  turn("rightUpperArm", 0.2, 0, hang - HANG + 0.12); turn("rightLowerArm", 0, 0, 1.25 + Math.sin(now * 6.5) * 0.32); turn("rightHand", 0, 0, Math.sin(now * 6.5 - 0.6) * 0.2);
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`right${f}Proximal`, 0); turn(`right${f}Intermediate`, 0); }
  turn("head", 0, 0, -0.07 + Math.sin(now * 1.3) * 0.03);
}

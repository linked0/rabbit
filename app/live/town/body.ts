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
    for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`${side}${f}Proximal`, 0, 0, k * (0.2 + 0.75 * go)); turn(`${side}${f}Intermediate`, 0, 0, k * (0.2 + 0.95 * go)); turn(`${side}${f}Distal`, 0, 0, k * 0.4 * go); } // 달릴 때는 손을 쥔다
    for (const b of ["ThumbMetacarpal", "ThumbProximal", "ThumbDistal"]) turn(`${side}${b}`, 0); // 잔을 감싸던 엄지도 편다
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
/** The same angles for each drink, fitted to its own cup (jay, 2026-12-23: "컵과 손이 따로놀아. 각각의 잔에 맞게 맞춰줘"): solved offline for the
 *  height her hand wraps the cup at, the cup's width there and how high its straw's tip or rim is (cafe.tsx CUP), so her hand closes on the
 *  cup's wall, the cup stands on the table while she rests, and the tip or the rim meets her mouth. */
const CUPS: Record<string, { rest: number[]; sip: number[] }> = {
  americano: { rest: [0.675, -0.648, 1.341, 0.554, -0.844, 0.199, 0.081, 0.059], sip: [0.999, -0.081, 1.34, -0.168, -2.121, 0.337, 0.601, 0.069] },
  latte: { rest: [0.649, -0.684, 1.341, 0.593, -0.809, 0.194, 0.029, 0.039], sip: [1.208, 0.0, 1.244, -0.302, -2.051, 0.5, 0.601, 0.181] },
  caramel: { rest: [0.714, -0.577, 1.341, 0.485, -0.882, 0.204, 0.143, 0.084], sip: [0.05, -0.262, 1.34, -0.002, -2.15, 0.136, 0.246, -0.07] },
  coldbrew: { rest: [0.685, -0.613, 1.341, 0.523, -0.854, 0.199, 0.094, 0.065], sip: [0.097, -0.291, 1.34, 0.034, -2.224, 0.16, 0.367, -0.089] },
  matcha: { rest: [0.687, -0.643, 1.341, 0.545, -0.859, 0.202, 0.106, 0.067], sip: [0.076, -0.286, 1.34, 0.011, -2.185, 0.144, 0.307, -0.076] },
  cocoa: { rest: [0.669, -0.588, 1.341, 0.511, -0.833, 0.193, 0.057, 0.052], sip: [0.954, -0.132, 1.34, -0.081, -2.131, 0.317, 0.601, 0.039] },
  berry: { rest: [0.72, -0.534, 1.341, 0.449, -0.884, 0.202, 0.143, 0.087], sip: [0.045, -0.249, 1.34, 0.0, -2.153, 0.139, 0.244, -0.074] },
  frappe: { rest: [0.714, -0.582, 1.341, 0.489, -0.882, 0.204, 0.143, 0.084], sip: [0.038, -0.255, 1.34, -0.011, -2.123, 0.13, 0.208, -0.063] },
};
/** Where her grip is on the left hand's bone (raw model units, the bone's own frame: fingers along -x, palm toward -y, thumb toward -z): the axis
 *  of what she holds. For a cup of radius `r` (m, in the world; 0 for food) it is that far beyond her palm, so the cup's wall touches her palm. */
export const gripAt = (r: number, scale: number): [number, number, number] => [-0.046, r ? -(0.012 + r / scale) : -0.05, 0.002];
/** How far into a sip she is (0 to 1), `t` seconds after she took her order: the first comes after 1.5 s, then one every 5.5 s. */
export const sipOf = (t: number) => {
  const p = t < 1.5 ? -1 : (t - 1.5) % 5.5, a = p < 0 ? 0 : p < 0.6 ? p / 0.6 : p < 2 ? 1 : p < 2.6 ? 1 - (p - 2) / 0.6 : 0;
  return a * a * (3 - 2 * a);
};
/** Alice holding her order in her left hand, the right one on her lap. It rests on the table, and every few seconds she lifts it to her
 *  mouth: a straw (`straw`), or a cup's rim or a bite (`lip`), then puts it back. `t` is how long she has held it (below 0: only holding). */
export function enjoy(turn: Turn, now: number, t: number, how: "straw" | "lip", cup = "", width = 0) {
  lap(turn, now);
  const c = CUPS[cup], e = t < 0 ? 0 : sipOf(t), r = c?.rest ?? HOLD.rest, s = c?.sip ?? HOLD[how], v = r.map((x, i) => x + (s[i] - x) * e);
  turn("leftUpperArm", v[0], v[1], v[2]); turn("leftLowerArm", v[3], v[4]); turn("leftHand", v[5], v[6], v[7]);
  const k = width ? Math.min(1.2, Math.max(0.8, 0.075 / width)) : 1; // 좁은 잔은 더 오므리고 넓은 잔은 덜 오므려 손가락이 잔에 닿는다
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`left${f}Proximal`, 0, 0, 0.8 * k); turn(`left${f}Intermediate`, 0, 0, 0.9 * k); turn(`left${f}Distal`, 0, 0, 0.6 * k); } // 손가락으로 감싸 쥔다
  turn("leftThumbMetacarpal", -0.45, 0.25); turn("leftThumbProximal", -0.3, 0.2); turn("leftThumbDistal", -0.2, 0.1); // 엄지는 위로 세우지 않고 잔의 앞쪽을 감싼다
  turn("head", (how === "straw" ? 0.1 : -0.08) * e + Math.sin(now * 0.9) * 0.03 * (1 - e), Math.sin(now * 0.55) * 0.2 * (1 - e)); // 빨대는 고개를 숙여, 잔은 살짝 젖혀 마신다
}

/** Standing with the right hand up, waving, the palm to whoever is in front. The arm turns at the shoulder first, so the elbow bends up the way an elbow
 *  bends and not backwards (jay, 2026-12-27: "흔드는 손이 반대로 꺾여있어"): then the forearm swings from the elbow, and the hand follows a little late. */
export function wave(turn: Turn, now: number, hang = HANG) {
  walk(turn, 0, 0, now, hang);
  const s = Math.sin(now * 6.5), late = Math.sin(now * 6.5 - 0.6);
  turn("rightUpperArm", 0.85, 0, hang - HANG - 0.42); turn("rightLowerArm", 0.55, 1.72 + s * 0.24); turn("rightHand", 0, late * 0.2, 0.08); // 어깨와 팔꿈치가 반씩 돌아, 옷이 한곳에서 비틀리지 않는다
  ["Index", "Middle", "Ring", "Little"].forEach((f, i) => { turn(`right${f}Proximal`, 0, (i - 1.4) * 0.07, -0.06 - i * 0.03); turn(`right${f}Intermediate`, 0, 0, -0.1); turn(`right${f}Distal`, 0, 0, -0.06); }); // 손가락은 살짝 벌려 편다
  turn("head", 0, 0, -0.07 + Math.sin(now * 1.3) * 0.03);
}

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

/** How far a walker's leg swings to each side of straight down (radians), and how far they come with one turn of `t`, for a body `tall` m high: their feet stay where they step. */
const STRIDE = 0.4;
export const strideOf = (tall: number) => 4 * Math.sin(STRIDE) * tall * 0.49;
/** A pilgrim with a pack and a staff: standing (`go` 0) to walking (`go` 1). The right hand holds the staff in front (walkers.tsx puts it there), and the left arm swings. `say` (0 to 1) lifts the left hand as
 *  they speak, and `look` turns the head (radians, + is to their own left). */
export function march(turn: Turn, go: number, t: number, now: number, say = 0, look = 0) {
  walk(turn, 0, 0, now, 1.22);
  const s = Math.sin(t), c = Math.cos(t), beat = Math.sin(now * 2.6) * 0.1 * say;
  for (const [side, k] of SIDES) { turn(`${side}UpperLeg`, k * s * STRIDE * go); turn(`${side}LowerLeg`, -(Math.max(0, k * c) * 0.85 + 0.04) * go); turn(`${side}Foot`, (Math.max(0, k * c) * 0.3 - k * s * 0.18) * go); }
  turn("leftUpperArm", -s * 0.34 * go + 0.5 * say + beat, 0.1 * say, 1.22 - 0.12 * say); turn("leftLowerArm", 0, -(0.22 + 0.16 * go + 1.25 * say) - beat); // 말할 때는 왼손을 가슴 앞까지 든다
  turn("rightUpperArm", 0.34 + s * 0.16 * go, 0, -1.12); turn("rightLowerArm", 0.1, 1.08 - s * 0.14 * go); turn("rightHand", 0, 0, -0.1);
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`right${f}Proximal`, 0, 0, -1.1); turn(`right${f}Intermediate`, 0, 0, -1.25); turn(`right${f}Distal`, 0, 0, -0.7); } // 지팡이를 쥔 손
  ["Index", "Middle", "Ring", "Little"].forEach((f, i) => { const loose = 1 - 0.7 * say; turn(`left${f}Proximal`, 0, (1.5 - i) * 0.07, (0.3 + i * 0.07) * loose); turn(`left${f}Intermediate`, 0, 0, (0.5 + i * 0.05) * loose); turn(`left${f}Distal`, 0, 0, 0.25 * loose); }); // 빈손은 힘을 빼고 살짝 쥔다
  turn("rightThumbMetacarpal", -0.35, -0.3); turn("rightThumbProximal", -0.3, -0.25);
  turn("hips", 0, s * 0.05 * go); turn("spine", -0.07 * go, -s * 0.05 * go); turn("chest", -0.03 * go, -s * 0.04 * go); turn("neck", 0.05 * go, look * 0.4); turn("head", 0.04 * go + beat * 0.3, look * 0.6);
}

/** Her right arm beside the bag at her hip, over whatever `walk` did with it: a little farther out, so it swings past the bag. `lift` (0 to 1) puts her hand
 *  on the bag's flap, to pay or to be given something. */
export function reach(turn: Turn, go: number, t: number, lift: number) {
  const k = 1 - lift, mix = (a: number, b: number) => a * k + b * lift;
  turn("rightUpperArm", mix(Math.sin(t) * 0.72 * go, FLAP[0]), FLAP[1] * lift, mix(-HANG + 0.13, FLAP[2])); turn("rightLowerArm", FLAP[3] * lift, mix(0.18 + 0.72 * go, FLAP[4])); turn("rightHand", FLAP[5] * lift, FLAP[6] * lift, mix(-0.1, FLAP[7]));
  if (lift < 0.02) return;
  ["Index", "Middle", "Ring", "Little"].forEach((f, i) => { turn(`right${f}Proximal`, 0, 0, mix(-0.2, -0.5 - i * 0.12)); turn(`right${f}Intermediate`, 0, 0, mix(-0.2, -0.45 - i * 0.15)); turn(`right${f}Distal`, 0, 0, -0.3 * lift); }); // 손가락 끝으로 뚜껑을 집는다
  turn("rightThumbMetacarpal", -0.5 * lift, -0.35 * lift); turn("rightThumbProximal", -0.25 * lift, -0.2 * lift);
}
// 뚜껑을 쥔 오른팔 (위팔 x y z, 아래팔 x y, 손 x y z). 다른 팔 자세처럼 Vivi 의 뼈 길이로 풀었다
const FLAP = [-0.81, -0.541, -0.741, -0.386, 1.66, 0.454, -0.325, -0.433];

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

// 아고라의 탁자에 앉은 에이전트의 왼팔 (위팔 x y z, 아래팔 x y, 손 x y z). 에이다와 튜링의 뼈 길이로 풀었다: 손목이 탁자 위 0.08 m, 엉덩이에서 0.43 m 앞에 놓이고, 말할 때는 손이 가슴 앞까지 들린다
const ON_TABLE = [0.556, 0.054, 1.061, -0.681, -1.521, 0.137, 0.179, 0.238], SPEAKS = [1.205, 0.344, 0.878, -0.328, -1.565, -0.616, 0.056, -0.145];
/** An agent at the Agora's table: sitting, both hands on it. `say` (0 to 1) is how far their right hand is up: it moves with their words. `look` is how far the
 *  head is turned to whoever is speaking (radians, + is to their own left), and `think` (0 to 1) tilts it back a little. */
export function council(turn: Turn, now: number, say: number, look: number, think = 0) {
  sit(turn, now);
  for (const [side, k] of SIDES) {
    const up = k < 0 ? say : 0, v = ON_TABLE.map((x, i) => x + (SPEAKS[i] - x) * up), beat = Math.sin(now * 2.6) * 0.14 * up, flick = Math.sin(now * 4.1 + 1) * 0.16 * up;
    turn(`${side}UpperArm`, v[0] + beat, v[1] * k, v[2] * k); turn(`${side}LowerArm`, v[3] + flick, v[4] * k); turn(`${side}Hand`, v[5] + flick * 0.6, v[6] * k, v[7] * k);
  }
  const l = Math.min(1, Math.max(-1, look)), still = 1 - Math.max(say, think) * 0.5;
  turn("spine", 0.05 * say, l * 0.12); turn("neck", -0.04 * think, l * 0.3); turn("head", -0.13 * think + Math.sin(now * 2.9) * 0.035 * say + Math.sin(now * 0.9) * 0.02, l * 0.45 + Math.sin(now * 0.5) * 0.05 * still, 0.07 * think);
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
// 오른팔로 포크를 쓰는 자세 (jay, 2026-12-27: "케익은 포크로 먹어야할 것 같구"). 왼팔처럼 Vivi 의 뼈 길이로 풀었다: 쉴 때(rest)는 포크 끝이 접시 가장자리에 놓이고, stab 에서 케이크에
// 꽂히고, mouth 에서 입에 닿는다. dip · lift · back 은 그 사이를 잇는 곡선의 가운데 점이라, 포크가 케이크 위로 들렸다가 내려가고 잔과 빨대를 비켜 간다.
const FORK = {
  rest: [0.678, 0.136, -0.798, -0.039, 0.751, -0.309, 0.294, -0.287], stab: [0.892, 0.239, -0.749, -0.29, 1.131, -0.702, 0.015, -0.414], mouth: [0.516, 0.094, -1.254, 0.159, 1.969, 0.256, 0.391, -0.095],
  dip: [0.896, 0.027, -0.727, 0.196, 1.52, -0.864, 0.327, -0.372], lift: [0.496, -0.334, -1.048, 0.499, 1.388, 0.211, 0.585, -0.258], back: [0.429, -0.38, -0.787, 0.526, 1.303, 0.043, 0.795, -0.507],
};
/** Where the fork sits in her right hand (the bone's own frame: fingers along +x, palm toward -y, thumb toward -z): the point she grips, the way its
 *  tines point from there, and the side they curve up to. Its tip is `reach` m from her grip, in the world. The FORK angles were solved for these numbers. */
export const FORK_GRIP = { at: [0.052, -0.043, -0.012], out: [0.495, -0.495, -0.715], up: [0.446, 0.85, -0.28], reach: 0.24 } as const;
/** She takes a sip and a bite in turn, one of each every `ROUND` s: the first sip after 1.5 s, the first bite after 5 s. */
const ROUND = 8, BITE_AT = 5;
const soft = (a: number) => { const x = Math.min(1, Math.max(0, a)); return x * x * (3 - 2 * x); };
/** How far into a sip she is (0 to 1), `t` seconds after she took her order. */
export const sipOf = (t: number) => { const p = t < 1.5 ? -1 : (t - 1.5) % ROUND; return p < 0 ? 0 : p < 2 ? soft(p / 0.6) : 1 - soft((p - 2) / 0.6); };
/** Where she is in a bite: `s` seconds into it (-1 between bites), how near her mouth (`e`, 0 to 1), and whether there is a piece on her fork (`full`). */
export const biteOf = (t: number) => {
  const p = t < BITE_AT ? -1 : (t - BITE_AT) % ROUND, s = p > 3.6 ? -1 : p;
  return { s, e: s < 0 ? 0 : soft((s - 1.1) / 0.8) - soft((s - 2.7) / 0.9), full: s > 0.9 && s < 2.3 };
};
/** Alice with her order in her hands: the drink in her left, and in her right a fork (`food` "fork") or what she eats with her fingers ("hand"). The cup and
 *  the fork rest on the table. In turn she lifts the drink to her mouth, a straw (`straw`) or a cup's rim (`lip`), and takes a bite. `t` is how long she
 *  has held them (below 0: only holding). */
export function enjoy(turn: Turn, now: number, t: number, how: "straw" | "lip", cup = "", width = 0, food: "" | "fork" | "hand" = "") {
  lap(turn, now);
  const c = CUPS[cup], e = t < 0 ? 0 : sipOf(t), r = c?.rest ?? HOLD.rest, s = c?.sip ?? HOLD[how], v = r.map((x, i) => x + (s[i] - x) * e);
  turn("leftUpperArm", v[0], v[1], v[2]); turn("leftLowerArm", v[3], v[4]); turn("leftHand", v[5], v[6], v[7]);
  const k = width ? Math.min(1.2, Math.max(0.8, 0.075 / width)) : 1; // 좁은 잔은 더 오므리고 넓은 잔은 덜 오므려 손가락이 잔에 닿는다
  for (const f of ["Index", "Middle", "Ring", "Little"]) { turn(`left${f}Proximal`, 0, 0, 0.8 * k); turn(`left${f}Intermediate`, 0, 0, 0.9 * k); turn(`left${f}Distal`, 0, 0, 0.6 * k); } // 손가락으로 감싸 쥔다
  turn("leftThumbMetacarpal", -0.45, 0.25); turn("leftThumbProximal", -0.3, 0.2); turn("leftThumbDistal", -0.2, 0.1); // 엄지는 위로 세우지 않고 잔의 앞쪽을 감싼다
  const b = t < 0 || !food ? biteOf(-1) : biteOf(t), at = Math.max(e, b.e);
  if (food) {
    const m = food === "fork" ? forkArm(b.s) : HOLD.rest.map((x, i) => (x + (HOLD.lip[i] - x) * b.e) * (i === 0 || i === 3 || i === 5 ? 1 : -1)); // 손으로 먹는 것은 왼팔의 자세를 뒤집어 쓴다
    turn("rightUpperArm", m[0], m[1], m[2]); turn("rightLowerArm", m[3], m[4]); turn("rightHand", m[5], m[6], m[7]);
    ["Index", "Middle", "Ring", "Little"].forEach((f, i) => { const curl = food === "fork" ? [0.55, 0.85, 1.05, 1.15][i] : 0.8; turn(`right${f}Proximal`, 0, 0, -curl); turn(`right${f}Intermediate`, 0, 0, food === "fork" ? -0.75 - i * 0.12 : -0.9); turn(`right${f}Distal`, 0, 0, -0.5); }); // 포크는 집게손가락을 덜 굽혀 얹는다
    turn("rightThumbMetacarpal", -0.45, -0.25); turn("rightThumbProximal", -0.3, -0.2); turn("rightThumbDistal", -0.2, -0.1);
  }
  turn("head", (how === "straw" ? 0.1 : -0.08) * e + 0.05 * b.e + Math.sin(now * 0.9) * 0.03 * (1 - at), Math.sin(now * 0.55) * 0.2 * (1 - at)); // 빨대는 고개를 숙여, 잔은 살짝 젖혀 마신다
}
/** Her fork arm `s` seconds into a bite: up and into the cake, to her mouth, and back to the edge of the plate. */
function forkArm(s: number) {
  const { rest, stab, mouth, dip, lift, back } = FORK, [a, via, b, k] = s < 0 ? [rest, dip, stab, 0] : s < 1.1 ? [rest, dip, stab, soft(s / 0.85)] : s < 2.7 ? [stab, lift, mouth, soft((s - 1.1) / 0.8)] : [mouth, back, rest, soft((s - 2.7) / 0.9)];
  return a.map((x, i) => (1 - k) ** 2 * x + 2 * k * (1 - k) * via[i] + k * k * b[i]);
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

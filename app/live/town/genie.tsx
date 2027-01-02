"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { pick, type Lang } from "@/lib/i18n";
import type { ChatModelChoice } from "@/lib/ai-provider";
import { bi, type Bi } from "@/lib/demo-scenarios";
import type { Purse } from "@/lib/town-wallet";
import { AskArea, shown } from "../../AskArea";
import { chatText } from "../../ChatText";
import { useAsk } from "./ask";
import { LINE, useBeside } from "./beside";
import type { BubbleFollow } from "./cafe";
import type { Nearby, Todo } from "./nearby";
import { npcOf } from "./npcs";
import { rabbitGeometry } from "./pixel";
import { talkLine, useTalk } from "./voice";
import type { Walker } from "./walk";

// 지니 토끼 (jay, 2026-12-26: "그 레빗이 작은 그 레빗, 지금 원래 지금 떠 있는 그 레빗으로 살짝 변환되고 계속 앨리스의 어깨 위를 따라가도록",
// "알라딘의 지니처럼 … 누르면 갑자기 뿅 하고 나타나는", "내가 얘기하는 레빗은 그 게이트에 있는 레빗"). 분수 앞에서 춤추는 토끼가 뿅 하고
// 사이트에 떠 있는 픽셀 토끼(/jayi/rabbit-*.png)로 바뀌어 앨리스의 오른쪽 어깨에 올라탄다. 처음 올라탈 때만 머리 옆에 나타나 인사한다.
// 어깨의 토끼는 언제 눌러도 그 자리에 그대로 있고, 카드가 뜬다 (jay, 2026-12-27: "토끼를 원래대로 그대로 두고. 클릭해도 그대로 두고 다만 누르면 지갑정보등이 나타나고,
// 주변 상황에 맞는 관련 정보가 뜨도록 해줘", "다음에 할만한 일 목록도 넣어주고", "대화할 수 있는 스피커 이모지도 넣어주고"). 카드에는 지금 있는 곳의 이야기와
// 다음에 할 만한 일(nearby.ts), 말로 하는 대화(voice.ts), 지갑과 JYVE 받기가 있고, 토끼 바로 옆에 뜬다(beside.ts). 함께 다니는지는 이 브라우저에 기억한다.

// 토끼는 앨리스의 어깨 높이에서 머리 옆에 뜬다 (jay, 2026-12-27: "the rabbit is too big it should be place next to Alice's head with smaller image … a smaller size like alice's
// head", "I want the rabbit to be smaller", 그리고 "너무 붙어 있는 것 같고, 토끼 얼굴의 방향이 앨리스와 같도록 해주"). 어느 쪽에서 보아도 머리카락과 떨어져 있게, 화면에서 본 그녀의
// 옆에 둔다: 앞이나 뒤에서 보면 오른쪽 어깨 쪽, 옆에서 보면 등 뒤쪽. 얼굴은 늘 앨리스가 보는 쪽을 본다 (pixel.ts).
const ASIDE = 0.48, HIGH = 2.36, FRONT = 0.1; // 머리 가운데에서 옆으로, 높이, 카메라 쪽으로 나오는 만큼 (m). 머리카락의 반지름은 약 0.28
const BESIDE = 0.54, UP = 2.5; // 처음 나타났을 때는 어느 쪽을 보고 서든 화면에서 본 그녀의 머리 오른쪽에 뜬다(m). 카드는 그 오른쪽에 붙는다
const ON_HEAD = new THREE.Vector3(0, 2.9, -0.04); // 누군가와 말할 때는 양옆에 물음판과 상대가 있다. 얼굴을 가리지 않게 머리 위에 뜬다
const SMALL = 0.28, BIG = 0.37; // 픽셀 토끼의 높이(m). 앨리스의 머리(머리카락까지 약 0.56)보다 작다: 어깨에서는 절반이고, 나타났을 때는 3분의 2쯤이다
const SIT = 0.55; // 카페 의자에 앉으면 그녀의 어깨와 머리가 이만큼(m) 내려온다 (vivi.tsx 의 drop)
const REACH = 0.6; // 누를 수 있는 자리의 한 변(m). 토끼가 작아져도 그대로다
const FINGER = 40; // 눌리는 자리는 화면에서 적어도 이만큼(px). 폰에서는 카메라가 멀어서 토끼가 몇 픽셀밖에 안 된다

let shape: THREE.BufferGeometry | null = null;
const rabbit = () => (shape ??= rabbitGeometry());
// 더 매끈하고 촘촘한 토끼 (jay, 2026-12-27: "can you make this more stylish and more dense with blender or something"). 같은 캐릭터를 Blender 로 다시 빚었다
// (scripts/town-genie.py → scripts/town-genie-pack.mjs → public/live/town/rabbit-genie.glb). 빛은 세 단계로 색에 구워 두었고 파란 테두리가 둘러서, 상자 토끼처럼
// MeshBasicMaterial 하나로 그린다. 1 m 높이, 가운데가 원점, +z 를 본다. 다 받기 전에는, 또는 받지 못하면 상자 토끼(pixel.ts)가 대신 선다.
let smooth: Promise<THREE.BufferGeometry | null> | null = null;
const smoothRabbit = () => (smooth ??= (() => {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.loadAsync("/live/town/rabbit-genie.glb").then(({ scene }) => {
    scene.updateMatrixWorld(true);
    let mesh: THREE.Mesh | null = null; scene.traverse((o) => { if (!mesh && o instanceof THREE.Mesh) mesh = o; });
    if (!mesh) return null;
    const m = mesh as THREE.Mesh, src = m.geometry, pos = src.getAttribute("position"), p = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); p.set([v.x, v.y, v.z], i * 3); } // 압축된 자리값을 풀어 m 단위로
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", src.getAttribute("color")); g.setIndex(src.getIndex());
    return g;
  }).catch(() => null);
})());

/** Four-point glints in a single camera-facing burst when the guide pops up. */
export function Poof({ at, id }: { at: THREE.Vector3; id: number }) {
  const glints = useRef<THREE.InstancedMesh>(null), t = useRef(1);
  const pose = useMemo(() => new THREE.Object3D(), []);
  const sparkle = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1);
    s.quadraticCurveTo(0.12, 0.1, 0.78, 0);
    s.quadraticCurveTo(0.12, -0.1, 0, -1);
    s.quadraticCurveTo(-0.12, -0.1, -0.78, 0);
    s.quadraticCurveTo(-0.12, 0.1, 0, 1);
    return s;
  }, []);
  useEffect(() => { if (id) t.current = 0; }, [id]);
  useFrame(({ camera }, dt) => {
    const burst = glints.current;
    if (!burst || t.current >= 1) return;
    const k = t.current = Math.min(1, t.current + dt * 1.8);
    burst.visible = k < 1;
    burst.position.copy(at);
    burst.quaternion.copy(camera.quaternion);
    for (let i = 0; i < burst.count; i++) {
      const a = i * 2.4, radius = 0.15 + k * (2 - k) * (0.3 + (i % 3) * 0.17);
      pose.position.set(Math.cos(a) * radius, Math.sin(a) * radius + 0.22 * k, 0);
      pose.rotation.z = a - k * 1.6;
      pose.scale.setScalar((i % 2 ? 0.12 : 0.08) * Math.sin(k * Math.PI));
      pose.updateMatrix();
      burst.setMatrixAt(i, pose.matrix);
    }
    burst.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={glints} args={[undefined, undefined, 10]} visible={false} frustumCulled={false} raycast={() => null}>
      <shapeGeometry args={[sparkle, 4]} />
      <meshBasicMaterial color="#ffe49e" />
    </instancedMesh>
  );
}

/** The pixel rabbit at Alice's shoulder, looking the way she looks, or a little bigger on the other side of her head while `out`. A click on it calls it (`onPick`).
 *  `spot` always says where it is, and `onOver` hears whether the pointer is on it. */
export function GenieRabbit({ walker, out, talking, calm, spot: here, onOver, onPick }: { walker: MutableRefObject<Walker>; out: boolean; talking: boolean; calm: boolean; spot: THREE.Vector3; onOver: (on: boolean) => void; onPick: () => void }) {
  const g = useRef<THREE.Mesh>(null), near = useRef<THREE.Sprite>(null), k = useRef(0), grow = useRef(0), over = useRef(false), puff = useRef(new THREE.Vector3()), [poof, setPoof] = useState(0), previous = useRef(out);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), []), [body, setBody] = useState(rabbit);
  useEffect(() => { let on = true; smoothRabbit().then((g) => { if (on && g) setBody(g); }); return () => { on = false; }; }, []);
  const air = useMemo(() => new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false }), []); // 작아서 누르기 어려우니, 눌리는 자리는 그림보다 넓다
  const spot = useMemo(() => new THREE.Vector3(), []), side = useMemo(() => new THREE.Vector3(), []), want = useMemo(() => new THREE.Vector3(), []), turn = useMemo(() => new THREE.Euler(), []), placed = useRef(false);
  const point = (on: boolean) => { over.current = on; onOver(on); document.body.style.cursor = on ? "pointer" : ""; };
  useEffect(() => {
    if (previous.current !== out && !calm) setPoof((n) => n + 1);
    previous.current = out;
  }, [out, calm]);
  useEffect(() => () => { if (over.current) document.body.style.cursor = ""; }, []);
  useFrame(({ clock, camera, size }, raw) => {
    const w = walker.current, her = w.seat ?? w, dt = Math.min(raw, 0.05), m = camera.matrixWorld.elements;
    k.current += ((out ? 1 : 0) - k.current) * (calm ? 1 : Math.min(1, dt * 14)); // 뿅: 빠르게 커지고 줄어든다
    grow.current += ((over.current ? 1 : 0) - grow.current) * (calm ? 1 : Math.min(1, dt * 12)); // 손가락을 올리면 조금 커져서, 누를 수 있다는 것이 보인다
    const p = k.current, low = w.seat ? SIT : 0, t = calm ? 0 : clock.elapsedTime;
    const bob = 0.032 * Math.sin(t * 3.4) + 0.015 * Math.sin(t * 5.1) + 0.04 * p * Math.sin(t * 2.2);
    turn.set(0, her.heading, 0);
    // 그녀의 오른쪽과 등 뒤를 합친 방향이 화면의 어느 쪽인지 보고, 그쪽 옆에 선다. 반대편으로 옮길 때는 머리 뒤로 미끄러지듯 간다
    const h0 = her.heading, sx = -Math.cos(h0) - 0.6 * Math.sin(h0), sz = Math.sin(h0) - 0.6 * Math.cos(h0), where = sx * m[0] + sz * m[2] < 0 ? -1 : 1;
    if (talking) want.copy(ON_HEAD).applyEuler(turn);
    else want.set(m[0], 0, m[2]).normalize().multiplyScalar(where * ASIDE).setY(HIGH).add(side.set(m[8], 0, m[10]).normalize().multiplyScalar(FRONT));
    want.lerp(side.set(m[0], 0, m[2]).normalize().multiplyScalar(BESIDE).setY(UP), p);
    if (placed.current && !calm) spot.lerp(want, 1 - Math.exp(-dt * 9)); else { spot.copy(want); placed.current = true; }
    here.set(her.x + spot.x, w.y + spot.y - low + bob, her.z + spot.z); puff.current.copy(here);
    if (!g.current) return;
    const h = (SMALL + (BIG - SMALL) * p) * (1 + grow.current * 0.3);
    g.current.position.copy(here); g.current.scale.setScalar(h);
    // A nod on hover and a slower ear-to-ear tilt, both in the direction Alice faces.
    g.current.rotation.set(calm ? 0 : 0.08 * Math.sin(t * 3.4 - 0.6) + grow.current * 0.18, h0, 0.12 * Math.sin(t * 1.9), "YXZ");
    const px = (2 * camera.position.distanceTo(here) * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360)) / size.height; // 토끼가 있는 자리에서 화면의 1픽셀은 몇 m 인가
    near.current?.scale.setScalar(Math.max(REACH, FINGER * px) / h);
  });
  const hit = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onPick(); };
  return (<>
    <mesh ref={g} geometry={body} material={mat} raycast={() => null}>
      <sprite ref={near} material={air} raycast={nearest} onClick={hit} onPointerOver={(e) => { e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </mesh>
    {!calm && <Poof at={puff.current} id={poof} />}
  </>);
}
/** The rabbit is nearer to a click than whatever stands within a metre and a half in front of it: Alice's own click area reaches past her shoulder and used to take the click. */
function nearest(this: THREE.Sprite, ray: THREE.Raycaster, hits: THREE.Intersection[]) {
  const n = hits.length; THREE.Sprite.prototype.raycast.call(this, ray, hits);
  for (let i = n; i < hits.length; i++) hits[i].distance = Math.max(0.01, hits[i].distance - 1.5);
}

const WHY: Record<string, [string, string]> = {
  too_soon: ["방금 드렸어요. 5분 뒤에 다시 와 주세요.", "I just gave you some. Come back in five minutes."],
  too_often: ["여기서 한 시간에 받을 수 있는 만큼 다 받았어요. 조금 뒤에 다시 와 주세요.", "That's all for this hour from here. Try again a little later."],
  enough: ["이미 JYVE가 5,000개 넘게 있어요. 그만하면 충분해요!", "You already have over 5,000 JYVE. That's plenty!"],
  no_funder: ["이 서버에는 JYVE를 보낼 계정이 설정돼 있지 않아요.", "This server has no account set up to send JYVE."],
  devnet_off: ["Jayverse devnet이 지금 답하지 않아요.", "The Jayverse devnet isn't answering right now."],
};

/** Why the rabbit can't give any JYVE just now, in its own words. */
export const whyNot = (why: string): Bi => { const [ko, en] = WHY[why] ?? ["보내지 못했어요. 잠시 뒤에 다시 해 주세요.", "That didn't work. Please try again in a moment."]; return bi(en, ko); };

/** Alice's wallet and "give me JYVE". `onGift` hears that some has come, so the coins can fly to her. */
function PurseBlock({ lang, purse: { wallet, money, off, fund }, onGift }: { lang: Lang; purse: Purse; onGift: () => void }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const [busy, setBusy] = useState(false), [said, setSaid] = useState("");
  const ask = async () => {
    setBusy(true); setSaid(t("JYVE를 보내는 중이에요…", "Sending JYVE…"));
    const r = await fund();
    setBusy(false);
    if (r.ok) { onGift(); setSaid(t(`뿅! JYVE ${Number(r.gave).toLocaleString()}개를 보냈어요.${r.gas ? " 가스로 쓸 ETH도 조금 넣었어요." : ""}`, `Poof! I sent you ${Number(r.gave).toLocaleString()} JYVE.${r.gas ? " A little ETH for gas, too." : ""}`)); }
    else { const w = whyNot(r.why); setSaid(t(w.ko, w.en)); }
  };
  const short = wallet ? `${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)}` : "";
  if (!wallet) return <p className="jt-genie-fine">{t("지갑을 찾는 중…", "Finding your wallet…")}</p>;
  return (<>
    <p className="jt-genie-row"><b>{wallet.kind === "jayverse" ? t("내 Jayverse Wallet", "My Jayverse Wallet") : t("이 브라우저의 새 지갑", "This browser's new wallet")}</b> <code>{short}</code></p>
    <p className="jt-genie-row">{off ? t("devnet이 지금 답하지 않아요.", "The devnet isn't answering.") : money
      ? <>JYVE <b>{Number(money.jyve).toLocaleString(undefined, { maximumFractionDigits: 2 })}</b> · ETH <b>{Number(money.eth).toLocaleString(undefined, { maximumFractionDigits: 4 })}</b></>
      : t("잔액을 읽는 중…", "Reading balances…")}</p>
    <button type="button" className="jt-genie-go" disabled={busy || off} onClick={ask}>{t("✨ JYVE 펀딩해 줘", "✨ Fund me some JYVE")}</button>
    {said && <p className="jt-genie-said" role="status">{said}</p>}
    <p className="jt-genie-fine">{wallet.kind === "jayverse"
      ? t("Jayverse Wallet 확장이 있는 브라우저라 그 계정을 써요.", "This browser has the Jayverse Wallet extension, so its account is used.")
      : t("처음 온 브라우저라 시험용 지갑을 새로 만들어 이 브라우저에 저장했어요. 다른 기기에서는 다른 지갑이에요.", "A new test wallet was made for this browser and kept here. Another device gets another wallet.")}
      {" "}{t("Jayverse devnet의 시험용 토큰이라 진짜 돈이 아니에요.", "These are test tokens on the Jayverse devnet, not real money.")}</p>
  </>);
}

/** Talking with the rabbit. 🎙️ listens, asks what it heard, reads the answer aloud and listens again, until nothing more is said or it is pressed again.
 *  A typed question is answered in writing. `aside` tells the model where Alice is. In a building the rabbit knows that building (`room`, its key in npcs.ts), and has four questions ready. */
function TalkBlock({ lang, models, aside, room }: { lang: Lang; models: ChatModelChoice[]; aside: string; room?: string }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { turns, now, busy, ask } = useAsk(room ?? "rabbit", lang, models, true), asks = (room && npcOf(room)?.asks) || [];
  const [own, setOwn] = useState(""), box = useRef<HTMLDivElement>(null), put = (q: string) => ask(q, undefined, room ? undefined : aside), talk = useTalk(lang, now, put);
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [turns, talk.words]);
  const send = (e: FormEvent) => { e.preventDefault(); const q = own.trim(); if (!q) return; setOwn(""); talk.stop(); put(q); };
  return (
    <div className="jt-chat" data-on={talk.state || (busy ? "think" : undefined)}>
      <button type="button" className="jt-chat-go" aria-pressed={talk.on} onClick={talk.on ? talk.stop : talk.hear}>{talk.on ? <>⏹ {t("그만하기", "Stop")}</> : <>🎙️ {t("말로 이야기하기", "Talk with me")}</>}</button>
      {(turns.length > 0 || talk.words) && <div ref={box} className="jt-chat-log" data-scroll aria-live="polite">
        {turns.map((x) => <div key={x.q}><p className="jt-chat-q">{shown(x.q, lang)}</p><p className="jt-chat-a">{x.state === "wait" ? t("생각하는 중…", "Thinking…") : x.state === "fail" ? x.why : chatText(x.a)}{x.by && x.state === "done" && <small>{x.by}</small>}</p></div>)}
        {talk.words && <p className="jt-chat-q" data-now>{talk.words}…</p>}
      </div>}
      <p className="jt-chat-s" role="status">{talkLine(talk, lang)}</p>
      {asks.length > 0 && <ul className="jt-asks">{asks.map((q) => { const s = pick(lang, q.ko, q.en); return <li key={s}><button type="button" onClick={() => { talk.stop(); put(s); }}>💬 {s}</button></li>; })}</ul>}
      <form className="jt-ask-free" onSubmit={send}>
        <AskArea value={own} lang={lang} placeholder={t("글로 물어봐도 돼요", "Or type a question")} aria-label={t("토끼에게 글로 물어보기", "Type a question for the rabbit")} onText={setOwn} />
        <button type="submit" disabled={!own.trim()}>{t("묻기", "Ask")}</button>
      </form>
      <p className="jt-genie-fine">{t(`${models[0]?.id === "claude" ? "AI" : "jayi"}가 답하고, 틀릴 수 있어요. 목소리는 브라우저가 글로 바꿔요. 크롬은 그때 구글로 보내요.`, `${models[0]?.id === "claude" ? "An AI" : "jayi"} answers, and it can be wrong. Your browser turns your voice into text; Chrome sends it to Google for that.`)}</p>
    </div>
  );
}

/** The rabbit's own picture in front of its words, so it is plain who is speaking (jay, 2026-12-28: "이 부분의 이미지를 가이드 래빗 이미지를 쓰면 더 명시적일 듯").
 *  It is rabbit-genie.glb seen from the front, unlit like in the square; when that model changes, this picture has to be taken again. */
function Face({ h }: { h: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="jt-face" src="/live/town/rabbit-guide.webp" alt="" width={(h * 2) / 3} height={h} draggable={false} />;
}

/** What the rabbit says about the building they have just come into, a line at a time, in a small bubble beside it. */
export function GuideBubble({ lang, text, spot, walker, calm, follow, onNext, onAsk }: {
  lang: Lang; text: Bi; spot: THREE.Vector3; walker: MutableRefObject<Walker>; calm: boolean; follow: MutableRefObject<BubbleFollow | null>; onNext: () => void; onAsk: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useBeside(box, follow, spot, walker, calm, LINE);
  return (
    <div ref={box} className="jt-tell" style={{ visibility: "hidden" }} data-scroll role="status" onPointerDown={(e) => e.stopPropagation()}>
      <div className="jt-genie-box">
        <b><Face h={27} />{pick(lang, "토끼 가이드", "The rabbit guide")}</b>
        <p>{pick(lang, text.ko, text.en)}</p>
        <div>
          <button type="button" className="jt-go" data-kind="ask" onClick={onAsk}>💬 {pick(lang, "물어보기", "Ask a question")}</button>
          <button type="button" className="jt-tell-next" onClick={onNext}>{pick(lang, "다음", "Next")} <kbd>{pick(lang, "스페이스", "Space")}</kbd></button>
        </div>
      </div>
    </div>
  );
}

/** The rabbit's card, right beside it: a word from it, a talk with it, what is around Alice now, what to do next, and her wallet. `hello` is the first time it hops onto her shoulder.
 *  `room` is set inside a building (npcs.ts guideKey). `spot` is where the rabbit is, and `follow` is called once a frame to keep the card there. */
export function GeniePanel({ lang, models, hello, room, here, purse, spot, walker, calm, follow, onTodo, onGift, onClose }: {
  lang: Lang; models: ChatModelChoice[]; hello: boolean; room?: string; here: Nearby; purse: Purse; spot: THREE.Vector3; walker: MutableRefObject<Walker>; calm: boolean; follow: MutableRefObject<BubbleFollow | null>;
  onTodo: (t: Todo) => void; onGift: () => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useBeside(box, follow, spot, walker, calm);
  const t = (ko: string, en: string) => pick(lang, ko, en), tx = (b: Bi) => pick(lang, b.ko, b.en);
  return (
    <div ref={box} className="jt-genie" style={{ visibility: "hidden" }} data-scroll role="dialog" aria-label={t("지니 토끼", "Genie rabbit")} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } e.stopPropagation(); }}>
     <div className="jt-genie-box">
      <button type="button" className="jt-genie-x" aria-label={t("닫기", "Close")} onClick={onClose}>×</button>
      <div className="jt-genie-in">
      <p className="jt-genie-say"><Face h={48} /><span>{hello ? t("뿅! 이제 어깨 위에서 따라다닐게요. 저를 누르면 언제든 도와드려요.", "Poof! I'll ride on your shoulder now. Tap me any time you need a hand.") : t("부르셨어요? 무엇을 도와드릴까요?", "You called? How can I help?")}</span></p>
      <TalkBlock key={room} lang={lang} models={models} room={room} aside={t(`앨리스가 지금 있는 곳: ${here.title.ko}. ${here.lines.map((l) => l.ko).join(" ")}`, `Where Alice is now: ${here.title.en}. ${here.lines.map((l) => l.en).join(" ")}`)} />
      <section className="jt-here" data-here={here.key}>
        <h3>{t("지금 여기", "Where you are")}</h3>
        <p><b>{here.icon} {tx(here.title)}</b></p>
        {here.lines.map((l) => <p key={l.en}>{tx(l)}</p>)}
      </section>
      {here.todo.length > 0 && <section className="jt-todo">
        <h3>{t("다음에 할 만한 일", "What to do next")}</h3>
        <ul>{here.todo.map((d) => <li key={d.id}><button type="button" data-todo={d.id} onClick={() => onTodo(d)}><span aria-hidden>{d.icon}</span>{tx(d.text)}</button></li>)}</ul>
      </section>}
      <section>
        <h3>{t("내 지갑", "My wallet")}</h3>
        <PurseBlock lang={lang} purse={purse} onGift={onGift} />
      </section>
      </div>
     </div>
    </div>
  );
}

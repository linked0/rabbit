"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { pick, type Lang } from "@/lib/i18n";
import { useTownWallet } from "@/lib/town-wallet";
import type { Walker } from "./walk";

// 지니 토끼 (jay, 2026-12-26: "그 레빗이 작은 그 레빗, 지금 원래 지금 떠 있는 그 레빗으로 살짝 변환되고 계속 앨리스의 어깨 위를 따라가도록",
// "알라딘의 지니처럼 … 누르면 갑자기 뿅 하고 나타나는", "내가 얘기하는 레빗은 그 게이트에 있는 레빗"). 분수 앞에서 춤추는 토끼가 뿅 하고
// 사이트에 떠 있는 픽셀 토끼(/jayi/rabbit-*.png)로 바뀌어 앨리스의 오른쪽 어깨에 올라탄다. 어깨의 토끼를 누르면 뿅 하고 머리 옆에 나타나
// 지갑과 JYVE 받기를 보여 주고, 다시 누르거나 × 를 누르면 뿅 하고 어깨로 돌아간다. 함께 다니는지는 이 브라우저에 기억한다.

export const WITH_KEY = "jtown.rabbit.v1";
// 앨리스 기준 자리. 그녀의 방향(heading)으로 돌리면 x 가 음수인 쪽이 그녀의 오른쪽이다 (화면으로 확인함)
// (jay, 2026-12-27: "the rabbit is too big it should be place next to Alice's head with smaller image … a smaller size like alice's head", 같은 날 다시 "I want the rabbit to be smaller")
const SHOULDER = new THREE.Vector3(-0.27, 2.33, 0), FRONT = 0.16; // 어깨에서는 카메라 쪽으로 이만큼(m) 나와서, 앞에서 보든 뒤에서 보든 머리카락에 가리지 않는다
const BESIDE = 0.46, UP = 2.5; // 나타났을 때는 화면에서 본 그녀의 머리 오른쪽에 뜬다(m). 왼쪽에는 지갑 카드가 있어서, 어느 쪽을 보고 서든 가리지 않는다
const ON_HEAD = new THREE.Vector3(0, 2.9, -0.04); // 누군가와 말할 때는 양옆에 물음판과 상대가 있다. 얼굴을 가리지 않게 머리 위에 올라앉는다
const SMALL = 0.28, BIG = 0.37; // 픽셀 토끼의 높이(m). 앨리스의 머리(머리카락까지 약 0.56)보다 작다: 어깨에서는 절반이고, 나타났을 때는 3분의 2쯤이다
const REACH = 0.6; // 누를 수 있는 자리의 한 변(m). 토끼가 작아져도 그대로다

let sheet: THREE.Texture | null = null;
function face() {
  if (!sheet) { sheet = new THREE.TextureLoader().load("/jayi/rabbit-front.png"); sheet.magFilter = THREE.NearestFilter; sheet.minFilter = THREE.NearestFilter; sheet.colorSpace = THREE.SRGBColorSpace; }
  return sheet;
}

/** A puff of white balls that spreads and fades: the "뿅". `at` is world space; a new `id` starts a new puff. */
export function Poof({ at, id }: { at: THREE.Vector3; id: number }) {
  const g = useRef<THREE.Group>(null), t = useRef(1);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }), []);
  const ball = useMemo(() => new THREE.SphereGeometry(0.16, 10, 8), []);
  useEffect(() => { t.current = 0; }, [id]);
  useFrame((_, dt) => {
    if (!g.current) return;
    t.current = Math.min(1, t.current + dt * 2.4);
    const k = t.current, show = k < 1;
    g.current.visible = show && id > 0;
    g.current.position.copy(at);
    g.current.children.forEach((c, i) => { const a = (i / 10) * Math.PI * 2; c.position.set(Math.cos(a) * k * 0.9, Math.sin(a * 2) * 0.2 + k * 0.5, Math.sin(a) * k * 0.9); c.scale.setScalar(0.6 + k * 1.4); });
    mat.opacity = 0.95 * (1 - k);
  });
  return <group ref={g} visible={false}>{Array.from({ length: 10 }, (_, i) => <mesh key={i} geometry={ball} material={mat} />)}</group>;
}

/** The pixel rabbit riding on Alice's right shoulder, or floating beside her head, two thirds as tall as it, while `out`. A click on it toggles `out`. */
export function GenieRabbit({ walker, out, talking, calm, onPick }: { walker: MutableRefObject<Walker>; out: boolean; talking: boolean; calm: boolean; onPick: () => void }) {
  const g = useRef<THREE.Group>(null), near = useRef<THREE.Sprite>(null), k = useRef(0), puff = useRef(new THREE.Vector3()), [poof, setPoof] = useState(0), first = useRef(true);
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: face(), transparent: true, alphaTest: 0.1 }), []);
  const air = useMemo(() => new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false }), []); // 작아서 누르기 어려우니, 눌리는 자리는 그림보다 넓다
  const spot = useMemo(() => new THREE.Vector3(), []), side = useMemo(() => new THREE.Vector3(), []), toward = useMemo(() => new THREE.Vector3(), []), turn = useMemo(() => new THREE.Euler(), []);
  useEffect(() => { if (first.current) { first.current = false; return; } setPoof((n) => n + 1); }, [out]);
  useFrame(({ clock, camera }, raw) => {
    if (!g.current) return;
    const w = walker.current, dt = Math.min(raw, 0.05), m = camera.matrixWorld.elements;
    k.current += ((out ? 1 : 0) - k.current) * Math.min(1, dt * 14); // 뿅: 빠르게 커지고 줄어든다
    const p = k.current, bob = calm ? 0 : Math.sin(clock.elapsedTime * (out ? 2.2 : 6)) * (out ? 0.06 : 0.02);
    turn.set(0, w.heading, 0);
    side.set(m[0], 0, m[2]).normalize().multiplyScalar(BESIDE).setY(UP); // 카메라의 오른쪽
    spot.copy(talking ? ON_HEAD : SHOULDER).applyEuler(turn);
    if (!talking) spot.add(toward.set(m[8], 0, m[10]).normalize().multiplyScalar(FRONT));
    spot.lerp(side, p);
    g.current.position.set(w.x + spot.x, spot.y + bob, w.z + spot.z);
    const h = SMALL + (BIG - SMALL) * p;
    g.current.scale.set(h * 0.8, h, 1);
    near.current?.scale.set(REACH / (h * 0.8), REACH / h, 1);
    puff.current.copy(g.current.position);
  });
  const hit = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 8) return; e.stopPropagation(); onPick(); };
  const point = (on: boolean) => { document.body.style.cursor = on ? "pointer" : ""; };
  return (<>
    <sprite ref={g as unknown as React.Ref<THREE.Sprite>} material={mat}>
      <sprite ref={near} material={air} onClick={hit} onPointerOver={(e) => { e.stopPropagation(); point(true); }} onPointerOut={() => point(false)} />
    </sprite>
    <Poof at={puff.current} id={poof} />
  </>);
}

const WHY: Record<string, [string, string]> = {
  too_soon: ["방금 드렸어요. 5분 뒤에 다시 와 주세요.", "I just gave you some. Come back in five minutes."],
  too_often: ["여기서 한 시간에 받을 수 있는 만큼 다 받았어요. 조금 뒤에 다시 와 주세요.", "That's all for this hour from here. Try again a little later."],
  enough: ["이미 JYVE가 5,000개 넘게 있어요. 그만하면 충분해요!", "You already have over 5,000 JYVE. That's plenty!"],
  no_funder: ["이 서버에는 JYVE를 보낼 계정이 설정돼 있지 않아요.", "This server has no account set up to send JYVE."],
  devnet_off: ["Jayverse devnet이 지금 답하지 않아요.", "The Jayverse devnet isn't answering right now."],
};

/** What the genie says and offers: the wallet this browser uses, its devnet balances, and "give me JYVE". */
export function GeniePanel({ lang, hello, onClose }: { lang: Lang; hello: boolean; onClose: () => void }) {
  const t = (ko: string, en: string) => pick(lang, ko, en);
  const { wallet, money, off, fund } = useTownWallet(true);
  const [busy, setBusy] = useState(false), [said, setSaid] = useState("");
  const ask = async () => {
    setBusy(true); setSaid(t("JYVE를 보내는 중이에요…", "Sending JYVE…"));
    const r = await fund();
    setBusy(false);
    if (r.ok) setSaid(t(`뿅! JYVE ${Number(r.gave).toLocaleString()}개를 보냈어요.${r.gas ? " 가스로 쓸 ETH도 조금 넣었어요." : ""}`, `Poof! I sent you ${Number(r.gave).toLocaleString()} JYVE.${r.gas ? " A little ETH for gas, too." : ""}`));
    else setSaid(WHY[r.why] ? t(...WHY[r.why]) : t("보내지 못했어요. 잠시 뒤에 다시 해 주세요.", "That didn't work. Please try again in a moment."));
  };
  const short = wallet ? `${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)}` : "";
  return (
    <div className="jt-genie" role="dialog" aria-label={t("지니 토끼", "Genie rabbit")} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="jt-genie-x" aria-label={t("닫기", "Close")} onClick={onClose}>×</button>
      <p className="jt-genie-say">🐇 {hello
        ? t("뿅! 이제 어깨 위에서 따라다닐게요. 저를 누르면 언제든 나타나요.", "Poof! I'll ride on your shoulder now. Tap me and I'll appear.")
        : t("부르셨어요? 무엇을 도와드릴까요?", "You called? What can I do for you?")}</p>
      {!wallet ? <p className="jt-genie-fine">{t("지갑을 찾는 중…", "Finding your wallet…")}</p> : (<>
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
      </>)}
    </div>
  );
}

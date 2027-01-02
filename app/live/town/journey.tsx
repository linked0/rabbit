"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { bi } from "@/lib/demo-scenarios";
import { pick, type Lang } from "@/lib/i18n";
import { placeOf, type Place } from "./places";

// A visual example of a filled order starting with JYVE. It has no wallet,
// network requests or trading controls. The map and sky share the endpoints.
const stops = ["wallet", "exchange", "verex", "chains"].map((key) => placeOf(key)!);
const steps = [
  {
    title: bi("Wallet → Exchange", "지갑 → 거래소"),
    text: bi("Alice needs jUSD to buy a Yes share. Her wallet swaps just enough JYVE for the missing jUSD at the exchange.", "앨리스가 ‘예’ 한 주를 사려면 jUSD가 필요해요. 지갑에서 거래소를 통해 부족한 jUSD만큼만 JYVE를 바꿔요."),
  },
  {
    title: bi("Exchange → Verex", "거래소 → 베렉스"),
    text: bi("With jUSD in her wallet, Alice authorizes Verex to spend it and signs a buy order. Look for the hall with the Polymarket sign.", "지갑에 jUSD가 들어오면 앨리스는 베렉스가 이를 쓸 수 있도록 허용하고 매수 주문에 서명해요. 폴리마켓 간판이 걸린 건물이 베렉스예요."),
  },
  {
    title: bi("Verex → Blockchain", "베렉스 → 블록체인"),
    text: bi("Verex matches the order with a seller. On the Jayverse devnet, the trade settles and Alice receives the Yes share.", "베렉스가 매수 주문과 매도 주문을 연결해요. 제이버스 개발망에서 거래가 정산되면 앨리스는 ‘예’ 한 주를 받아요."),
  },
];

export function TradeStory({ lang, step, select }: { lang: Lang; step: number; select: (step: number) => void }) {
  const last = step === steps.length - 1;
  return (
    <section className="jt-story" data-scroll aria-label={pick(lang, "거래 예시", "Example trade")}>
      <div aria-live="polite" aria-atomic="true">
        <small>{pick(lang, "거래 예시", "Example trade")} · {step + 1} / {steps.length}</small>
        <strong>{steps[step].title[lang]}</strong>
        <p>{steps[step].text[lang]}</p>
      </div>
      <button type="button" aria-label={pick(lang, "닫기", "Close")} onClick={() => select(-1)}>×</button>
      <footer>
        <button type="button" onClick={() => select(step - 1)} disabled={!step}>{pick(lang, "이전", "Back")}</button>
        <button type="button" onClick={() => select(last ? -1 : step + 1)}>{last ? pick(lang, "완료", "Done") : pick(lang, "다음 →", "Next →")}</button>
      </footer>
    </section>
  );
}

export function TradeLine({ step }: { step: number }) {
  const [x, z] = stops[step].at, [toX, toZ] = stops[step + 1].at;
  const path = `M ${x} ${z} Q 0 0 ${toX} ${toZ}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={path} stroke="#275769" strokeWidth="1.8" />
      <path d={path} stroke="#ffdc71" strokeWidth=".88" strokeDasharray="1 2" />
      <circle cx={toX} cy={toZ} r="8" stroke="#ffdc71" strokeWidth="1.35" />
    </g>
  );
}

const above = ({ at, size }: Place) => new THREE.Vector3(at[0], size[1] + 1.9, at[1]);
export function TradeArc({ step, still }: { step: number; still: boolean }) {
  const path = useMemo(() => {
    const a = above(stops[step]), b = above(stops[step + 1]);
    return new THREE.QuadraticBezierCurve3(a, new THREE.Vector3(0, 25, 0), b);
  }, [step]);
  const coin = useRef<THREE.Group>(null), start = useRef<number>();
  useFrame(({ clock, camera }) => {
    const token = coin.current;
    if (!token) return;
    start.current ??= clock.elapsedTime;
    const t = still ? 0.5 : ((clock.elapsedTime - start.current) % 4) / 4;
    path.getPointAt(t, token.position);
    token.scale.setScalar(Math.min(1, 12 * t, 12 * (1 - t)));
    token.quaternion.copy(camera.quaternion);
  });
  return (
    <group>
      <mesh><tubeGeometry args={[path, 60, 0.105, 6, false]} /><meshBasicMaterial color="#215a6c" /></mesh>
      <mesh><tubeGeometry args={[path, 60, 0.24, 6, false]} /><meshBasicMaterial color="#ffda65" transparent opacity={0.45} depthWrite={false} /></mesh>
      <group ref={coin}>
        <mesh><circleGeometry args={[0.98, 24]} /><meshBasicMaterial color="#91591c" /></mesh>
        <mesh position-z={0.04}><circleGeometry args={[0.88, 24]} /><meshBasicMaterial color="#ffce47" /></mesh>
        <mesh position-z={0.08} rotation-z={Math.PI / 4}><planeGeometry args={[0.86, 0.86]} /><meshBasicMaterial color="#fff8cb" /></mesh>
      </group>
    </group>
  );
}

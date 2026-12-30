import Link from "next/link";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import ServicePage from "../_sepolia/ServicePage";
import s from "../_sepolia/ui.module.css";

// Rabbit Hole (2026-12-20) — 거리를 Unity 로 다시 만든 것. Game View 의 빌드와 다른 판을 쓴다 (이유는 public/rabbit-hole/index.html).
export const metadata = { title: "Rabbit Hole — Jayverse" };

export default function HolePage() {
  const lang = getLang();
  return (
    <ServicePage
      back={{ href: "/live/town", label: bi("Wonderland", "원더랜드") }}
      title={bi("Rabbit Hole", "Rabbit Hole")}
      sub={bi(
        "The 3D street, rebuilt in Unity. It replays the same saved run of the payment agent. Loading takes a few seconds.",
        "3D 거리를 Unity로 다시 만든 것입니다. 결제 에이전트가 한 번 돈 기록을 똑같이 되돌려 보여 줍니다. 여는 데 몇 초 걸리고, 화면 안의 글자는 영어입니다.",
      )}
    >
      <div className="mv-stage" style={{ marginTop: 16 }}>
        <iframe src="/rabbit-hole/index.html" title="Rabbit Hole (Unity)" className="gv-frame" allow="fullscreen" />
      </div>
      <p className={`sub ${s.narrow}`} style={{ marginTop: 12, fontSize: 13 }}>{pick(lang, "좁은 화면에는 재생 단추가 다 들어가지 않습니다. 휴대폰을 옆으로 돌리면 보입니다.", "The playback buttons don't fit on a narrow screen. Turn your phone sideways to see them.")}</p>
      <p className="sub" style={{ marginTop: 12, fontSize: 13 }}><Link href="/live/street">{pick(lang, "브라우저로 그린 3D 거리 보기", "See the street drawn by the browser")}</Link></p>
    </ServicePage>
  );
}

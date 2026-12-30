import Link from "next/link";
import { getLang } from "@/lib/lang";
import { pick } from "@/lib/i18n";
import { bi } from "@/lib/demo-scenarios";
import ServicePage from "../_sepolia/ServicePage";

// 3D 거리 (2026-12-20) — jayverse-game 을 정적 파일로 만들어 틀에 넣는다. 파일은 scripts/sync-street.sh 가 만든다.
export const metadata = { title: "3D street — Jayverse" };

export default function StreetPage() {
  const lang = getLang();
  return (
    <ServicePage
      back={{ href: "/live/town", label: bi("Wonderland", "원더랜드") }}
      title={bi("3D street", "3D 거리")}
      sub={bi(
        "The boards on this street replay one saved run of the payment agent, step by step. It is a recording, not something happening now. Click the gate at the far end to see how a trade settles.",
        "거리의 게시판이 결제 에이전트가 한 번 돈 기록을 단계마다 되돌려 보여 줍니다. 지금 일어나는 일이 아니라 저장해 둔 기록입니다. 거리 끝의 문을 누르면 거래가 어떻게 정산되는지 볼 수 있습니다.",
      )}
    >
      <div className="mv-stage" style={{ marginTop: 16 }}>
        <iframe src="/street-game/street.html" title={pick(lang, "3D 거리", "3D street")} className="gv-frame" allow="fullscreen" />
      </div>
      <p className="sub" style={{ marginTop: 12, fontSize: 13 }}>
        <Link href="/live/hole">{pick(lang, "Unity로 만든 같은 거리 보기", "See the same street built in Unity")}</Link>
      </p>
    </ServicePage>
  );
}

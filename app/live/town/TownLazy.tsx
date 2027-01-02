"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { pick } from "@/lib/i18n";
import type { PlayerStatus } from "../town-plus/UnityView";
import type { Props } from "./TownScene";

// WebGL 은 브라우저에서만 돈다. children 은 3D 를 그릴 수 없을 때만 보이는 건물 목록이다.
const TownScene = dynamic(() => import("./TownScene"), { ssr: false, loading: () => <div className="jt-stage" aria-hidden /> });

export default function TownLazy({ unity, ...props }: Omit<Props, "engine" | "onPlayer"> & { unity: boolean; children: ReactNode }) {
  const { lang, children } = props;
  const [status, setStatus] = useState<PlayerStatus>("loading");
  return <>
    <h1 className="jt-name">
      {pick(lang, "원더랜드", "Wonderland")}{unity && "+"}
      {unity && status === "unity" && <span className="jt-renderer" data-engine="unity">Unity</span>}
    </h1>
    {unity && status === "failed" ? <>
      <div className="jt-lost" role="alert">
        <p>{pick(lang, "Unity를 시작할 수 없어요. 다시 시도하거나 아래 건물 목록에서 서비스를 열어 주세요.", "Unity couldn't start. Try again or open a service from the list below.")}</p>
        <button className="jt-go" type="button" onClick={() => setStatus("loading")}>{pick(lang, "다시 시도", "Try again")}</button>
      </div>
      {children}
    </> : <TownScene {...props} engine={unity ? status : undefined} onPlayer={setStatus} />}
  </>;
}

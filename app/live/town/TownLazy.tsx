"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { Props } from "./TownScene";

// WebGL 은 브라우저에서만 돈다. 불러오는 동안에는 같은 크기의 빈 자리를 둔다. children 은 3D 를 그릴 수 없을 때만 보이는 건물 목록이다.
const TownScene = dynamic(() => import("./TownScene"), { ssr: false, loading: () => <div className="jt-stage" aria-hidden /> });

export default function TownLazy(props: Props & { children: ReactNode }) {
  return <TownScene {...props} />;
}

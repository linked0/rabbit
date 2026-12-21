"use client";

import dynamic from "next/dynamic";
import type { Lang } from "@/lib/i18n";
import type { Facts } from "./rooms";

// WebGL 은 브라우저에서만 돈다. 불러오는 동안 같은 크기의 빈 자리를 두어 아래 목록이 밀리지 않게 한다.
const TownScene = dynamic(() => import("./TownScene"), { ssr: false, loading: () => <div className="jt-stage" aria-hidden /> });

export default function TownLazy({ lang, facts }: { lang: Lang; facts: Facts }) {
  return <TownScene lang={lang} facts={facts} />;
}

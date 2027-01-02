import { notFound } from "next/navigation";
import { isLocal } from "@/lib/mode";
import TownPage from "../town/TownPage";

// 로컬 서버에서만 연다 (jay, 2027-01-02: "only shown on the local server"). 배포된 사이트에서는 404 이고, Unity 파일(public/wonderland-plus)도 올리지 않는다(.gcloudignore, .dockerignore).
// 빌드할 때가 아니라 요청마다 묻는다: 이미지는 클라우드라는 것을 모른 채 만들어진다.
export const dynamic = "force-dynamic";
export const metadata = { title: "Wonderland+ — Jayverse", description: "Explore Wonderland with the Unity WebGL player. Unity로 만나 보는 원더랜드 광장입니다." };

export default function WonderlandPlus() {
  if (!isLocal()) notFound();
  return <TownPage unity />;
}

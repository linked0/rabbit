import { permanentRedirect } from "next/navigation";

// 체인 페이지는 Jayverse 페이지 안으로 옮겼다 (jay, 2026-12-03: "Chain top menu move to the JAYVERSE section in
// Jayverse page"). 상단 메뉴에서 빠지고 /live 레일의 JAYVERSE 칸에 들어가서, 레일이 함께 뜨도록 라우트도 /live/chains 로.
// 옛 주소(북마크, /devnet → /chains 리다이렉트, 데모 안의 링크)는 여기서 영구 이동시킨다.
export default function ChainsMoved() {
  permanentRedirect("/live/chains");
}

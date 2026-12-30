import { permanentRedirect } from "next/navigation";

// Agent Office 는 아고라가 되었다 (jay, 2026-12-30: "we name the place where advisors is called agora ok?"). 옛 주소(북마크, 지난 링크)는 여기서 영구 이동시킨다.
export default function OfficeMoved() {
  permanentRedirect("/agora");
}

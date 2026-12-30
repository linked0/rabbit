import { permanentRedirect } from "next/navigation";

// 가장 옛 주소. Agent Office 는 2026-12-18 에 /live 아래에서 /office 로 옮겼고, 2026-12-30 에 아고라가 되었다 (app/agora/page.tsx).
export default function OfficeMoved() {
  permanentRedirect("/agora");
}

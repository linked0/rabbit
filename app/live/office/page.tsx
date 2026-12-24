import { permanentRedirect } from "next/navigation";

// Agent Office 는 상단 메뉴로 옮겼다 (jay, 2026-12-18: "move it to top menu"). Jayverse 레일에서 빠지고 Store 처럼 상단바의 탭이
// 되었으므로, 레일과 함께 뜨는 /live 아래가 아니라 /office 에 산다. 옛 주소(북마크, 지난 링크)는 여기서 영구 이동시킨다. 탭은 2026-12-24 에 뺐고 주소는 그대로다.
export default function OfficeMoved() {
  permanentRedirect("/office");
}

// 첫 화면은 원더랜드다 (jay, 2027-01-01: "jaylabs 사이트의 입장시 원더랜드가 처음 나타나도록 해줘. 사용자는 jaylabs.xyz에 오면 원더랜드가 뜨고, 상단에서 홈으로 이동할 수 있는건데", "사이트를 재미없는 텍스트
// 기반이 아니라 게임으로 표현하라는거지"). 주소는 "/" 그대로이고 내용은 LANDING 의 것이다 (next.config.js 의 rewrites). jay 를 소개하는 홈은 HOME 에 있고, 상단바 맨 왼쪽의 홈이 그리로 간다.
/** The page that the site's first address shows, and where the page about Jay is. */
export const LANDING = "/live/town", HOME = "/home";
export const WONDERLAND_PLUS = "/live/town-plus";
export const isTown = (page: string) => page === LANDING || page === WONDERLAND_PLUS;
/** The page behind an address: at "/" it is Wonderland, so the menu, the left panel and the floating rabbit treat it as Wonderland. */
export const pageAt = (path: string) => (path === "/" ? LANDING : path);

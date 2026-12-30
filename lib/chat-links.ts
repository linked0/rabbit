import { bi } from "./demo-scenarios";
import { PROFILE } from "./home-content";

// 채팅의 답에 나오는 주소들. 답을 보여 주는 네 곳(제이스퀘어의 대화, 토끼의 카드, 홈의 Jay Chat, 떠 있는 토끼)이 app/ChatText.tsx 로 함께 쓴다.
//
// ① Jay 에게 연락하는 길 (jay, 2026-12-28: "여기에 정확한 정보"). 모델은 주소 대신 "웹사이트에 있다"고 답했고, 한 번은 없는 메일 주소를 지어냈다. 그래서
//    연락을 묻는 말의 답은 모델이 쓰지 않고, 홈의 연락 줄과 같은 값(lib/home-content.ts)으로 여기서 만든다.
// ② 이 사이트의 페이지 (jay, 2026-12-28: "이런 문구에 링크를 걸어주면 좋을 듯"). 모델이 없는 주소를 적을 수 있으므로 여기 적힌 것만 링크가 된다.

const link = (label: string) => PROFILE.links.find((l) => l.label === label)!;
const plain = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
/** The ways to reach Jay: what it is called, the address as shown, and where it goes. */
export const REACH = [
  { name: bi("Email", "이메일"), text: PROFILE.email, href: `mailto:${PROFILE.email}` },
  { name: bi("Telegram", "텔레그램"), text: link("Telegram").handle, href: link("Telegram").url },
  { name: bi("LinkedIn", "링크드인"), text: plain(link("LinkedIn").url), href: link("LinkedIn").url },
  { name: bi("GitHub", "GitHub"), text: plain(link("GitHub").url), href: link("GitHub").url },
];
const lines = (lang: "ko" | "en") => REACH.map((r) => `**${r.name[lang]}** ${r.text}`).join("\n");
export const REACH_ME = bi(`You can reach me at any of these.\n${lines("en")}`, `이 중에서 편한 곳으로 연락 주세요.\n${lines("ko")}`);
/** Who Jay is: the career in two sentences, then the ways to reach him (jay, 2026-12-30). Written here because a model said it differently each time and
 *  sent visitors to look around the site instead. The facts are the ones in content/profile/resume-career.md. */
export const WHO_I_AM = bi(
  `Hi, I'm Hyunjae Lee, a developer who builds smart contracts and blockchain infrastructure.\nI've been a developer since 1997, and since 2019 I've built a blockchain mainnet, a DAO service, an NFT marketplace, and a prediction market. Most recently I was Blockchain Lead at Sapiens AI, and since September 2026 I've been building Jayverse.\n\nIf you have any questions, contact me below.\n${lines("en")}`,
  `안녕하세요, 스마트 컨트랙트와 블록체인 인프라를 만드는 개발자 이현재예요.\n1997년부터 개발자로 일했고, 2019년부터는 블록체인 메인넷, DAO 서비스, NFT 마켓플레이스, 예측 시장을 만들었어요. 가장 최근에는 사피엔스 AI에서 블록체인 리드로 일했고, 2026년 9월부터는 제이버스를 만들고 있어요.\n\n궁금한 게 있으면 아래로 연락 주세요.\n${lines("ko")}`);
/** A question about who he is and nothing more. "Who are your users?" is another question. */
export const ASKS_WHO = /^\s*((당신은?|너는?|넌|제이는?|jay는?)\s*)?누구(세요|인가요|신가요|예요|에요|야|죠)?[\s.?!]*$|자기\s*소개|^\s*who\s+(are\s+you|is\s+jay)[\s.?!]*$|\b(introduce|tell me about)\s+yourself\b/i;
/** A question about how to reach Jay, in the visitor's own words. A model once answered one with an address that doesn't exist, so these get REACH_ME too.
 *  Asking what was built with email, or what is on GitHub, is another question, and the model answers it. */
export const ASKS_REACH = /연락(?!\S*\s*(앱|프로그램))|(메일|텔레그램|링크드인|깃허브|깃헙|github|linkedin|telegram)\s*(은|는|이|을|를|도)?\s*(주소|계정|아이디|링크|알려|뭐|있어|있나|있으)|메일\s*(보내|드리|주고)|\b(contact|reach|email|e-mail|message|dm)\s+(you|jay|him)\b|\bin touch\b|\byour\s+(contact|e-?mail|telegram|linkedin|github)\b|\b(e-?mail|telegram|linkedin|contact)\s+(address|account|handle|details|info)/i;

/** The site's public pages that an answer may name. scripts/town-npcs.test.mts checks that each one exists and that no doc is missing. */
export const PAGES = [
  "/home", "/store", "/jbroker", "/jcustody", "/jyse", "/office", "/xyz",
  ...["stack", "stack?s=jayverse", "universe", "town", "hole", "street", "metaverse", "shan-shui", "wallet", "bridge", "chains", "chains/devnet", "defi", "hooks", "combo", "weekend", "exchange", "exchange/simulation",
    "jkrw", "jkrw/reserve", "jbacked", "jlex", "trader", "agent", "office", "auditor", "memory-poison", "7702", "aa", "ap2", "toss", "protocols/payments", "protocols/tokenization", "verex", "verex/portfolio", "verex/docs",
    ...["chain", "how-to", "hybrid-amm-clob", "resolution-uma", "name", "overview", "settlement"].map((d) => `verex/docs/${d}`),
    "docs", ...["parts", "real-and-fake", "scenarios", "cre", "harness-loop"].map((d) => `docs/${d}`)].map((p) => `/live/${p}`),
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const MINE = `(?:https?:\\/\\/)?(?:www\\.)?(?:${REACH.flatMap((r) => [r.text, plain(r.href)]).map(esc).join("|")})\\/?(?![\\w/-])`;
const HERE = "(?<![\\w./:-])(?:(?:https?:\\/\\/)?(?:www\\.)?jaylabs\\.xyz)?\\/[a-z][\\w/-]*(?:\\?s=\\w+)?";
const FIND = new RegExp(`(${MINE}|${HERE})`, "g");
const goes = (s: string) => REACH.find((r) => [r.text, plain(r.href)].includes(plain(s)))?.href ?? PAGES.find((p) => p === plain(s).replace(/^jaylabs\.xyz/, ""));
/** `text` cut into pieces, with where each address goes. One that isn't Jay's own or a page of this site stays plain text. */
export const addresses = (text: string): { text: string; href?: string }[] => text.split(FIND).filter(Boolean).map((s) => ({ text: s, href: goes(s) }));

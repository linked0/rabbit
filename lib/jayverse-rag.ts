import { STOPWORDS, tokenize } from "./about-me";
import { DOCS, KIND, SCENARIO_GROUPS, STATUS, docHref, docText } from "./jayverse-docs";
import { pick, type Lang } from "./i18n";
import { NODES } from "@/app/live/stack/jayverse";

// 채팅이 Jayverse 를 아는 길 (2026-12-20, jay: "make it the source of RAG of jayi"). 글감은 셋이고 모두 화면에 보이는 것과 같다:
// 문서(content/docs), 지도의 칸(jayverse.ts), 시나리오. Rabbit 이 찾아서 시스템 메시지에 붙이므로 jayi 와 Claude 가 똑같이 안다.
// 이력서 검색(lib/about-me.ts)은 그대로 두고 그 옆에 하나를 더한 것이다 — 이력에 대한 답은 바뀌지 않는다.
//
// 찾는 법은 낱말 겹침이지만 드문 낱말일수록 무겁게 친다(IDF). "jayverse" 는 모든 조각에 있어 거의 0점이고 "relay" 는 크다.
// 질문이 한국어면 한국어 조각만, 아니면 영어 조각만 본다.

type Chunk = { source: string; title: string; text: string; weight: number };
type Indexed = Chunk & { counts: Map<string, number>; inTitle: Set<string>; words: string[] };
type Corpus = { chunks: Indexed[]; idf: (t: string) => number; known: (t: string) => boolean; rare: number };

const CHUNK_CHARS = 1500;
const TOTAL_CHARS = 5000; // 조각을 모두 합친 길이. jayi 는 긴 글을 읽는 만큼 첫 글자가 늦고, Claude 는 그만큼 값이 든다
const MAX_CHUNKS = 6; // 짧은 조각이 많아 개수보다 길이(TOTAL_CHARS)가 먼저 막는다
// 점수가 아니라 **덮인 몫**으로 문을 연다: 질문의 뜻 있는 낱말(무게는 IDF, 글감에 없는 낱말은 가장 무겁게) 가운데 첫째 조각에 있는 몫.
// "광합성은 어떻게 일어나?" 는 "일어나" 가 우연히 걸려도 "광합성" 이 덮이지 않아 닫힌다. 값은 scripts/jayverse-docs.test.mts 의 질문들로 정했다.
const MIN_COVER = 0.6;
const MIN_SCORE = 2;

// 질문에서 뜻을 나르지 않는 말. STOPWORDS(이력 검색)에 없는 것만.
const MORE_STOPWORDS = new Set([
  "can", "could", "would", "should", "will", "if", "just", "im", "m", "s", "t", "re", "there", "them", "they", "its", "as", "at", "by", "from", "has", "have", "had",
  "we", "us", "our", "much", "many", "more", "most", "some", "any", "when", "where", "which", "here", "please", "give", "explain", "not", "project", "projects", "site", "work", "works", "working", "style", "like", "these", "days", "now", "no", "so", "up", "out", "than", "then",
  "뭐", "뭘", "뭐예요", "뭔가요", "뭐야", "무엇", "무엇인가요", "할", "수", "있나요", "있어요", "있는", "있다", "하나요", "해요", "하는", "주나요", "인가요", "예요", "건가요", "되나요", "돼요",
  "어떻게", "어떤", "무슨", "지금", "지금은", "요즘", "요즘은", "가장", "프로젝트", "작업", "사이트", "적이", "하나", "했나요", "좋아요",
  "알려주세요", "알려줘", "설명해줘", "설명해주세요", "보여", "부분", "부분은", "부분이", "어디", "어디서", "언제", "누가", "누구", "그럼", "정말", "좀", "것", "거", "때",
]);

// 한쪽 말로 물어도 글의 말에 닿게 한다.
const SAME: Record<string, string[]> = {
  fake: ["made"], imaginary: ["made"], genuine: ["real"], begin: ["start"], curious: ["start"], purpose: ["why", "reason"], reason: ["why"], chain: ["blockchain"], blockchain: ["chain"],
  limit: ["cap"], overspend: ["limit"], risk: ["danger"], halfway: ["stops", "stop"], broken: ["stop"],
  가짜: ["지어낸"], 만들었나요: ["만들었나", "만든"], 궁금: ["궁금해서"], 시작: ["둘러보기", "여기부터"], 이유: ["만들었나"], 블록체인: ["체인"], 원화: ["원화"],
};
const ALIAS: Record<string, string> = { jverse: "jayverse", 제이버스: "jayverse", 베렉스: "verex" };
// 이 이름이 나오면 Jayverse 이야기다 — 덮인 몫을 묻지 않는다.
const NAMES =
  /jay\s?verse|jverse|제이버스|verex|베렉스|jyve|jusd|jkrw|jyse|jayi|j?w?eeth|hook\s?trap|combo\s?vault|weekend\s?price|bridge\s?(&|and)\s?swap|x402|rabbit\s?hole|agent\s?(office|team)|wonder\s?land|원더\s?랜드|\bagora\b|아고라|golden carrot|황금 당근|chainlink|체인링크|\bcre\b|(harness|loop) engineering|하네스|루프 엔지니어링/i;

const undouble = (t: string) => (/([b-df-hj-np-tv-z])\1$/.test(t) ? t.slice(0, -1) : t); // planned → plann → plan
const bare = (t: string) => (/^[가-힣]{3,}$/.test(t) ? t.replace(/(입니다|인가요|이에요|예요|인)$/, "") : t); // 가짜인 · 가짜입니다 → 가짜
const words = (s: string) => tokenize(s).flatMap((t) => [...new Set([t, undouble(t), bare(t)])].filter((w) => w.length > 1 || w === t));
export const isKorean = (s: string) => /[가-힣]/.test(s);

/** 표를 "jKRW 데모 — 진짜: …. 가짜: …" 같은 줄로 편다. 모델이 어느 칸인지 헷갈리지 않게. */
function tableLines(md: string): string {
  let head: string[] | null = null;
  return md.split("\n").map((line) => {
    if (!line.startsWith("|")) { head = null; return line; }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.every((c) => /^-+$/.test(c))) return "";
    if (!head) { head = cells; return ""; }
    const h = head;
    return `${cells[0]} — ${cells.slice(1).map((c, i) => `${h[i + 1]}: ${c}`).join(". ")}`;
  }).join("\n");
}

function chunksOf(lang: Lang): Chunk[] {
  const out: Chunk[] = [];
  const t = (x: { ko: string; en: string }) => pick(lang, x.ko, x.en);
  for (const d of DOCS) {
    if (d.slug === "scenarios") continue; // 이 쪽의 몸통은 아래의 시나리오 조각들이다
    for (const part of docText(d.slug, lang).split(/\n(?=###? )/)) {
      const heading = part.match(/^###? (.+)$/m)?.[1]?.trim();
      const body = tableLines(part.replace(/^###? .+$/m, "").replace(/\*\*/g, "")).replace(/\n{2,}/g, "\n").trim();
      if (!body) continue; // 제목만 있는 묶음("## 서비스")
      out.push({ source: docHref(d.slug), title: (heading ?? t(d.title)).replace(/ \((Status|상태): .+\)$/, ""), text: `${heading ?? t(d.title)}: ${body}`.slice(0, 2000), weight: 1.35 });
    }
  }
  for (const n of NODES) {
    const bits = [
      `${t(n.title)} (${pick(lang, "지도의 칸, 상태", "a box on the map, status")}: ${t(STATUS[n.status])}). ${t(n.role)}`,
      n.note && t(n.note),
      `${pick(lang, "도는 곳", "Runs on")}: ${t(n.runs)}`,
      n.parts && `${pick(lang, "구성", "Made of")}: ${n.parts.map(t).join("; ")}`,
      n.url && `${pick(lang, "주소", "Address")}: ${n.url}`,
    ];
    out.push({ source: "/live/stack?s=jayverse", title: t(n.title), text: bits.filter(Boolean).join(" ").slice(0, CHUNK_CHARS), weight: 1 });
  }
  for (const g of SCENARIO_GROUPS) {
    const kind = g.kind === "demo"
      ? pick(lang, "로컬 데모의 시나리오: 개발자 컴퓨터의 시험 체인에서 실제로 돈다", "local demo scenario: it really runs, on a test chain on the developer's computer")
      : pick(lang, "설계 시나리오: 다 만들어졌을 때의 이야기이고 아직 없는 부분이 있다", "design scenario: how it would work when finished; some parts are not built");
    if (g.intro) out.push({ source: docHref("scenarios"), title: g.label, text: `${g.label} (${kind}). ${t(g.intro)}`, weight: 1.35 });
    for (const s of g.scenarios) {
      const steps = s.steps.map((x, i) => `${i + 1}. ${x.actor ? `${t(x.actor)}: ` : ""}${x.title ? `${t(x.title)}. ` : ""}${t(x.what)}`).join(" ");
      out.push({ source: docHref("scenarios"), title: `${g.label} ${t(s.title)}`, text: `${g.label} · ${t(s.title)} (${kind}). ${t(s.summary)} ${steps}`.slice(0, CHUNK_CHARS), weight: 0.9 });
    }
  }
  return out;
}

function build(lang: Lang): Corpus {
  const chunks = chunksOf(lang).map((c) => {
    const ws = words(c.text);
    const counts = new Map<string, number>();
    for (const w of ws) counts.set(w, (counts.get(w) ?? 0) + 1);
    return { ...c, counts, inTitle: new Set(words(c.title)), words: [...counts.keys()] };
  });
  const df = new Map<string, number>();
  for (const c of chunks) for (const w of c.counts.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  const rare = Math.log(1 + chunks.length);
  return { chunks, rare, known: (t) => df.has(t), idf: (t) => Math.log(1 + chunks.length / (df.get(t) ?? chunks.length)) };
}

const CORPUS: Partial<Record<Lang, Corpus>> = {};
function corpus(lang: Lang): Corpus {
  // 개발 서버에서는 글을 고치면 바로 보이게 매번 다시 읽는다 (수십 ms)
  if (process.env.NODE_ENV !== "production") return build(lang);
  return (CORPUS[lang] ??= build(lang));
}

/** 질문의 낱말마다 한 묶음: 쓴 그대로, 조사를 뗀 꼴, 같은 뜻의 말. 묶음 하나는 한 번만 센다. */
function terms(q: string): string[][] {
  const skip = (w: string) => STOPWORDS.has(w) || MORE_STOPWORDS.has(w);
  const groups = (q.toLowerCase().match(/[a-z0-9]+|[가-힣]+/g) ?? []).map((raw) => {
    const own = words(raw).map((w) => ALIAS[w] ?? w);
    return own.some(skip) ? [] : [...new Set([...own, ...own.flatMap((w) => SAME[w] ?? [])])];
  });
  return [...new Map(groups.filter((g) => g.length).map((g) => [g[g.length - 1], g])).values()];
}

export type Hit = { source: string; title: string; text: string; score: number; cover: number };

export function searchJayverse(question: string): Hit[] {
  const { chunks, idf, known, rare } = corpus(isKorean(question) ? "ko" : "en");
  const asked = terms(question);
  const weight = asked.map((g) => Math.max(...g.map((w) => (known(w) ? idf(w) : 0))) || rare);
  const all = weight.reduce((a, b) => a + b, 0);
  return chunks
    .map((c) => {
      let score = 0;
      let covered = 0;
      for (const [k, group] of asked.entries()) {
        let best = 0;
        for (const w of group) {
          const n = c.counts.get(w) ?? 0;
          if (n > 0) best = Math.max(best, idf(w) * (1 + 0.15 * Math.min(n - 1, 4)) * (c.inTitle.has(w) ? 1.8 : 1));
          else if (w.length >= 2 && isKorean(w)) {
            // 한국어는 붙여 쓴다: 글의 "스마트지갑을" 은 "스마트지갑" 으로, 물은 "가짜인" 은 글의 "가짜" 로 닿는다
            const near = c.words.find((x) => isKorean(x) && x.length >= 2 && (x.startsWith(w) || (w.startsWith(x) && w.length - x.length <= 3)));
            if (near) best = Math.max(best, 0.8 * idf(near) * (c.inTitle.has(near) ? 1.8 : 1));
          }
        }
        score += best;
        if (best > 0) covered += weight[k];
      }
      return { source: c.source, title: c.title, text: c.text, score: score * c.weight, cover: all ? covered / all : 0 };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);
}

const POINTS_BACK = /그건|그게|그거|그것|이건|이게|이거|이것|거기|\b(it|its|that|this|they|them|there)\b/i;

/** Jayverse 이야기인가: 이름이 나오거나, 질문의 뜻이 한 조각에 거의 다 담겨 있거나. */
const onTopic = (q: string, hits: Hit[]) => NAMES.test(q) || hits.some((h) => h.score >= MIN_SCORE && h.cover >= MIN_COVER);

/**
 * 질문에 맞는 Jayverse 글. Jayverse 이야기가 아니면 null — 일상 질문("프랑스 혁명은 언제?")에는 아무것도 붙지 않는다.
 * previous: 바로 앞의 질문. "그건 진짜예요?" 처럼 이름이 빠진 질문은 앞 질문과 합쳐서 찾는다.
 * topic: 무엇을 두고 묻는지 이미 아는 자리(원더랜드의 토끼 가이드)에서 넘기는 말. 그 이야기의 글이 언제나 붙는다.
 */
export function jayverseContext(question: string, previous?: string, topic?: string): string | null {
  const lang: Lang = isKorean(question) ? "ko" : "en";
  const { chunks, known } = corpus(lang);
  let hits = searchJayverse(question);
  let found = onTopic(question, hits);
  if (topic) {
    hits = searchJayverse(`${question} ${topic}`);
    found = true;
  } else if (!NAMES.test(question) && previous && onTopic(previous, searchJayverse(previous))) {
    // 가리키는 말이 있거나("그건", "it") 모두 아는 낱말이면 이어지는 질문이다. 글감에 없는 낱말이 나오면 화제를 바꾼 것이다
    if (POINTS_BACK.test(question) || terms(question).every((g) => g.some(known))) {
      hits = searchJayverse(`${question} ${previous}`);
      found = true;
    }
  }
  if (!found) return null;

  // 첫 문단(Jayverse 가 무엇이고 돈은 시험용이라는 말)은 언제나 함께 간다
  const intro = chunks[0].text;
  const picked = [{ source: chunks[0].source, text: intro }];
  let total = intro.length;
  for (const h of hits) {
    if (picked.length > MAX_CHUNKS) break;
    if (h.text === intro || h.score < MIN_SCORE || total + h.text.length > TOTAL_CHARS) continue;
    picked.push(h);
    total += h.text.length;
  }
  return picked.map((h) => `- [${h.source}] ${h.text}`).join("\n");
}

// 로컬 데모 다섯 개의 e2e 스크립트가 함께 쓰는 실행기 (2026-12-19). 페이지의 라우트로 시나리오를 돌린다.
// 주소는 DEMO_BASE (기본 http://localhost:3100), 이 컴퓨터만. 서버를 띄우거나 멈추지 않는다.
import type { ScenarioResult } from "../lib/demo-scenarios";

const BASE = process.env.DEMO_BASE ?? "http://localhost:3100";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(BASE).hostname)) throw new Error("guard: DEMO_BASE must be this computer");

let checks = 0;
let failures = 0;
export function check(ok: boolean, label: string, detail: unknown = "") {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail === "" ? "" : ` — ${detail}`}`);
}
export async function call<T = any>(path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; json: T }> {
  const r = await fetch(BASE + path, body === undefined ? { headers } : { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  return { status: r.status, json: (await r.json().catch(() => ({}))) as T };
}
/// 시나리오 하나를 라우트로 돌리고, 라우트가 말한 검사를 하나씩 찍는다. 스크립트는 그 뒤에 체인을 직접 읽어 한 번 더 확인한다.
export async function runScenario(api: string, id: string): Promise<ScenarioResult | null> {
  const { status, json } = await call<ScenarioResult & { error?: string }>(`${api}/scenario`, { id });
  if (status !== 200 || !Array.isArray(json.checks)) { check(false, `${id}. the route answers`, `${status} ${json.error ?? ""}`); return null; }
  check(json.checks.length > 0, `${id}. the route reports checks`, json.checks.length);
  for (const c of json.checks) check(c.ok, `${id}. ${c.label.en}`, typeof c.detail === "object" ? c.detail.en : c.detail ?? "");
  return json;
}
export function finish(): never {
  console.log(`\n${checks - failures}/${checks} checks passed`);
  process.exit(failures ? 1 : 0);
}

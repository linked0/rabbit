// Tests for the site's first page (lib/landing.ts): "/" shows Wonderland, and the page about Jay is under Home.
// jay, 2027-01-01: "사용자는 jaylabs.xyz에 오면 원더랜드가 뜨고, 상단에서 홈으로 이동할 수 있는건데"
//   npx tsx --test scripts/landing.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { HOME, LANDING, WONDERLAND_PLUS, isTown, pageAt } from "../lib/landing.ts";

const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the first address shows Wonderland without changing the address, and both pages exist", async () => {
  const { rewrites, redirects } = createRequire(import.meta.url)("../next.config.js"), first = (await rewrites()).beforeFiles; assert.deepEqual(first, [{ source: "/", destination: LANDING }]);
  assert.ok(!(await redirects()).some((r: { source: string }) => r.source === "/"), "no redirect: the address stays clean"); for (const p of [LANDING, HOME]) assert.ok(existsSync(new URL(`../app${p}/page.tsx`, import.meta.url)), p); assert.ok(!existsSync(new URL("../app/page.tsx", import.meta.url)), "nothing else claims /");
});

test("at / the menu, the left panel and the floating rabbit behave as they do in Wonderland, and Home leads to the page about Jay", () => {
  assert.equal(pageAt("/"), LANDING); for (const p of [LANDING, HOME, "/live/verex", "/know.html"]) assert.equal(pageAt(p), p);
  for (const f of ["app/NavLinks.tsx", "app/live/LiveShell.tsx", "app/JayiFloat.tsx"]) assert.match(src(f), /pageAt\(/, f); assert.match(src("app/Nav.tsx"), /\bHOME\b/); assert.doesNotMatch(src("app/Nav.tsx"), /href="\/"/, "no link in the menu leads to the game by the name of Home");
});

// jay, 2027-01-01: "원더랜드 탭을 제이버스 앞으로"
test("Wonderland and Wonderland+ have separate tabs together before Jayverse", () => {
  const tabs = [...src("app/Nav.tsx").matchAll(/^  (?:\{ href: "[^"]+",(?: match: "[^"]+",)? ko: "([^"]+)"|site\("\w+", "([^"]+)")/gm)].map((m) => m[1] ?? m[2]); assert.ok(tabs.length > 10, tabs.join()); assert.equal(tabs.filter((t) => t === "원더랜드").length, 1);
  const index = tabs.indexOf("원더랜드");
  assert.deepEqual(tabs.slice(index, index + 3), ["원더랜드", "원더랜드+", "제이버스"]);
  assert.ok(existsSync(new URL(`../app${WONDERLAND_PLUS}/page.tsx`, import.meta.url)));
  for (const p of ["/", LANDING, WONDERLAND_PLUS]) assert.ok(isTown(pageAt(p)));
  for (const p of [HOME, "/live", "/live/town-extra"]) assert.ok(!isTown(pageAt(p)));
  assert.ok(tabs.includes("NFT 시장") && !tabs.includes("스토어"), "the shop is called what it sells");
});

// jay, 2027-01-02: "add Wonderland+ using Unity as a game engine, which is only shown on the local server"
test("Wonderland+ is only on the local server: no tab, no page and no Unity files in the cloud", async () => {
  const line = src("app/Nav.tsx").split("\n").find((l) => l.includes(`href: "${WONDERLAND_PLUS}"`))!; assert.match(line, /localOnly: true/);
  assert.match(src("app/Nav.tsx"), /if \(item\.localOnly && !isLocal\(\)\) return false;/, "the menu asks where it runs, for the owner too");
  const page = src(`app${WONDERLAND_PLUS}/page.tsx`); assert.match(page, /if \(!isLocal\(\)\) notFound\(\);/); assert.match(page, /dynamic = "force-dynamic"/, "asked at each request, not once during the build");
  for (const f of [".gcloudignore", ".dockerignore"]) assert.ok(src(f).split("\n").some((l) => /^public\/wonderland-plus\/?$/.test(l)), f);
  const { isLocal } = await import("../lib/mode.ts"), was = { ...process.env };
  try {
    delete process.env.K_SERVICE; delete process.env.APP_MODE; assert.ok(isLocal(), "jay's Mac");
    process.env.APP_MODE = "cloud"; assert.ok(!isLocal()); process.env.APP_MODE = "local"; process.env.K_SERVICE = "rabbit"; assert.ok(!isLocal(), "Cloud Run, whatever the setting says");
  } finally { for (const k of ["K_SERVICE", "APP_MODE"]) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k]; }
});

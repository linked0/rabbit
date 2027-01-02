// Check the actual deployment files as well as the scene packets in town-export.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { FILES } from "../app/live/town-plus/player.ts";
import { LANDING, WONDERLAND_PLUS } from "../lib/landing.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const asset = (url: string) => read("public" + url);

test("the two tabs select their own fixed renderer and share the same game", () => {
  assert.match(read(`app${LANDING}/page.tsx`).toString(), /<TownPage \/>/);
  assert.match(read(`app${WONDERLAND_PLUS}/page.tsx`).toString(), /<TownPage unity \/>/);
  assert.match(read("middleware.ts").toString(), /wonderland-plus\/Build\//);
  assert.doesNotMatch(read("app/live/town-plus/UnityView.tsx").toString(), /gl\.render\(/);
});

test("a clean checkout includes the Unity player, bridge and WebGL content callback", () => {
  assert.match(asset(FILES.loader).toString(), /function createUnityInstance\(/);
  const framework = gunzipSync(asset(FILES.frameworkUrl)).toString();
  for (const name of ["wonderlandPlus", "packets", "ready", "fail"]) assert.ok(framework.includes(name), name);
  const data = gunzipSync(asset(FILES.dataUrl));
  assert.equal(data.subarray(0, 15).toString(), "UnityWebData1.0");
  assert.ok(data.includes("ContentLoadingSystem"));
  const wasm = gunzipSync(asset(FILES.codeUrl));
  assert.deepEqual([...wasm.subarray(0, 8)], [0, 97, 115, 109, 1, 0, 0, 0]);
  assert.ok(WebAssembly.validate(wasm));
});

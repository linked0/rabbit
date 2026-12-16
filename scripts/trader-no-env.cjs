// Preload for the Trading Agent's test scripts: no .env file is opened, whoever asks.
//
// Prisma loads .env by itself, both its CLI and its client, as soon as it is imported. A test that imports a rabbit
// module with a database in it would pull jay's real values into the test process (found twice on 2026-12-15).
//   NODE_OPTIONS="--require ./scripts/trader-no-env.cjs" …
const fs = require("node:fs");
const path = require("node:path");
const { syncBuiltinESMExports } = require("node:module");

const isEnv = (p) => (typeof p === "string" || p instanceof URL) && /^\.env(\.|$)/.test(path.basename(String(p)));
const missing = (p) => Object.assign(new Error(`ENOENT: this test does not read ${p}`), { code: "ENOENT" });

const { existsSync } = fs;
fs.existsSync = (p) => !isEnv(p) && existsSync(p);
for (const name of ["readFileSync", "openSync", "createReadStream"]) {
  const real = fs[name];
  fs[name] = (p, ...rest) => {
    if (isEnv(p)) throw missing(p);
    return real(p, ...rest);
  };
}
for (const name of ["readFile", "open"]) {
  const real = fs[name];
  fs[name] = (p, ...rest) => (isEnv(p) ? rest.at(-1)(missing(p)) : real(p, ...rest));
  const promised = fs.promises[name];
  fs.promises[name] = async (p, ...rest) => {
    if (isEnv(p)) throw missing(p);
    return promised(p, ...rest);
  };
}
syncBuiltinESMExports();
globalThis.__noEnv = true;

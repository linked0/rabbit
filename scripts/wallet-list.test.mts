// Tests for lib/wallet-list.ts, the wallets the wallet page shows (2026-12-24).
//   npx tsx --test scripts/wallet-list.test.mts
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN, walletList } from "../lib/wallet-list.ts";

const provider = { request: async () => null };
const found = (rdns: string, name: string, id = rdns) => ({ id, name, rdns, icon: "data:image/svg+xml;base64,AA==", provider });

test("with no wallet in the browser, every known wallet is listed and none can be connected", () => {
  const l = walletList([]);
  assert.deepEqual(l.map((w) => w.name), KNOWN.map((k) => k.name));
  assert.ok(l.every((w) => !w.here && (w.install || w.soon)));
  for (const name of ["MetaMask", "Coinbase Wallet", "Jayverse Wallet"]) assert.ok(l.some((w) => w.name === name), name);
});

test("wallets in the browser come first, in the list's order, and are not listed again as missing", () => {
  const l = walletList([found("xyz.jaylabs.jayverse.testwallet", "Jayverse Test Wallet"), found("io.metamask", "MetaMask")]);
  assert.deepEqual(l.slice(0, 2).map((w) => [w.name, !!w.here]), [["MetaMask", true], ["Jayverse Wallet", true]]);
  assert.equal(l.length, KNOWN.length);
  assert.equal(new Set(l.map((w) => w.name)).size, l.length);
});

test("a wallet the list doesn't know still shows, under its own name, after the known ones that are here", () => {
  const l = walletList([found("com.example.other", "Other Wallet"), found("io.rabby", "Rabby Wallet")]);
  assert.deepEqual(l.slice(0, 2).map((w) => w.name), ["Rabby Wallet", "Other Wallet"]);
  assert.equal(l.length, KNOWN.length + 1);
});

test("a browser with only window.ethereum, which has no name, still gets a row", () => {
  const [first] = walletList([{ id: "injected", name: "", provider }]);
  assert.equal(first.name, ""); // the page calls it "Browser wallet"
  assert.ok(first.here);
});

test("every install link is https, and only the wallet with none says why", () => {
  for (const k of KNOWN) assert.ok(k.install ? k.install.startsWith("https://") && !k.soon : k.soon, k.name);
  assert.equal(new Set(KNOWN.map((k) => k.rdns)).size, KNOWN.length);
});

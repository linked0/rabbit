// Verex 에서 복사해 온 서명 코드(vendor/verex-sdk, vendor/verex-wallet)가 Verex 의 것과 같은지 확인한다 (2026-12-20).
// 실행: npx tsx --test scripts/verex-wallet.test.mts
//
// 아래 주문과 두 서명은 verex `packages/wallet/test/golden-order.json` 과 같은 값이다. 거기서는 코드를 패키지로 옮기기
// **전**의 웹사이트 코드로 기록했다. 여기서 다른 서명이 나오면 사본이 다른 메시지에 서명하고 있다는 뜻이다.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createWalletClient, http, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { signCancelOrder } from "@verex/sdk";
import { buildLimitOrder, signLimitOrder, type ReadySigner } from "@verex/wallet/wallet-signing";

const ROOT = path.resolve(import.meta.dirname, "..");

// 이 테스트를 위해 지어낸 키다. 아무 체인에서도 쓰지 않는다.
const account = privateKeyToAccount(`0x${"11".repeat(32)}`);
const domain = { chainId: 31337, verifyingContract: "0x5FbDB2315678afecb367f032d93F642f64180aa3" as Address };
const ORDER = "0x475b7dfa8402f77138a8dc3eb5c42467bed505e5d6bc882c15626b5f4b840804206fc71fd8d1768baefc2a46b1a7f497da454cc593ee2ec9eaca1d868d70fab31c";
const CANCEL = "0x102b9cb40bc85727c57a47466a09c3182dff612d41baa0501f533c99ccaa52973b7a430607e0885aaa8f852c52316815e0099815ba0a59758195959340f79bf71b";

// 로컬 계정은 이 프로세스 안에서 서명한다. 닫힌 포트를 주어 아무것도 내보내지 않는다는 것도 함께 확인한다.
const walletClient = createWalletClient({ account, transport: http("http://127.0.0.1:9") });

test("the copied package signs the fixed order exactly as Verex does", async () => {
  const built = buildLimitOrder({
    tokenId: "123456789012345678901234567890", side: "BUY", amount: 12.5, price: 0.37,
    maker: account.address, signer: account.address, signatureType: 0, nonce: 7n,
  });
  const signed = await signLimitOrder({ walletClient, domain } as unknown as ReadySigner, { ...built, salt: 42n });
  assert.equal(signed.signature, ORDER);
});

test("and the fixed cancel", async () => {
  assert.equal(await signCancelOrder({ orderId: "golden-order-1", deadline: 1_900_000_000n }, domain, walletClient), CANCEL);
});

/// sync-verex-sdk.mjs 의 distHash 와 같은 계산.
function distHash(dist: string): string {
  const hash = createHash("sha256");
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else hash.update(path.relative(dist, full)).update("\0").update(fs.readFileSync(full)).update("\0");
    }
  };
  walk(dist);
  return hash.digest("hex");
}

for (const name of ["verex-sdk", "verex-wallet"]) {
  test(`vendor/${name} is exactly what the sync script wrote`, () => {
    const dir = path.join(ROOT, "vendor", name);
    const source = fs.readFileSync(path.join(dir, "SOURCE.txt"), "utf8");
    assert.match(source, /^verex commit: \w{40}/m);
    assert.equal(distHash(path.join(dir, "dist")), source.match(/^dist sha256: (\w{64})$/m)?.[1]);
  });

  test(`the installed ${name} is the same copy`, () => {
    const pkg = name.replace("verex-", "@verex/");
    assert.equal(distHash(path.join(ROOT, "node_modules", pkg, "dist")), distHash(path.join(ROOT, "vendor", name, "dist")));
  });
}

test("no Verex signing code outside vendor/", () => {
  // 주문의 EIP-712 정의(필드 목록)나 거래소 도메인 이름이 rabbit 코드에 있으면, 누군가 서명 대상을 여기서 다시 만든 것이다.
  const pattern = String.raw`name: *["'](takerAmount|feeRateBps|signatureType|orderId)["'] *, *type:|"Verex CTF Exchange"|CancelOrder *[:=] *\[`;
  let found = "";
  try {
    found = execFileSync("git", ["-C", ROOT, "grep", "--untracked", "-nE", pattern, "--", "app", "lib", "components", "scripts", "facilitator", ":!scripts/verex-wallet.test.mts"], { encoding: "utf8" });
  } catch (e) {
    if ((e as { status?: number }).status !== 1) throw e; // 1 = 찾은 것이 없다
  }
  assert.equal(found, "");
});

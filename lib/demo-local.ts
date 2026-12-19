// 로컬 데모 다섯 개의 서버 쪽 공통 바닥 (2026-12-19). 스펙: alice docs/tasks/plan-rabbit-ccip-uniswap-bridge-demo.md F4, F8.
//   - 라우트는 rabbit 이 로컬에서 돌 때만 움직인다. 배포된 사이트에서는 403 "local only" 로 답한다.
//   - 트랜잭션은 이 컴퓨터의 Anvil 로만 간다: 루프백 주소, 기대한 체인 id, "anvil/…" 라고 답하는 노드.
//   - 개인 키가 없다. Anvil 이 풀어 둔 시험 계정으로 eth_sendTransaction 을 부른다. 그래서 진짜 체인에서는 돌 수 없다.
import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { BaseError, ContractFunctionRevertedError, createPublicClient, createWalletClient, type Abi, type Address, type Hex, type TransactionReceipt } from "viem";
import { appMode } from "./mode";
import { freshHttp } from "./store-rpc";

/// 화면에 그대로 보여도 되는 실패. code 로 화면이 할 말을 고른다.
export class DemoError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400) { super(message); }
}

export const isLocal = () => !process.env.K_SERVICE && appMode() === "local";

/// 데모 라우트의 공통 틀. 쓰기는 JSON 만 받는다: 다른 사이트의 폼이 이 컴퓨터의 데모를 누르지 못한다.
export async function demoRoute(req: Request, work: () => Promise<unknown>): Promise<NextResponse> {
  if (!isLocal()) return NextResponse.json({ error: "local only", code: "cloud" }, { status: 403 });
  if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json"))
    return NextResponse.json({ error: "send JSON", code: "json" }, { status: 415 });
  try {
    return NextResponse.json(await work());
  } catch (e) {
    if (e instanceof DemoError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    console.error("[demo]", e instanceof Error ? e.name : e); // viem 의 메시지에는 RPC 주소가 들어가므로 이름만 남긴다
    return NextResponse.json({ error: "the server couldn't do this", code: "server" }, { status: 500 });
  }
}

export const bodyOf = async (req: Request) => ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

/// 같은 데모의 시나리오는 한 번에 하나씩. 둘이 겹치면 잔고를 전후로 비교할 수 없다.
export function oneAtATime<T>(demo: string, work: () => Promise<T>): Promise<T> {
  const all = ((globalThis as { demoQueue?: Record<string, Promise<unknown>> }).demoQueue ??= {});
  const next = (all[demo] ?? Promise.resolve()).then(work, work);
  all[demo] = next.catch(() => {});
  return next;
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/// 이 컴퓨터의 Anvil 이고 기대한 체인인지 확인한다. 트랜잭션을 보내기 전에 늘 부른다.
export async function anvilGuard(url: string, chainId: number): Promise<void> {
  if (!URL.canParse(url) || !LOOPBACK.has(new URL(url).hostname)) throw new DemoError("not-loopback", "the demo only talks to a chain on this computer");
  const c = publicOf(url);
  const [id, version] = await Promise.all([c.getChainId(), c.request({ method: "web3_clientVersion" })]).catch(() => {
    throw new DemoError("chain-down", `chain ${chainId} doesn't answer`, 503);
  });
  if (id !== chainId) throw new DemoError("wrong-chain", `expected chain ${chainId}, got ${id}`);
  if (!version.startsWith("anvil/")) throw new DemoError("not-anvil", "that node isn't Anvil");
}

export const publicOf = (url: string) => createPublicClient({ transport: freshHttp(url, { timeout: 8000, retryCount: 0 }), pollingInterval: 200 });

type Write = { from: Address; address: Address; abi: Abi | readonly unknown[]; functionName: string; args?: readonly unknown[]; value?: bigint; gas?: bigint };

/// 풀린 계정으로 컨트랙트를 부르고 영수증을 기다린다. 되돌려지면 컨트랙트의 에러 이름을 담은 DemoError("reverted") 가 된다.
export async function write(url: string, w: Write): Promise<TransactionReceipt> {
  const c = publicOf(url);
  try {
    await c.simulateContract({ ...w, abi: w.abi as Abi, account: w.from });
    const wallet = createWalletClient({ account: w.from, transport: freshHttp(url, { timeout: 8000, retryCount: 0 }) });
    const hash = await wallet.writeContract({ ...w, abi: w.abi as Abi, account: w.from, chain: null });
    const r = await c.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw new DemoError("reverted", "reverted on chain");
    return r;
  } catch (e) {
    const why = revertName(e);
    if (why) throw new DemoError("reverted", why);
    throw e;
  }
}

/// 되돌린 이유: 컨트랙트 에러 이름, 또는 require 문장. 되돌림이 아니면 null.
export function revertName(e: unknown): string | null {
  if (e instanceof DemoError) return e.code === "reverted" ? e.message : null;
  const r = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
  if (!(r instanceof ContractFunctionRevertedError)) return null;
  return r.data?.errorName && r.data.errorName !== "Error" ? r.data.errorName : r.reason ?? r.signature ?? "reverted";
}

/// Anvil 전용 호출(anvil_*, evm_*, eth_signTypedData_v4 …).
export const rpc = <T = unknown>(url: string, method: string, params: unknown[] = []) =>
  publicOf(url).request({ method, params } as never) as Promise<T>;

/// jayverse-token 저장소의 주소 파일. 배포된 사이트에는 그 저장소가 없고, 데모도 돌지 않는다.
export function tokenJson<T = Record<string, unknown>>(file: "addresses.fork.json" | "addresses.chain-a.json"): T {
  const dir = process.env.JAYVERSE_TOKEN_DIR ?? path.join(process.cwd(), "..", "jayverse-token");
  try {
    return JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T;
  } catch {
    throw new DemoError("not-deployed", `${file} is missing — run the demo's deploy script in jayverse-token`, 503);
  }
}

/// 주소에 코드가 있는지. 포크가 초기화되면 주소 파일은 남고 컨트랙트만 사라진다.
export async function deployed(url: string, ...addresses: (Address | undefined)[]): Promise<void> {
  const codes = await Promise.all(addresses.map((a) => (a ? publicOf(url).getCode({ address: a }) : undefined)));
  if (codes.some((c: Hex | undefined) => !c || c === "0x")) throw new DemoError("not-deployed", "the demo's contracts aren't on this chain — run its deploy script in jayverse-token", 503);
}

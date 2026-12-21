// 서명하기 전에 보여 주기 (/live/wallet, 2026-12-20). jayverse-wallet 의 시뮬레이션을 옮겨 왔다.
//
// 트랜잭션 하나를 보내지 않고 노드에서 돌려 보고(eth_simulateV1), 나온 기록에서 내 잔고가 어떻게 바뀌는지, 누구에게 무엇을
// 허용하는지, 위험한 것은 무엇인지를 뽑는다. 공개 노드를 브라우저가 바로 부르므로 이 사이트의 서버를 거치지 않는다.
import { BaseError, HttpRequestError, TimeoutError, decodeErrorResult, encodeFunctionData, erc20Abi, formatUnits, getAddress, isAddressEqual, parseAbi, parseEther, type Address, type Hex } from "viem";
import { bi, type Bi } from "./demo-scenarios";
import { EXCHANGE, JEETH, JUSD, JWEETH, JYVE, POOL, sepoliaRead } from "./sepolia";

export type Tx = { from: Address; to: Address; value?: bigint; data?: Hex };
/// 토큰 하나의 순증감. 부호가 붙은 글자로 들고 있다.
export type Delta = { symbol: string; raw: bigint; text: string };
/// stop = 서명을 막는다, danger = 한 번 더 확인받는다.
export type Warning = { severity: "stop" | "danger"; title: Bi; detail: Bi };
export type Preview =
  | { ok: false; error: "unreachable" | "failed"; detail: string }
  | { ok: true; reverted: boolean; gas?: bigint; deltas: Delta[]; warnings: Warning[] };

type Token = { symbol: string; decimals: number };
const TOKENS: Record<string, Token> = {
  [JYVE.toLowerCase()]: { symbol: "JYVE", decimals: 18 },
  [JUSD.toLowerCase()]: { symbol: "jUSD", decimals: 6 },
  [JEETH.toLowerCase()]: { symbol: "jeETH", decimals: 18 },
  [JWEETH.toLowerCase()]: { symbol: "jweETH", decimals: 18 },
};
/// 우리가 아는 컨트랙트. 여기 없는 곳에 허용하면 경고한다.
const KNOWN: Record<string, string> = { [EXCHANGE.toLowerCase()]: "JYVE Exchange", [POOL.toLowerCase()]: "jeETH pool", [JWEETH.toLowerCase()]: "jweETH" };

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const APPROVAL = "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925";
/// 노드가 ETH 의 이동을 토큰 이동처럼 적어 넣을 때 쓰는 가짜 주소. ETH 는 value 로 따로 세므로 두 번 세지 않게 건너뛴다.
const ETH_AS_TOKEN = "0xfffffffffffffffffffffffffffffffffffffffe";
/// 이 이상이면 사실상 끝이 없는 허용이다.
const UNLIMITED = 2n ** 255n;

const ERRORS = parseAbi([
  "error Error(string reason)",
  "error Panic(uint256 code)",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error ERC20InvalidReceiver(address receiver)",
  "error ERC20InvalidSender(address sender)",
]);

export type Log = { address: Address; topics: readonly Hex[]; data: Hex };
const who = (topic: Hex) => getAddress(`0x${topic.slice(-40)}`);
const signed = (v: bigint, d: number) => `${v < 0n ? "−" : "+"}${formatUnits(v < 0n ? -v : v, d)}`;

/** 기록에서 me 의 증감과 허용을 뽑고, 위험한 것에 경고를 붙인다. 네트워크를 쓰지 않는다. */
export function read(logs: readonly Log[], me: Address, value: bigint, tokens: Record<string, Token>): { deltas: Delta[]; warnings: Warning[] } {
  const token = (a: string): Token => tokens[a.toLowerCase()] ?? { symbol: "???", decimals: 18 };
  const moved = new Map<string, bigint>();
  const warnings: Warning[] = [];
  for (const log of logs) {
    if (log.address.toLowerCase() === ETH_AS_TOKEN || log.topics.length !== 3) continue; // 세 칸짜리만 ERC-20 이다(NFT 는 네 칸)
    const [a, b] = [who(log.topics[1]), who(log.topics[2])];
    const amount = BigInt(log.data === "0x" ? "0x0" : log.data);
    const key = log.address.toLowerCase();
    if (log.topics[0] === TRANSFER) {
      if (isAddressEqual(a, me)) moved.set(key, (moved.get(key) ?? 0n) - amount);
      if (isAddressEqual(b, me)) moved.set(key, (moved.get(key) ?? 0n) + amount);
    } else if (log.topics[0] === APPROVAL && isAddressEqual(a, me) && amount > 0n) {
      const { symbol, decimals } = token(key);
      const name = KNOWN[b.toLowerCase()];
      if (amount >= UNLIMITED) warnings.push({
        severity: "danger", title: bi("Unlimited approval", "한도 없는 허용"),
        detail: bi(`${name ?? b} could take all of your ${symbol}, now or later, without asking again.`, `${name ?? b}이(가) 내 ${symbol}을 언제든 전부, 다시 묻지 않고 가져갈 수 있게 됩니다.`),
      });
      else if (!name) warnings.push({
        severity: "danger", title: bi("Approval to an unknown address", "모르는 주소에 허용"),
        detail: bi(`It lets ${b} take ${formatUnits(amount, decimals)} ${symbol}. This address isn't one we know.`, `${b}이(가) ${formatUnits(amount, decimals)} ${symbol}을 가져갈 수 있게 합니다. 우리가 아는 주소가 아닙니다.`),
      });
    }
  }
  const deltas: Delta[] = [];
  if (value > 0n) deltas.push({ symbol: "ETH", raw: -value, text: signed(-value, 18) });
  for (const [key, raw] of moved) if (raw !== 0n) deltas.push({ symbol: token(key).symbol, raw, text: signed(raw, token(key).decimals) });
  // 나가기만 하고 들어오는 것이 없으면 한 번 더 묻는다. 그냥 보내는 일에도 뜬다: 보내는 것이 맞는지 보라는 뜻이다.
  if (deltas.length && deltas.every((d) => d.raw < 0n)) {
    const list = deltas.map((d) => `${d.text} ${d.symbol}`).join(", ");
    warnings.push({ severity: "danger", title: bi("You get nothing back", "돌아오는 것이 없음"), detail: bi(`Your balance changes by ${list}, and nothing comes in.`, `잔고가 ${list}만큼 바뀌고, 들어오는 것은 없습니다.`) });
  }
  return { deltas, warnings };
}

export function whyReverted(data: Hex | undefined): string {
  if (!data || data === "0x") return "no reason given";
  try {
    const { errorName, args } = decodeErrorResult({ abi: ERRORS, data });
    return errorName === "Error" ? String(args[0]) : `${errorName}(${args.map(String).join(", ")})`;
  } catch {
    return `unknown error ${data.slice(0, 10)}`;
  }
}

export async function preview(tx: Tx): Promise<Preview> {
  try {
    const { results: [r] } = await sepoliaRead.simulateCalls({ account: tx.from, calls: [{ to: tx.to, data: tx.data, value: tx.value }] });
    if (r.status !== "success") {
      const why = whyReverted(r.data);
      return { ok: true, reverted: true, gas: r.gasUsed, deltas: [], warnings: [{ severity: "stop", title: bi("This transaction would fail", "실패할 트랜잭션"), detail: bi(`The contract refuses it: ${why}. You would still pay the gas.`, `컨트랙트가 거절합니다: ${why}. 보내면 가스만 나갑니다.`) }] };
    }
    const logs = (r.logs ?? []) as Log[];
    const strange = [...new Set(logs.map((l) => l.address.toLowerCase()))].filter((a) => !TOKENS[a] && a !== ETH_AS_TOKEN) as Address[];
    const asked = await Promise.all(strange.map(async (address) => {
      const at = { address, abi: erc20Abi } as const;
      const [symbol, decimals] = await Promise.all([sepoliaRead.readContract({ ...at, functionName: "symbol" }), sepoliaRead.readContract({ ...at, functionName: "decimals" })]).catch(() => ["???", 18] as const);
      return [address, { symbol, decimals }] as const;
    }));
    return { ok: true, reverted: false, gas: r.gasUsed, ...read(logs, tx.from, tx.value ?? 0n, { ...TOKENS, ...Object.fromEntries(asked) }) };
  } catch (e) {
    const net = e instanceof BaseError && e.walk((x) => x instanceof HttpRequestError || x instanceof TimeoutError);
    // 잔고보다 많이 보내려 하면 노드가 시뮬레이션 자체를 거절한다.
    return { ok: false, error: net ? "unreachable" : "failed", detail: e instanceof BaseError ? (e.details || e.shortMessage) : String(e) };
  }
}

// ── 지갑 없이 해 보는 예시 셋. 거래소 풀의 주소로 흉내만 내고 어디에도 보내지 않는다. ──
const STRANGER = "0x000000000000000000000000000000000000dEaD";
const call = (functionName: "approve" | "transfer", args: [Address, bigint]) => encodeFunctionData({ abi: erc20Abi, functionName, args });
export const SAMPLES: { id: string; title: Bi; tx: Tx }[] = [
  { id: "send", title: bi("Send 100 JYVE", "JYVE 100개 보내기"), tx: { from: EXCHANGE, to: JYVE, data: call("transfer", [STRANGER, parseEther("100")]) } },
  { id: "approve", title: bi("Approve a stranger without a limit", "모르는 주소에 한도 없이 허용"), tx: { from: EXCHANGE, to: JYVE, data: call("approve", [STRANGER, 2n ** 256n - 1n]) } },
  { id: "fail", title: bi("Send more than you have", "가진 것보다 많이 보내기"), tx: { from: EXCHANGE, to: JYVE, data: call("transfer", [STRANGER, parseEther("1000000000000")]) } },
];

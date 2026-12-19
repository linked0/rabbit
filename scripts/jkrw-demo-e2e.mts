// End-to-end check of the jKRW demo (2026-12-19). It runs the eight scenarios through the page's routes, then reads the chain
// itself for the main outcome of each. Local only: rabbit, its database and the Sepolia fork must be running, and the contracts
// deployed (jayverse-token: contracts/script/jkrw-demo/deploy.sh). It starts and stops nothing.
//   npx tsx scripts/jkrw-demo-e2e.mts        DEMO_BASE and ANVIL_RPC_URL change the two addresses.
import { getAddress, zeroHash, type Address, type Hex } from "viem";
import { publicOf, revertName } from "../lib/demo-local";
import { ANCHOR, contracts, FEED, ISSUER, JKRW, RELAYER, RPC_URL, WON } from "../lib/jkrw-chain";
import { auditHash, type AuditRecord } from "../lib/jkrw-rules";
import { JKRW_SCENARIOS, WALLETS } from "../lib/jkrw-scenarios";
import { call, check, finish, runScenario } from "./demo-e2e.mts";

const api = "/api/jkrw";
const [MINJI, JUNHO, SORA] = WALLETS.map((w) => w.address);
const at = await contracts();
const chain = publicOf(RPC_URL);

const balance = (a: Address) => chain.readContract({ address: at.jkrw, abi: JKRW, functionName: "balanceOf", args: [a] });
const won = (wei: bigint) => `₩${(wei / WON).toLocaleString("en-US")}`;
/// What this script knows about the chain, read without the routes.
async function look() {
  const [supply, minji, junho, sora, eth, userTxs, relayerTxs, block] = await Promise.all([
    chain.readContract({ address: at.jkrw, abi: JKRW, functionName: "totalSupply" }), balance(MINJI), balance(JUNHO), balance(SORA),
    chain.getBalance({ address: MINJI }), chain.getTransactionCount({ address: MINJI }), chain.getTransactionCount({ address: RELAYER }), chain.getBlockNumber({ cacheTime: 0 }),
  ]);
  return { supply, minji, junho, sora, eth, userTxs, relayerTxs, block };
}
type Look = Awaited<ReturnType<typeof look>>;
/// jKRW transfers between two dates, from the contract's own events.
const moves = async (a: Look, b: Look) =>
  a.block === b.block ? [] : chain.getContractEvents({ address: at.jkrw, abi: JKRW, eventName: "Transfer", fromBlock: a.block + 1n, toBlock: b.block });
/// Why the contract says no to a call, or null when it says yes. `time` asks it as if the block had that date.
const refusal = (account: Address, functionName: string, args: unknown[], time?: bigint) =>
  chain.simulateContract({ account, address: at.jkrw, abi: JKRW, functionName, args, blockOverrides: time ? { time } : undefined } as never).then(() => null, revertName);

/// The scenario's own checks, then the chain's word for the same outcome.
const outcome: Record<string, (a: Look, b: Look) => Promise<[boolean, string, unknown?]>> = {
  async "1"(a, b) {
    return [b.supply - a.supply === 50_000n * WON && b.minji - a.minji === 50_000n * WON, "50,000 jKRW more exists, all of it Minji's", `${won(a.supply)} → ${won(b.supply)}`];
  },
  async "2"(a, b) {
    const posts = await chain.getContractEvents({ address: at.reserveFeed, abi: FEED, eventName: "AnswerUpdated", fromBlock: a.block + 1n, toBlock: b.block });
    for (const p of posts) {
      const posted = (await chain.getBlock({ blockNumber: p.blockNumber })).timestamp;
      if (posted - p.args.updatedAt! > 3600n) {
        // Not a call at block p.blockNumber: a fork brought back from a state file has no storage for past blocks. The newest
        // statement is given the old one's age instead, and must be refused at that age and not when it is new.
        const age = posted - p.args.updatedAt!;
        const [, , , newest] = await chain.readContract({ address: at.reserveFeed, abi: FEED, functionName: "latestRoundData" });
        // The reserve can equal the supply to the won, so the mint asks for nothing: only the statement's age decides.
        const [old, fresh] = [await refusal(ISSUER, "mint", [MINJI, 0n], newest + age), await refusal(ISSUER, "mint", [MINJI, 0n], newest + 1n)];
        return [old === "StaleReserve" && fresh === null, `a statement ${age / 60n} minutes old was posted, and at that age the contract refuses a mint it allows when new`, `${old} · ${fresh ?? "allowed"}`];
      }
    }
    return [false, "no statement older than an hour was posted"];
  },
  async "3"(a, b) {
    const sent = (await moves(a, b)).filter((m) => m.args.from === MINJI && m.args.to === JUNHO && m.args.value === 50_000n * WON);
    const tx = sent.length === 1 ? await chain.getTransaction({ hash: sent[0].transactionHash }) : null;
    return [!!tx && getAddress(tx.from) === RELAYER && b.eth === a.eth && b.userTxs === a.userTxs, "one transfer of ₩50,000, sent by the relayer; Minji's ETH is untouched", tx?.hash];
  },
  async "4"(a, b) {
    return [b.junho === a.junho && b.relayerTxs === a.relayerTxs, "Junho got nothing and the relayer sent nothing", won(b.junho)];
  },
  async "5"(a, b) {
    const others = (await moves(a, b)).filter((m) => m.args.from !== "0x0000000000000000000000000000000000000000");
    return [others.length === 0 && b.relayerTxs === a.relayerTxs, "nobody's jKRW moved and the relayer sent nothing", others.length];
  },
  async "6"(a, b) {
    return [b.junho - a.junho === 10_000_000n * WON && b.relayerTxs === a.relayerTxs + 1, "Junho got ₩10,000,000 in one relayer transaction", won(b.junho - a.junho)];
  },
  async "7"(a, b) {
    return [b.junho - a.junho === 50_000n * WON && b.relayerTxs === a.relayerTxs + 1, "Junho was paid once, not twice", won(b.junho - a.junho)];
  },
  async "8"() {
    // The log is back as it was: the last records, hashed again here, link up and reach the head that is on the chain.
    const records: AuditRecord[] = (await state()).records.map((r: AuditRecord) => ({ ...r, at: new Date(r.at) })).reverse();
    const [seq, hash] = await chain.readContract({ address: at.auditAnchor, abi: ANCHOR, functionName: "last" });
    const linked = records.every((r, i) => r.hash === auditHash(r) && (i === 0 || r.prevHash === records[i - 1].hash));
    const anchored = records.find((r) => r.seq === Number(seq));
    return [linked && (!anchored || anchored.hash === hash) && hash !== zeroHash, "the records hash to what they say, and match the anchor on the chain", `anchor #${seq}`];
  },
};

const state = async () => (await call(`${api}/state`)).json;

const { missing, error } = await state();
if (missing || error) { check(false, "the demo is ready", missing ?? error); finish(); }

for (const s of JKRW_SCENARIOS) {
  const before = await look();
  if (!(await runScenario(api, s.id))) continue;
  const [ok, label, detail] = await outcome[s.id](before, await look());
  check(ok, `${s.id}. on the chain: ${label}`, detail ?? "");
}

// ── What the scenarios don't cover ────────────────────────────────────────────
const sign = async (from: Address, to: Address, amount: number) => (await call(`${api}/sign`, { from, to, amount })).json;

// The contract itself refuses a changed amount, so the relayer's check is not the only one.
{
  const { authorization: a, signature } = await sign(MINJI, JUNHO, 1000);
  const args = (value: bigint) => [a.from, a.to, value, BigInt(a.validAfter), BigInt(a.validBefore), a.nonce, signature];
  const [changed, asSigned] = [await refusal(RELAYER, "transferWithAuthorization", args(2000n * WON)), await refusal(RELAYER, "transferWithAuthorization", args(1000n * WON))];
  check(changed === "InvalidSignature" && asSigned === null, "the contract refuses a changed amount and takes the signed one", `${changed}, ${asSigned}`);
}

// Redemption: jKRW sent to the issuer is burned and the bank pays the won out.
{
  const [a, before] = [await look(), await state()];
  const { status } = (await call(`${api}/transfer`, await sign(MINJI, ISSUER, 1000))).json;
  const [b, after] = [await look(), await state()];
  const wonOf = (s: { wallets: { address: string; won: number }[] }) => s.wallets.find((w) => w.address === MINJI)!.won;
  check(status === "SENT" && a.supply - b.supply === 1000n * WON && (await balance(ISSUER)) === 0n && wonOf(after) - wonOf(before) === 1000 && before.bank.trust - after.bank.trust === 1000,
    "a redemption of ₩1,000 is burned and paid out", `supply ${won(a.supply)} → ${won(b.supply)}`);
  check(after.feed.reserve === after.bank.trust, "the feed follows the bank after the redemption", after.feed.reserve);
}

// The new-address rule: Sora joined today. Her transfers are sent until the sixth within ten minutes.
{
  if ((await look()).sora < 10n * WON) await call(`${api}/transfer`, await sign(MINJI, SORA, 1000));
  const answers: string[] = [];
  while (answers.length < 6 && !answers.at(-1)?.startsWith("REVIEW")) {
    const { verdict, rule } = (await call(`${api}/transfer`, await sign(SORA, MINJI, 1))).json;
    answers.push(verdict === "ALLOW" ? "ALLOW" : `${verdict} ${rule}`);
  }
  check(answers.at(-1) === "REVIEW new-and-busy" && answers.slice(0, -1).every((v) => v === "ALLOW"), "a new address is held at its sixth transfer in ten minutes, or sooner on a second run", answers.join(", "));
}

// Nobody but the owner gets into the console; the disclosure page is open.
{
  check((await call(`${api}/console`)).status === 401, "the console's data needs the owner");
  check((await call(`${api}/console`, { do: "stop-bank" })).status === 401 && (await state()).bank.running, "its actions too: a stranger can't stop the bank");
}
finish();

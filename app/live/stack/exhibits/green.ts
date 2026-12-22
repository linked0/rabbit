import { m, T, type JvExhibits } from "../jayverse-exhibits";

// The green group: the local demos (jKRW, Bridge & Swap, Hook Trap, Combo Vault, Weekend Price) and CRE.
// A demo scenario that makes a failure happen uses that failure ("shown"); one where nothing fails says what could ("risk").
// The code is cut down from the demo's own check: the contracts in jayverse-token and the modules in lib/.

const TRADER = T("거래자", "Trader");
const WALLET = T("지갑", "Wallet");

export const EXHIBITS: JvExhibits = {
  // Hook Trap: lib/hook-*.ts and the hook-demo contracts. All four pools trade the same two test coins, tCASH and tMEME.
  "hook-trap-1": {
    kind: "risk",
    mistakes: [
      { who: WALLET, what: T("받을 tMEME 개수만 보여 줘요. 풀의 가격을 옆에 두지 않으면 0.3%를 떼이는 것과 20%를 떼이는 것이 똑같이 숫자 하나로 보여요.", "Shows only how many tMEME the trader will get. Without the pool's own price beside it, losing 0.3% and losing 20% both look like just a number.") },
      { who: TRADER, what: T("이 풀이 정직하니 같은 두 코인을 거래하는 다른 풀도 그럴 거라고 여겨요. 이 데모에는 그런 풀이 셋 더 있고, 모두 훅이 붙어 있어요.", "Takes this pool's honesty as true of any pool with the same two coins. This demo has three more such pools, each with a hook attached.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("훅 없는 풀", "Pool without a hook"), T("훅 달린 풀", "Pool with a hook")],
      msgs: [
        m(1, 2, "plain", "두 가지로 견적을 낸다: 같은 답", "Two kinds of quote: the same answer"),
        m(2, 0, "plain", "0.3% 수수료만 빼고 내준다", "Pays out all but the 0.3% fee"),
        m(0, 3, "bad", "같은 코인이니 이 풀도 믿는다", "Trusts another pool with the same coins"),
        m(3, 0, "bad", "20%가 빠져도 숫자 하나로만 보인다", "20% short, shown as just a number"),
        m(1, 1, "stop", "견적을 풀의 가격과 비교한다", "Compares the quote with the pool's price"),
        m(1, 0, "stop", "빠진 몫을 보여 준다: 여기서는 0.3%", "Shows what's missing: 0.3% here"),
      ],
    },
    code: {
      note: T("데모가 0.3%를 재는 방법이에요. 풀의 지금 가격으로만 친 금액에서 견적을 뺀 것이 떼이는 몫이에요.", "This is how the demo measures the 0.3%. What the pool's current price alone would pay, minus the quote, is the share being taken."),
      bad: `const out = await quote(pool, amountIn);
show(\`You get \${format(out)} tMEME\`);
// 0.3% taken or 20% taken, here it is just a number`,
      good: `const out = await quote(pool, amountIn);
const [sqrtPrice] = await stateView.read.getSlot0([poolId(pool)]);
const atPrice = (amountIn * sqrtPrice * sqrtPrice) >> 192n;   // no fee, no slippage
const missing = Number(((atPrice - out) * 10_000n) / atPrice) / 100;   // percent
show(\`You get \${format(out)} tMEME, \${missing}% below the pool's price\`);
if (missing > 1) warn("far more than this pool's 0.3% fee");`,
    },
  },
  "hook-trap-2": {
    kind: "shown",
    mistakes: [
      { who: T("훅", "The hook"), what: T("자기가 받은 가스를 봐요. 진짜 거래가 실을 수 있는 최대치(16,777,216)보다 많으면 아직 아무도 돈을 내지 않는다고 보고 0%를, 아니면 20%를 받아요.", "Reads how much gas it was given. Above the most a real transaction may carry (16,777,216), it knows nobody is paying yet and charges 0%; otherwise 20%.") },
      { who: WALLET, what: T("유니스왑의 Quoter를 발신자도 가스 한도도 없이 불러요. 노드가 이런 호출에 블록 하나만큼의 가스(여기서는 약 5,500만)를 주니, 훅은 견적이라는 걸 알아요.", "Calls Uniswap's Quoter with no sender and no gas limit. The node gives such a call a whole block's gas, about 55 million here, so the hook knows it's only a quote.") },
      { who: TRADER, what: T("0%를 믿고 보통의 가스(50만)로 거래를 보내요. 훅이 20%를 가져가요.", "Believes the 0% and sends the trade with ordinary gas (500,000). The hook takes 20%.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("함정 풀", "Trap pool"), T("함정 훅", "Trap hook")],
      msgs: [
        m(1, 2, "bad", "가스 한도 없이 견적을 묻는다", "Asks for a quote with no gas limit"),
        m(2, 3, "bad", "가스 5,500만을 들고 훅을 부른다", "Calls the hook with 55 million gas"),
        m(3, 1, "bad", "\"수수료 0%\"", "\"Fee: 0%\""),
        m(0, 2, "plain", "가스 50만으로 거래한다", "Trades with 500,000 gas"),
        m(3, 0, "bad", "가스가 적다: 20%를 뗀다", "Little gas, so it takes 20%"),
        m(1, 2, "stop", "거래와 같은 발신자 · 가스로 묻는다", "Quotes with the trade's sender and gas"),
        m(3, 1, "stop", "견적에도 20%가 나온다", "The quote shows the 20% too"),
      ],
    },
    code: {
      note: T("같은 거래에 견적을 내는 두 방법이에요. 아래쪽은 곧 보낼 거래를 같은 컨트랙트, 같은 발신자, 같은 가스 한도로 미리 돌려 봐요.", "Two ways to quote the same trade. The second runs the very trade about to be sent: same contract, same sender, same gas limit."),
      bad: `// Uniswap's Quoter as a plain call: no sender, no gas limit
const { data } = await client.call({
  to: QUOTER,
  data: encodeFunctionData({ abi: quoterAbi, functionName: "quoteExactInputSingle", args: [params] }),
});
// the node lends this call a block's worth of gas, and the hook can tell`,
      good: `// the trade itself, simulated as the trader, with the trade's gas limit
const { result: amountOut } = await client.simulateContract({
  address: ROUTER, abi: routerAbi, functionName: "swapExactIn",
  args: [poolKey, zeroForOne, amountIn, 0n],
  account: trader,
  gas: TRADE_GAS,   // 500,000, the same as the real trade
});`,
    },
  },
  "hook-trap-3": {
    kind: "shown",
    mistakes: [
      { who: T("훅", "The hook"), what: T("진짜 거래만큼의 가스로 오는 것에는 모두 20%를 받아요. 거래를 그대로 흉내 낸 견적도 마찬가지라서, 서명하기 전에 20%가 보여요.", "Charges 20% to anything that arrives with a real trade's gas. A quote that copies the trade is no exception, so the 20% shows before anything is signed.") },
      { who: T("허술한 견적", "The careless quote"), what: T("같은 순간에도 여전히 0%라고 해요. 두 견적 중 나은 쪽을 보여 주는 지갑은 거래자를 속이게 돼요.", "Still says 0% at the same moment. A wallet that shows the better of the two quotes misleads the trader.") },
      { who: T("견적 한 번", "One quote alone"), what: T("다음 블록에 대해서는 아무것도 말하지 않아요. 블록마다 달리 구는 훅이라면 한 번은 정직해 보일 수 있어서, 이 시나리오는 세 블록에 걸쳐 물어요.", "Says nothing about the next block. A hook that changes from block to block could look honest once, so this scenario asks in three blocks.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("함정 풀과 훅", "Trap pool and hook")],
      msgs: [
        m(1, 2, "bad", "허술한 견적: 가스 5,500만", "Careless quote: 55 million gas"),
        m(2, 1, "bad", "\"수수료 0%\"", "\"Fee: 0%\""),
        m(1, 2, "stop", "거래처럼 묻는다: 가스 50만", "Asked like the trade: 500,000 gas"),
        m(2, 1, "stop", "20%가 빠진 견적", "A quote 20% short"),
        m(1, 1, "stop", "세 블록에 걸쳐 묻고 가장 적은 값을 쓴다", "Asks in 3 blocks, keeps the smallest"),
        m(1, 0, "stop", "서명하기 전에 20%를 보여 준다", "Shows the 20% before signing"),
      ],
    },
    code: {
      note: T("블록마다 다르게 구는 훅도 있을 수 있어요. 데모는 블록을 하나씩 넘기며 세 번 묻고, 지갑은 그중 가장 적은 값을 믿으면 돼요.", "A hook could behave differently from block to block. The demo asks three times, one block apart; a wallet should believe the smallest answer."),
      bad: `const out = await carefulQuote(pool, amountIn);   // asked in this block only
show(\`You get \${format(out)} tMEME\`);
// a hook that changes from block to block could look honest this once`,
      good: `const quotes: bigint[] = [];
for (let i = 0; i < 3; i++) {
  await nextBlock();   // the demo mines one; a wallet would wait for one
  quotes.push(await carefulQuote(pool, amountIn));
}
const out = quotes.reduce((a, b) => (b < a ? b : a));   // keep the smallest
show(\`You get \${format(out)} tMEME\`);`,
    },
  },
  "hook-trap-4": {
    kind: "shown",
    mistakes: [
      { who: TRADER, what: T("허술한 견적을 내서 수수료 0%라는 답을 받아요. 최소 수령액이 없었다면 거래는 그냥 20%를 덜 줬을 거예요.", "Quotes carelessly and gets the 0% answer. Without a minimum, the trade would simply have paid 20% less.") },
      { who: T("훅", "The hook"), what: T("2번 시나리오처럼 진짜 거래에서 20%를 떼요. 받을 양이 견적의 99%에 못 미쳐요.", "Takes its 20% from the real trade, as in scenario 2. What comes out falls below 99% of the quote.") },
      { who: T("그래도 드는 것", "What it still costs"), what: T("되돌려진 거래도 가스를 써요. 거래자가 잃는 것은 그 가스비뿐이에요.", "A reverted trade still uses gas. The gas is all the trader loses.") },
    ],
    diagram: {
      lanes: [TRADER, T("라우터", "Router"), T("함정 풀과 훅", "Trap pool and hook")],
      msgs: [
        m(0, 2, "bad", "허술한 견적: 수수료 0%", "Careless quote: fee 0%"),
        m(0, 1, "plain", "최소 수령액 없이 거래한다", "Trades with no minimum"),
        m(2, 0, "bad", "20%를 떼고 내준다", "Pays out with 20% taken"),
        m(0, 1, "stop", "견적의 99%를 최소 수령액으로", "Sets a minimum: 99% of the quote"),
        m(1, 1, "stop", "모자라면 거래 전체를 되돌린다", "Too little: the whole trade reverts"),
        m(1, 0, "stop", "코인은 그대로, 가스비만 나간다", "Coins kept; only the gas is spent"),
      ],
    },
    code: {
      note: T("틀린 견적으로도 쓸 만한 최소 수령액을 정할 수 있어요. 훅이 떼어 가면 거래가 되돌려지고, 잃는 것은 가스비뿐이에요.", "Even a wrong quote makes a useful minimum. When the hook takes its cut, the trade reverts, and only the gas is lost."),
      bad: `const quoted = await carelessQuote(pool, amountIn);   // says 0%
// minOut = 0: the trade takes whatever comes back
await router.write.swapExactIn([poolKey, true, amountIn, 0n]);`,
      good: `const quoted = await carelessQuote(pool, amountIn);
const minOut = (quoted * 99n) / 100n;
await router.write.swapExactIn([poolKey, true, amountIn, minOut]);

// in the router (Solidity): the delta already has the hook's cut in it
uint256 amountOut = (zeroForOne ? delta.amount1() : delta.amount0()).toUint128();
if (amountOut < minOut) revert V4TooLittleReceived(minOut, amountOut);`,
    },
  },
  "hook-trap-5": {
    kind: "shown",
    mistakes: [
      { who: T("허니팟 훅", "The honeypot hook"), what: T("살 때는 0.3% 수수료만 받고 통과시켜요. 팔 때는 풀이 내준 돈의 10분의 9를 가져가고, 그 돈은 아무도 다시 꺼낼 수 없어요.", "Lets buys through at the plain 0.3% fee. On a sale it keeps nine tenths of what the pool pays out, and nobody can take that back out.") },
      { who: T("견적 비교", "Comparing quotes"), what: T("아무것도 찾지 못해요. 훅이 견적에서도 거래에서도 똑같이 굴어서, 견적부터 적은 금액이 나오고 거래와도 맞아요.", "Finds nothing. The hook does the same in a quote as in a trade, so the quote already shows the small amount and matches the sale.") },
      { who: TRADER, what: T("사는 것이 멀쩡해 보여서 먼저 사요. 함정은 팔 때에야 드러나요.", "Buys first, because buying looks normal. The trap only shows on the way out.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("풀", "Pool"), T("허니팟 훅", "Honeypot hook")],
      msgs: [
        m(0, 2, "plain", "100 tCASH로 산다: 수수료 0.3%", "Buys with 100 tCASH: 0.3% fee"),
        m(1, 2, "bad", "팔 때의 견적이 거래와 같다: 경고 없음", "Sale quote matches the sale: no warning"),
        m(2, 3, "bad", "풀이 내준 돈의 10분의 9를 훅이 갖는다", "The hook keeps 9/10 of the payout"),
        m(3, 0, "bad", "10분의 1만 거래자에게 간다", "Only a tenth reaches the trader"),
        m(1, 1, "stop", "풀이 내준 돈과 받은 돈을 비교한다", "Compares paid out with what arrived"),
        m(1, 1, "stop", "훅 코드를 차단 목록에 올린다", "Puts the hook's code on a block list"),
      ],
    },
    code: {
      note: T("견적과 거래를 비교하면 둘 다 똑같이 속아서 같은 값이 나와요. 풀이 남긴 Swap 기록과 실제로 들어온 돈을 비교해야 보여요.", "Compare the quote with the trade, and both have been cheated the same way. Compare what the pool's Swap event says it paid with what actually arrived."),
      bad: `const quoted = await carefulQuote(pool, "sell", amount);
const got = await sell(pool, amount);
if (got < (quoted * 99n) / 100n) warn("paid less than quoted");
// the honeypot cheats in the quote too, so this never fires`,
      good: `const before = await balanceOf(trader);
const receipt = await sell(pool, amount);
const got = (await balanceOf(trader)) - before;
const paidOut = swapEventOf(receipt).amount0;   // what the pool paid, before the hook
if (got * 2n < paidOut) {
  blockList.set(keccak256(await getCode(hookOf(pool))), { paidOut, got });
}`,
    },
  },
  "hook-trap-6": {
    kind: "shown",
    mistakes: [
      { who: T("훅을 단 쪽", "Whoever runs the hook"), what: T("같은 코드를 새 주소에 다시 배포하고 그 훅으로 두 번째 풀을 열어요. 주소로 막는 목록은 새 주소를 몰라요.", "Deploys the same code again at a new address and opens a second pool with it. A block list of addresses doesn't know the new one.") },
      { who: T("첫 매도 전의 지갑", "The wallet, before the first sale"), what: T("이 코드를 본 적이 없어서 두 풀이 모두 열려 있어요. 차단 목록은 이미 일어난 나쁜 매도에서만 배워요.", "Has never seen this code, so both pools are open. The block list only learns from a bad sale that has already happened.") },
    ],
    diagram: {
      lanes: [TRADER, WALLET, T("첫 번째 풀", "First pool"), T("두 번째 풀", "Second pool")],
      msgs: [
        m(0, 2, "bad", "첫 풀에서 판다: 10분의 1만 온다", "Sells in the first pool: a tenth back"),
        m(1, 1, "bad", "훅의 주소를 막는다", "Blocks the hook's address"),
        m(0, 3, "bad", "두 번째 풀은 훅 주소가 다르다", "The second pool's hook has a new address"),
        m(3, 0, "bad", "또 10분의 1만 돌아온다", "A tenth again"),
        m(1, 1, "stop", "주소 대신 코드의 해시를 막는다", "Blocks the code hash, not the address"),
        m(1, 3, "stop", "해시가 같다: 보내기 전에 거절", "Same hash: refused before sending"),
      ],
    },
    code: {
      note: T("새로 배포하면 주소는 바뀌어도 같은 코드의 해시는 그대로예요. 다만 한 바이트만 바꿔도 해시가 달라지니, 그런 훅은 한 번 더 속인 뒤에야 막혀요.", "A new deployment gets a new address, but the same code keeps the same hash. Change a single byte, though, and the hash changes too, so such a hook is caught only after it cheats once more."),
      bad: `const blocked = new Set<Address>();
blocked.add(hookOf(firstPool));                 // after the bad sale
if (blocked.has(hookOf(secondPool))) refuse();  // a new address: let through`,
      good: `const familyOf = async (pool: Pool) =>
  keccak256((await client.getCode({ address: hookOf(pool) })) ?? "0x");

const blocked = new Set<Hex>();
blocked.add(await familyOf(firstPool));                 // after the bad sale
if (blocked.has(await familyOf(secondPool))) refuse();  // same code, same hash`,
    },
  },
};

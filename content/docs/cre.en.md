# Chainlink CRE, in code

CRE (Chainlink Runtime Environment) runs your code on a network of Chainlink nodes. The code can fetch from an API, read a chain and write to a chain. The nodes agree on every result, so no single server has to be trusted.

It replaces two older Chainlink services. [Functions](https://docs.chain.link/chainlink-functions) was deprecated on June 30, 2026, and [Automation](https://docs.chain.link/chainlink-automation) in June and July 2026.

**In Jayverse this is a design.** No CRE workflow runs here yet. The TypeScript below passes a type check against `@chainlink/cre-sdk` 1.25.0, but it has not been run. The scenarios are on the [map's CRE tab](/live/stack?s=jayverse&tab=cre).

## The five words

| Word | Meaning |
|---|---|
| **Workflow** | Your program, compiled to WebAssembly |
| **Trigger** | What starts it: a schedule, an HTTP request or an event on a chain |
| **Callback** | The function that runs when the trigger fires. It keeps no memory between runs |
| **Capability** | A job the nodes do for you: HTTP fetch, chain read, chain write |
| **Consensus** | How many answers become one: the median, or "all must be identical" |

## 1. Set up

You need [Bun](https://bun.sh) 1.2.21 or newer and a free CRE account.

```bash
curl -sSL https://app.chain.link/cre/install.sh | bash
cre login
cre init            # choose TypeScript and the Hello World template
cd reserve-proof && bun install
```

`project.yaml` holds the chain addresses, and each workflow has a folder with its own settings.

```yaml
# project.yaml
staging-settings:
  rpcs:
    - chain-name: ethereum-testnet-sepolia
      url: https://ethereum-sepolia-rpc.publicnode.com
```

```yaml
# reserve-proof/workflow.yaml
staging-settings:
  user-workflow:
    workflow-name: "reserve-proof-staging"
  workflow-artifacts:
    workflow-path: "./main.ts"
    config-path: "./config.staging.json"
    secrets-path: ""
```

```json
{
  "schedule": "0 0 * * * *",
  "reserveUrl": "https://bank.example/reserve",
  "chainSelectorName": "ethereum-testnet-sepolia",
  "receiver": "0xYourReserveFeed",
  "gasLimit": "300000"
}
```

## 2. Write the workflow

This one runs every hour. It asks a bank API for a balance, and writes the balance to a contract.

```ts
import {
  bytesToHex, consensusMedianAggregation, CronCapability, EVMClient, getNetwork, handler,
  hexToBase64, HTTPClient, Runner, TxStatus, type HTTPSendRequester, type Runtime,
} from "@chainlink/cre-sdk";
import { EVM_PB } from "@chainlink/cre-sdk/pb";
import { encodeAbiParameters, parseAbiParameters } from "viem";

type Config = {
  schedule: string;
  reserveUrl: string;
  chainSelectorName: string;
  receiver: string;
  gasLimit: string;
};

// Every node runs this on its own and returns one number.
const fetchReserve = (http: HTTPSendRequester, config: Config): number => {
  const res = http.sendRequest({ url: config.reserveUrl, method: "GET" }).result();
  const body = JSON.parse(new TextDecoder().decode(res.body)) as { balance: number };
  return body.balance;
};

const onCron = (runtime: Runtime<Config>): string => {
  const { config } = runtime;

  // 1. Fetch on every node, then agree on the median.
  const reserve = new HTTPClient()
    .sendRequest(runtime, fetchReserve, consensusMedianAggregation<number>())(config)
    .result();

  // 2. Encode it and let the nodes sign one report.
  const payload = encodeAbiParameters(
    parseAbiParameters("uint256 reserve, uint256 updatedAt"),
    [BigInt(Math.trunc(reserve)), BigInt(Math.floor(runtime.now().getTime() / 1000))],
  );
  const report = runtime
    .report({ encodedPayload: hexToBase64(payload), encoderName: "evm", signingAlgo: "ecdsa", hashingAlgo: "keccak256" })
    .result();

  // 3. Send the report to our contract.
  const network = getNetwork({ chainFamily: "evm", chainSelectorName: config.chainSelectorName });
  if (!network) throw new Error(`Unknown chain: ${config.chainSelectorName}`);
  const evm = new EVMClient(network.chainSelector.selector);
  const tx = evm
    .writeReport(runtime, { receiver: config.receiver, report, gasConfig: { gasLimit: config.gasLimit } })
    .result();
  if (tx.txStatus !== TxStatus.SUCCESS) throw new Error(tx.errorMessage || "write failed");
  // The two statuses are independent: the transaction can succeed while our contract's onReport reverts.
  if (tx.receiverContractExecutionStatus === EVM_PB.ReceiverContractExecutionStatus.REVERTED) {
    throw new Error("onReport reverted");
  }

  runtime.log(`Reserve ${reserve} written`);
  return bytesToHex(tx.txHash ?? new Uint8Array(32));
};

const initWorkflow = (config: Config) => {
  const cron = new CronCapability();
  return [handler(cron.trigger({ schedule: config.schedule }), onCron)];
};

export async function main() {
  const runner = await Runner.newRunner<Config>();
  await runner.run(initWorkflow);
}
```

Three things to notice:

- **`.result()` waits for the answer.** CRE code uses it in place of `await`.
- **`fetchReserve` runs on every node.** It returns a plain number, so the nodes can take the median. Use `consensusIdenticalAggregation` when the answers must match exactly, such as a match winner.
- **A write is a signed report.** The nodes sign it together, and a Chainlink contract called the Forwarder checks the signatures before it calls yours.

## 3. Receive it in a contract

`ReceiverTemplate` refuses any caller that isn't the Forwarder. You write only `_processReport`. The time check stops an old report from being used again.

```solidity
import { ReceiverTemplate } from "./ReceiverTemplate.sol"; // copied from Chainlink's docs

contract ReserveFeed is ReceiverTemplate {
    uint256 public reserve;
    uint256 public updatedAt;

    constructor(address forwarder) ReceiverTemplate(forwarder) {}

    function _processReport(bytes calldata report) internal override {
        (uint256 newReserve, uint256 newTime) = abi.decode(report, (uint256, uint256));
        require(newTime > updatedAt, "old report");
        reserve = newReserve;
        updatedAt = newTime;
    }
}
```

## 4. React to an event and read a chain

Swap the schedule for a log trigger, and the workflow starts when a contract emits an event.

```ts
import {
  bytesToHex, encodeCallMsg, EVMClient, getNetwork, handler, hexToBase64,
  LAST_FINALIZED_BLOCK_NUMBER, Runner, type EVMLog, type Runtime,
} from "@chainlink/cre-sdk";
import { decodeFunctionResult, encodeFunctionData, keccak256, parseAbi, toBytes, zeroAddress, type Address } from "viem";

type Config = { chainSelectorName: string; token: Address };

const evmFor = (config: Config) => {
  const network = getNetwork({ chainFamily: "evm", chainSelectorName: config.chainSelectorName });
  if (!network) throw new Error(`Unknown chain: ${config.chainSelectorName}`);
  return new EVMClient(network.chainSelector.selector);
};

const abi = parseAbi(["function totalSupply() view returns (uint256)"]);

const onTransfer = (runtime: Runtime<Config>, log: EVMLog): string => {
  const call = evmFor(runtime.config)
    .callContract(runtime, {
      call: encodeCallMsg({ from: zeroAddress, to: runtime.config.token, data: encodeFunctionData({ abi, functionName: "totalSupply" }) }),
      blockNumber: LAST_FINALIZED_BLOCK_NUMBER,
    })
    .result();
  const supply = decodeFunctionResult({ abi, functionName: "totalSupply", data: bytesToHex(call.data) });
  runtime.log(`Supply ${supply} after ${bytesToHex(log.txHash)}`);
  return supply.toString();
};

const initWorkflow = (config: Config) => [
  handler(
    evmFor(config).logTrigger({
      addresses: [hexToBase64(config.token)],
      topics: [{ values: [hexToBase64(keccak256(toBytes("Transfer(address,address,uint256)")))] }],
      confidence: "CONFIDENCE_LEVEL_FINALIZED",
    }),
    onTransfer,
  ),
];

export async function main() {
  const runner = await Runner.newRunner<Config>();
  await runner.run(initWorkflow);
}
```

## 5. Keep a secret

`secrets.yaml` maps a name in your code to an environment variable. The value never goes in the code.

```yaml
secretsNames:
  BANK_TOKEN:
    - BANK_TOKEN_VALUE   # the environment variable to read
```

```ts
const token = runtime.getSecret({ id: "BANK_TOKEN" }).result().value;
```

Read it inside the callback, and set `secrets-path` in `workflow.yaml` to `"../secrets.yaml"`.

## 6. Try it, then deploy it

```bash
cre workflow simulate reserve-proof --target staging-settings              # writes nothing
cre workflow simulate reserve-proof --target staging-settings --broadcast  # sends the test transaction

cre account access                                                         # ask for permission to deploy
cre workflow deploy reserve-proof --target staging-settings
cre workflow pause reserve-proof --target staging-settings
```

- **Simulating** needs an account and a test wallet key, but no approval.
- **Deploying** needs Chainlink's approval.
- **The Forwarder address differs.** Give the contract the MockForwarder's address for simulation and the KeystoneForwarder's for a real deployment. Both are in the [forwarder directory](https://docs.chain.link/cre/guides/workflow/using-evm-client/forwarder-directory).
- **Simulation can look better than reality.** The docs say its receiver status always reports success, so test the contract separately.

## Limits to plan for

| What | Limit |
|---|---|
| Schedule | Once every 30 seconds at most |
| One run | 5 minutes, 100 MB of memory |
| HTTP | 15 calls a run, 250 KB per response |
| Chain reads | 15 calls a run |
| Chain writes | 10 targets a run |

Limits change, so check the [current list](https://docs.chain.link/cre/service-quotas).

## Where it could fit in Jayverse

- **jKRW reserve.** Today one module of ours writes the bank balance. With CRE, many nodes would. Page: [jKRW](/live/jkrw)
- **Verex results.** A workflow could fetch a final score and settle a market. Page: [Verex](/live/verex)
- **Not for stock prices.** A Chainlink price feed already does that job, so there is no code to write. Page: [Weekend Price](/live/weekend)

CRE writes only to the chains it supports. The Jayverse devnet is a private chain, so these designs use the Sepolia testnet.

## Chainlink's own pages

- [CRE docs](https://docs.chain.link/cre) · [service limits](https://docs.chain.link/cre/service-quotas) · [release notes](https://docs.chain.link/cre/release-notes)
- [HTTP requests](https://docs.chain.link/cre/guides/workflow/using-http-client) · [writing to a chain](https://docs.chain.link/cre/guides/workflow/using-evm-client/onchain-write/writing-data-onchain) · [secrets](https://docs.chain.link/cre/guides/workflow/secrets)
- [Simulating](https://docs.chain.link/cre/guides/operations/simulating-workflows) · [deploying](https://docs.chain.link/cre/guides/operations/deploying-workflows)

Checked on 2026-12-21.

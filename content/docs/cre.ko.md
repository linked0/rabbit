# 코드로 보는 Chainlink CRE

CRE(Chainlink Runtime Environment)는 내가 쓴 코드를 Chainlink 노드 여러 대에서 돌려 줍니다. 코드는 API에서 값을 가져오고, 체인을 읽고, 체인에 쓸 수 있습니다. 결과마다 노드들이 합의하므로 서버 하나를 믿지 않아도 됩니다.

예전 Chainlink 서비스 두 개를 대신합니다. [Functions](https://docs.chain.link/chainlink-functions)는 2026년 6월 30일에, [Automation](https://docs.chain.link/chainlink-automation)은 2026년 6~7월에 지원이 끝났습니다.

**Jayverse에서는 아직 설계입니다.** 여기서 도는 CRE 워크플로는 없습니다. 아래 TypeScript 코드는 `@chainlink/cre-sdk` 1.25.0으로 타입 검사를 통과했지만, 실제로 돌려 보지는 않았습니다. 시나리오는 [지도의 CRE 탭](/live/stack?s=jayverse&tab=cre)에 있습니다.

## 다섯 가지 용어

| 용어 | 뜻 |
|---|---|
| **워크플로** | WebAssembly로 컴파일한 내 프로그램 |
| **트리거** | 시작시키는 것. 정해진 시각, HTTP 요청, 체인의 이벤트 |
| **콜백** | 트리거가 울리면 도는 함수. 실행과 실행 사이에 기억하는 것이 없다 |
| **캐퍼빌리티** | 노드들이 대신 해 주는 일. HTTP 요청, 체인 읽기, 체인 쓰기 |
| **합의** | 여러 답을 하나로 만드는 법. 중간값을 쓰거나, 모두 같아야 한다고 정한다 |

## 1. 준비하기

[Bun](https://bun.sh) 1.2.21 이상과 무료 CRE 계정이 필요합니다.

```bash
curl -sSL https://app.chain.link/cre/install.sh | bash
cre login
cre init            # TypeScript와 Hello World 템플릿을 고른다
cd reserve-proof && bun install
```

`project.yaml`에는 체인 주소를 적고, 워크플로마다 폴더와 설정을 따로 둡니다.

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

## 2. 워크플로 쓰기

한 시간마다 도는 예입니다. 은행 API에 잔액을 묻고, 그 잔액을 컨트랙트에 적습니다.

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

눈여겨볼 것 세 가지:

- **`.result()`가 답을 기다립니다.** CRE 코드는 `await` 대신 이것을 씁니다.
- **`fetchReserve`는 모든 노드에서 돕니다.** 숫자 하나를 돌려주므로 노드들이 중간값을 고를 수 있습니다. 경기 승자처럼 답이 똑같아야 하면 `consensusIdenticalAggregation`을 씁니다.
- **체인에 쓸 때는 서명한 보고서를 보냅니다.** 노드들이 함께 서명하고, Forwarder라는 Chainlink 컨트랙트가 서명을 확인한 다음 내 컨트랙트를 부릅니다.

## 3. 컨트랙트에서 받기

`ReceiverTemplate`은 Forwarder가 아닌 호출을 모두 거절합니다. 직접 쓸 것은 `_processReport`뿐입니다. 시각을 비교하는 줄은 예전 보고서가 다시 쓰이는 것을 막습니다.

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

## 4. 이벤트에 반응하고 체인 읽기

정해진 시각 대신 로그 트리거를 쓰면, 컨트랙트가 이벤트를 낼 때 워크플로가 시작됩니다.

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

## 5. 비밀 값 다루기

`secrets.yaml`은 코드에서 쓰는 이름을 환경 변수와 이어 줍니다. 값은 코드에 적지 않습니다.

```yaml
secretsNames:
  BANK_TOKEN:
    - BANK_TOKEN_VALUE   # the environment variable to read
```

```ts
const token = runtime.getSecret({ id: "BANK_TOKEN" }).result().value;
```

콜백 안에서 읽고, `workflow.yaml`의 `secrets-path`를 `"../secrets.yaml"`로 바꿉니다.

## 6. 돌려 보고 배포하기

```bash
cre workflow simulate reserve-proof --target staging-settings              # 체인에 쓰지 않는다
cre workflow simulate reserve-proof --target staging-settings --broadcast  # 시험 트랜잭션을 보낸다

cre account access                                                         # 배포 승인을 신청한다
cre workflow deploy reserve-proof --target staging-settings
cre workflow pause reserve-proof --target staging-settings
```

- **시뮬레이션**에는 계정과 시험용 지갑 키가 필요하고, 승인은 필요 없습니다.
- **배포**에는 Chainlink의 승인이 필요합니다.
- **Forwarder 주소가 다릅니다.** 시뮬레이션에서는 MockForwarder, 실제 배포에서는 KeystoneForwarder의 주소를 컨트랙트에 넣습니다. 둘 다 [Forwarder 목록](https://docs.chain.link/cre/guides/workflow/using-evm-client/forwarder-directory)에 있습니다.
- **시뮬레이션은 실제보다 좋아 보일 수 있습니다.** 문서에 따르면 받는 쪽 상태가 늘 성공으로 나오므로, 컨트랙트는 따로 테스트합니다.

## 미리 알아 둘 한도

| 무엇 | 한도 |
|---|---|
| 정해진 시각 실행 | 가장 잦아도 30초에 한 번 |
| 실행 한 번 | 5분, 메모리 100 MB |
| HTTP | 실행마다 15번, 응답 하나에 250 KB |
| 체인 읽기 | 실행마다 15번 |
| 체인 쓰기 | 실행마다 대상 10개 |

한도는 바뀌므로 [지금 목록](https://docs.chain.link/cre/service-quotas)을 확인하세요.

## Jayverse에서 쓸 만한 곳

- **jKRW 준비금.** 지금은 우리 모듈 하나가 은행 잔액을 적습니다. CRE를 쓰면 여러 노드가 적습니다. 페이지: [jKRW](/live/jkrw)
- **Verex 결과.** 워크플로가 최종 점수를 가져와 마켓을 정산할 수 있습니다. 페이지: [Verex](/live/verex)
- **주식 가격에는 필요 없습니다.** Chainlink 가격 피드가 이미 하는 일이라 쓸 코드가 없습니다. 페이지: [Weekend Price](/live/weekend)

CRE는 지원하는 체인에만 쓸 수 있습니다. Jayverse 데브넷은 따로 돌리는 체인이라, 이 설계들은 Sepolia 테스트넷을 씁니다.

## Chainlink 공식 페이지

- [CRE 문서](https://docs.chain.link/cre) · [서비스 한도](https://docs.chain.link/cre/service-quotas) · [릴리스 노트](https://docs.chain.link/cre/release-notes)
- [HTTP 요청](https://docs.chain.link/cre/guides/workflow/using-http-client) · [체인에 쓰기](https://docs.chain.link/cre/guides/workflow/using-evm-client/onchain-write/writing-data-onchain) · [비밀 값](https://docs.chain.link/cre/guides/workflow/secrets)
- [시뮬레이션](https://docs.chain.link/cre/guides/operations/simulating-workflows) · [배포](https://docs.chain.link/cre/guides/operations/deploying-workflows)

2026-12-21에 확인했습니다.

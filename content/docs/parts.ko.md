# 구성 요소

부분마다 표시가 있습니다. 표시는 [Jayverse 지도](/live/stack?s=jayverse)와 같은 데이터에서 나옵니다.

- **돌아감**: 지금 동작합니다.
- **일부만**: 일부만 되거나, 로컬 컴퓨터에서만 됩니다.
- **계획**: 설계입니다. 아직 도는 것이 없습니다.

## 입구

### Rabbit {{status:rabbit}}

지금 보고 있는 사이트, [www.jaylabs.xyz](https://www.jaylabs.xyz)입니다. 지도, 데모, 이 문서, 채팅이 들어 있습니다.

### Jay Chat과 jayi {{status:chat}}

이현재와 Jayverse에 대한 질문에 답하는 채팅입니다. jayi는 Jay의 컴퓨터에서 도는 오픈 AI 모델이라, 답하는 데 전기 요금만 듭니다. 그 컴퓨터가 꺼져 있거나 바쁘면 Anthropic의 Claude가 대신 답합니다.

### Agent Office {{status:=live}}

여러 AI 에이전트가 한 질문을 놓고 이야기해서 결론을 내는 페이지입니다. 방문자는 지난 대화를 읽을 수 있고, 새 대화는 주인만 시작할 수 있습니다.

### 자율 에이전트 {{status:agent}}

사람 대신 움직이는 에이전트가 둘 있습니다. 쇼핑 에이전트는 스토어의 가격을 보다가 정한 값까지 내려오면 삽니다. 트레이딩 에이전트는 소유자가 승인한 키로 Verex 매수 주문에 서명합니다. 둘 다 돈을 맡아 두지 않습니다. 돈은 소유자의 계정에서 바로 나가고, 금액과 기한은 체인이 지킵니다. 아직은 둘 다 로컬 체인에서만 돕니다.

## 서비스

### Verex {{status:verex}}

예측시장입니다. 앞으로 일어날 일에 대한 질문을 두고 "예"와 "아니오"를 사고팔며, 가격은 시장이 보는 가능성을 나타냅니다. 호가창이 있고, 언제나 가격을 내는 마켓메이커가 있고, 정산은 Jayverse 데브넷에서 합니다. 사이트: [verex.jaylabs.xyz](https://verex.jaylabs.xyz)

### Jayverse 지갑 {{status:wallet}}

서명하기 전에 트랜잭션을 미리 돌려 보는 지갑입니다. 계정에서 무엇이 나가고, 무엇이 들어오고, 무엇이 위험해 보이는지 쉬운 말로 알려 줍니다. 사이트: [wallet.jaylabs.xyz](https://wallet.jaylabs.xyz)

### JYVE 토큰과 거래소 {{status:exchange}}

JYVE는 Jayverse의 자체 토큰입니다. 거래소는 풀에서 JYVE와 jUSD를 바꿔 주고, 풀에 든 두 토큰의 비율이 곧 가격입니다. 수수료는 0.30%입니다. 실제로 도는 컨트랙트는 Sepolia 테스트넷에 있습니다. 사이트: [exchange.jaylabs.xyz](https://exchange.jaylabs.xyz)

### DeFi, jeETH {{status:defi}}

EtherFi의 리퀴드 스테이킹을 공부하려고 처음부터 다시 만든 것입니다. 잔고가 늘어나는 스테이킹 토큰(jeETH), 감싼 버전(jweETH), 흉내만 낸 리스테이킹, 출금 대기열이 있습니다. 사이트: [defi.jaylabs.xyz](https://defi.jaylabs.xyz)

### JYVE 브리지 {{status:bridge}}

데브넷과 Sepolia 사이로 JYVE를 옮기려는 브리지인데, 아직 설계입니다. 지금 도는 것은 로컬 데모 [Bridge & Swap](/live/bridge)입니다. 시험 체인 하나에서 다른 시험 체인으로 jUSD를 보내고, 도착하면 바꿉니다.

### Jayverse 스토어 {{status:store}}

황금 당근 하나를 jUSD에 파는 가게입니다. 사람이 지갑으로 살 수도 있고, 쇼핑 에이전트가 대신 살 수도 있습니다. 로컬 체인에서만 돌아서, 방문자는 [스토어](/store)를 구경할 수는 있지만 아직 살 수는 없습니다.

### jKRW, 원화 스테이블코인 {{status:issuer}}

하나에 1원인 스테이블코인입니다. 가상의 은행, 준비금 확인, 심사, 송금 서비스가 함께 있습니다. 로컬 데모로 돌고, 설명은 [jKRW](/live/jkrw)에 있습니다. 법원 명령에 따른 동결과 여러 명의 서명은 아직 설계입니다.

### JYSE {{status:=live}}

Jay Stock Exchange, 지어낸 증권거래소입니다. 데모들이 주식의 공식 가격을 여기에 물어봅니다. [JYSE](/jyse)의 회사와 가격은 모두 만든 것이고, 거기서 거래할 수는 없습니다.

### x402 상점과 facilitator {{status:shop}}

에이전트가 돈을 내고 쓰는 API입니다. JYVE 가격 견적 하나가 0.01 jUSD입니다. x402는 웹 요청 안에서 바로 값을 내는 방식이고, facilitator는 그 결제를 확인하고 정산합니다. 아직은 둘 다 로컬 컴퓨터에서만 됩니다.

### 거리 게임과 Rabbit Hole {{status:street}}

결제 에이전트가 한 일을 3D 거리의 게시판에서 다시 보여 줍니다. 지금 일어나는 일이 아니라 저장해 둔 표본을 재생합니다. 사이트: [game.jaylabs.xyz](https://game.jaylabs.xyz)

### Number {{status:number}}

주인만 쓰는 수학·투자 작업대입니다. 아직은 빈 페이지만 떠 있습니다.

## 체인

Jayverse는 시험용 체인 세 곳에서 돌아갑니다. 자체 데브넷, 공개 테스트넷 Sepolia, 개발자 컴퓨터의 로컬 체인입니다. 진짜 돈이 오가는 메인넷에서는 아무것도 돌리지 않습니다.

### Jayverse 데브넷 {{status:devnet}}

체인 번호 313370, 클라우드 서비스가 함께 쓰는 시험 체인입니다. 정해진 블록에서 Sepolia를 복사해 만들었고, 시험용 ETH를 나눠 주는 faucet이 있습니다.

### Ethereum Sepolia {{status:sepolia}}

Ethereum의 공개 테스트넷입니다. 거래소, DeFi 앱, 여러 지갑 데모가 씁니다.

### 로컬 시험 체인 {{status:=partial}}

개발자의 컴퓨터에서 도는 체인입니다. 새 데모는 여기서 먼저 돕니다. Bridge & Swap, jKRW, Hook Trap, Combo Vault, Weekend Price가 그렇습니다. 공개 사이트의 해당 페이지는 데모를 설명만 하고 실제로 돌리지는 않습니다.

## 계획만 있는 것

지도에는 있지만 Jayverse가 아직 돌리거나 연결하지 않은 칸입니다. 전체 설계가 어떻게 움직일지 보여 주려고 그렸습니다: {{plans}}.

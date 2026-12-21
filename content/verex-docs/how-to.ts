import type { VerexDoc } from "@/lib/verex-docs";

export const howTo: VerexDoc = {
  slug: "how-to",
  group: "guide",
  content: {
    en: {
      title: "How to use Verex",
      summary: "From connecting a wallet to collecting a win, step by step.",
      lead: "Verex is a demo prediction market. You buy a share in an outcome; if it happens, the share pays $1. Everything here uses test tokens, so nothing can be won or lost. This page walks through the whole round.",
      sections: [
        {
          id: "wallet",
          heading: "1 · Connect a wallet",
          blocks: [
            { p: "Press **Connect wallet** at the top right and pick one. You can look around without a wallet; you need one only to trade." },
            {
              ul: [
                "**Your browser wallet** (Jayverse Wallet, MetaMask and others that announce themselves to the page). It asks you to approve the connection and, if needed, to switch to Verex's network.",
                "**Verex wallet**: a test key made and kept in this browser, offered on test networks. It is the quickest way to try things out, and it is only for test tokens.",
                "**Demo wallets**: offered on a local chain only. The server signs for them.",
              ],
            },
            { p: "With your own wallet you can also choose the account that trades: the wallet itself, a Safe, or a smart account. The last two need no gas." },
          ],
        },
        {
          id: "funds",
          heading: "2 · Get test money",
          blocks: [
            { p: "Press **Get test jUSD** to receive 1,000 jUSD. The balance beside the button changes a moment later. On the Jayverse devnet you can also get test ETH for gas from the wallet menu." },
            { p: "[Add funds](/live/verex/funding) shows your balance and the same button. A demo wallet can also try a card payment there, in Stripe's test mode; no real charge is made." },
          ],
        },
        {
          id: "approve",
          heading: "3 · Approve once",
          blocks: [
            { p: "The first time an account trades, the panel asks you to **approve for trading**. This lets the exchange contract move your jUSD and outcome tokens when one of your orders fills. It is needed once per account. A Safe or smart account does it without gas." },
          ],
        },
        {
          id: "trade",
          heading: "4 · Place an order",
          blocks: [
            { p: "Open a market, pick **Yes** or **No**, then **Buy** or **Sell**. Enter how many shares you want and the price you accept, from 1¢ to 99¢. The price is also the market's estimate: 63¢ means about 63%." },
            {
              ul: [
                "**A price that fills now.** If your price meets the best offer, the order fills at once. The button next to the price field sets such a price for you.",
                "**A price that waits.** Otherwise the order rests in the order book until somebody takes it.",
              ],
            },
            { p: "Your wallet shows the order and you sign it. Signing costs no gas. After a fill, the operator settles the matched pair on the chain, and the line under the order changes from *settling on-chain…* to *settled on-chain*." },
          ],
        },
        {
          id: "cancel",
          heading: "5 · Cancel an order that waits",
          blocks: [
            { p: "Orders that wait are listed under **Your open orders** on the market page. **Cancel** asks for a signature, so nobody else can cancel your order. If part of it has filled already, only the rest is cancelled." },
          ],
        },
        {
          id: "groups",
          heading: "6 · Questions with many answers",
          blocks: [
            { p: "*“Who will win the 2026 World Series?”* has many candidates. Each candidate is a Yes/No market of its own, and the group keeps their chances adding up to 100%: when one is bought, the others move. Click a candidate to trade it." },
          ],
        },
        {
          id: "portfolio",
          heading: "7 · Portfolio and winnings",
          blocks: [
            { p: "[Portfolio](/live/verex/portfolio) lists your balance, your positions with their cost and profit, and your history. When a market is decided, the position shows **WON** or **LOST**. Press **Redeem** on a win to turn each winning share into 1 jUSD." },
            { p: "A market can also end without a winner. Then every share pays $0.50." },
          ],
        },
        {
          id: "paused",
          heading: "When trading is off",
          blocks: [
            { p: "Sometimes the test network is being reset or does not answer. A banner then says that trading is paused, and the order buttons are off. You can still browse the markets, and the banner goes away by itself when the network is back." },
            { note: "Who decides the result, and why you can check it yourself, is explained in [Resolution & the UMA oracle](/live/verex/docs/resolution-uma)." },
          ],
        },
      ],
    },
    ko: {
      title: "Verex 사용법",
      summary: "지갑 연결부터 당첨금 받기까지 순서대로 안내합니다.",
      lead: "Verex는 데모 예측 시장입니다. 어떤 결과의 몫을 사 두면, 그 일이 실제로 일어났을 때 하나에 $1를 받습니다. 모두 테스트 토큰이라 실제로 벌거나 잃는 돈은 없습니다. 이 페이지는 처음부터 끝까지 한 바퀴를 안내합니다.",
      sections: [
        {
          id: "wallet",
          heading: "1 · 지갑 연결하기",
          blocks: [
            { p: "오른쪽 위의 **지갑 연결**을 눌러 하나를 고르세요. 둘러보기만 할 때는 지갑이 필요 없고, 거래할 때만 필요합니다." },
            {
              ul: [
                "**브라우저 지갑**(Jayverse Wallet, MetaMask처럼 페이지에 자신을 알리는 지갑). 연결을 승인해 달라고 하고, 필요하면 Verex의 네트워크로 바꿔 달라고 합니다.",
                "**Verex 지갑**: 이 브라우저 안에서 만들어 보관하는 테스트용 키입니다. 테스트 네트워크에서만 나옵니다. 가장 빨리 써 볼 수 있지만 테스트 토큰만 넣으세요.",
                "**데모 지갑**: 로컬 체인에서만 나옵니다. 서버가 대신 서명합니다.",
              ],
            },
            { p: "내 지갑을 쓰면 거래할 계정도 고를 수 있습니다. 지갑 그대로, Safe, 스마트 계정 중 하나이고, 뒤의 둘은 가스비가 들지 않습니다." },
          ],
        },
        {
          id: "funds",
          heading: "2 · 테스트용 돈 받기",
          blocks: [
            { p: "**시험용 jUSD 받기**를 누르면 1,000 jUSD가 들어옵니다. 버튼 옆의 잔액이 잠시 뒤에 바뀝니다. Jayverse 데브넷에서는 지갑 메뉴에서 가스비로 쓸 테스트 ETH도 받을 수 있습니다." },
            { p: "[잔액 충전](/live/verex/funding)에서는 잔액을 보고 같은 버튼을 쓸 수 있습니다. 데모 지갑이라면 Stripe 테스트 모드의 카드 결제도 해 볼 수 있고, 실제로 청구되지는 않습니다." },
          ],
        },
        {
          id: "approve",
          heading: "3 · 한 번만 승인하기",
          blocks: [
            { p: "계정으로 처음 거래할 때 **거래 승인**을 요청합니다. 주문이 체결될 때 거래소 컨트랙트가 내 jUSD와 결과 토큰을 옮길 수 있게 허용하는 일입니다. 계정마다 한 번이면 되고, Safe나 스마트 계정은 가스비 없이 처리됩니다." },
          ],
        },
        {
          id: "trade",
          heading: "4 · 주문 내기",
          blocks: [
            { p: "마켓을 열고 **Yes**나 **No**를 고른 뒤 **매수**나 **매도**를 고르세요. 원하는 수량과 받아들일 가격(1¢~99¢)을 넣습니다. 가격은 시장이 보는 확률이기도 합니다. 63¢이면 약 63%라는 뜻입니다." },
            {
              ul: [
                "**바로 체결되는 가격.** 내 가격이 가장 좋은 호가와 만나면 즉시 체결됩니다. 가격 칸 옆의 버튼이 그런 가격을 넣어 줍니다.",
                "**기다리는 가격.** 만나지 않으면 누군가 받아 줄 때까지 호가창에서 기다립니다.",
              ],
            },
            { p: "지갑에 주문 내용이 나오면 서명하세요. 서명에는 가스비가 들지 않습니다. 체결되면 운영자가 그 거래를 체인에서 정산하고, 주문 아래의 표시가 *온체인 정산 중…*에서 *온체인 정산 완료*로 바뀝니다." },
          ],
        },
        {
          id: "cancel",
          heading: "5 · 기다리는 주문 취소하기",
          blocks: [
            { p: "기다리는 주문은 마켓 페이지의 **내 미체결 주문**에 나옵니다. **취소**를 누르면 서명을 요청하므로, 다른 사람은 내 주문을 취소할 수 없습니다. 일부가 이미 체결됐다면 남은 만큼만 취소됩니다." },
          ],
        },
        {
          id: "groups",
          heading: "6 · 답이 여러 개인 질문",
          blocks: [
            { p: "*“2026 월드시리즈 우승팀은?”* 같은 질문에는 후보가 많습니다. 후보 하나하나가 Yes/No 마켓이고, 그룹은 확률의 합을 100%로 맞춥니다. 한 후보를 사면 나머지의 확률도 움직입니다. 후보를 누르면 그 후보를 거래할 수 있습니다." },
          ],
        },
        {
          id: "portfolio",
          heading: "7 · 포트폴리오와 당첨금",
          blocks: [
            { p: "[포트폴리오](/live/verex/portfolio)에는 잔액, 매입 금액과 손익이 붙은 보유 포지션, 거래 내역이 나옵니다. 마켓의 결과가 정해지면 포지션에 **적중**이나 **미적중**이 표시됩니다. 적중한 포지션에서 **정산 받기**를 누르면 토큰 하나가 1 jUSD로 바뀝니다." },
            { p: "승자 없이 끝나는 마켓도 있습니다. 그때는 모든 토큰이 하나에 $0.50씩 지급됩니다." },
          ],
        },
        {
          id: "paused",
          heading: "거래가 멈췄을 때",
          blocks: [
            { p: "테스트 네트워크를 초기화하는 중이거나 네트워크가 응답하지 않을 때가 있습니다. 그러면 거래가 일시 중지됐다는 안내가 나오고 주문 버튼이 꺼집니다. 마켓은 계속 둘러볼 수 있고, 네트워크가 돌아오면 안내는 저절로 사라집니다." },
            { note: "결과를 누가 정하는지, 왜 직접 확인할 수 있는지는 [결과 확정과 UMA 오라클](/live/verex/docs/resolution-uma)에서 설명합니다." },
          ],
        },
      ],
    },
  },
};

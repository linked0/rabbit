import { http, type HttpTransportConfig } from "viem";

// 서버에서 체인에 물을 때 쓰는 연결. viem 의 `http` 와 같고, Next 의 fetch 캐시만 끈다 (2026-12-15, ST4).
//
// Next 14 는 서버 라우트 안의 POST 도 1년 동안 저장한다. `dynamic = "force-dynamic"` 으로는 꺼지지 않는다. 저장 키에는
// 요청 본문이 들어가는데, 본문의 JSON-RPC id 는 서버가 다시 뜨거나 파일이 다시 읽힐 때마다 처음부터 센다. 그래서 번호가
// 겹치면 **예전 답**이 지금 값인 것처럼 돌아온다. 실제로 재고 91개짜리 스토어가 첫 판매 전의 100개로 보였다.
// 남은 예산과 잔고도 같은 길로 읽으므로, 서버에서 체인을 읽는 코드는 이것을 쓴다.
export const freshHttp = (url: string, config: HttpTransportConfig = {}) =>
  http(url, { ...config, fetchOptions: { ...config.fetchOptions, cache: "no-store" } });

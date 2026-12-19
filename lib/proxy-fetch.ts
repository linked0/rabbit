import http from "node:http";
import { Readable } from "node:stream";

// fetch() 한 번을 HTTP 프록시를 거쳐 보낸다 — Cloud Run 에서 jay 의 Mac(jayi)으로 가는 요청만 쓴다
// (alice plan-rabbit-cloud-chat-via-local-llm S3). 컨테이너 안의 tailscaled 가 `--outbound-http-proxy-listen` 으로
// 루프백에 프록시를 열고, tailnet 주소로 가는 요청은 그 프록시만 알고 있다.
//
// **왜 HTTP_PROXY 를 컨테이너 전체에 걸지 않나.** 그러면 Claude·DB·텔레그램까지 tailscaled 를 거친다. tailscaled 가
// 죽거나 느려지면 jayi 만이 아니라 사이트 전체가 같이 아프다. jayi 요청 하나만 이 길로 보내면, 망가져도
// "jayi 가 안 됨 → Claude" 로 끝난다.
//
// 대상은 평문 http 뿐이다 (tailnet 안은 WireGuard 로 이미 암호화된다). 그래서 CONNECT 없이 요청 줄에 전체 주소를
// 쓰는 보통의 프록시 요청(absolute-form)으로 충분하다 — 새 의존성이 필요 없다.
export type ProxyInit = { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal };

export function fetchViaProxy(url: string, init: ProxyInit, proxy: string): Promise<Response> {
  const target = new URL(url);
  const via = new URL(proxy);
  if (target.protocol !== "http:") return Promise.reject(new Error("fetchViaProxy: only http targets"));
  const body = init.body === undefined ? undefined : Buffer.from(init.body, "utf8");
  return new Promise<Response>((resolve, reject) => {
    const req = http.request(
      {
        host: via.hostname,
        port: Number(via.port || 80),
        method: init.method,
        path: target.href, // absolute-form: 프록시에게 어디로 갈지 알려 준다
        headers: { ...init.headers, host: target.host, ...(body ? { "content-length": String(body.length) } : {}) },
        signal: init.signal,
      },
      (res) => {
        const headers = new Headers();
        for (const [k, v] of Object.entries(res.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
        const status = res.statusCode ?? 502;
        const hasBody = !(status === 204 || status === 304 || init.method === "HEAD");
        resolve(new Response(hasBody ? (Readable.toWeb(res) as ReadableStream<Uint8Array>) : null, { status, headers }));
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

/** 프록시가 있으면 그 길로, 없으면 보통의 fetch 로. */
export function fetchMaybeProxied(url: string, init: ProxyInit, proxy?: string): Promise<Response> {
  return proxy ? fetchViaProxy(url, init, proxy) : fetch(url, init);
}

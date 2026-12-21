// 요청한 사람의 주소와 출처. Jay Chat 라우트에 있던 것을 Verex 게이트와 함께 쓰려고 옮겼다 (2026-12-20).

// X-Forwarded-For 는 프록시가 **뒤에 덧붙인다**. 그래서 맨 앞 값은 호출자가 마음대로 쓸 수
// 있고, 맨 뒤 값만 우리 앞단이 쓴 값이다. 예전엔 [0] 을 키로 써서, 매 요청 가짜 IP 를 넣는
// 스크립트는 분당 제한에 **한 번도** 걸리지 않았다 (T1 §1.8).
// 앞에 로드밸런서를 두게 되면 신뢰 홉이 하나 늘어난다 — 그때 TRUSTED_PROXY_HOPS=1.
const TRUSTED_PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS || 0);
let loggedHops = false;

export function clientIp(req: Request): string {
  const parts = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  if (!loggedHops) {
    // 배포 뒤 한 번만, **IP 는 빼고** 홉 개수만 남긴다 — 신뢰 홉 설정이 맞는지 확인용.
    loggedHops = true;
    console.log(`client-ip: x-forwarded-for hops=${parts.length} trusted=${TRUSTED_PROXY_HOPS}`);
  }
  if (!parts.length) return "unknown";
  return parts[Math.max(0, parts.length - 1 - TRUSTED_PROXY_HOPS)] || "unknown";
}

// 다른 사이트가 방문자의 브라우저로 우리 API 를 부르지 못하게 한다 (§1.9 item 2).
// Origin 이 아예 없는 요청(서버 간 호출, curl)은 막지 않는다 — 그쪽은 횟수 제한이나 쿠키 검사가 맡는다.
export function foreignOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/** IPv4 는 /24, IPv6 는 /64 로 묶는다. 주소를 돌려도 보통 한 대역 안이다 (§1.9 item 1). */
export function ipPrefix(ip: string): string {
  if (!ip || ip === "unknown") return "unknown";
  if (ip.includes(":")) {
    const groups = ip.split(":");
    return groups.slice(0, 4).join(":") + "::/64";
  }
  const octets = ip.split(".");
  if (octets.length !== 4) return ip;
  return `${octets[0]}.${octets[1]}.${octets[2]}.0/24`;
}

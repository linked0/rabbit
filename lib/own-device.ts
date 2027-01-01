// 이 요청이 jay 의 것인가 (jay, 2027-01-01: "정말 외부 사용자에 의해서 클라우드 원더랜드에 접속한 사람에 대한 텔레그램 메시지를 받고 싶으니까, 우리집, 사무실, 노트북, 아이폰 등등에서 온거는 빼줄수 있어?").
//
// 관리자 로그인은 한 시간이면 끝나서(auth.ts SESSION_MAX_AGE) 그것만으로는 jay 의 다음 방문을 알아보지 못한다. 그래서 둘을 기억한다.
//   기기      관리자로 로그인한 브라우저에 서명한 쿠키를 심는다. 400일 가고(브라우저가 허락하는 가장 긴 시간), 올 때마다 늘어난다. 밖에서 통신사 망으로 접속한 아이폰도 이것으로 안다.
//   네트워크  그 쿠키가 있는 **컴퓨터**가 쓰는 네트워크. 그래서 집과 사무실에서는 로그인한 적 없는 기기도 빠진다. 폰이 쓰는 망은 기억하지 않는다: 통신사 주소 하나를 모르는 사람 여럿이 함께 쓴다.
// 네트워크는 주소가 아니라 비밀값으로 만든 해시로만 남기고, 30일 동안 jay 의 컴퓨터가 오지 않으면 잊는다. 그래서 집의 주소가 바뀌거나 카페에서 한 번 열어 본 것도 저절로 정리된다.
// 공개 사이트에서만 쓴다. 표를 읽지 못하면 모르는 사람으로 본다: 알림이 한 번 더 오는 쪽이, 진짜 방문자를 놓치는 쪽보다 낫다.
import { createHmac, timingSafeEqual } from "crypto";
import { clientIp } from "./client-ip";
import { prisma } from "./db";

export const OWN_COOKIE = "jv_own";
const COOKIE_DAYS = 400, NETWORK_DAYS = 30, DAY = 86_400_000;
const on = () => process.env.APP_MODE === "cloud" && Boolean(process.env.AUTH_SECRET);
const mac = (what: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`own-device:${what}`).digest("base64url");

/** The cookie that says "one of jay's devices": when it was given, and our signature. */
export const ownValue = (now = Date.now()) => `${now}.${mac(`cookie:${now}`)}`;
function marked(req: Request, now: number): boolean {
  const raw = req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${OWN_COOKIE}=([^;]+)`))?.[1], [at, sig] = raw?.split(".") ?? [];
  if (!at || !sig || !/^\d+$/.test(at) || now - Number(at) > COOKIE_DAYS * DAY) return false;
  const want = mac(`cookie:${at}`); return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}

/** Is this one of his devices, whoever shares its network? For his part of the day's money (app/api/jay-chat/route.ts): a house or an office may be let off an announcement, not a spending limit. */
export const ownDevice = (req: Request, now = Date.now()): boolean => on() && marked(req, now);

/** One home or office: a single IPv4 address, or an IPv6 /64. Only a hash of it leaves this function. */
export function networkOf(ip: string): string | null {
  const v4 = ip.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  if (v4) return mac(`net:${v4}`);
  if (!ip.includes(":")) return null;
  const [a, b] = ip.toLowerCase().split("::"), l = a ? a.split(":") : [], r = b ? b.split(":") : [], all = b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r];
  return mac(`net:${all.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}`);
}
const isComputer = (ua: string) => /Macintosh|Windows NT|X11|CrOS/.test(ua) && !/Mobile|Android|iPhone|iPad/.test(ua);

// 다른 작은 표들처럼 처음 쓸 때 스스로 만든다 (lib/town-questions.ts). schema.prisma 의 모델과 같게 적었다
let ready: Promise<unknown> | null = null;
const ensure = () => (ready ??= prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "OwnNetwork" ("net" TEXT NOT NULL, "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "OwnNetwork_pkey" PRIMARY KEY ("net"))`).catch((e) => { ready = null; throw e; }));
const quietly = async <T,>(does: () => Promise<T>, other: T): Promise<T> => { try { await ensure(); return await does(); } catch (e) { console.error("own-device: the table can't be used", e instanceof Error ? e.message.slice(0, 200) : e); return other; } };

/** Is this request jay's own: signed in as the owner, from a device that once was, or from a network one of his computers uses? */
export async function isOwn(req: Request, owner: boolean, now = Date.now()): Promise<boolean> {
  if (!on()) return owner;
  if (owner || marked(req, now)) return true;
  const net = networkOf(clientIp(req)); if (!net) return false;
  return quietly(async () => (await prisma.$queryRaw<unknown[]>`SELECT 1 FROM "OwnNetwork" WHERE "net" = ${net} AND "seenAt" > now() - make_interval(days => ${NETWORK_DAYS}::int)`).length > 0, false);
}

/** Remembers the device, and the network when it is a computer. Called where every page fetches its ticket. `cookie` is the Set-Cookie line, and `isNew` says the device wasn't known before. Null for everybody else. */
export async function markOwn(req: Request, owner: boolean, now = Date.now()): Promise<{ cookie: string; isNew: boolean } | null> {
  if (!on()) return null;
  const known = marked(req, now); if (!owner && !known) return null;
  const net = isComputer(req.headers.get("user-agent") ?? "") ? networkOf(clientIp(req)) : null;
  if (net) await quietly(async () => {
    await prisma.$executeRaw`INSERT INTO "OwnNetwork" ("net", "seenAt") VALUES (${net}, now()) ON CONFLICT ("net") DO UPDATE SET "seenAt" = now()`;
    await prisma.$executeRaw`DELETE FROM "OwnNetwork" WHERE "seenAt" < now() - make_interval(days => ${NETWORK_DAYS}::int)`;
  }, undefined);
  return { cookie: `${OWN_COOKIE}=${ownValue(now)}; Path=/; Max-Age=${COOKIE_DAYS * 86_400}; HttpOnly; SameSite=Lax; Secure`, isNew: !known };
}

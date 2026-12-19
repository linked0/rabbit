// /api/jkrw/* 의 공통 틀 (2026-12-19). demoRoute(로컬에서만, JSON 만) 위에 세 가지를 얹는다: 데이터베이스의 실패를 읽을 수 있는 말로,
// 바꾸는 일은 한 번에 하나씩, 콘솔은 소유자만.
import { Prisma } from "@prisma/client";
import { auth, isOwnerEmail } from "@/auth";
import { prisma } from "./db";
import { DemoError, demoRoute, oneAtATime } from "./demo-local";
import { ready } from "./jkrw-flow";
import { MISSING } from "./jkrw-scenarios";

const missing = (code: string) => new DemoError(code, [MISSING[code].text.en, MISSING[code].command].filter(Boolean).join(" "), 503);

/// 일을 하고, 데이터베이스가 없거나 테이블이 없으면 그렇게 말한다.
async function withDb<T>(work: () => Promise<T>): Promise<T> {
  if (!prisma.jkrwAudit) throw missing("no-tables"); // 스키마를 바꾼 뒤 클라이언트를 다시 만들지 않았거나 서버를 다시 켜지 않았다
  try {
    return await work();
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(e.code)) throw missing("no-tables");
    if (e instanceof Prisma.PrismaClientInitializationError) throw missing("db-down");
    throw e;
  }
}

/// 잔고나 기록을 바꾸는 일은 한 번에 하나씩. 둘이 겹치면 감사 기록의 번호가 갈라진다.
export const changing = <T>(work: () => Promise<T>) => oneAtATime("jkrw", async () => { await ready(); return work(); });

async function ownerOnly() {
  if (!isOwnerEmail((await auth())?.user?.email)) throw new DemoError("owner", "unauthorized — sign in as the owner at /login", 401);
}

/// 화면의 상태를 읽는다. 데모가 아직 설 수 없으면 실패 대신 {missing: 이유} 로 답하고, 화면이 할 일을 두 언어로 적는다.
export const readRoute = (req: Request, read: () => Promise<unknown>, owner = false) =>
  demoRoute(req, async () => {
    if (owner) await ownerOnly();
    return withDb(async () => { await ready(); return read(); }).catch((e) => {
      if (e instanceof DemoError && e.code in MISSING) return { missing: e.code };
      throw e;
    });
  });

export const changeRoute = (req: Request, work: () => Promise<unknown>, owner = false) =>
  demoRoute(req, async () => {
    if (owner) await ownerOnly();
    return withDb(() => changing(work));
  });

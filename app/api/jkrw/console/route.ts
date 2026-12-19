import { bodyOf, DemoError } from "@/lib/demo-local";
import { editRecord, restoreRecords, verifyAudit } from "@/lib/jkrw-audit";
import { approve, decide, freeze, start, stop } from "@/lib/jkrw-flow";
import { addressOf } from "@/lib/jkrw-input";
import { changeRoute, readRoute } from "@/lib/jkrw-route";
import { readConsole } from "@/lib/jkrw-state";
import { listAddress, unlistAddress } from "@/lib/jkrw-screening";

// 운영 콘솔 (N8). 읽기도 쓰기도 소유자만.
export const dynamic = "force-dynamic";

export const GET = (req: Request) => readRoute(req, readConsole, true);

// POST {do, …}. 운영자의 일: approve {ref} · allow · deny {id} · freeze · unfreeze {address} · verify.
// 데모 도우미: stop-bank · start-bank · list · unlist {address} · edit-record {seq} · restore-records.
export const POST = (req: Request) =>
  changeRoute(req, async () => {
    const b = await bodyOf(req);
    switch (b.do) {
      case "approve": await approve(String(b.ref)); break;
      case "allow": case "deny": await decide(String(b.id), b.do === "allow"); break;
      case "freeze": case "unfreeze": await freeze(addressOf(b.address), b.do === "freeze"); break;
      case "verify": return verifyAudit();
      case "stop-bank": await stop(); break;
      case "start-bank": await start(); break;
      case "list": await listAddress(addressOf(b.address)); break;
      case "unlist": await unlistAddress(addressOf(b.address)); break;
      case "edit-record": await editRecord(Number(b.seq)); break;
      case "restore-records": await restoreRecords(); break;
      default: throw new DemoError("do", "unknown action");
    }
    return { ok: true };
  }, true);

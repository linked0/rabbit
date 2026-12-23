import { zeroAddress } from "viem";
import { deskOf, PAGE_ISSUER, SCENARIO_ISSUER } from "@/lib/jbacked-chain";
import { custodyView, type CustodyState } from "@/lib/jcustody";
import { DemoError, demoRoute } from "@/lib/demo-local";

// JCustody 의 상태 (2026-12-23): JBacked 의 두 창구(손으로 하는 것, 마지막 시나리오의 것)마다 장부, 피드의 마지막 보고, 토큰의 총량.
export const dynamic = "force-dynamic";

async function readCustody(): Promise<CustodyState> {
  try {
    const [yours, scenario] = [await deskOf(PAGE_ISSUER), await deskOf(SCENARIO_ISSUER)];
    return {
      yours: yours.desk !== zeroAddress ? await custodyView(yours.feed, yours.token) : null,
      scenario: scenario.desk !== zeroAddress ? await custodyView(scenario.feed, scenario.token) : null,
    };
  } catch (e) {
    if (e instanceof DemoError) return { problem: e.code };
    throw e;
  }
}

export const GET = (req: Request) => demoRoute(req, readCustody);

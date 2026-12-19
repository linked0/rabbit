import { readState } from "@/lib/combo-chain";
import { demoRoute } from "@/lib/demo-local";

// Combo Vault 데모의 상태: 손으로 만지는 볼트와, 마지막 시나리오의 볼트.
export const dynamic = "force-dynamic";

export const GET = (req: Request) => demoRoute(req, readState);

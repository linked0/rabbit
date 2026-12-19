// /api/jkrw/* 로 들어온 값의 확인 (2026-12-19). 모양이 틀리면 400 으로 답한다.
import { getAddress, isAddress, isHex, type Address, type Hex } from "viem";
import { DemoError } from "./demo-local";
import type { Authorization } from "./jkrw-chain";

export function addressOf(v: unknown): Address {
  if (typeof v !== "string" || !isAddress(v, { strict: false })) throw new DemoError("address", "NotAnAddress");
  return getAddress(v);
}

export function hexOf(v: unknown): Hex {
  if (!isHex(v)) throw new DemoError("hex", "the signature must be a 0x hex string");
  return v;
}

function uintOf(v: unknown): bigint {
  if (!/^\d{1,77}$/.test(String(v))) throw new DemoError("number", "value, validAfter and validBefore must be whole numbers");
  return BigInt(String(v));
}

export function authorizationOf(v: unknown): Authorization {
  const a = (v ?? {}) as Record<string, unknown>;
  if (!isHex(a.nonce) || a.nonce.length !== 66) throw new DemoError("nonce", "the nonce must be 32 bytes of hex");
  return { from: addressOf(a.from), to: addressOf(a.to), value: uintOf(a.value), validAfter: uintOf(a.validAfter), validBefore: uintOf(a.validBefore), nonce: a.nonce };
}

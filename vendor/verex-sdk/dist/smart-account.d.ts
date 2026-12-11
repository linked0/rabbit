import type { Address, Hex } from "./types";
export declare const DELEGATOR_7702: Address;
export declare const DELEGATION_MANAGER: Address;
export declare const ENTRY_POINT_07: Address;
export declare const HYBRID_IMPL: Address;
export declare const SIMPLE_FACTORY: Address;
export declare const ENFORCERS: {
    readonly AllowedTargetsEnforcer: "0x7F20f61b1f09b08D970938F6fa563634d65c4EeB";
    readonly AllowedMethodsEnforcer: "0x2c21fD0Cb9DC8445CB3fb0DC5E7Bb0Aca01842B5";
    readonly AllowedCalldataEnforcer: "0xc2b0d624c1c4319760C96503BA27C347F3260f55";
    readonly ExactCalldataEnforcer: "0x99F2e9bF15ce5eC84685604836F71aB835DBBdED";
    readonly ValueLteEnforcer: "0x92Bf12322527cAA612fd31a0e810472BBB106A8F";
    readonly ERC20TransferAmountEnforcer: "0xf100b0819427117EcF76Ed94B358B1A5b5C6D2Fc";
    readonly TimestampEnforcer: "0x1046bb45C8d673d4ea75321280DB34899413c069";
    readonly LimitedCallsEnforcer: "0x04658B29F6b82ed55274221a06Fc97D318E25416";
    readonly NonceEnforcer: "0xDE4f2FAC4B3D87A1d9953Ca5FC09FCa7F366254f";
};
export declare const SAFE_L2_130: Address;
export declare const SAFE_FALLBACK_130: Address;
export declare const MULTISEND_CALL_ONLY_130: Address;
export declare const DESIGNATOR_PREFIX: Hex;
export declare function designatorFor(delegate: Address): Hex;
export declare function delegateOf(code: Hex | string | null | undefined): Address | null;
export declare function isAllowedEoaCode(code: Hex | string | null | undefined): boolean;
//# sourceMappingURL=smart-account.d.ts.map
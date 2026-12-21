import { type Address, type Hex } from "viem";
import type { KindConfig, KindContext, KindReadContext, RedeemRequest, RedeemResult } from "./wallet-kinds/types.js";
export declare const CTF_REDEEM_ABI: readonly [{
    readonly name: "redeemPositions";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "collateralToken";
    }, {
        readonly type: "bytes32";
        readonly name: "parentCollectionId";
    }, {
        readonly type: "bytes32";
        readonly name: "conditionId";
    }, {
        readonly type: "uint256[]";
        readonly name: "indexSets";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "payoutDenominator";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "conditionId";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "balanceOf";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "owner";
    }, {
        readonly type: "uint256";
        readonly name: "id";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}];
export type ExternalRedeemResult = RedeemResult;
export type RedeemMarket = {
    conditionId: Hex;
    yesTokenId: bigint;
    noTokenId: bigint;
};
export declare function redeemPreflight(ctx: KindReadContext, slug: string): Promise<RedeemMarket>;
export declare function redeemPositionsCall(config: Pick<KindConfig, "ctf" | "jusd">, conditionId: Hex): {
    to: Address;
    value: bigint;
    data: Hex;
};
export declare function reportRedeem(args: {
    slug: string;
    address: Address;
    txHash: Hex;
}): Promise<RedeemResult>;
export declare function redeemAsSender(ctx: KindContext, req: RedeemRequest): Promise<RedeemResult>;

import type { Account, WalletClient } from "viem";
import type { Address, Hex, Order, OrderDomain } from "./types";
export declare function limitAmountsE6(side: "BUY" | "SELL", sizeE6: bigint, price: number): {
    jusdE6: bigint;
    makerAmount: bigint;
    takerAmount: bigint;
};
export declare const ORDER_TYPES: {
    readonly Order: readonly [{
        readonly name: "salt";
        readonly type: "uint256";
    }, {
        readonly name: "maker";
        readonly type: "address";
    }, {
        readonly name: "signer";
        readonly type: "address";
    }, {
        readonly name: "taker";
        readonly type: "address";
    }, {
        readonly name: "tokenId";
        readonly type: "uint256";
    }, {
        readonly name: "makerAmount";
        readonly type: "uint256";
    }, {
        readonly name: "takerAmount";
        readonly type: "uint256";
    }, {
        readonly name: "expiration";
        readonly type: "uint256";
    }, {
        readonly name: "nonce";
        readonly type: "uint256";
    }, {
        readonly name: "feeRateBps";
        readonly type: "uint256";
    }, {
        readonly name: "side";
        readonly type: "uint8";
    }, {
        readonly name: "signatureType";
        readonly type: "uint8";
    }];
};
export declare function domainOf(domain: OrderDomain): {
    readonly name: "Polymarket CTF Exchange";
    readonly version: "1";
    readonly chainId: number;
    readonly verifyingContract: `0x${string}`;
};
export declare function orderTypedData(order: Order, domain: OrderDomain): {
    domain: {
        readonly name: "Polymarket CTF Exchange";
        readonly version: "1";
        readonly chainId: number;
        readonly verifyingContract: `0x${string}`;
    };
    types: {
        readonly Order: readonly [{
            readonly name: "salt";
            readonly type: "uint256";
        }, {
            readonly name: "maker";
            readonly type: "address";
        }, {
            readonly name: "signer";
            readonly type: "address";
        }, {
            readonly name: "taker";
            readonly type: "address";
        }, {
            readonly name: "tokenId";
            readonly type: "uint256";
        }, {
            readonly name: "makerAmount";
            readonly type: "uint256";
        }, {
            readonly name: "takerAmount";
            readonly type: "uint256";
        }, {
            readonly name: "expiration";
            readonly type: "uint256";
        }, {
            readonly name: "nonce";
            readonly type: "uint256";
        }, {
            readonly name: "feeRateBps";
            readonly type: "uint256";
        }, {
            readonly name: "side";
            readonly type: "uint8";
        }, {
            readonly name: "signatureType";
            readonly type: "uint8";
        }];
    };
    primaryType: "Order";
    message: {
        salt: bigint;
        maker: `0x${string}`;
        signer: `0x${string}`;
        taker: `0x${string}`;
        tokenId: bigint;
        makerAmount: bigint;
        takerAmount: bigint;
        expiration: bigint;
        nonce: bigint;
        feeRateBps: bigint;
        side: import("./types").Side;
        signatureType: import("./types").SignatureType;
    };
};
export declare function hashOrder(order: Order, domain: OrderDomain): Hex;
export declare function signOrder(order: Order, domain: OrderDomain, signer: Account | {
    privateKey: Hex;
} | WalletClient): Promise<Order>;
export declare function recoverOrderSigner(order: Order, domain: OrderDomain): Promise<Address>;
//# sourceMappingURL=orders.d.ts.map
import type { Account, WalletClient } from "viem";
import type { Address, Hex, OrderDomain } from "./types";
export declare const CANCEL_ORDER_TYPES: {
    readonly CancelOrder: readonly [{
        readonly name: "orderId";
        readonly type: "string";
    }, {
        readonly name: "deadline";
        readonly type: "uint256";
    }];
};
export declare const CANCEL_DEADLINE_MAX_SEC = 600;
export interface CancelOrderMessage {
    orderId: string;
    deadline: bigint;
}
export declare function cancelOrderTypedData(cancel: CancelOrderMessage, domain: OrderDomain): {
    domain: {
        readonly name: "Polymarket CTF Exchange";
        readonly version: "1";
        readonly chainId: number;
        readonly verifyingContract: `0x${string}`;
    };
    types: {
        readonly CancelOrder: readonly [{
            readonly name: "orderId";
            readonly type: "string";
        }, {
            readonly name: "deadline";
            readonly type: "uint256";
        }];
    };
    primaryType: "CancelOrder";
    message: {
        orderId: string;
        deadline: bigint;
    };
};
export declare function signCancelOrder(cancel: CancelOrderMessage, domain: OrderDomain, signer: Account | {
    privateKey: Hex;
} | WalletClient): Promise<Hex>;
export declare function recoverCancelSigner(cancel: CancelOrderMessage, domain: OrderDomain, signature: Hex): Promise<Address>;
//# sourceMappingURL=cancel.d.ts.map
import { type Address, type Hex, type LocalAccount, type PublicClient, type WalletClient } from "viem";
import { type SmartAccount } from "viem/account-abstraction";
export type AaEnv = {
    entryPoint: Address;
    simpleFactory: Address;
    hybridImpl: Address;
};
export declare const DEFAULT_AA_ENV: AaEnv;
export declare function aaEnvFrom(smartAccount: {
    entryPoint?: string;
    simpleFactory?: string;
    hybridImpl?: string;
} | null | undefined): AaEnv;
export declare const HYBRID_USER_OP_TYPES: {
    readonly PackedUserOperation: readonly [{
        readonly name: "sender";
        readonly type: "address";
    }, {
        readonly name: "nonce";
        readonly type: "uint256";
    }, {
        readonly name: "initCode";
        readonly type: "bytes";
    }, {
        readonly name: "callData";
        readonly type: "bytes";
    }, {
        readonly name: "accountGasLimits";
        readonly type: "bytes32";
    }, {
        readonly name: "preVerificationGas";
        readonly type: "uint256";
    }, {
        readonly name: "gasFees";
        readonly type: "bytes32";
    }, {
        readonly name: "paymasterAndData";
        readonly type: "bytes";
    }, {
        readonly name: "entryPoint";
        readonly type: "address";
    }];
};
export declare const HYBRID_STUB_SIGNATURE: Hex;
export declare function counterfactualHybrid(owner: Address, env?: AaEnv): Promise<{
    address: Address;
    factory: Address;
    factoryData: Hex;
}>;
export type HybridOwnerSigner = {
    kind: "wallet";
    client: WalletClient;
} | {
    kind: "local";
    account: LocalAccount;
};
export declare function ownerSignerFrom(walletClient: WalletClient): HybridOwnerSigner;
export declare function hybridAccount(args: {
    client: PublicClient;
    owner: Address;
    signer: HybridOwnerSigner;
    env?: AaEnv;
}): Promise<SmartAccount>;
export type UserOpCall = {
    to: Address;
    data: Hex;
    value?: bigint;
};
export type UserOpResult = {
    userOpHash: Hex;
    transactionHash: Hex;
    success: boolean;
    reason?: string;
};
export declare function sendUserOp(args: {
    account: SmartAccount;
    client: PublicClient;
    owner: Address;
    bundlerUrl: string;
    paymasterUrl: string;
    calls: readonly UserOpCall[];
    onSent?: (userOpHash: Hex) => void;
    timeoutMs?: number;
}): Promise<UserOpResult>;

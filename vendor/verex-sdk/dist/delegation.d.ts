import type { Address, Hex } from "./types";
export interface Caveat {
    enforcer: Address;
    terms: Hex;
    args: Hex;
}
export interface Delegation {
    delegate: Address;
    delegator: Address;
    authority: Hex;
    caveats: Caveat[];
    salt: Hex;
    signature: Hex;
}
export type SignedDelegation = Delegation & {
    signature: Hex;
};
export interface Execution {
    target: Address;
    value: bigint;
    callData: Hex;
}
export type DelegationTemplateKind = "jusdApprove" | "ctfApprove" | "redeem";
export interface DelegationTemplateParams {
    delegator: Address;
    delegate: Address;
    jusd: Address;
    ctf: Address;
    exchange: Address;
}
export interface ExecutionParams {
    jusd: Address;
    ctf: Address;
    exchange?: Address;
    conditionId?: Hex;
}
export declare const ROOT_AUTHORITY: Hex;
export declare const MODE_SINGLE_DEFAULT: Hex;
export declare const DELEGATION_TYPES: {
    readonly Delegation: readonly [{
        readonly name: "delegate";
        readonly type: "address";
    }, {
        readonly name: "delegator";
        readonly type: "address";
    }, {
        readonly name: "authority";
        readonly type: "bytes32";
    }, {
        readonly name: "caveats";
        readonly type: "Caveat[]";
    }, {
        readonly name: "salt";
        readonly type: "uint256";
    }];
    readonly Caveat: readonly [{
        readonly name: "enforcer";
        readonly type: "address";
    }, {
        readonly name: "terms";
        readonly type: "bytes";
    }];
};
export declare const DELEGATION_TYPEHASH: Hex;
export declare const CAVEAT_TYPEHASH: Hex;
export declare const DELEGATION_DOMAIN_NAME = "DelegationManager";
export declare const DELEGATION_DOMAIN_VERSION = "1";
export declare const DelegationManagerAbi: readonly [{
    readonly name: "redeemDelegations";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "bytes[]";
        readonly name: "_permissionContexts";
    }, {
        readonly type: "bytes32[]";
        readonly name: "_modes";
    }, {
        readonly type: "bytes[]";
        readonly name: "_executionCallDatas";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "disableDelegation";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "tuple";
        readonly components: readonly [{
            readonly type: "address";
            readonly name: "delegate";
        }, {
            readonly type: "address";
            readonly name: "delegator";
        }, {
            readonly type: "bytes32";
            readonly name: "authority";
        }, {
            readonly name: "caveats";
            readonly type: "tuple[]";
            readonly components: readonly [{
                readonly type: "address";
                readonly name: "enforcer";
            }, {
                readonly type: "bytes";
                readonly name: "terms";
            }, {
                readonly type: "bytes";
                readonly name: "args";
            }];
        }, {
            readonly type: "uint256";
            readonly name: "salt";
        }, {
            readonly type: "bytes";
            readonly name: "signature";
        }];
        readonly name: "_delegation";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "disabledDelegations";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "_delegationHash";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "getDelegationHash";
    readonly type: "function";
    readonly stateMutability: "pure";
    readonly inputs: readonly [{
        readonly type: "tuple";
        readonly components: readonly [{
            readonly type: "address";
            readonly name: "delegate";
        }, {
            readonly type: "address";
            readonly name: "delegator";
        }, {
            readonly type: "bytes32";
            readonly name: "authority";
        }, {
            readonly name: "caveats";
            readonly type: "tuple[]";
            readonly components: readonly [{
                readonly type: "address";
                readonly name: "enforcer";
            }, {
                readonly type: "bytes";
                readonly name: "terms";
            }, {
                readonly type: "bytes";
                readonly name: "args";
            }];
        }, {
            readonly type: "uint256";
            readonly name: "salt";
        }, {
            readonly type: "bytes";
            readonly name: "signature";
        }];
        readonly name: "_input";
    }];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "getDomainHash";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}];
export declare function allowedTargetsCaveat(targets: Address[]): Caveat;
export declare function allowedMethodsCaveat(methods: (Hex | string)[]): Caveat;
export declare function valueLteCaveat(maxValue: bigint): Caveat;
export declare function exactCalldataCaveat(calldata: Hex): Caveat;
export declare function allowedCalldataCaveat(startIndex: number, value: Hex): Caveat;
export declare function executionFor(kind: DelegationTemplateKind, params: ExecutionParams): Execution;
export declare function buildTemplate(kind: DelegationTemplateKind, params: DelegationTemplateParams): Delegation;
export declare function templateMismatch(d: unknown, kind: DelegationTemplateKind, params: DelegationTemplateParams): string | null;
export declare function isExpectedTemplate(d: unknown, kind: DelegationTemplateKind, params: DelegationTemplateParams): boolean;
export declare function delegationTypedData(d: Delegation, chainId: number, delegationManager?: Address): {
    domain: {
        name: string;
        version: string;
        chainId: number;
        verifyingContract: `0x${string}`;
    };
    types: {
        readonly Delegation: readonly [{
            readonly name: "delegate";
            readonly type: "address";
        }, {
            readonly name: "delegator";
            readonly type: "address";
        }, {
            readonly name: "authority";
            readonly type: "bytes32";
        }, {
            readonly name: "caveats";
            readonly type: "Caveat[]";
        }, {
            readonly name: "salt";
            readonly type: "uint256";
        }];
        readonly Caveat: readonly [{
            readonly name: "enforcer";
            readonly type: "address";
        }, {
            readonly name: "terms";
            readonly type: "bytes";
        }];
    };
    primaryType: "Delegation";
    message: {
        delegate: `0x${string}`;
        delegator: `0x${string}`;
        authority: `0x${string}`;
        caveats: {
            enforcer: `0x${string}`;
            terms: `0x${string}`;
        }[];
        salt: bigint;
    };
};
export declare function hashDelegation(d: Delegation): Hex;
export declare function encodeDelegations(delegations: Delegation[]): Hex;
export declare function encodeExecutionSingle(exec: Execution): Hex;
export declare function encodeRedeemDelegations(entries: {
    delegations: SignedDelegation[];
    execution: Execution;
}[]): Hex;
//# sourceMappingURL=delegation.d.ts.map
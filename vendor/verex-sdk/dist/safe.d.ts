import type { Address, Hex } from "./types";
export declare const VerexSafeFactoryAbi: readonly [{
    readonly name: "masterCopy";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "fallbackHandler";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "approvals";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "admin";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "domainSeparator";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "DOMAIN_TYPEHASH";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "NAME";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "string";
    }];
}, {
    readonly name: "CREATE_PROXY_TYPEHASH";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "getSalt";
    readonly type: "function";
    readonly stateMutability: "pure";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "user";
    }];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "computeProxyAddress";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "owner";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "getContractBytecode";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes";
    }];
}, {
    readonly name: "createProxy";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "paymentToken";
    }, {
        readonly type: "uint256";
        readonly name: "payment";
    }, {
        readonly type: "address";
        readonly name: "paymentReceiver";
    }, {
        readonly type: "tuple";
        readonly components: readonly [{
            readonly type: "uint8";
            readonly name: "v";
        }, {
            readonly type: "bytes32";
            readonly name: "r";
        }, {
            readonly type: "bytes32";
            readonly name: "s";
        }];
        readonly name: "createSig";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "setApprovals";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "_approvals";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "setAdmin";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "_admin";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "ProxyCreation";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "proxy";
    }, {
        readonly type: "address";
        readonly name: "owner";
    }];
}, {
    readonly name: "ApprovalsUpdated";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "oldApprovals";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "newApprovals";
        readonly indexed: true;
    }];
}, {
    readonly name: "AdminUpdated";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "oldAdmin";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "newAdmin";
        readonly indexed: true;
    }];
}];
export declare const SafeAbi: readonly [{
    readonly name: "execTransaction";
    readonly type: "function";
    readonly stateMutability: "payable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "to";
    }, {
        readonly type: "uint256";
        readonly name: "value";
    }, {
        readonly type: "bytes";
        readonly name: "data";
    }, {
        readonly type: "uint8";
        readonly name: "operation";
    }, {
        readonly type: "uint256";
        readonly name: "safeTxGas";
    }, {
        readonly type: "uint256";
        readonly name: "baseGas";
    }, {
        readonly type: "uint256";
        readonly name: "gasPrice";
    }, {
        readonly type: "address";
        readonly name: "gasToken";
    }, {
        readonly type: "address";
        readonly name: "refundReceiver";
    }, {
        readonly type: "bytes";
        readonly name: "signatures";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
        readonly name: "success";
    }];
}, {
    readonly name: "nonce";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getOwners";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address[]";
    }];
}, {
    readonly name: "getThreshold";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "isOwner";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "owner";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "getTransactionHash";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "to";
    }, {
        readonly type: "uint256";
        readonly name: "value";
    }, {
        readonly type: "bytes";
        readonly name: "data";
    }, {
        readonly type: "uint8";
        readonly name: "operation";
    }, {
        readonly type: "uint256";
        readonly name: "safeTxGas";
    }, {
        readonly type: "uint256";
        readonly name: "baseGas";
    }, {
        readonly type: "uint256";
        readonly name: "gasPrice";
    }, {
        readonly type: "address";
        readonly name: "gasToken";
    }, {
        readonly type: "address";
        readonly name: "refundReceiver";
    }, {
        readonly type: "uint256";
        readonly name: "_nonce";
    }];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "domainSeparator";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bytes32";
    }];
}, {
    readonly name: "VERSION";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "string";
    }];
}, {
    readonly name: "ExecutionSuccess";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "txHash";
    }, {
        readonly type: "uint256";
        readonly name: "payment";
    }];
}, {
    readonly name: "ExecutionFailure";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "txHash";
    }, {
        readonly type: "uint256";
        readonly name: "payment";
    }];
}];
export declare const MultiSendAbi: readonly [{
    readonly name: "multiSend";
    readonly type: "function";
    readonly stateMutability: "payable";
    readonly inputs: readonly [{
        readonly type: "bytes";
        readonly name: "transactions";
    }];
    readonly outputs: readonly [];
}];
export declare const SAFE_FACTORY_DOMAIN_NAME = "Polymarket Contract Proxy Factory";
export declare const CREATE_PROXY_TYPES: {
    readonly CreateProxy: readonly [{
        readonly name: "paymentToken";
        readonly type: "address";
    }, {
        readonly name: "payment";
        readonly type: "uint256";
    }, {
        readonly name: "paymentReceiver";
        readonly type: "address";
    }];
};
export declare const CREATE_PROXY_TYPEHASH: Hex;
export declare function createProxyTypedData(args: {
    factory: Address;
    chainId: number;
}): {
    domain: {
        name: string;
        chainId: number;
        verifyingContract: `0x${string}`;
    };
    types: {
        readonly CreateProxy: readonly [{
            readonly name: "paymentToken";
            readonly type: "address";
        }, {
            readonly name: "payment";
            readonly type: "uint256";
        }, {
            readonly name: "paymentReceiver";
            readonly type: "address";
        }];
    };
    primaryType: "CreateProxy";
    message: {
        paymentToken: "0x0000000000000000000000000000000000000000";
        payment: bigint;
        paymentReceiver: "0x0000000000000000000000000000000000000000";
    };
};
export declare function signatureToVrs(signature: Hex): {
    v: number;
    r: Hex;
    s: Hex;
};
export interface SafeTx {
    to: Address;
    value: bigint;
    data: Hex;
    operation: 0 | 1;
    safeTxGas: bigint;
    baseGas: bigint;
    gasPrice: bigint;
    gasToken: Address;
    refundReceiver: Address;
    nonce: bigint;
}
export declare const SAFE_TX_TYPES: {
    readonly SafeTx: readonly [{
        readonly name: "to";
        readonly type: "address";
    }, {
        readonly name: "value";
        readonly type: "uint256";
    }, {
        readonly name: "data";
        readonly type: "bytes";
    }, {
        readonly name: "operation";
        readonly type: "uint8";
    }, {
        readonly name: "safeTxGas";
        readonly type: "uint256";
    }, {
        readonly name: "baseGas";
        readonly type: "uint256";
    }, {
        readonly name: "gasPrice";
        readonly type: "uint256";
    }, {
        readonly name: "gasToken";
        readonly type: "address";
    }, {
        readonly name: "refundReceiver";
        readonly type: "address";
    }, {
        readonly name: "nonce";
        readonly type: "uint256";
    }];
};
export declare const SAFE_TX_TYPEHASH: Hex;
export declare const SAFE_DOMAIN_TYPEHASH: Hex;
export declare function buildSafeTx(args: {
    to: Address;
    data: Hex;
    nonce: bigint;
    value?: bigint;
    operation?: 0 | 1;
}): SafeTx;
export declare function safeTxTypedData(args: {
    safe: Address;
    chainId: number;
    tx: SafeTx;
}): {
    domain: {
        chainId: number;
        verifyingContract: `0x${string}`;
    };
    types: {
        readonly SafeTx: readonly [{
            readonly name: "to";
            readonly type: "address";
        }, {
            readonly name: "value";
            readonly type: "uint256";
        }, {
            readonly name: "data";
            readonly type: "bytes";
        }, {
            readonly name: "operation";
            readonly type: "uint8";
        }, {
            readonly name: "safeTxGas";
            readonly type: "uint256";
        }, {
            readonly name: "baseGas";
            readonly type: "uint256";
        }, {
            readonly name: "gasPrice";
            readonly type: "uint256";
        }, {
            readonly name: "gasToken";
            readonly type: "address";
        }, {
            readonly name: "refundReceiver";
            readonly type: "address";
        }, {
            readonly name: "nonce";
            readonly type: "uint256";
        }];
    };
    primaryType: "SafeTx";
    message: {
        to: `0x${string}`;
        value: bigint;
        data: `0x${string}`;
        operation: 0 | 1;
        safeTxGas: bigint;
        baseGas: bigint;
        gasPrice: bigint;
        gasToken: `0x${string}`;
        refundReceiver: `0x${string}`;
        nonce: bigint;
    };
};
export declare function encodeExecTransaction(tx: SafeTx, signatures: Hex): Hex;
export interface MultiSendCall {
    to: Address;
    data: Hex;
    value?: bigint;
    operation?: 0 | 1;
}
export declare function encodeMultiSendTransactions(calls: MultiSendCall[]): Hex;
export declare function encodeMultiSend(calls: MultiSendCall[]): Hex;
//# sourceMappingURL=safe.d.ts.map
export type ApprovalRead = {
    allowance: bigint;
    ctfApproved: boolean;
};
export type ApprovalShortfall = {
    jusd: boolean;
    ctf: boolean;
    allowanceLow: boolean;
    blocking: boolean;
};
export declare function approvalShortfall(read: ApprovalRead, side: "BUY" | "SELL", requiredJusdE6: bigint): ApprovalShortfall;
export declare function approveAmountE6(requiredJusdE6: bigint, standardE6: bigint): bigint;

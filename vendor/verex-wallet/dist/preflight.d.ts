import type { ApiConfig } from "./api.js";
export type MissingContract = {
    name: string;
    address: string;
};
export declare function tradingPause(config: ApiConfig | null | undefined): {
    missing: MissingContract[];
    unanswered: boolean;
} | null;

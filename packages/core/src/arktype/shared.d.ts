import type { PopType } from "@schema-pop/schema";
export declare const POP_META_KEYS: readonly ["size", "align", "scale", "addr", "isBinary", "obsolete", "obsoleteReason", "renamedFrom", "originalType"];
export type PopMetaKey = (typeof POP_META_KEYS)[number];
/**
 * Represents the internal ArkType node structure in JSON format.
 * Used for lossless reverse-engineering of schemas.
 */
export interface ArkNodeJson {
    meta?: Record<string, unknown>;
    domain?: string | {
        domain: string;
    };
    proto?: string;
    branches?: unknown[];
    sequence?: unknown;
    minLength?: number | {
        rule: number;
    };
    maxLength?: number | {
        rule: number;
    };
    required?: {
        key: string;
        value: unknown;
    }[];
    optional?: {
        key: string;
        value: unknown;
        default?: unknown;
    }[];
    pattern?: string | string[];
    min?: number | {
        rule: number;
    };
    max?: number | {
        rule: number;
    };
    divisor?: number | {
        rule: number;
    };
    unit?: unknown;
    [key: string]: unknown;
}
export type ArkPopMeta = {
    SCHEMA_POP_KIND?: "binary" | "bitwise" | "reserved" | "rich";
    type?: string;
    ref?: string;
    description?: string;
    default?: unknown;
} & Partial<Record<PopMetaKey, unknown>>;
export declare function applyCommonMeta(def: PopType, meta: ArkPopMeta): ArkPopMeta;
//# sourceMappingURL=shared.d.ts.map
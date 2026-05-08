import { Module, type Type as ArkType } from "arktype";
import type { PopSchema, PopType } from "@schema-pop/schema";
export type FromArktypeOpts = {
    label?: string;
    scopeExports?: Record<string, ArkType>;
    scopeId?: string;
    aliases?: string[];
    skipName?: string;
};
/**
 * Decode an ArkType schema into a PopType descriptor.
 */
export declare function fromArktype(t: ArkType, opts?: FromArktypeOpts): PopType;
/**
 * Convert a complete ArkType Module (record of types) into a PopSchema.
 */
export declare function fromModule(module: Module): PopSchema;
//# sourceMappingURL=fromArktype.d.ts.map
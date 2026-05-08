import { type Type as ArkType } from "arktype";
import type { PopType } from "@schema-pop/schema";
/**
 * Encode a `PopType` descriptor as an ArkType schema.
 * Uses string expressions where possible for better performance and TS compatibility.
 */
export declare function toArktype(def: PopType): ArkType;
//# sourceMappingURL=toArktype.d.ts.map
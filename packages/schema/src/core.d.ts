export declare const SCHEMA_POP_KIND = " _pop_kind";
declare global {
    interface ArkEnv {
        meta(): {
            SCHEMA_POP_KIND?: "bitwise" | "binary" | "reserved";
            size?: number;
            align?: number;
            type?: string;
            scale?: number;
            addr?: number;
            isBinary?: boolean;
            description?: string;
            obsolete?: boolean;
            obsoleteReason?: string;
            renamedFrom?: string;
            originalType?: string;
        };
    }
}
/**
 * Attaches a text description to the field metadata.
 */
export declare const Describe: import("arktype").Generic<[["t", unknown], ["d", string]], {
    body: never;
    constraints: [t: unknown, d: string];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Binary metadata wrapper
 */
export declare const Binary: import("arktype").Generic<[["t", unknown], ["size", number], ["align", number], ["type", string]], {
    body: never;
    constraints: [t: unknown, size: number, align: number, type: string];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Wrapper for bit-packed fields
 */
export declare const Bit: import("arktype").Generic<[["t", unknown], ["size", number]], {
    body: never;
    constraints: [t: unknown, size: number];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Defines a reserved block of memory that is not exposed to the user API.
 */
export declare const Reserved: import("arktype").Generic<[["t", unknown], ["size", number]], {
    body: never;
    constraints: [];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Defines a physical scaling factor for values (e.g., raw integer to float representation).
 */
export declare const Scale: import("arktype").Generic<[["t", unknown], ["s", number]], {
    body: never;
    constraints: [t: unknown, s: number];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Forces a specific memory offset for the field.
 */
export declare const At: import("arktype").Generic<[["t", unknown], ["addr", number]], {
    body: never;
    constraints: [t: unknown, addr: number];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Marks the field or type as obsolete. Pass an optional reason string —
 * exporters render this as language-native deprecation (Rust #[deprecated],
 * C++ [[deprecated]], TS JSDoc deprecated  OpenAPI deprecated: true) and
 * docs surface it as a strikethrough/pill.
 */
export declare const Obsolete: import("arktype").Generic<[["t", unknown], ["reason", string]], {
    body: never;
    constraints: [t: unknown, reason: string];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Marks a field/type as renamed in this schema version: in the previous
 * version it was called `oldName`. Migration emit uses this to map values
 * across the rename instead of treating the change as (removed, added).
 *
 * The marker affects migration metadata only — the v2 layout/output is
 * identical to the un-marked version. The marker resets per migration step;
 * v3 doesn't need to know what v1 called the field, only what v2 called it.
 */
export declare const Renamed: import("arktype").Generic<[["t", unknown], ["oldName", string]], {
    body: never;
    constraints: [t: unknown, oldName: string];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
/**
 * Records the source-language spelling for a type the schema-pop pipeline
 * couldn't resolve into a native shape — typically set by importers
 * (clang_importer / treesitter_importer) when they hit a system typedef
 * outside the bundled scopes (`size_t`, `const char *`, project-local
 * templates, etc.).
 *
 * Round-trips as arktype meta `originalType: 'X'`. Binary-language
 * exporters (c, cpp, rust) with `useOriginalType: true` use it as the
 * "splat the original spelling verbatim" cheat path so the output
 * compiles against the original headers, even though schema-pop has
 * no honest layout for the field.
 *
 * Usage:
 * ```ts
 * Buf: { handle: "OriginalType<unknown, 'void *'>" }
 * ```
 */
export declare const OriginalType: import("arktype").Generic<[["t", unknown], ["name", string]], {
    body: never;
    constraints: [t: unknown, name: string];
    args: unknown[];
    0: never;
    1: never;
    2: never;
    3: never;
    description?: string;
    " args": unknown[];
}, {}, {}>;
//# sourceMappingURL=core.d.ts.map
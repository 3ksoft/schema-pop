import { generic, Hkt } from "arktype";
export const SCHEMA_POP_KIND = " _pop_kind";
/**
 * Attaches a text description to the field metadata.
 */
export const Describe = generic(["t", "unknown"], ["d", "string"])((args) => args.t.configure({
    description: String(args.d.unit),
}), class extends Hkt {
});
function explainType(t) {
    // match u1 u2, i1, i2, i3, f1, f2 pattern and explain as "unsigned 1-bit integer", etc.
    if (/^[uif](\d+)$/.test(t)) {
        var typeDesc = [];
        if (t[0] === "u") {
            typeDesc.push("unsigned");
        }
        if (t[0] === "i") {
            typeDesc.push("signed");
        }
        const bits = t.match(/^.[uif](\d+)$/)?.[1];
        typeDesc.push(`${bits}-bit`);
        if (t[0] === "f") {
            typeDesc.push("float");
        }
        else {
            typeDesc.push("integer");
        }
        return typeDesc.join(" ");
    }
    return t;
}
/**
 * Binary metadata wrapper
 */
export const Binary = generic(["t", "unknown"], ["size", "number"], ["align", "number"], ["type", "string"])((args) => {
    return args.t.configure({
        size: args.size.unit,
        align: args.align.unit,
        type: args.type.unit,
        description: explainType(args.type.unit),
        SCHEMA_POP_KIND: "binary",
    });
}, class extends Hkt {
});
/**
 * Wrapper for bit-packed fields
 */
export const Bit = generic(["t", "unknown"], ["size", "number"])((args) => {
    return args.t.configure({
        size: args.size.unit,
        description: explainType(args.size.unit),
        SCHEMA_POP_KIND: "bitwise",
    });
}, class extends Hkt {
});
/**
 * Defines a reserved block of memory that is not exposed to the user API.
 */
export const Reserved = generic(["t", "unknown"], ["size", "number"])((args) => {
    return args.t.configure({
        size: args.size.unit,
        SCHEMA_POP_KIND: "reserved",
    });
}, class extends Hkt {
});
/**
 * Defines a physical scaling factor for values (e.g., raw integer to float representation).
 */
export const Scale = generic(["t", "unknown"], ["s", "number"])((args) => args.t.configure({ scale: args.s.unit }), class extends Hkt {
});
/**
 * Forces a specific memory offset for the field.
 */
export const At = generic(["t", "unknown"], ["addr", "number"])((args) => args.t.configure({ addr: args.addr.unit }), class extends Hkt {
});
/**
 * Marks the field or type as obsolete. Pass an optional reason string —
 * exporters render this as language-native deprecation (Rust #[deprecated],
 * C++ [[deprecated]], TS JSDoc deprecated  OpenAPI deprecated: true) and
 * docs surface it as a strikethrough/pill.
 */
export const Obsolete = generic(["t", "unknown"], ["reason", "string"])((args) => args.t.configure({
    obsolete: true,
    obsoleteReason: String(args.reason.unit),
}), class extends Hkt {
});
/**
 * Marks a field/type as renamed in this schema version: in the previous
 * version it was called `oldName`. Migration emit uses this to map values
 * across the rename instead of treating the change as (removed, added).
 *
 * The marker affects migration metadata only — the v2 layout/output is
 * identical to the un-marked version. The marker resets per migration step;
 * v3 doesn't need to know what v1 called the field, only what v2 called it.
 */
export const Renamed = generic(["t", "unknown"], ["oldName", "string"])((args) => args.t.configure({
    renamedFrom: String(args.oldName.unit),
}), class extends Hkt {
});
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
export const OriginalType = generic(["t", "unknown"], ["name", "string"])((args) => args.t.configure({
    originalType: String(args.name.unit),
}), class extends Hkt {
});

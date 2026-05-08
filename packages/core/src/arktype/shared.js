export const POP_META_KEYS = [
    "size",
    "align",
    "scale",
    "addr",
    "isBinary",
    "obsolete",
    "obsoleteReason",
    "renamedFrom",
    "originalType",
];
export function applyCommonMeta(def, meta) {
    if (def.description)
        meta.description = def.description;
    if (def.default !== undefined)
        meta.default = def.default;
    const d = def;
    if (typeof d["popKind"] === "string")
        meta.SCHEMA_POP_KIND = d["popKind"];
    if (typeof d["binaryType"] === "string")
        meta.type = d["binaryType"];
    for (const key of POP_META_KEYS) {
        if (d[key] !== undefined)
            meta[key] = d[key];
    }
    return meta;
}

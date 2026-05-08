import { type } from "arktype";
import { PopSchema, PopType, EnumPlan, Field, FieldPlan, LayoutPlan, StructPlan, TypeLayout, TypePlan, UnionPlan, VariantPlan, } from "@schema-pop/schema";
export const AnalyzerConfig = type({
    wordSize: "'32' | '64' = '32'",
    autoLayout: "boolean = true",
    layoutType: "'aligned' | 'zero-padding' | 'std140' | 'std430' | 'dynamic' | 'dbus' = 'aligned'",
    mode: "'binary' | 'rich' = 'rich'",
});
export class SchemaAnalyzer {
    schema;
    scopeNames;
    resolvedPlans = new Map();
    visiting = new Set();
    errors = [];
    warnings = [];
    config;
    synthEnumsByHash = new Map();
    synthEnumNames = new Set();
    constructor(schema, config) {
        this.config = {
            wordSize: "64",
            autoLayout: true,
            layoutType: "aligned",
            mode: "binary",
            ...config,
        };
        this.schema = schema;
        this.scopeNames = Object.keys(schema.types);
    }
    error(msg) {
        this.errors.push(msg);
    }
    warning(msg) {
        this.warnings.push(msg);
    }
    toPascal(s) {
        return s
            .replace(/(^|[_\s-])(\w)/g, (_, __, c) => c.toUpperCase())
            .replace(/[^a-zA-Z0-9]/g, "");
    }
    synthesizeEnum(values, hint) {
        const sorted = [...values].sort();
        const hash = sorted.join("|");
        const cached = this.synthEnumsByHash.get(hash);
        if (cached)
            return cached.name;
        let name = this.toPascal(hint);
        if (!name)
            name = "AnonEnum";
        let unique = name;
        let n = 1;
        while (this.synthEnumNames.has(unique) ||
            this.scopeNames.includes(unique)) {
            unique = `${name}${++n}`;
        }
        const size = values.length <= 256 ? 1 : values.length <= 65536 ? 2 : 4;
        const underlyingType = size === 1 ? "u8" : size === 2 ? "u16" : "i32";
        const plan = {
            kind: "enum",
            name: unique,
            size,
            align: size,
            paddedSize: size,
            variants: values.map((v, i) => ({ name: v, value: i, description: "" })),
            underlyingType,
        };
        this.synthEnumsByHash.set(hash, plan);
        this.synthEnumNames.add(unique);
        this.resolvedPlans.set(unique, plan);
        return unique;
    }
    getErrors() {
        return this.errors;
    }
    getWarnings() {
        return this.warnings;
    }
    assertField(field) {
        const valid = Field(field);
        if (valid instanceof type.errors) {
            for (const e of Object.values(valid.entries)) {
                this.error(e.message);
            }
            return { kind: "unit" };
        }
        return valid;
    }
    getBuiltinPrimitive(name) {
        if (name === "bool")
            return {
                kind: "primitive",
                name: "bool",
                size: 1,
                align: 1,
                paddedSize: 1,
                bitSize: 8,
                popKind: "binary",
            };
        const match = name.match(/^([ui])(\d+)$/);
        if (match) {
            const bits = parseInt(match[2], 10);
            if (bits < 8) {
                return {
                    kind: "primitive",
                    name,
                    size: 1,
                    align: 1,
                    paddedSize: 1,
                    bitSize: bits,
                    popKind: "bitwise",
                };
            }
            if ([8, 16, 32, 64, 128].includes(bits)) {
                const bytes = bits / 8;
                return {
                    kind: "primitive",
                    name,
                    size: bytes,
                    align: bytes,
                    paddedSize: bytes,
                    bitSize: bits,
                    popKind: "binary",
                };
            }
        }
        const fMatch = name.match(/^f(32|64)$/);
        if (fMatch) {
            const bytes = parseInt(fMatch[1], 10) / 8;
            return {
                kind: "primitive",
                name,
                size: bytes,
                align: bytes,
                paddedSize: bytes,
                bitSize: bytes * 8,
                popKind: "binary",
            };
        }
        return undefined;
    }
    getPlan(name) {
        if (this.resolvedPlans.has(name))
            return this.resolvedPlans.get(name);
        if (this.visiting.has(name)) {
            if (this.config.mode === "rich") {
                return {
                    kind: "alias",
                    name,
                    size: 0,
                    align: 1,
                    paddedSize: 0,
                    type: {
                        kind: "reference",
                        name,
                        indirection: "inline",
                        isForward: true,
                    },
                };
            }
            this.error(`Cyclic dependency detected for ${name}`);
            return {
                kind: "alias",
                name,
                size: 0,
                align: 1,
                paddedSize: 0,
                type: { kind: "unit" },
            };
        }
        this.visiting.add(name);
        const rawEntry = this.schema.types[name];
        if (!rawEntry) {
            this.error(`Cannot resolve type ${name}`);
            return {
                kind: "alias",
                name,
                size: 0,
                align: 1,
                paddedSize: 0,
                type: { kind: "unit" },
            };
        }
        if (typeof rawEntry === "string") {
            this.warning(`Type ${name} is a string literal, expected a type definition.`);
            return {
                kind: "alias",
                name,
                size: 0,
                align: 0,
                paddedSize: 0,
                type: { kind: "unit" },
            };
        }
        const plan = this.analyzeTopLevel(name, rawEntry);
        this.resolvedPlans.set(name, plan);
        this.visiting.delete(name);
        return plan;
    }
    analyze(version, endian = "le") {
        const names = this.scopeNames.filter((n) => !this.getBuiltinPrimitive(n) && n !== "Binary" && n !== "Describe");
        for (const name of names) {
            this.getPlan(name);
        }
        const sorted = [];
        const visited = new Set();
        const visit = (name) => {
            if (visited.has(name))
                return;
            visited.add(name);
            const plan = this.resolvedPlans.get(name);
            if (plan) {
                const deps = new Set();
                const addDeps = (field) => {
                    if (field.kind === "reference")
                        deps.add(field.name);
                    else if (field.kind === "array")
                        addDeps(field.item);
                    else if (field.kind === "optional")
                        addDeps(field.inner);
                    else if (field.kind === "map")
                        addDeps(field.value);
                };
                if (plan.kind === "struct")
                    plan.fields.forEach((f) => addDeps(f.type));
                else if (plan.kind === "union")
                    plan.variants.forEach((v) => addDeps(v.type));
                else if (plan.kind === "alias")
                    addDeps(plan.type);
                for (const dep of deps)
                    visit(dep);
                sorted.push(plan);
            }
        };
        for (const name of names)
            visit(name);
        for (const synth of this.synthEnumsByHash.values()) {
            if (!visited.has(synth.name)) {
                sorted.unshift(synth);
                visited.add(synth.name);
            }
        }
        if (this.errors.length > 0) {
            throw new Error(`Schema analysis failed with ${this.errors.length} errors:\n` +
                this.errors.map((e) => `  - ${e}`).join("\n"));
        }
        return {
            version,
            endian,
            autoLayout: !!this.config.autoLayout,
            wordSize: this.config.wordSize,
            types: sorted,
        };
    }
    static analyzeMigration(planFrom, planTo) {
        const migrations = [];
        for (const toType of planTo.types) {
            if (toType.kind === "alias")
                continue;
            const fromType = planFrom.types.find((t) => t.name === toType.name);
            if (!fromType || fromType.kind !== toType.kind)
                continue;
            if (toType.kind === "struct") {
                const fFrom = fromType;
                const fields = toType.fields.map((tf) => {
                    const sf = fFrom.fields.find((f) => f.name === tf.name);
                    return {
                        targetName: tf.name,
                        sourceName: sf ? sf.name : null,
                        targetType: tf.type,
                        sourceType: sf ? sf.type : null,
                    };
                });
                migrations.push({
                    typeName: toType.name,
                    kind: "struct",
                    fields,
                    variants: [],
                });
            }
            else if (toType.kind === "enum") {
                const fFrom = fromType;
                const variants = toType.variants.map((tv) => {
                    const sv = fFrom.variants.find((v) => v.name === tv.name);
                    return {
                        targetName: tv.name,
                        sourceName: sv ? sv.name : null,
                    };
                });
                migrations.push({
                    typeName: toType.name,
                    kind: "enum",
                    fields: [],
                    variants,
                });
            }
            else if (toType.kind === "union") {
                const fFrom = fromType;
                const variants = toType.variants.map((tv) => {
                    const sv = fFrom.variants.find((v) => v.name === tv.name);
                    return {
                        targetName: tv.name,
                        sourceName: sv ? sv.name : null,
                        targetType: tv.type,
                        sourceType: sv ? sv.type : null,
                    };
                });
                migrations.push({
                    typeName: toType.name,
                    kind: "union",
                    fields: [],
                    variants,
                });
            }
        }
        return migrations;
    }
    getLayout(field) {
        const layout = this.getLayoutInternal(field);
        if (this.config.layoutType === "zero-padding") {
            return { size: layout.size, align: 1, paddedSize: layout.size };
        }
        return layout;
    }
    getDbusLayout(field) {
        if (field.kind === "primitive") {
            let size = field.size;
            let align = field.align;
            if (field.name === "bool" || field.name === "boolean") {
                size = 4;
                align = 4;
            }
            else if (field.bitSize === 64) {
                align = 8;
            }
            else if (field.bitSize === 32 || field.name === "string") {
                align = 4;
            }
            else if (field.bitSize === 16) {
                align = 2;
            }
            const paddedSize = Math.ceil(size / align) * align;
            return { size, align, paddedSize };
        }
        if (field.kind === "string") {
            const size = 4 + (field.maxLength || 0) + 1;
            return { size, align: 4, paddedSize: Math.ceil(size / 4) * 4 };
        }
        if (field.kind === "array") {
            const itemLayout = this.getDbusLayout(field.item);
            const headerSize = 4;
            const align = Math.max(4, itemLayout.align);
            const bodySize = (field.maxLength || 0) * itemLayout.paddedSize;
            const size = headerSize + bodySize;
            return { size, align, paddedSize: Math.ceil(size / align) * align };
        }
        if (field.kind === "reference") {
            const plan = this.getPlan(field.name);
            return {
                size: plan.size,
                align: plan.align,
                paddedSize: plan.paddedSize,
            };
        }
        if (field.kind === "inlineStruct") {
            return {
                size: field.size,
                align: field.align,
                paddedSize: field.paddedSize,
            };
        }
        return { size: 0, align: 1, paddedSize: 0 };
    }
    getLayoutInternal(field) {
        if (this.config.layoutType === "dbus") {
            return this.getDbusLayout(field);
        }
        if (field.kind === "unit")
            return { size: 0, align: 1, paddedSize: 0 };
        if (field.kind === "primitive") {
            if ("size" in field && "align" in field) {
                let align = field.align;
                if (this.config.wordSize === "32" && field.size >= 8) {
                    align = Math.min(align, 4);
                }
                const paddedSize = Math.ceil(field.size / align) * align;
                return {
                    size: field.size,
                    align,
                    paddedSize,
                };
            }
            this.error(`Field ${JSON.stringify(field)} is missing layout metadata.`);
            return { size: 0, align: 1, paddedSize: 0 };
        }
        if (field.kind === "reference") {
            const plan = this.getPlan(field.name);
            return {
                size: plan.size,
                align: plan.align,
                paddedSize: plan.paddedSize ?? plan.size,
            };
        }
        if (field.kind === "array") {
            const isFixed = field.exactLength !== undefined;
            const max = isFixed ? field.exactLength : field.maxLength || 0;
            const itemLayout = this.getLayoutInternal(field.item);
            let align = isFixed ? itemLayout.align : Math.max(4, itemLayout.align);
            let stride = itemLayout.paddedSize;
            const isVector = isFixed && field.item.kind === "primitive" && max >= 2 && max <= 4;
            if (this.config.layoutType === "std140" ||
                this.config.layoutType === "std430") {
                if (isVector) {
                    align = max === 2 ? 2 * itemLayout.size : 4 * itemLayout.size;
                    stride = itemLayout.size;
                }
                else if (this.config.layoutType === "std140") {
                    align = Math.max(align, 16);
                    stride = Math.ceil(stride / 16) * 16;
                }
            }
            const baseSize = (isFixed && isVector ? 0 : isFixed ? 0 : 4) + max * stride;
            const paddedSize = Math.ceil(baseSize / align) * align;
            return { size: baseSize, align, paddedSize };
        }
        if (field.kind === "string") {
            const size = 4 + (field.maxLength || 0);
            const align = 4;
            return { size, align, paddedSize: Math.ceil(size / align) * align };
        }
        if (field.kind === "optional") {
            const inner = this.getLayout(field.inner);
            const align = inner.align;
            const tagSize = 1;
            const paddingBeforeData = (align - (tagSize % align)) % align;
            const totalSize = tagSize + paddingBeforeData + inner.size;
            const paddedSize = Math.ceil(totalSize / align) * align;
            return { size: totalSize, align, paddedSize };
        }
        if (field.kind === "inlineStruct") {
            return {
                size: field.size,
                align: field.align,
                paddedSize: field.paddedSize ?? field.size,
            };
        }
        return { size: 0, align: 1, paddedSize: 0 };
    }
    analyzeTopLevel(name, typeDef) {
        const description = typeDef.description ?? "";
        const obsolete = typeDef.obsolete;
        const obsoleteReason = typeDef.obsoleteReason;
        const renamedFrom = typeDef.renamedFrom;
        const migrationMetaSpread = renamedFrom
            ? { migrationMeta: { renamedFrom } }
            : {};
        if (typeDef.type === "union" || typeDef.type === "enum") {
            const plan = this.analyzeUnion(name, typeDef);
            plan.description = description;
            if (obsolete) {
                plan.obsolete = true;
                if (obsoleteReason)
                    plan.obsoleteReason = obsoleteReason;
            }
            if (renamedFrom)
                plan.migrationMeta = { renamedFrom };
            return plan;
        }
        if (typeDef.type === "object") {
            const plan = this.analyzeStruct(name, typeDef);
            plan.description = description;
            if (obsolete) {
                plan.obsolete = true;
                if (obsoleteReason)
                    plan.obsoleteReason = obsoleteReason;
            }
            if (renamedFrom)
                plan.migrationMeta = { renamedFrom };
            return plan;
        }
        const field = this.resolveFieldType(typeDef, name);
        const layout = this.getLayout(field);
        return {
            kind: "alias",
            name,
            ...layout,
            type: field,
            ...(description ? { description } : {}),
            ...(obsolete
                ? { obsolete: true, ...(obsoleteReason ? { obsoleteReason } : {}) }
                : {}),
            ...migrationMetaSpread,
        };
    }
    analyzeStruct(name, typeDef) {
        const fields = this.analyzeFields(typeDef.fields || {}, name);
        let structSize = 0;
        let structAlign = 1;
        if (fields.length > 0) {
            const last = fields[fields.length - 1];
            structSize = last.offset + last.size + last.paddingAfter;
            structAlign = fields.reduce((max, f) => Math.max(max, this.getLayout(f.type).align), 1);
        }
        else {
            structSize = 1;
            structAlign = 1;
        }
        if (this.config.layoutType === "std140") {
            structAlign = Math.max(structAlign, 16);
        }
        const paddedSize = Math.ceil(structSize / structAlign) * structAlign;
        return {
            kind: "struct",
            name,
            size: paddedSize,
            align: structAlign,
            paddedSize,
            fields,
        };
    }
    analyzeFields(fieldsDict, parentName) {
        const entries = Object.entries(fieldsDict || {});
        const propsWithMeta = entries.map(([key, fieldType], i) => {
            const hint = parentName ? `${parentName}_${key}` : key;
            let type = this.resolveFieldType(fieldType, undefined, hint);
            const hasDefault = fieldType.default !== undefined;
            if (fieldType.required === false && !hasDefault) {
                type = { kind: "optional", inner: type };
            }
            const layout = this.getLayout(type);
            return {
                key,
                originalIndex: i,
                type,
                align: layout.align,
                size: layout.size,
                paddedSize: layout.paddedSize,
                defaultValue: hasDefault ? fieldType.default : undefined,
                hasDefault,
                fieldType,
            };
        });
        if (this.config.autoLayout) {
            propsWithMeta.sort((a, b) => b.align - a.align || a.originalIndex - b.originalIndex);
        }
        const fields = [];
        let currentOffset = 0;
        let currentBitOffset = 0;
        for (const meta of propsWithMeta) {
            const type = meta.type;
            const isBitwise = type.kind === "primitive" &&
                type.bitSize !== undefined &&
                type.bitSize < 8;
            const bitSize = isBitwise ? type.bitSize : meta.size * 8;
            const fieldDesc = meta.fieldType.description;
            const fieldObsolete = meta.fieldType.obsolete === true ? true : undefined;
            const fieldObsoleteReason = meta.fieldType.obsoleteReason;
            const fieldRenamedFrom = meta.fieldType.renamedFrom;
            const migrationMeta = {};
            if (fieldRenamedFrom)
                migrationMeta.renamedFrom = fieldRenamedFrom;
            if (meta.hasDefault)
                migrationMeta.defaultValue = meta.defaultValue;
            const migrationMetaSpread = Object.keys(migrationMeta).length > 0 ? { migrationMeta } : {};
            if (isBitwise) {
                if (currentBitOffset + bitSize > 8) {
                    currentOffset += 1;
                    currentBitOffset = 0;
                }
                fields.push({
                    name: meta.key,
                    type: meta.type,
                    offset: currentOffset,
                    bitOffset: currentBitOffset,
                    bitSize: bitSize,
                    size: 1,
                    paddingAfter: 0,
                    ...(fieldDesc ? { description: fieldDesc } : {}),
                    ...(fieldObsolete ? { obsolete: true } : {}),
                    ...(fieldObsoleteReason
                        ? { obsoleteReason: fieldObsoleteReason }
                        : {}),
                    ...migrationMetaSpread,
                });
                currentBitOffset += bitSize;
            }
            else {
                if (currentBitOffset > 0) {
                    currentOffset += 1;
                    currentBitOffset = 0;
                }
                const paddingBefore = (meta.align - (currentOffset % meta.align)) % meta.align;
                currentOffset += paddingBefore;
                fields.push({
                    name: meta.key,
                    type: meta.type,
                    offset: currentOffset,
                    bitOffset: 0,
                    bitSize: meta.size * 8,
                    size: meta.size,
                    paddingAfter: 0,
                    ...(fieldDesc ? { description: fieldDesc } : {}),
                    ...(fieldObsolete ? { obsolete: true } : {}),
                    ...(fieldObsoleteReason
                        ? { obsoleteReason: fieldObsoleteReason }
                        : {}),
                    ...migrationMetaSpread,
                });
                currentOffset += meta.paddedSize;
            }
        }
        if (currentBitOffset > 0)
            currentOffset += 1;
        const structAlign = fields.reduce((max, f) => Math.max(max, this.getLayout(f.type).align), 1);
        const finalAlign = this.config.layoutType === "std140"
            ? Math.max(structAlign, 16)
            : this.config.layoutType === "dbus"
                ? 8
                : structAlign;
        for (let i = 0; i < fields.length; i++) {
            const f = fields[i];
            const fieldLayout = this.getLayout(f.type);
            let nextOffset = Math.ceil(currentOffset / finalAlign) * finalAlign;
            if (f.size === 0 && f.bitSize === 0) {
                f.paddingAfter = 0;
                continue;
            }
            if (f.bitSize > 0 && f.bitSize < 8) {
                let j = i + 1;
                while (j < fields.length && fields[j].offset === f.offset)
                    j++;
                nextOffset =
                    j < fields.length
                        ? fields[j].offset
                        : Math.ceil(currentOffset / finalAlign) * finalAlign;
                if (j === i + 1) {
                    f.paddingAfter = nextOffset - (f.offset + 1);
                }
                else {
                    f.paddingAfter = 0;
                }
            }
            else {
                nextOffset = i < fields.length - 1 ? fields[i + 1].offset : nextOffset;
                f.paddingAfter = nextOffset - (f.offset + fieldLayout.paddedSize);
            }
        }
        return fields;
    }
    analyzeUnion(name, typeDef) {
        if (typeDef.type === "enum") {
            const variants = (typeDef.options || []).map((opt, i) => {
                if (typeof opt === "string")
                    return { name: opt, value: i, description: "" };
                return {
                    name: opt.label,
                    value: typeof opt.value === "number" ? opt.value : i,
                    description: "",
                };
            });
            const size = variants.length <= 256 ? 1 : variants.length <= 65536 ? 2 : 4;
            const underlyingType = size === 1 ? "u8" : size === 2 ? "u16" : "i32";
            return {
                kind: "enum",
                name,
                size,
                align: size,
                paddedSize: size,
                variants,
                underlyingType,
            };
        }
        const variants = (typeDef.variants || []).map((branch, i) => {
            let vName = branch.label;
            if (!vName) {
                if (branch.type === "link")
                    vName = branch.target;
                else if (branch.type === "object" && branch.typeString)
                    vName = branch.typeString;
                else
                    vName = `Variant${i + 1}`;
            }
            vName = vName.replace(/[^a-zA-Z0-9_]/g, "");
            const renamedFrom = branch.renamedFrom;
            return {
                name: vName,
                type: this.resolveFieldType(branch, undefined, `${name}_${vName}`),
                ...(renamedFrom ? { migrationMeta: { renamedFrom } } : {}),
            };
        });
        variants.sort((a, b) => a.name.localeCompare(b.name));
        const tagEnumName = this.synthesizeEnum(variants.map((v) => v.name), `${name}Tag`);
        const tagEnum = this.resolvedPlans.get(tagEnumName);
        const tagSize = tagEnum.size;
        const tagType = tagEnum.underlyingType === "i32"
            ? "u32"
            : tagEnum.underlyingType;
        const payloadAlign = variants.reduce((max, v) => Math.max(max, v.type.kind !== "unit" ? this.getLayout(v.type).align : 1), 1);
        const payloadSize = variants.reduce((max, v) => Math.max(max, v.type.kind !== "unit" ? this.getLayout(v.type).paddedSize : 0), 0);
        const payloadOffset = Math.ceil(tagSize / payloadAlign) * payloadAlign;
        const unionAlign = Math.max(payloadAlign, tagSize);
        const totalSize = payloadOffset + payloadSize;
        const paddedSize = Math.ceil(totalSize / unionAlign) * unionAlign;
        return {
            kind: "union",
            name,
            size: paddedSize,
            align: unionAlign,
            paddedSize,
            tagOffset: 0,
            tagSize,
            tagType,
            variants,
        };
    }
    resolveFieldType(type, currentTypeName, pathHint) {
        const richAllowed = this.config.mode === "rich";
        if (type.type === "link") {
            const builtin = this.getBuiltinPrimitive(type.target);
            if (builtin)
                return builtin;
            return this.assertField({
                kind: "reference",
                name: type.target,
                indirection: "inline",
                isForward: false,
            });
        }
        if (type.popKind === "binary" || type.popKind === "bitwise") {
            const size = type.size || 0;
            const align = type.align || 1;
            const bitSize = type.popKind === "bitwise" ? size : size * 8;
            const paddedSize = Math.ceil((type.popKind === "bitwise" ? 1 : size) / align) * align;
            return this.assertField({
                kind: "primitive",
                name: type.binaryType || type.type,
                size: type.popKind === "bitwise" ? 1 : size,
                align: type.popKind === "bitwise" ? 1 : align,
                paddedSize: type.popKind === "bitwise" ? 1 : paddedSize,
                bitSize,
                popKind: type.popKind,
            });
        }
        if (type.type === "string") {
            return this.assertField({
                kind: "string",
                maxLength: type.maxLength,
            });
        }
        if (type.type === "array") {
            return this.assertField({
                kind: "array",
                item: this.resolveFieldType(type.item, undefined, pathHint ? `${pathHint}Item` : undefined),
                exactLength: type.minItems !== undefined && type.minItems === type.maxItems
                    ? type.minItems
                    : undefined,
                maxLength: type.maxItems,
            });
        }
        if (type.type === "object") {
            if (!type.fields || Object.keys(type.fields).length === 0) {
                if (type.additionalProperties) {
                    if (!richAllowed)
                        this.error(`Record/Map is rich-tier — set mode: 'rich' on the version config to allow it`);
                    return this.assertField({
                        kind: "map",
                        keyKind: "string",
                        value: { kind: "any" },
                    });
                }
                return this.assertField({ kind: "unit" });
            }
            const fields = this.analyzeFields(type.fields, currentTypeName);
            let structSize = 0;
            let structAlign = 1;
            if (fields.length > 0) {
                const last = fields[fields.length - 1];
                structSize = last.offset + last.size + last.paddingAfter;
                structAlign = fields.reduce((max, f) => Math.max(max, this.getLayout(f.type).align), 1);
            }
            else {
                structSize = 1;
                structAlign = 1;
            }
            if (this.config.layoutType === "std140")
                structAlign = Math.max(structAlign, 16);
            const paddedSize = Math.ceil(structSize / structAlign) * structAlign;
            return this.assertField({
                kind: "inlineStruct",
                fields,
                size: paddedSize,
                align: structAlign,
                paddedSize,
            });
        }
        if (type.type === "enum") {
            const values = (type.options || []).map((o) => typeof o === "string" ? o : o.value.toString());
            const synthName = this.synthesizeEnum(values, pathHint || "AnonEnum");
            return this.assertField({
                kind: "reference",
                name: synthName,
                indirection: "inline",
                isForward: false,
            });
        }
        if (type.type === "union") {
            if (!richAllowed)
                this.error(`union not classifiable as enum/discriminated — set mode: 'rich'`);
            return this.assertField({ kind: "any" });
        }
        if (type.type === "any") {
            if (!richAllowed)
                this.error(`unknown / any type is rich-tier — set mode: 'rich' to allow it`);
            return this.assertField({ kind: "any" });
        }
        if (!richAllowed && (type.type === "number" || type.type === "boolean")) {
            this.error(`unbounded ${type.type} is rich-tier — add a constraint or set mode: 'rich'`);
            return this.assertField({
                kind: "primitive",
                name: type.type,
                size: 0,
                align: 1,
                paddedSize: 0,
                popKind: "rich",
            });
        }
        if (richAllowed) {
            return this.assertField({ kind: "any" });
        }
        this.warning(`Unable to resolve field type: ${type.type}`);
        return this.assertField({
            kind: "primitive",
            name: "unknown",
            size: 0,
            align: 1,
            paddedSize: 0,
        });
    }
}

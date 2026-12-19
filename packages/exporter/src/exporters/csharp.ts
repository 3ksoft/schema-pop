import type { BaseConfig, ExporterPlugin } from "../api";
import type {
	AliasPlan,
	EnumPlan,
	Field,
	FieldPlan,
	LayoutPlan,
	StructPlan,
	TypePlan,
	UnionPlan,
} from "@schema-pop/schema";
import { ExporterTools } from "../exporterTools";

export interface CSharpConfig extends Omit<BaseConfig, "commentStyle"> {
	/** C# namespace of the generated types. Default: `SchemaPop.Generated`. */
	namespace?: string;
}

/**
 * C# exporter: typed records, layout constants and a binary codec in one
 * `.g.cs` file, all derived from the LayoutPlan (offsets, strides, bit
 * positions, union tag and payload offsets). The output depends only on the
 * .NET base library, so it compiles in a plain .NET project and in Godot.
 *
 * Every struct `T` becomes `partial record struct T` plus a static `TCodec`
 * with `Size`/`Align`/`Stride`, per-field `Offsets`, `Read`/`Write`,
 * `ReadAt`/`WriteAt` (records in an array buffer) and per-field accessors.
 * Unsupported shapes (strings, dynamic arrays, optionals, maps, pointers,
 * inline anonymous structs, 128-bit integers) stop generation with the type
 * name and field path.
 */
export function csharp(config: CSharpConfig): ExporterPlugin<CSharpConfig, string> {
	const cfg: CSharpConfig = {
		typeNaming: "PascalCase",
		fieldNaming: "PascalCase",
		...config,
	};
	const tools = ExporterTools(cfg);

	return {
		name: "csharp",
		extension: "g.cs",
		config: cfg,
		wrapVersion: (_version, code) => code,
		generate: (plan: LayoutPlan) => generateCSharp(plan, cfg, tools.typeName, tools.fieldName),
	};
}

// ── Identifiers ──────────────────────────────────────────────────────────────

const CS_KEYWORDS = new Set(
	(
		"abstract as base bool break byte case catch char checked class const continue decimal default " +
		"delegate do double else enum event explicit extern false finally fixed float for foreach goto if " +
		"implicit in int interface internal is lock long namespace new null object operator out override " +
		"params private protected public readonly ref return sbyte sealed short sizeof stackalloc static " +
		"string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual " +
		"void volatile while"
	).split(" "),
);

function ident(name: string): string {
	let s = name.replace(/[^A-Za-z0-9_]/g, "_");
	if (s === "" || /^[0-9]/.test(s)) s = `_${s}`;
	return CS_KEYWORDS.has(s) ? `@${s}` : s;
}

/** A member may not share its enclosing type's name (CS0542). */
function memberIdent(name: string, enclosing: string): string {
	const id = ident(name);
	return id === enclosing ? `${id}_` : id;
}

// ── Primitives ───────────────────────────────────────────────────────────────

interface Prim {
	cs: string;
	/** Storage width in bytes. */
	bytes: number;
	kind: "uint" | "int" | "float" | "bool";
}

const PRIM_BY_NAME: Record<string, Omit<Prim, "bytes"> & { bytes?: number }> = {
	u1: { cs: "byte", kind: "uint" },
	u2: { cs: "byte", kind: "uint" },
	u3: { cs: "byte", kind: "uint" },
	u4: { cs: "byte", kind: "uint" },
	u5: { cs: "byte", kind: "uint" },
	u6: { cs: "byte", kind: "uint" },
	u7: { cs: "byte", kind: "uint" },
	u8: { cs: "byte", kind: "uint" },
	i8: { cs: "sbyte", kind: "int" },
	u16: { cs: "ushort", kind: "uint" },
	i16: { cs: "short", kind: "int" },
	u32: { cs: "uint", kind: "uint" },
	i32: { cs: "int", kind: "int" },
	u64: { cs: "ulong", kind: "uint" },
	i64: { cs: "long", kind: "int" },
	f32: { cs: "float", kind: "float" },
	f64: { cs: "double", kind: "float" },
	boolean: { cs: "bool", kind: "bool" },
};

const UINT_BY_BYTES: Record<number, string> = { 1: "byte", 2: "ushort", 4: "uint", 8: "ulong" };
const INT_BY_BYTES: Record<number, string> = { 1: "sbyte", 2: "short", 4: "int", 8: "long" };
const BP_UINT: Record<number, string> = { 2: "UInt16", 4: "UInt32", 8: "UInt64" };
const BP_INT: Record<number, string> = { 2: "Int16", 4: "Int32", 8: "Int64" };
const BP_FLOAT: Record<number, string> = { 4: "Single", 8: "Double" };

// ── Offsets ──────────────────────────────────────────────────────────────────

/** A byte offset: an optional runtime variable plus a constant. */
interface Off {
	v?: string;
	k: number;
}
const add = (o: Off, n: number): Off => ({ v: o.v, k: o.k + n });
const renderOff = (o: Off): string =>
	o.v ? (o.k ? `${o.v} + ${o.k}` : o.v) : String(o.k);
const slice = (buf: string, o: Off): string => {
	const r = renderOff(o);
	return r === "0" ? buf : `${buf}.Slice(${r})`;
};

class CSharpExportError extends Error {}

function generateCSharp(
	plan: LayoutPlan,
	cfg: CSharpConfig,
	typeName: (n: string) => string,
	fieldName: (n: string) => string,
): string {
	// `mode` only changes how the analyzer treats cycles; offsets exist either
	// way, and shapes without a fixed layout are rejected field by field.
	if (plan.layout === "dynamic" || plan.layout === "dbus") {
		throw new CSharpExportError(
			`csharp: layout "${plan.layout}" has no fixed offsets; use std430, std140 or aligned`,
		);
	}

	const E = plan.endian === "be" ? "BigEndian" : "LittleEndian";
	const typeByName = new Map<string, TypePlan>(plan.types.map((t) => [t.name, t]));
	const singletonEnums = new Set(
		plan.types
			.filter((t) => t.kind === "enum" && t.variants.length === 1)
			.map((t) => t.name),
	);

	const fail = (path: string, what: string): never => {
		throw new CSharpExportError(`csharp: unsupported ${what} at ${path}`);
	};

	const tn = (name: string) => ident(typeName(name));
	const codecOf = (name: string) => `${tn(name)}Codec`;

	const sizeOf = (t: { paddedSize?: number; size?: number }) => t.paddedSize ?? t.size ?? 0;

	const prim = (f: Field & { kind: "primitive" }, path: string): Prim => {
		let name = f.name;
		if (name === "usize") name = plan.wordSize === "64" ? "u64" : "u32";
		const p = PRIM_BY_NAME[name];
		if (!p) return fail(path, `primitive "${f.name}"`);
		const bytes = (f as { size?: number }).size ?? 0;
		if (![1, 2, 4, 8].includes(bytes)) return fail(path, `${bytes}-byte primitive "${f.name}"`);
		return { cs: p.cs, kind: p.kind, bytes };
	};

	const resolve = (name: string, path: string): TypePlan => {
		const t = typeByName.get(name);
		if (!t) return fail(path, `reference to unknown type "${name}"`);
		return t;
	};

	/** A field occupies no bytes the codec needs to touch (stripped `kind` literals, units). */
	const isSilent = (f: Field): boolean =>
		f.kind === "unit" || (f.kind === "reference" && singletonEnums.has(f.name));

	/** Struct with no data members: a union variant that carries only its tag. */
	const isEmptyStruct = (t: TypePlan | undefined): boolean =>
		t?.kind === "struct" && t.fields.every((f) => isSilent(f.type));

	const isVector = (f: Field): boolean =>
		f.kind === "array" &&
		f.item.kind === "primitive" &&
		f.item.name === "f32" &&
		f.exactLength !== undefined &&
		f.exactLength >= 2 &&
		f.exactLength <= 4;

	const stride = (f: Field & { kind: "array" }, path: string): number => {
		if (f.stride !== undefined) return f.stride;
		const item = f.item;
		if (item.kind === "reference") return sizeOf(resolve(item.name, path));
		const s = (item as { paddedSize?: number; size?: number }).paddedSize ?? (item as { size?: number }).size;
		if (s === undefined) return fail(path, `array item without a size`);
		return s;
	};

	const exactLength = (f: Field & { kind: "array" }, path: string): number => {
		if (f.exactLength === undefined) return fail(path, `dynamic array (maxLength ${f.maxLength ?? "?"})`);
		return f.exactLength;
	};

	// ── C# type of a field ──

	const csType = (f: Field, path: string): string => {
		switch (f.kind) {
			case "primitive":
				return prim(f, path).cs;
			case "reference": {
				if (f.indirection !== "inline") return fail(path, `${f.indirection} to "${f.name}"`);
				const t = resolve(f.name, path);
				if (t.kind === "alias") return csType(t.type, `${path}<${t.name}>`);
				return tn(t.name);
			}
			case "array": {
				const n = exactLength(f, path);
				if (isVector(f)) return `Vector${n}`;
				return `${csType(f.item, `${path}[]`)}[]`;
			}
			default:
				return fail(path, `field kind "${f.kind}"`);
		}
	};

	// ── Scalar read/write snippets ──

	const readUInt = (bytes: number, buf: string, o: Off): string =>
		bytes === 1 ? `${buf}[${renderOff(o)}]` : `BP.Read${BP_UINT[bytes]}${E}(${slice(buf, o)})`;

	const writeUInt = (bytes: number, buf: string, o: Off, v: string): string =>
		bytes === 1
			? `${buf}[${renderOff(o)}] = (byte)(${v});`
			: `BP.Write${BP_UINT[bytes]}${E}(${slice(buf, o)}, (${UINT_BY_BYTES[bytes]})(${v}));`;

	const readPrim = (p: Prim, o: Off): string => {
		switch (p.kind) {
			case "bool":
				return `(${readUInt(p.bytes, "src", o)} != 0)`;
			case "float":
				return `BP.Read${BP_FLOAT[p.bytes]}${E}(${slice("src", o)})`;
			case "int":
				return p.bytes === 1
					? `(sbyte)src[${renderOff(o)}]`
					: `BP.Read${BP_INT[p.bytes]}${E}(${slice("src", o)})`;
			default: {
				const r = readUInt(p.bytes, "src", o);
				return p.cs === UINT_BY_BYTES[p.bytes] ? r : `(${p.cs})${r}`;
			}
		}
	};

	const writePrim = (p: Prim, o: Off, v: string): string => {
		switch (p.kind) {
			case "bool":
				return writeUInt(p.bytes, "dst", o, `${v} ? 1u : 0u`);
			case "float":
				return `BP.Write${BP_FLOAT[p.bytes]}${E}(${slice("dst", o)}, ${v});`;
			case "int":
				return p.bytes === 1
					? `dst[${renderOff(o)}] = (byte)(${v});`
					: `BP.Write${BP_INT[p.bytes]}${E}(${slice("dst", o)}, (${INT_BY_BYTES[p.bytes]})(${v}));`;
			default:
				return writeUInt(p.bytes, "dst", o, v);
		}
	};

	// ── Array helpers (one pair per distinct array shape, per codec class) ──

	interface HelperSink {
		methods: string[];
		byKey: Map<string, string>;
	}

	const arrayHelper = (
		f: Field & { kind: "array" },
		path: string,
		sink: HelperSink,
	): string => {
		const n = exactLength(f, path);
		const s = stride(f, path);
		const itemType = csType(f.item, `${path}[]`);
		const key = `${itemType}|${n}|${s}|${JSON.stringify(f.item)}`;
		const existing = sink.byKey.get(key);
		if (existing) return existing;
		const name = `Array${sink.byKey.size}`;
		sink.byKey.set(key, name);
		const span = n * s;
		const o: Off = { v: "o", k: 0 };
		const read = readExpr(f.item, o, `${path}[]`, sink);
		const write = writeStmt(f.item, "v[i]", o, `${path}[]`, sink);
		sink.methods.push(
			`private static ${itemType}[] Read${name}(ReadOnlySpan<byte> src)\n` +
				`{\n` +
				`\tvar v = new ${itemType}[${n}];\n` +
				`\tfor (int i = 0, o = 0; i < ${n}; i++, o += ${s}) v[i] = ${read};\n` +
				`\treturn v;\n` +
				`}\n\n` +
				`private static void Write${name}(Span<byte> dst, ${itemType}[]? v, string path)\n` +
				`{\n` +
				`\tif (v is null) { dst.Slice(0, ${span}).Clear(); return; }\n` +
				`\tif (v.Length != ${n}) throw new ArgumentException($"{path}: expected ${n} items, got {v.Length}", nameof(v));\n` +
				`\tfor (int i = 0, o = 0; i < ${n}; i++, o += ${s}) { ${write} }\n` +
				`}\n`,
		);
		return name;
	};

	function readExpr(f: Field, o: Off, path: string, sink: HelperSink): string {
		switch (f.kind) {
			case "primitive":
				return readPrim(prim(f, path), o);
			case "reference": {
				const t = resolve(f.name, path);
				if (t.kind === "enum") {
					const r = readUInt(sizeOf(t), "src", o);
					return `(${tn(t.name)})${t.underlyingType === "i32" ? "(int)" : ""}${r}`;
				}
				return `${codecOf(t.name)}.Read(${slice("src", o)})`;
			}
			case "array": {
				if (isVector(f)) {
					const s = stride(f, path);
					const p = prim(f.item as Field & { kind: "primitive" }, `${path}[]`);
					const comps = Array.from({ length: f.exactLength! }, (_, i) => readPrim(p, add(o, i * s)));
					return `new Vector${f.exactLength}(${comps.join(", ")})`;
				}
				return `Read${arrayHelper(f, path, sink)}(${slice("src", o)})`;
			}
			default:
				return fail(path, `field kind "${f.kind}"`);
		}
	}

	function writeStmt(f: Field, v: string, o: Off, path: string, sink: HelperSink): string {
		switch (f.kind) {
			case "primitive":
				return writePrim(prim(f, path), o, v);
			case "reference": {
				const t = resolve(f.name, path);
				if (t.kind === "enum") {
					const bytes = sizeOf(t);
					return t.underlyingType === "i32"
						? `BP.WriteInt32${E}(${slice("dst", o)}, (int)${v});`
						: writeUInt(bytes, "dst", o, v);
				}
				return `${codecOf(t.name)}.Write(${slice("dst", o)}, ${v});`;
			}
			case "array": {
				if (isVector(f)) {
					const s = stride(f, path);
					const p = prim(f.item as Field & { kind: "primitive" }, `${path}[]`);
					const comps = ["X", "Y", "Z", "W"].slice(0, f.exactLength!);
					return comps.map((c, i) => writePrim(p, add(o, i * s), `${v}.${c}`)).join(" ");
				}
				return `Write${arrayHelper(f, path, sink)}(${slice("dst", o)}, ${v}, ${JSON.stringify(path)});`;
			}
			default:
				return fail(path, `field kind "${f.kind}"`);
		}
	}

	// ── Emitters ──

	const indentBlock = (text: string, n = 1) =>
		text
			.split("\n")
			.map((l) => (l.length ? "\t".repeat(n) + l : l))
			.join("\n");

	const lengthCheck = (label: string, buf: string) =>
		`if (${buf}.Length < Size) throw new ArgumentException($"${label}: buffer too short, need {Size} bytes, got {${buf}.Length}", nameof(${buf}));`;

	const atAccessors = (T: string, label: string): string =>
		`/// <summary>Reads record <paramref name="index"/> of an array buffer (stride <see cref="Stride"/>).</summary>\n` +
		`public static ${T} ReadAt(ReadOnlySpan<byte> buffer, int index) => Read(buffer.Slice(RecordOffset(buffer.Length, index)));\n\n` +
		`/// <summary>Writes record <paramref name="index"/> of an array buffer, leaving the other records untouched.</summary>\n` +
		`public static void WriteAt(Span<byte> buffer, int index, in ${T} value) => Write(buffer.Slice(RecordOffset(buffer.Length, index)), value);\n\n` +
		`private static int RecordOffset(int length, int index)\n` +
		`{\n` +
		`\tif (index < 0 || (long)(index + 1) * Stride > length)\n` +
		`\t\tthrow new ArgumentOutOfRangeException(nameof(index), $"${label}: record {index} needs {(long)(index + 1) * Stride} bytes, buffer has {length}");\n` +
		`\treturn index * Stride;\n` +
		`}\n`;

	const layoutConsts = (t: { paddedSize?: number; size?: number; align?: number }) =>
		`public const int Size = ${sizeOf(t)};\n` +
		`public const int Align = ${t.align ?? 1};\n` +
		`/// <summary>Distance between consecutive records in an array buffer.</summary>\n` +
		`public const int Stride = ${sizeOf(t)};\n`;

	const constClass = (name: string, entries: [string, number][]) =>
		entries.length === 0
			? ""
			: `public static class ${name}\n{\n${entries
					.map(([k, v]) => `\tpublic const int ${memberIdent(k, name)} = ${v};`)
					.join("\n")}\n}\n`;

	const isPacked = (f: FieldPlan) => f.bitSize > 0 && f.bitSize < f.size * 8;

	const emitEnum = (t: EnumPlan): string => {
		const T = tn(t.name);
		const base = t.underlyingType === "u8" ? "byte" : t.underlyingType === "u16" ? "ushort" : "int";
		const members = t.variants.map(
			(v) => `\t${memberIdent(typeName(v.name), T)} = ${v.value},`,
		);
		return `public enum ${T} : ${base}\n{\n${members.join("\n")}\n}\n`;
	};

	const emitStruct = (t: StructPlan): string => {
		const T = tn(t.name);
		const label = T;
		const sink: HelperSink = { methods: [], byKey: new Map() };
		const members = t.fields.filter((f) => !isSilent(f.type));

		const recordFields: string[] = [];
		const reads: string[] = [];
		const writes: string[] = [];
		const accessors: string[] = [];
		const offsets: [string, number][] = [];
		const bitOffsets: [string, number][] = [];
		const bitSizes: [string, number][] = [];
		const lengths: [string, number][] = [];
		const strides: [string, number][] = [];

		for (const f of members) {
			const path = `${t.name}.${f.name}`;
			const M = memberIdent(fieldName(f.name), T);
			const ftype = csType(f.type, path);
			const o: Off = { k: f.offset };
			offsets.push([M, f.offset]);
			recordFields.push(
				`${f.description ? `/// <summary>${escapeXml(f.description)}</summary>\n` : ""}public ${ftype} ${M};`,
			);

			if (isPacked(f)) {
				if (f.type.kind !== "primitive") fail(path, `bitfield of kind "${f.type.kind}"`);
				const p = prim(f.type as Field & { kind: "primitive" }, path);
				if (p.kind === "float") fail(path, `float bitfield`);
				if (![1, 2, 4].includes(f.size)) fail(path, `${f.size}-byte bit unit`);
				bitOffsets.push([M, f.bitOffset]);
				bitSizes.push([M, f.bitSize]);
				const mask = `0x${((2 ** f.bitSize) - 1).toString(16).toUpperCase()}u`;
				const unit = readUInt(f.size, "src", o);
				const raw = `((uint)${unit} >> ${f.bitOffset}) & ${mask}`;
				const read = p.kind === "bool" ? `((${raw}) != 0)` : `(${p.cs})(${raw})`;
				const src = p.kind === "bool" ? `(value ? 1u : 0u)` : `(uint)value`;
				const rmw =
					`uint w = ${unit.replace(/\bsrc\b/g, "dst")};\n` +
					`w = (w & ~(${mask} << ${f.bitOffset})) | ((${src} & ${mask}) << ${f.bitOffset});\n` +
					writeUInt(f.size, "dst", o, "w");
				reads.push(`value.${M} = ${read};`);
				writes.push(`Write${M}(dst, value.${M});`);
				accessors.push(
					`public static ${ftype} Read${M}(ReadOnlySpan<byte> src)\n{\n\t${lengthCheck(`${label}.${M}`, "src")}\n\treturn ${read};\n}\n\n` +
						`/// <summary>Sets bits ${f.bitOffset}..${f.bitOffset + f.bitSize - 1} of the unit at offset ${f.offset}; the other bits keep their value.</summary>\n` +
						`public static void Write${M}(Span<byte> dst, ${ftype} value)\n{\n\t${lengthCheck(`${label}.${M}`, "dst")}\n${indentBlock(rmw)}\n}\n`,
				);
				continue;
			}

			const read = readExpr(f.type, o, path, sink);
			const write = writeStmt(f.type, "value", o, path, sink);
			reads.push(`value.${M} = ${read};`);
			writes.push(writeStmt(f.type, `value.${M}`, o, path, sink));
			accessors.push(
				`public static ${ftype} Read${M}(ReadOnlySpan<byte> src)\n{\n\t${lengthCheck(`${label}.${M}`, "src")}\n\treturn ${read};\n}\n\n` +
					`public static void Write${M}(Span<byte> dst, ${ftype} value)\n{\n\t${lengthCheck(`${label}.${M}`, "dst")}\n\t${write}\n}\n`,
			);

			if (f.type.kind === "array" && !isVector(f.type)) {
				const n = exactLength(f.type, path);
				const s = stride(f.type, path);
				lengths.push([M, n]);
				strides.push([M, s]);
				const itemType = csType(f.type.item, `${path}[]`);
				const eo: Off = { v: "o", k: 0 };
				const itemRead = readExpr(f.type.item, eo, `${path}[]`, sink);
				const itemWrite = writeStmt(f.type.item, "value", eo, `${path}[]`, sink);
				const idx =
					`if ((uint)index >= ${n}u) throw new ArgumentOutOfRangeException(nameof(index), $"${label}.${M}: index {index} outside 0..${n - 1}");\n` +
					`int o = ${f.offset} + index * ${s};`;
				accessors.push(
					`public static ${itemType} Read${M}At(ReadOnlySpan<byte> src, int index)\n{\n\t${lengthCheck(`${label}.${M}`, "src")}\n${indentBlock(idx)}\n\treturn ${itemRead};\n}\n\n` +
						`public static void Write${M}At(Span<byte> dst, int index, ${itemType} value)\n{\n\t${lengthCheck(`${label}.${M}`, "dst")}\n${indentBlock(idx)}\n\t${itemWrite}\n}\n`,
				);
			}
		}

		const record =
			`${t.description ? `/// <summary>${escapeXml(t.description)}</summary>\n` : ""}` +
			`public partial record struct ${T}\n{\n${indentBlock(recordFields.join("\n"))}${recordFields.length ? "\n" : ""}}\n`;

		const codec =
			`public static partial class ${T}Codec\n{\n` +
			indentBlock(
				layoutConsts(t) +
					"\n" +
					[
						constClass("Offsets", offsets),
						constClass("BitOffsets", bitOffsets),
						constClass("BitSizes", bitSizes),
						constClass("Lengths", lengths),
						constClass("Strides", strides),
					]
						.filter(Boolean)
						.join("\n") +
					"\n" +
					`public static ${T} Read(ReadOnlySpan<byte> src)\n{\n` +
					`\t${lengthCheck(label, "src")}\n` +
					`\tvar value = new ${T}();\n` +
					reads.map((r) => `\t${r}\n`).join("") +
					`\treturn value;\n}\n\n` +
					`/// <summary>Writes the whole record; padding and unused bits are zeroed.</summary>\n` +
					`public static void Write(Span<byte> dst, in ${T} value)\n{\n` +
					`\t${lengthCheck(label, "dst")}\n` +
					`\tdst.Slice(0, Size).Clear();\n` +
					writes.map((w) => `\t${w}\n`).join("") +
					`}\n\n` +
					atAccessors(T, label) +
					(accessors.length ? `\n${accessors.join("\n")}` : "") +
					(sink.methods.length ? `\n${sink.methods.join("\n")}` : ""),
			) +
			`\n}\n`;

		return `${record}\n${codec}`;
	};

	const emitUnion = (t: UnionPlan): string => {
		const U = tn(t.name);
		const label = U;
		const sink: HelperSink = { methods: [], byKey: new Map() };
		const align = t.align || 1;
		const payloadOffset = Math.ceil((t.tagOffset + t.tagSize) / align) * align;
		const tagEnum = typeByName.get(`${t.name}Tag`);
		const hasTagEnum = tagEnum?.kind === "enum" && sizeOf(tagEnum) === t.tagSize;
		const tagCs = hasTagEnum ? tn(tagEnum!.name) : UINT_BY_BYTES[t.tagSize]!;
		if (!hasTagEnum && !UINT_BY_BYTES[t.tagSize]) fail(t.name, `${t.tagSize}-byte union tag`);
		const tagLit = (tag: number): string => {
			if (!hasTagEnum) return String(tag);
			const ev = (tagEnum as EnumPlan).variants.find((v) => v.value === tag);
			return ev ? `${tagCs}.${memberIdent(typeName(ev.name), tagCs)}` : `(${tagCs})${tag}`;
		};
		const tagOff: Off = { k: t.tagOffset };
		const readTag = `(${tagCs})${readUInt(t.tagSize, "src", tagOff)}`;
		const payload: Off = { k: payloadOffset };

		const fields: string[] = [`/// <summary>Which variant the record holds.</summary>\npublic ${tagCs} Tag;`];
		const factories: string[] = [];
		const readCases: string[] = [];
		const writeCases: string[] = [];
		const variantTags: [string, number][] = [];

		for (const v of t.variants) {
			const path = `${t.name}.${v.name}`;
			const V = memberIdent(typeName(v.name), U);
			const tag = v.tag ?? 0;
			variantTags.push([V, tag]);
			const lit = tagLit(tag);
			const target = v.type.kind === "reference" ? typeByName.get(v.type.name) : undefined;
			const empty = isSilent(v.type) || isEmptyStruct(target);
			if (empty) {
				factories.push(`public static ${U} From${V}() => new ${U} { Tag = ${lit} };`);
				readCases.push(`case ${lit}: return new ${U} { Tag = tag };`);
				writeCases.push(`case ${lit}: dst.Slice(0, Size).Clear(); break;`);
				continue;
			}
			const vt = csType(v.type, path);
			const member = V === "Tag" ? "Tag_" : V;
			fields.push(`/// <summary>Payload when <see cref="Tag"/> is ${escapeXml(lit)}.</summary>\npublic ${vt} ${member};`);
			factories.push(`public static ${U} From${V}(${vt} value) => new ${U} { Tag = ${lit}, ${member} = value };`);
			readCases.push(`case ${lit}: return new ${U} { Tag = tag, ${member} = ${readExpr(v.type, payload, path, sink)} };`);
			writeCases.push(`case ${lit}: dst.Slice(0, Size).Clear(); ${writeStmt(v.type, `value.${member}`, payload, path, sink)} break;`);
		}

		const record =
			`${t.description ? `/// <summary>${escapeXml(t.description)}</summary>\n` : ""}` +
			`public partial record struct ${U}\n{\n${indentBlock([...fields, "", ...factories].join("\n"))}\n}\n`;

		const codec =
			`public static partial class ${U}Codec\n{\n` +
			indentBlock(
				layoutConsts(t) +
					`public const int TagOffset = ${t.tagOffset};\n` +
					`public const int TagSize = ${t.tagSize};\n` +
					`/// <summary>Byte offset of every variant's payload inside the record.</summary>\n` +
					`public const int PayloadOffset = ${payloadOffset};\n\n` +
					constClass("Tags", variantTags) +
					"\n" +
					`public static ${U} Read(ReadOnlySpan<byte> src)\n{\n` +
					`\t${lengthCheck(label, "src")}\n` +
					`\tvar tag = ${readTag};\n` +
					`\tswitch (tag)\n\t{\n` +
					readCases.map((c) => `\t\t${c}\n`).join("") +
					`\t\tdefault: throw new InvalidDataException($"${label}: unknown tag {tag}");\n` +
					`\t}\n}\n\n` +
					`/// <summary>Writes tag and payload; bytes the variant does not use are zeroed.</summary>\n` +
					`public static void Write(Span<byte> dst, in ${U} value)\n{\n` +
					`\t${lengthCheck(label, "dst")}\n` +
					`\tswitch (value.Tag)\n\t{\n` +
					writeCases.map((c) => `\t\t${c}\n`).join("") +
					`\t\tdefault: throw new ArgumentException($"${label}: unknown tag {value.Tag}", nameof(value));\n` +
					`\t}\n` +
					`\t${writeUInt(t.tagSize, "dst", tagOff, "value.Tag")}\n` +
					`}\n\n` +
					atAccessors(U, label) +
					(sink.methods.length ? `\n${sink.methods.join("\n")}` : ""),
			) +
			`\n}\n`;

		return `${record}\n${codec}`;
	};

	const emitAlias = (t: AliasPlan): string => {
		const A = tn(t.name);
		const label = A;
		const sink: HelperSink = { methods: [], byKey: new Map() };
		const path = t.name;
		const at = csType(t.type, path);
		const o: Off = { k: 0 };
		return (
			`/// <summary>Codec for alias <c>${escapeXml(t.name)}</c>; its C# type is <c>${escapeXml(at)}</c>.</summary>\n` +
			`public static partial class ${A}Codec\n{\n` +
			indentBlock(
				layoutConsts(t) +
					"\n" +
					`public static ${at} Read(ReadOnlySpan<byte> src)\n{\n\t${lengthCheck(label, "src")}\n\treturn ${readExpr(t.type, o, path, sink)};\n}\n\n` +
					`public static void Write(Span<byte> dst, in ${at} value)\n{\n\t${lengthCheck(label, "dst")}\n\tdst.Slice(0, Size).Clear();\n\t${writeStmt(t.type, "value", o, path, sink)}\n}\n\n` +
					atAccessors(at, label) +
					(sink.methods.length ? `\n${sink.methods.join("\n")}` : ""),
			) +
			`\n}\n`
		);
	};

	const parts: string[] = [];
	for (const t of plan.types) {
		switch (t.kind) {
			case "enum":
				if (!singletonEnums.has(t.name)) parts.push(emitEnum(t));
				break;
			case "struct":
				parts.push(emitStruct(t));
				break;
			case "union":
				parts.push(emitUnion(t));
				break;
			case "alias":
				parts.push(emitAlias(t));
				break;
		}
	}

	const ns = cfg.namespace ?? "SchemaPop.Generated";
	return (
		`// <auto-generated>\n` +
		`//   Generated by schema-pop (csharp). Do not edit.\n` +
		`//   schema ${plan.schemaName ?? ""} ${plan.version ?? ""}, layout ${plan.layout ?? "aligned"}, endian ${plan.endian}\n` +
		`// </auto-generated>\n` +
		`#nullable enable\n` +
		`using System;\n` +
		`using System.IO;\n` +
		`using Vector2 = global::System.Numerics.Vector2;\n` +
		`using Vector3 = global::System.Numerics.Vector3;\n` +
		`using Vector4 = global::System.Numerics.Vector4;\n` +
		`using BP = global::System.Buffers.Binary.BinaryPrimitives;\n\n` +
		`namespace ${ns}\n{\n` +
		indentBlock(parts.join("\n")) +
		`}\n`
	);
}

function escapeXml(s: string): string {
	return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, " ");
}

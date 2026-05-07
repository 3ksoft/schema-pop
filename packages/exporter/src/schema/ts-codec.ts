import type {
	BaseConfig,
	ExporterPlugin,
	Field,
	LayoutPlan,
	TypePlan,
} from "@schema-pop/schema";
import { ExporterTools } from "../exporter-tools";

export interface TsCodecConfig extends BaseConfig {}
export interface TsCodecConfig extends Omit<BaseConfig, "commentStyle"> {
	/**
	 * `false` drops the per-schema `export namespace <name> { ... }`
	 * wrapper so the emitted types are top-level (`export interface Foo`
	 * instead of `<name>.Foo`). Only safe for single-version schemas —
	 * multi-version output would collide on identical type names.
	 *
	 * Mirrors the rust / c exporters' option of the same name.
	 */
	versionNamespace?: false;

	/**
	 * Relative path pointing to generated ts schema
	 */
	importPath?: string;
}

const READ_ARRAY = (
	isLE: string,
	itemStride: number,
	itemStr: string,
	offsetExpr: string,
) =>
	`((o) => {
\t\t\tconst len = view.getUint32(o, ${isLE});
\t\t\tconst arr = new Array(len);
\t\t\tfor (let i = 0; i < len; i++) {
\t\t\t\tconst itemOffset = o + 4 + (i * ${itemStride});
\t\t\t\tarr[i] = ${itemStr};
\t\t\t}
\t\t\treturn arr;
\t\t})(${offsetExpr}) as number[]`;

const READ_STRING = (isLE: string, offsetExpr: string) =>
	`((o) => {
\t\t\tconst len = view.getUint32(o, ${isLE});
\t\t\tconst bytes = new Uint8Array(view.buffer, view.byteOffset + o + 4, len);
\t\t\treturn __textDecoder!.decode(bytes);
\t\t})(${offsetExpr})`;

const WRITE_ARRAY = (
	isLE: string,
	offsetExpr: string,
	valExpr: string,
	itemStride: number,
	itemWrite: string,
) =>
	`{
\t\t\tview.setUint32(${offsetExpr}, ${valExpr}.length, ${isLE});
\t\t\tfor (let i = 0; i < ${valExpr}.length; i++) {
\t\t\t\tconst itemOffset = ${offsetExpr} + 4 + (i * ${itemStride});
\t\t\t\t${itemWrite}
\t\t\t}
\t\t}`;

const WRITE_STRING = (
	isLE: string,
	offsetExpr: string,
	valExpr: string,
	maxLen: number,
) =>
	`{
\t\t\tconst bytes = __textEncoder!.encode(${valExpr});
\t\t\tconst len = Math.min(bytes.length, ${maxLen});
\t\t\tview.setUint32(${offsetExpr}, len, ${isLE});
\t\t\tnew Uint8Array(view.buffer, view.byteOffset + ${offsetExpr} + 4, ${maxLen}).fill(0);
\t\t\tnew Uint8Array(view.buffer, view.byteOffset + ${offsetExpr} + 4, len).set(bytes.subarray(0, len));
\t\t}`;

const WRITE_FIXED_ARRAY = (
	offsetExpr: string,
	len: number,
	itemStride: number,
	itemWrite: string,
) =>
	`{
\t\t\tfor (let i = 0; i < ${len}; i++) {
\t\t\t\tconst itemOffset = ${offsetExpr} + (i * ${itemStride});
\t\t\t\t${itemWrite}
\t\t\t}
\t\t}`;

export function tsCodec(config: TsCodecConfig): ExporterPlugin<TsCodecConfig> {
	const cfg: TsCodecConfig = {
		fieldNaming: "original",
		typeNaming: "original",
		commentStyle: "slash",
		versionNamespace: false,
		...config,
	};
	const { typeName, fieldName, indent } = ExporterTools(cfg);
	return {
		name: "ts-codec",
		config: cfg,
		getFileHeader: () => {
			let header = "";
			header += `const __textDecoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;\n`;
			header += `const __textEncoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;\n\n`;
			return header;
		},

		generate: (plan: LayoutPlan) => {
			let code = "";
			const isLE = plan.endian === "le" ? "true" : "false";

			if (cfg.importPath) {
				code += "import type {";
				code += plan.types
					.filter((el) => el.kind === "struct")
					.map((el) => el.name)
					.join(", ");
				code += `} from "${cfg.importPath}"\n\n`;
				code += "import type {";
				code += plan.types
					.filter((el) => el.kind === "enum" || el.kind === "union")
					.map((el) => el.name)
					.join(", ");
				code += `} from "${cfg.importPath}"\n\n`;
			}

			const resolveType = (name: string): TypePlan | undefined =>
				plan.types.find((t) => t.name === name);

			const getDataViewMethods = (primitiveName: string) => {
				switch (primitiveName) {
					case "u8":
						return { read: "getUint8", write: "setUint8", bytes: 1 };
					case "i8":
						return { read: "getInt8", write: "setInt8", bytes: 1 };
					case "u16":
						return { read: "getUint16", write: "setUint16", bytes: 2 };
					case "i16":
						return { read: "getInt16", write: "setInt16", bytes: 2 };
					case "u32":
						return { read: "getUint32", write: "setUint32", bytes: 4 };
					case "i32":
						return { read: "getInt32", write: "setInt32", bytes: 4 };
					case "f32":
						return { read: "getFloat32", write: "setFloat32", bytes: 4 };
					case "f64":
						return { read: "getFloat64", write: "setFloat64", bytes: 8 };
					default:
						return { read: "getUint8", write: "setUint8", bytes: 1 };
				}
			};

			const genReadExpr = (
				f: Field,
				offsetExpr: string,
				outTarget?: string,
			): string => {
				switch (f.kind) {
					case "primitive":
						const dm = getDataViewMethods(f.name);
						return dm.bytes === 1
							? `view.${dm.read}(${offsetExpr})`
							: `view.${dm.read}(${offsetExpr}, ${isLE})`;

					case "reference": {
						const refKind = resolveType(f.name)?.kind;
						const supportsOut = refKind === "struct" || refKind === "alias";
						return `deserialize${typeName(f.name)}(view, ${offsetExpr}${outTarget && supportsOut ? `, ${outTarget}` : ""})`;
					}

					case "array":
						const itemStr = genReadExpr(f.item, `itemOffset`);
						let itemStride = 0;
						if (f.item.kind === "primitive") {
							itemStride = getDataViewMethods(f.item.name).bytes;
						} else if (f.item.kind === "reference") {
							itemStride = resolveType(f.item.name)?.paddedSize ?? 0;
						}

						return READ_ARRAY(isLE, itemStride, itemStr, offsetExpr);

					case "string":
						return READ_STRING(isLE, offsetExpr);

					default:
						return `null as any /* unsupported field kind: ${f.kind} */`;
				}
			};

			const genWriteStmt = (
				f: Field,
				valExpr: string,
				offsetExpr: string,
			): string => {
				switch (f.kind) {
					case "primitive":
						const dm = getDataViewMethods(f.name);
						return dm.bytes === 1
							? `view.${dm.write}(${offsetExpr}, ${valExpr});`
							: `view.${dm.write}(${offsetExpr}, ${valExpr}, ${isLE});`;

					case "reference":
						return `serialize${typeName(f.name)}(${valExpr}, view, ${offsetExpr});`;

					case "array":
						let itemStride = 0;
						let itemWrite = "";
						if (f.item.kind === "primitive") {
							itemStride = getDataViewMethods(f.item.name).bytes;
							itemWrite = genWriteStmt(f.item, `${valExpr}[i]`, `itemOffset`);
						} else if (f.item.kind === "reference") {
							itemStride = resolveType(f.item.name)?.paddedSize ?? 0;
							itemWrite = genWriteStmt(f.item, `${valExpr}[i]`, `itemOffset`);
						}

						return WRITE_ARRAY(
							isLE,
							offsetExpr,
							valExpr,
							itemStride,
							itemWrite,
						);

					case "string":
						return WRITE_STRING(isLE, offsetExpr, valExpr, f.maxLength ?? 255);

					default:
						return `/* unsupported field kind: ${f.kind} */`;
				}
			};

			const fieldToTs = (f: Field): string => {
				switch (f.kind) {
					case "primitive":
						return "number";
					case "string":
						return "string";
					case "array":
						return `${fieldToTs(f.item)}[]`;
					case "reference":
						return typeName(f.name);
					case "optional":
						return `${fieldToTs(f.inner)} | undefined`;
					default:
						return "unknown";
				}
			};

			const parseType = (t: TypePlan): string => {
				let out = "";
				if (t.kind === "alias") {
					out += `export type ${typeName(t.name)} = ${fieldToTs(t.type)};\n\n`;

					if (t.type.kind === "array" && t.type.exactLength !== undefined) {
						// Alias będący tablicą o stałej wielkości (np. vec2, vec4, mat4)
						const len = t.type.exactLength;
						const item = t.type.item;
						let itemStride = 0,
							readItem = "",
							writeItem = "";

						if (item.kind === "primitive") {
							const dm = getDataViewMethods(item.name);
							itemStride = dm.bytes;
							readItem =
								dm.bytes === 1
									? `view.${dm.read}(itemOffset)`
									: `view.${dm.read}(itemOffset, ${isLE})`;
							writeItem =
								dm.bytes === 1
									? `view.${dm.write}(itemOffset, val[i]);`
									: `view.${dm.write}(itemOffset, val[i], ${isLE});`;
						} else if (item.kind === "reference") {
							itemStride = resolveType(item.name)?.paddedSize ?? 0;
							// Ważne: Jeśli wektor składałby się z innych referencji, podajemy im konkretny indeks z outObj!
							readItem = `deserialize${typeName(item.name)}(view, itemOffset, outObj ? outObj[i] : undefined)`;
							writeItem = `serialize${typeName(item.name)}(val[i], view, itemOffset);`;
						}

						// Implementacja z Object Poolingiem (outObj)
						out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number, outObj?: ${typeName(t.name)}): ${typeName(t.name)} {\n`;
						out += `\toutObj = outObj ?? (new Array(${len}) as ${typeName(t.name)});\n`;
						out += `\tfor (let i = 0; i < ${len}; i++) {\n`;
						out += `\t\tconst itemOffset = offset + (i * ${itemStride});\n`;
						out += `\t\toutObj[i] = ${readItem};\n`;
						out += `\t}\n`;
						out += `\treturn outObj;\n`;
						out += `}\n\n`;

						out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
						out += `\t${WRITE_FIXED_ARRAY("offset", len, itemStride, writeItem).replace(/\n/g, "\n\t")}\n`;
						out += `}\n\n`;
					} else if (t.type.kind === "primitive") {
						// Alias dla prymitywu (np. alias na u32). Prymitywy są w JS przekazywane przez wartość, więc nie ma tu outObj.
						const dm = getDataViewMethods(t.type.name);
						const readExpr =
							dm.bytes === 1
								? `view.${dm.read}(offset)`
								: `view.${dm.read}(offset, ${isLE})`;
						const writeStmt =
							dm.bytes === 1
								? `view.${dm.write}(offset, val);`
								: `view.${dm.write}(offset, val, ${isLE});`;
						out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number): ${typeName(t.name)} {\n`;
						out += `\treturn ${readExpr};\n}\n\n`;
						out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
						out += `\t${writeStmt}\n}\n\n`;
					} else if (t.type.kind === "reference") {
						out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number, outObj?: ${typeName(t.name)}): ${typeName(t.name)} {\n`;
						out += `\treturn deserialize${typeName(t.type.name)}(view, offset, outObj) as ${typeName(t.name)};\n}\n\n`;
						out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
						out += `\tserialize${typeName(t.type.name)}(val as any, view, offset);\n}\n\n`;
					}
				}
				if (t.kind === "struct") {
					out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number, outObj?: ${typeName(t.name)}): ${typeName(t.name)} {\n`;
					out += `\toutObj = outObj ?? ({} as ${typeName(t.name)});\n`;

					for (const f of t.fields) {
						out += `\toutObj.${fieldName(f.name)} = ${genReadExpr(f.type, `offset + ${f.offset}`, `outObj.${fieldName(f.name)}`)};\n`;
					}
					out += `\treturn outObj;\n}\n\n`;

					out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
					for (const f of t.fields) {
						const stmt = genWriteStmt(
							f.type,
							`val.${fieldName(f.name)}`,
							`offset + ${f.offset}`,
						);
						out += `\t${stmt.replace(/\n/g, "\n\t")}\n`;
					}
					out += `}\n\n`;
				}

				if (t.kind === "union") {
					const tagMethod = getDataViewMethods(t.tagType);
					const readTag =
						tagMethod.bytes === 1
							? `view.${tagMethod.read}(offset + ${t.tagOffset})`
							: `view.${tagMethod.read}(offset + ${t.tagOffset}, ${isLE})`;

					const payloadOffset = t.align;

					out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number): ${typeName(t.name)} {\n`;
					out += `\tconst tag = ${readTag};\n`;
					out += `\tswitch (tag) {\n`;
					for (const v of t.variants) {
						if (v.type.kind === "reference") {
							out += `\t\tcase ${t.variants.indexOf(v)}:\n`;
							out += `\t\t\treturn { kind: "${v.name}", ...deserialize${typeName(v.type.name)}(view, offset + ${payloadOffset}) };\n`;
						}
					}
					out += `\t\tdefault: throw new Error("Unknown union tag: " + tag);\n`;
					out += `\t}\n}\n\n`;

					out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
					out += `\tswitch (val.kind) {\n`;
					for (const v of t.variants) {
						if (v.type.kind === "reference") {
							const tagValue = t.variants.indexOf(v);
							out += `\t\tcase "${v.name}":\n`;
							const writeTag =
								tagMethod.bytes === 1
									? `view.${tagMethod.write}(offset + ${t.tagOffset}, ${tagValue});`
									: `view.${tagMethod.write}(offset + ${t.tagOffset}, ${tagValue}, ${isLE});`;
							out += `\t\t\t${writeTag}\n`;
							out += `\t\t\tserialize${typeName(v.type.name)}(val as any, view, offset + ${payloadOffset});\n`;
							out += `\t\t\tbreak;\n`;
						}
					}
					out += `\t}\n}\n\n`;
				}

				if (t.kind === "enum") {
					const underlying = getDataViewMethods(t.underlyingType);
					const readEnum =
						underlying.bytes === 1
							? `view.${underlying.read}(offset)`
							: `view.${underlying.read}(offset, ${isLE})`;

					out += `export function deserialize${typeName(t.name)}(view: DataView, offset: number): ${typeName(t.name)} {\n`;
					out += `\tconst val = ${readEnum};\n`;
					out += `\tswitch (val) {\n`;
					for (const v of t.variants) {
						out += `\t\tcase ${v.value}: return "${v.name}";\n`;
					}
					out += `\t\tdefault: throw new Error("Unknown enum val: " + val);\n`;
					out += `\t}\n}\n\n`;

					out += `export function serialize${typeName(t.name)}(val: ${typeName(t.name)}, view: DataView, offset: number): void {\n`;
					out += `\tlet num = 0;\n`;
					out += `\tswitch (val) {\n`;
					for (const v of t.variants) {
						out += `\t\tcase "${v.name}": num = ${v.value}; break;\n`;
					}
					out += `\t}\n`;
					const writeEnum =
						underlying.bytes === 1
							? `view.${underlying.write}(offset, num);`
							: `view.${underlying.write}(offset, num, ${isLE});`;
					out += `\t${writeEnum}\n}\n\n`;
				}

				return out;
			};

			for (const t of plan.types) {
				code += parseType(t);
			}

			return code;
		},

		wrapVersion: (version, code) => {
			if (cfg.versionNamespace)
				return `export namespace ${version} {\n${indent(code)}\n}\n`;
			else return code;
		},
	};
}

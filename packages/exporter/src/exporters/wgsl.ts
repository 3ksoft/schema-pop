import type { BaseConfig, ExporterPlugin } from "../api";
import type {
	ArkMeta,
	Field,
	FieldPlan,
	LayoutPlan,
	TypePlan,
} from "@schema-pop/schema";
import { WGSL_PREDECLARED_ALIASES } from "@schema-pop/schema";
import { ExporterTools, toSnakeCase } from "../exporterTools";

export function hasAtomics(
	t: TypePlan,
	typesMap: Map<string, TypePlan>,
	visited: Set<string> = new Set(),
): boolean {
	if (visited.has(t.name)) return false;
	visited.add(t.name);

	if (t.kind === "struct") {
		return t.fields.some((f) => {
			if ((f.type as any).atomic) return true;
			if (f.type.kind === "reference") {
				const ref = typesMap.get(f.type.name);
				return ref ? hasAtomics(ref, typesMap, visited) : false;
			}
			if (f.type.kind === "array") {
				let item = f.type.item;
				while (item.kind === "array") item = item.item;
				if (item.kind === "reference") {
					const ref = typesMap.get(item.name);
					return ref ? hasAtomics(ref, typesMap, visited) : false;
				}
				return !!(item as any).atomic;
			}
			return false;
		});
	}
	if (t.kind === "alias") {
		if ((t.type as any).atomic) return true;
		if (t.type.kind === "reference") {
			const ref = typesMap.get(t.type.name);
			return ref ? hasAtomics(ref, typesMap, visited) : false;
		}
		if (t.type.kind === "array") {
			let item = t.type.item;
			while (item.kind === "array") item = item.item;
			if (item.kind === "reference") {
				const ref = typesMap.get(item.name);
				return ref ? hasAtomics(ref, typesMap, visited) : false;
			}
			return !!(item as any).atomic;
		}
	}
	return false;
}


export interface WgslConfig extends BaseConfig {
	paddingStyle?: "size" | "fields";
	outputStyle?: "types" | "helpers" | "structs" | "combined";
}

interface FieldLayout {
	wordIndex: number;
	bitShift: number;
	bitSize: number;
	isBitfield: boolean;
	wordsNeeded: number;
}

export function wgsl(config: WgslConfig): ExporterPlugin<WgslConfig, string> {
	const cfg = {
		fieldNaming: "original",
		typeNaming: "original",
		commentStyle: "slash",
		paddingStyle: "fields",
		outputStyle: "combined",
		...config,
	} as Required<Pick<WgslConfig, "paddingStyle" | "outputStyle">> & WgslConfig;

	const { isRichType, typeName, fieldName } = ExporterTools(cfg);

	return {
		name: "wgsl",
		extension: "wgsl",
		config: cfg,
		generate: (plan: LayoutPlan) => {
			const typesMap = new Map<string, TypePlan>(plan.types.map(t => [t.name, t]));

			// Literal symbols have plan-global identity in WGSL. The analyzer only
			// preserves provenance (`symbol`); this exporter owns target-specific
			// dedupe/indexing so other exporters keep their enum-local ordinals.
			const symbolNames: string[] = [];
			const seenSymbols = new Set<string>();
			const addSymbol = (symbol?: string) => {
				if (symbol === undefined || seenSymbols.has(symbol)) return;
				seenSymbols.add(symbol);
				symbolNames.push(symbol);
			};
			const symbolOf = (value: unknown): string | undefined => {
				const symbol = (value as { symbol?: unknown } | null)?.symbol;
				return typeof symbol === "string" ? symbol : undefined;
			};
			const collectFieldSymbols = (field: Field): void => {
				if (field.kind === "reference") {
					const ref = typesMap.get(field.name);
					if (ref?.kind === "enum") {
						for (const variant of ref.variants) addSymbol(symbolOf(variant));
					}
					return;
				}
				if (field.kind === "array") collectFieldSymbols(field.item);
				else if (field.kind === "optional") collectFieldSymbols(field.inner);
				else if (field.kind === "inlineStruct") {
					for (const nested of field.fields) collectFieldSymbols(nested.type);
				}
			};

			// Prefer semantic/user-visible types for encounter order; synthesized
			// enums are dependencies and may be topologically placed before them.
			for (const t of plan.types) {
				if (t.kind === "enum" && t.synthetic) continue;
				if (t.kind === "enum") {
					for (const variant of t.variants) addSymbol(symbolOf(variant));
				} else if (t.kind === "struct") {
					for (const field of t.fields) collectFieldSymbols(field.type);
				} else if (t.kind === "union") {
					for (const variant of t.variants) addSymbol(symbolOf(variant));
				} else if (t.kind === "alias") {
					collectFieldSymbols(t.type);
				}
			}
			// Defensive fallback for a synthesized symbol enum not reachable from a
			// user-visible field/type.
			for (const t of plan.types) {
				if (t.kind !== "enum" || !t.synthetic) continue;
				for (const variant of t.variants) addSymbol(symbolOf(variant));
			}
			if (plan.autoSort) symbolNames.sort((a, b) => a.localeCompare(b));
			if (symbolNames.length > 256) {
				throw new Error(
					`WGSL global symbol registry has ${symbolNames.length} entries; ` +
					"current symbol fields are u8-backed and support at most 256 symbols",
				);
			}

			const symbolIds = new Map(symbolNames.map((name, id) => [name, id] as const));
			const symbolConstNames = new Map<string, string>();
			const usedSymbolConstNames = new Set<string>();
			for (const symbol of symbolNames) {
				let suffix = symbol.replace(/[^a-zA-Z0-9_]/g, "_");
				if (!suffix) suffix = "symbol";
				let constName = `SMB_${suffix}`;
				if (usedSymbolConstNames.has(constName)) {
					constName = `${constName}_${symbolIds.get(symbol)}`;
				}
				usedSymbolConstNames.add(constName);
				symbolConstNames.set(symbol, constName);
			}

			const getSizeInWords = (paddedSize: number) => Math.max(1, Math.ceil(paddedSize / 4));

			const getTypeSizeInWords = (name: string): number => {
				const t = typesMap.get(name);
				if (!t) return 1;
				if (t.kind === "enum") return 1;
				if (t.kind === "alias") return getFieldSizeInWords(t.type as Field);
				return getSizeInWords(t.paddedSize ?? t.size ?? 4);
			};

			const getFieldSizeInWords = (f: Field): number => {
				if (f.kind === "primitive") return 1;
				if (f.kind === "reference") return getTypeSizeInWords(f.name);
				if (f.kind === "inlineStruct") return getSizeInWords(f.paddedSize ?? f.size ?? 4);
				if (f.kind === "array") {
					const len = f.exactLength || f.maxLength || 0;
					// U8 vector packing do 1 słowa
					if (len >= 2 && len <= 4 && f.item.kind === "primitive" && f.item.name === "u8") return 1;
					if (len >= 2 && len <= 4 && f.item.kind === "primitive") return len;
					return len * getFieldSizeInWords(f.item);
				}
				return 1;
			};

			const getFieldLayout = (f: FieldPlan): FieldLayout => {
				const wordIndex = Math.floor(f.offset / 4);
				const bitShift = (f.offset % 4) * 8 + (f.bitOffset || 0);
				const bitSize = f.bitSize || (f.size * 8);
				const isBitfield = bitShift > 0 || bitSize < 32;
				const wordsNeeded = getFieldSizeInWords(f.type);
				return { wordIndex, bitShift, bitSize, isBitfield, wordsNeeded };
			};

			const getCleanWgslType = (f: Field): string => {
				if (f.kind === "primitive") {
					if (f.atomic) return `atomic<${f.binaryType || "u32"}>`;
					// `boolean` nie jest typem WGSL, a `bool` nie jest host-shareable —
					// w obu przypadkach struct nie przeszedłby przez Tint. Analyzer
					// daje booleanowi bitSize 1, więc lowerujemy go dokładnie jak u1:
					// pole u32 o wartości 0/1. Gałęzie `cleanType === "boolean"` niżej
					// są przez to nieosiągalne dla layoutów GPU.
					if (f.name === "bool" || f.name === "boolean") return "u32";
					if (f.name === "f32") return "f32";
					if (f.name === "i32" || f.name === "i16" || f.name === "i8") return "i32";
					return "u32";
				}
				if (f.kind === "reference") return typeName(f.name);
				// Struct anonimowy nie ma nazwy, którą dałoby się bezpiecznie wynieść do
				// deklaracji WGSL — analyzer nadaje zagnieżdżonym polom nazwy lokalne
				// (dwa różne `disperse` w jednym planie), więc hoisting kolidowałby.
				// Lowerujemy go więc do surowych słów, dokładnie jak referencje w
				// getStorageWgslType. Kluczowe jest, że zajmuje SWOJĄ liczbę słów:
				// wcześniejsze `u32` przesuwało wszystkie kolejne pola structa i po
				// cichu rozjeżdżało bufor z layoutem codeca.
				if (f.kind === "inlineStruct") {
					const words = getFieldSizeInWords(f);
					return words === 1 ? "u32" : `array<u32, ${words}>`;
				}
				if (f.kind === "array") {
					const itemType = getCleanWgslType(f.item);
					const len = f.exactLength || f.maxLength || 0;
					if (len >= 2 && len <= 4 && f.item.kind === "primitive") {
						return `vec${len}<${itemType}>`;
					}
					return `array<${itemType}, ${len}>`;
				}
				return "u32";
			};

			// Typ członka structa host-shareable (struct z atomikami jest bindowany
			// bezpośrednio jako storage — nie ma formy packed na poziomie bindingu).
			// Referencje do zwykłych (pakowanych) structów/aliasów muszą być surowymi
			// słowami: ich clean-forma może zawierać typy non-host-shareable (boolean),
			// a jej naturalny layout WGSL różni się od layoutu codeca.
			const getStorageWgslType = (f: Field): string => {
				if (f.kind === "reference") {
					const ref = typesMap.get(f.name);
					// Alias pełnosłowowego prymitywu (np. `_buffer_N = f32`) jest
					// host-shareable 1:1 — lowerowanie go do słów robiło z f32 pole u32.
					const isWordPrimitiveAlias = ref?.kind === "alias"
						&& ref.type.kind === "primitive"
						&& ref.type.size === 4
						&& ref.type.name !== "bool"
						&& ref.type.name !== "boolean";
					if (
						ref
						&& (ref.kind === "struct" || ref.kind === "alias")
						&& !isWordPrimitiveAlias
						&& !hasAtomics(ref, typesMap)
					) {
						const w = getTypeSizeInWords(f.name);
						return w === 1 ? "u32" : `array<u32, ${w}>`;
					}
					// enum (alias u32), union (alias array<u32,N>) i structy z atomikami
					// są host-shareable 1:1 z layoutem codeca.
					return getCleanWgslType(f);
				}
				if (f.kind === "array") {
					const len = f.exactLength || f.maxLength || 0;
					// Wektor u8 codec pakuje do jednego słowa — vec<u32> miałby inny layout.
					if (len >= 2 && len <= 4 && f.item.kind === "primitive" && f.item.name === "u8") return "u32";
					if (len >= 2 && len <= 4 && f.item.kind === "primitive") return getCleanWgslType(f);
					return `array<${getStorageWgslType(f.item)}, ${len}>`;
				}
				return getCleanWgslType(f);
			};

			let typesCode = "";
			if (symbolNames.length > 0) {
				for (const symbol of symbolNames) {
					typesCode += `const ${symbolConstNames.get(symbol)}: u32 = ${symbolIds.get(symbol)}u;\n`;
				}
				typesCode += "\n";
			}
			let helpersCode = "";

			// ====================================================================
			// ETAP 1: Deklaracje "Ładnych" Typów Shaderowych
			// ====================================================================
			for (const t of plan.types) {
				if (isRichType(t)) continue;

				if (t.kind === "enum") {
					const name = typeName(t.name);
					const underlying = t.underlyingType === "i32" ? "i32" : "u32";
					const suffix = underlying === "u32" ? "u" : "";
					typesCode += `alias ${name} = ${underlying};\n`;
					// Enum-local ordinal, tak jak w każdym innym exporterze. Wartość
					// musi być identyczna po obu stronach magistrali — CPU zapisuje
					// `variant.value`, więc shader musi porównywać z tym samym.
					// Globalny rejestr SMB_* jest emitowany osobno i służy do innych
					// celów; podstawiony tutaj rozjeżdżał WGSL z TS i psuł
					// indeksowanie tablic materiałów (SolidType_rock == 37 przy
					// tablicy o 9 pozycjach).
					for (const v of t.variants) {
						typesCode += `const ${name}_${v.name}: ${name} = ${v.value}${suffix};\n`;
					}
					typesCode += `\n`;
				}

				if (t.kind === "alias" && !WGSL_PREDECLARED_ALIASES.has(t.name as any)) {
					const aliasName = typeName(t.name);
					const target = getCleanWgslType(t.type as Field);
					typesCode += `alias ${aliasName} = ${target};\n\n`;
					if (t.type.kind === "array") {
						const len = t.type.exactLength ?? t.type.maxLength ?? 0;
						if (len > 0) {
							typesCode += `const ${toSnakeCase(t.name).toUpperCase()}_LEN: u32 = ${len}u;\n\n`;
						}
					}
				}

				if (t.kind === "struct") {
					const cleanName = typeName(t.name);
					const storageNative = hasAtomics(t, typesMap);
					const memberType = storageNative ? getStorageWgslType : getCleanWgslType;
					typesCode += `struct ${cleanName} {\n`;
					for (const f of t.fields) {
						if (f.type.kind === "unit") continue;
						// Plan layoutu rezerwuje dla vec3 pełny 16-bajtowy slot, a naturalny
						// size vec3 w WGSL to 12 B — bez @size(16) kolejne pole wylądowałoby
						// na offset+12 i rozjechało się z codec/serializerami CPU.
						const isVec3 = f.type.kind === "array"
							&& f.type.item.kind === "primitive"
							&& f.type.item.name !== "u8"
							&& (f.type.exactLength || f.type.maxLength) === 3;
						const attr = storageNative && isVec3 ? "@size(16) " : "";
						typesCode += `\t${attr}${fieldName(f.name)}: ${memberType(f.type)},\n`;
					}
					typesCode += `};\n\n`;
					for (const f of t.fields) {
						if (f.type.kind === "array") {
							const len = f.type.exactLength ?? f.type.maxLength ?? 0;
							if (len > 0) {
								typesCode += `const ${toSnakeCase(t.name).toUpperCase()}_${fieldName(f.name).toUpperCase()}_LEN: u32 = ${len}u;\n`;
							}
						}
					}
					typesCode += `\n`;
				}

				if (t.kind === "union") {
					const cleanName = typeName(t.name);
					const words = getSizeInWords(t.paddedSize);
					if (words === 1) typesCode += `alias ${cleanName} = u32;\n\n`;
					else typesCode += `alias ${cleanName} = array<u32, ${words}>;\n\n`;
				}
			}

			// ====================================================================
			// Generator Rekurencyjny dla Pakowania i Rozpakowywania (Rozwiązuje Arrays + Unions)
			// ====================================================================
			const genUnpack = (f: Field, baseWord: string, target: string, depth: number, parentWords: number): string => {
				const cleanType = getCleanWgslType(f);
				const w = getFieldSizeInWords(f);
				const rawAt = (offset: string) => parentWords === 1 ? `raw` : `raw[${offset}]`;

				if (f.kind === "primitive") {
					if (cleanType === "boolean") return `${target} = ${rawAt(baseWord)} != 0u;\n`;
					return `${target} = bitcast<${cleanType}>(${rawAt(baseWord)});\n`;
				}
				if (f.kind === "reference") {
					const refKind = typesMap.get(f.name)?.kind;
					if (refKind === "enum") {
						return `${target} = ${cleanType}(${rawAt(baseWord)});\n`;
					} else if (refKind === "union") {
						if (w === 1) return `${target} = ${rawAt(baseWord)};\n`;
						return `for (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { ${target}[j_${depth}] = ${rawAt(`${baseWord} + j_${depth}`)}; }\n`;
					} else {
						const snake = toSnakeCase(f.name);
						if (w === 1) return `${target} = unpack_words_to_${snake}(${rawAt(baseWord)});\n`;
						return `{\n\t\tvar tmp: array<u32, ${w}>;\n\t\tfor (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { tmp[j_${depth}] = ${rawAt(`${baseWord} + j_${depth}`)}; }\n\t\t${target} = unpack_words_to_${snake}(tmp);\n\t}\n`;
					}
				}
				if (f.kind === "array") {
					if (cleanType.startsWith("vec")) {
						const len = f.exactLength || f.maxLength || 0;
						if (f.item.kind === "primitive" && f.item.name === "u8") {
							// Unpacking małych u8 (np. Color) z jednego słowa (extractBits)
							const args = Array.from({ length: len }, (_, i) => `extractBits(${rawAt(baseWord)}, ${i * 8}u, 8u)`);
							return `${target} = vec${len}<u32>(${args.join(", ")});\n`;
						} else {
							// Unpacking klasycznych wektorów rozłożonych na słowa (np. vec3<f32>)
							const innerType = getCleanWgslType(f.item);
							const args = Array.from({ length: len }, (_, i) => `bitcast<${innerType}>(${rawAt(`${baseWord} + ${i}u`)})`);
							return `${target} = ${cleanType}(${args.join(", ")});\n`;
						}
					} else {
						const len = f.exactLength || f.maxLength || 0;
						const itemWords = getFieldSizeInWords(f.item);
						let out = `for (var i_${depth} = 0u; i_${depth} < ${len}u; i_${depth}++) {\n\t\t`;
						out += genUnpack(f.item, `${baseWord} + (i_${depth} * ${itemWords}u)`, `${target}[i_${depth}]`, depth + 1, parentWords);
						out += `\t}\n`;
						return out;
					}
				}
				// Struct anonimowy jest w cleanType surowymi słowami (patrz
				// getCleanWgslType) — kopiujemy je 1:1, bez rozbierania na pola.
				if (f.kind === "inlineStruct") {
					if (w === 1) return `${target} = ${rawAt(baseWord)};\n`;
					return `for (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { ${target}[j_${depth}] = ${rawAt(`${baseWord} + j_${depth}`)}; }\n`;
				}
				return "";
			};

			const genPack = (f: Field, baseWord: string, source: string, depth: number, parentWords: number): string => {
				const cleanType = getCleanWgslType(f);
				const w = getFieldSizeInWords(f);
				const outAt = (offset: string) => parentWords === 1 ? `out` : `out[${offset}]`;

				if (f.kind === "primitive") {
					if (cleanType === "boolean") return `${outAt(baseWord)} = select(0u, 1u, ${source});\n`;
					return `${outAt(baseWord)} = bitcast<u32>(${source});\n`;
				}
				if (f.kind === "reference") {
					const refKind = typesMap.get(f.name)?.kind;
					if (refKind === "enum") {
						return `${outAt(baseWord)} = u32(${source});\n`;
					} else if (refKind === "union") {
						if (w === 1) return `${outAt(baseWord)} = ${source};\n`;
						return `for (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { ${outAt(`${baseWord} + j_${depth}`)} = ${source}[j_${depth}]; }\n`;
					} else {
						const snake = toSnakeCase(f.name);
						if (w === 1) return `${outAt(baseWord)} = pack_${snake}_to_words(${source});\n`;
						return `{\n\t\tlet tmp = pack_${snake}_to_words(${source});\n\t\tfor (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { ${outAt(`${baseWord} + j_${depth}`)} = tmp[j_${depth}]; }\n\t}\n`;
					}
				}
				if (f.kind === "array") {
					if (cleanType.startsWith("vec")) {
						const len = f.exactLength || f.maxLength || 0;
						const comps = ["x", "y", "z", "w"];

						if (f.item.kind === "primitive" && f.item.name === "u8") {
							// Packing małych u8 (np. Color) z powrotem do jednego słowa (insertBits)
							let p = `${outAt(baseWord)} = 0u;\n\t\t`;
							for (let i = 0; i < len; i++) {
								p += `${outAt(baseWord)} = insertBits(${outAt(baseWord)}, ${source}.${comps[i]}, ${i * 8}u, 8u);\n\t\t`;
							}
							return p;
						} else {
							let p = "";
							for (let i = 0; i < len; i++) p += `${outAt(`${baseWord} + ${i}u`)} = bitcast<u32>(${source}.${comps[i]});\n\t\t`;
							return p;
						}
					} else {
						const len = f.exactLength || f.maxLength || 0;
						const itemWords = getFieldSizeInWords(f.item);
						let p = `for (var i_${depth} = 0u; i_${depth} < ${len}u; i_${depth}++) {\n\t\t\t`;
						p += genPack(f.item, `${baseWord} + (i_${depth} * ${itemWords}u)`, `${source}[i_${depth}]`, depth + 1, parentWords);
						p += `\t\t}\n`;
						return p;
					}
				}
				if (f.kind === "inlineStruct") {
					if (w === 1) return `${outAt(baseWord)} = ${source};\n`;
					return `for (var j_${depth} = 0u; j_${depth} < ${w}u; j_${depth}++) { ${outAt(`${baseWord} + j_${depth}`)} = ${source}[j_${depth}]; }\n`;
				}
				return "";
			};

			// ====================================================================
			// ETAP 2: Generowanie Helperów odczytu/zapisu dla pamięci (ZAWSZE DLA WSZYSTKICH TYPÓW)
			// ====================================================================
			for (const t of plan.types) {
				// Wyjątek WGSL: typy z atomikami nie mogą być zwracane/przekazywane przez wartość w funkcjach.
				if (hasAtomics(t, typesMap)) continue;

				// ----------------------------------------------------------------
				// 1. STRUCTY i ALIASY
				// ----------------------------------------------------------------
				if (t.kind === "struct" || (t.kind === "alias" && !WGSL_PREDECLARED_ALIASES.has(t.name as any))) {
					const cleanName = typeName(t.name);
					const snakeName = toSnakeCase(t.name);
					const words = getSizeInWords(t.paddedSize ?? t.size ?? 4);
					const rawType = words === 1 ? "u32" : `array<u32, ${words}>`;
					const rawAt = (idx: string) => words === 1 ? `raw` : `raw[${idx}]`;
					const outAt = (idx: string) => words === 1 ? `out` : `out[${idx}]`;

					// --- UNPACKER ---
					let unpackBody = `\tvar out: ${cleanName};\n`;

					if (t.kind === "alias") {
						unpackBody += `\t` + genUnpack(t.type as Field, "0u", "out", 0, words);
					} else {
						for (const f of t.fields) {
							if (f.type.kind === "unit") continue;

							const l = getFieldLayout(f);
							const fname = fieldName(f.name);
							const cleanType = getCleanWgslType(f.type);
							const target = `out.${fname}`;

							if (l.isBitfield) {
								const ext = `extractBits(${rawAt(`${l.wordIndex}u`)}, ${l.bitShift}u, ${l.bitSize}u)`;
								if (cleanType === "boolean") {
									unpackBody += `\t${target} = ${ext} != 0u;\n`;
								} else if (f.type.kind === "reference") {
									const refKind = typesMap.get(f.type.name)?.kind;
									if (refKind === "struct" || refKind === "alias") {
										unpackBody += `\t${target} = unpack_words_to_${toSnakeCase(f.type.name)}(${ext});\n`;
									} else {
										unpackBody += `\t${target} = ${cleanType}(${ext});\n`;
									}
								} else {
									unpackBody += `\t${target} = ${cleanType}(${ext});\n`;
								}
							} else {
								unpackBody += `\t` + genUnpack(f.type, `${l.wordIndex}u`, target, 0, words);
							}
						}
					}
					unpackBody += `\treturn out;\n`;
					helpersCode += `fn unpack_words_to_${snakeName}(raw: ${rawType}) -> ${cleanName} {\n${unpackBody}}\n\n`;
					helpersCode += `fn unpack_${snakeName}(raw: ${rawType}) -> ${cleanName} {\n\treturn unpack_words_to_${snakeName}(raw);\n}\n\n`;

					// --- PACKER ---
					let packBody = "";
					// GWARANCJA: Inicjalizujemy wszystkie słowa zerami, aby bitfieldy i insertBits miały czysty bufor
					if (words === 1) {
						packBody += `\tvar out: u32 = 0u;\n`;
					} else {
						packBody += `\tvar out: array<u32, ${words}>;\n`;
						packBody += `\tfor (var w = 0u; w < ${words}u; w++) { out[w] = 0u; }\n`;
					}

					if (t.kind === "alias") {
						packBody += `\t` + genPack(t.type as Field, "0u", "unpacked", 0, words);
					} else {
						for (const f of t.fields) {
							if (f.type.kind === "unit") continue;
							const l = getFieldLayout(f);
							const fname = fieldName(f.name);
							const source = `unpacked.${fname}`;
							const cleanType = getCleanWgslType(f.type);

							if (l.isBitfield) {
								let valExpr = "";
								if (cleanType === "boolean") valExpr = `select(0u, 1u, ${source})`;
								else if (f.type.kind === "reference") {
									const refKind = typesMap.get(f.type.name)?.kind;
									if (refKind === "struct" || refKind === "alias") {
										valExpr = `pack_${toSnakeCase(f.type.name)}_to_words(${source})`;
									} else {
										valExpr = `u32(${source})`;
									}
								} else {
									valExpr = `u32(${source})`;
								}
								packBody += `\t${outAt(`${l.wordIndex}u`)} = insertBits(${outAt(`${l.wordIndex}u`)}, ${valExpr}, ${l.bitShift}u, ${l.bitSize}u);\n`;
							} else {
								packBody += `\t` + genPack(f.type, `${l.wordIndex}u`, source, 0, words);
							}
						}
					}
					packBody += `\treturn out;\n`;
					helpersCode += `fn pack_${snakeName}_to_words(unpacked: ${cleanName}) -> ${rawType} {\n${packBody}}\n\n`;
					helpersCode += `fn pack_${snakeName}(unpacked: ${cleanName}) -> ${rawType} {\n\treturn pack_${snakeName}_to_words(unpacked);\n}\n\n`;
				}

				// ----------------------------------------------------------------
				// 2. UNIE (Dla unii ZAWSZE generujemy get_tag oraz pack/unpack dla wariantów)
				// ----------------------------------------------------------------
				if (t.kind === "union") {
					const snakeName = toSnakeCase(t.name);
					const rawWords = getSizeInWords(t.paddedSize);
					const rawType = rawWords === 1 ? "u32" : `array<u32, ${rawWords}>`;
					const rawAt = (idx: string) => rawWords === 1 ? `val` : `val[${idx}]`;

					const tagWord = Math.floor(t.tagOffset / 4);
					const tagShift = (t.tagOffset % 4) * 8;
					const tagSize = t.tagSize * 8;

					const unionAlign = t.align || 1;
					const payloadByteOffset = Math.ceil((t.tagOffset + t.tagSize) / unionAlign) * unionAlign;
					const payloadWord = Math.floor(payloadByteOffset / 4);
					const pOff = rawWords > 1 && payloadWord > 0 ? ` + ${payloadWord}u` : "";

					// Tag Getter
					helpersCode += `fn get_${snakeName}_tag(val: ${rawType}) -> u32 {\n`;
					helpersCode += `\treturn extractBits(${rawAt(`${tagWord}u`)}, ${tagShift}u, ${tagSize}u);\n}\n\n`;

					// Unpack / Pack Wariantów
					for (let i = 0; i < t.variants.length; i++) {
						const v = t.variants[i];
						if (v.type.kind !== "reference") continue;

						const vStruct = typesMap.get(v.type.name);
						if (!vStruct || vStruct.kind !== "struct") continue;

						const cleanVarName = typeName(vStruct.name);
						const snakeVarName = toSnakeCase(vStruct.name);
						const vWords = getSizeInWords(vStruct.paddedSize ?? vStruct.size ?? 4);

						// Unpack Variant
						helpersCode += `fn unpack_${snakeName}_as_${snakeVarName}(val: ${rawType}) -> ${cleanVarName} {\n`;
						if (vWords === 1) {
							helpersCode += `\treturn unpack_words_to_${snakeVarName}(${rawAt(`0u${pOff}`)});\n`;
						} else {
							helpersCode += `\tvar tmp: array<u32, ${vWords}>;\n`;
							helpersCode += `\tfor (var w = 0u; w < ${vWords}u; w++) {\n`;
							helpersCode += `\t\ttmp[w] = ${rawAt(`w${pOff}`)};\n`;
							helpersCode += `\t}\n`;
							helpersCode += `\treturn unpack_words_to_${snakeVarName}(tmp);\n`;
						}
						helpersCode += `}\n\n`;

						// Pack Variant
						// Ten sam ordinal co tsCodec zapisuje po stronie CPU — tag jest
						// odczytywany z pamięci współdzielonej, więc nie może być
						// numerowany inaczej dla WGSL.
						const tagVal = v.tag !== undefined ? v.tag : (v as any).tag ?? (i + 1);

						helpersCode += `fn pack_${snakeName}_from_${snakeVarName}(unpacked: ${cleanVarName}) -> ${rawType} {\n`;
						if (rawWords === 1) {
							helpersCode += `\tvar out: u32 = 0u;\n`;
						} else {
							helpersCode += `\tvar out: array<u32, ${rawWords}>;\n`;
							helpersCode += `\tfor (var w = 0u; w < ${rawWords}u; w++) { out[w] = 0u; }\n`;
						}

						if (vWords === 1) {
							helpersCode += `\t${rawWords === 1 ? "out" : `out[0u${pOff}]`} = pack_${snakeVarName}_to_words(unpacked);\n`;
						} else {
							helpersCode += `\tlet tmp = pack_${snakeVarName}_to_words(unpacked);\n`;
							helpersCode += `\tfor (var w = 0u; w < ${vWords}u; w++) {\n`;
							helpersCode += `\t\t${rawWords === 1 ? "out" : `out[w${pOff}]`} = tmp[w];\n`;
							helpersCode += `\t}\n`;
						}
						helpersCode += `\t${rawWords === 1 ? "out" : `out[${tagWord}u]`} = insertBits(${rawWords === 1 ? "out" : `out[${tagWord}u]`}, ${tagVal}u, ${tagShift}u, ${tagSize}u);\n`;
						helpersCode += `\treturn out;\n}\n\n`;
					}
				}
			}

			if (cfg.outputStyle === "types") return typesCode;
			if (cfg.outputStyle === "helpers") return helpersCode;

			return `${typesCode}\n// ==========================================\n// MEMORY HELPERS (Storage Buffers interop)\n// ==========================================\n\n${helpersCode}`;
		},
	};
}
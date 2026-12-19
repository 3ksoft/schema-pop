import type { EnumVariant, ExtractionContext, PopModule, PopSchemaSettingsPartial } from "@schema-pop/schema";
import {
	ArkMeta,
	EnumPlan,
	Field,
	FieldPlan,
	LayoutPlan,
	PopSchema,
	PopSchemaSettings,
	PopSchemaSettingsDefaults,
	PopType,
	StructPlan,
	TypeLayout,
	TypePlan,
	UnionPlan,
	VariantPlan,
} from "@schema-pop/schema";
import { type } from "arktype";
import type { AnalyzableSchema } from "./helper";
import { fromModule } from "../arktype";
/**
 * Field docs only. Binary primitives and the `any` fallback carry a description
 * of the *type* in their meta ("unsigned 32-bit integer", "Could not resolve
 * type") — repeating it on every field would be noise, not documentation.
 */
const TYPE_DOC = /^((un)?signed \d+-bit integer|\d+-bit float|Could not resolve type)$/;
const fieldDoc = (d: string | undefined) => (d && !TYPE_DOC.test(d) ? d : undefined);

interface TagContext {
	name: string;
	enumName: string;
}

export function resolveInputToContext(
	input: AnalyzableSchema): ExtractionContext | PopSchema {
	if (input && typeof (input as any).export === "function") {
		return fromModule((input as any).export());
	}
	if (input && typeof input === "object" && "schema" in input && "map" in input) {
		return input as ExtractionContext;
	}

	if (input && typeof input === "object" && "types" in input && typeof (input as any).types === "object") {
		return input as PopSchema;
	}
	return fromModule(input as PopModule);
}

/**
 * Result of `SchemaAnalyzer.analyze()`. `plan` is the layout plan exporters
 * consume; `warnings` surfaces non-fatal diagnostics (lossy degradations,
 * skipped types) that were previously only reachable via `getWarnings()`.
 * `errors` is reserved for non-fatal errors — today hard errors still throw,
 * so on a successful return it is empty.
 */
export interface AnalyzeResult {
	plan: LayoutPlan;
	warnings: string[];
	errors: string[];
}

export class SchemaAnalyzer {
	private schema!: PopSchema;
	private scopeNames!: string[];
	private config!: PopSchemaSettings;
	private resolvedPlans = new Map<string, TypePlan>();
	private visiting = new Set<string>();
	private errors: string[] = [];
	private warnings: string[] = [];
	private synthEnumsByHash = new Map<string, EnumPlan>();
	private synthEnumNames = new Set<string>();

	public analyze(
		input: AnalyzableSchema,
		settings?: PopSchemaSettingsPartial,
	): AnalyzeResult {
		// Reset all per-run state so a reused analyzer instance can't leak
		// caches / errors / synthesized-enum names across calls.
		this.resolvedPlans = new Map();
		this.visiting = new Set();
		this.errors = [];
		this.warnings = [];
		this.synthEnumsByHash = new Map();
		this.synthEnumNames = new Set();

		const mergedSettings = { ...PopSchemaSettingsDefaults, ...settings };
		this.config = settings ? PopSchemaSettings.assert(mergedSettings) : PopSchemaSettingsDefaults;

		const schema = resolveInputToContext(input);
		const ctx = Object.hasOwn(schema, "schema")
			? (schema as ExtractionContext)
			: null;
		this.schema = ctx ? ctx.schema : (schema as PopSchema);
		this.scopeNames = Object.keys(this.schema.types);
		const names = this.scopeNames.filter(
			(n) => !this.getBuiltinPrimitive(n) && n !== "Binary" && n !== "Describe",
		);

		for (const name of names) {
			this.getPlan(name);
		}

		this.alignSubsetEnums();

		const sorted: TypePlan[] = [];
		const visited = new Set<string>();

		const visit = (name: string) => {
			if (visited.has(name)) return;
			visited.add(name);
			const plan = this.resolvedPlans.get(name);
			if (plan) {
				const deps = new Set<string>();
				const addDeps = (field: Field) => {
					if (field.kind === "reference") deps.add(field.name);
					else if (field.kind === "array") addDeps(field.item);
					else if (field.kind === "optional") addDeps(field.inner);
					else if (field.kind === "map") addDeps(field.value);
				};
				if (plan.kind === "struct") plan.fields.forEach((f) => addDeps(f.type));
				else if (plan.kind === "union")
					plan.variants.forEach((v) => addDeps(v.type));
				else if (plan.kind === "alias") addDeps(plan.type);
				for (const dep of deps) visit(dep);
				sorted.push(plan);
			}
		};

		for (const name of names) visit(name);

		for (const synth of this.synthEnumsByHash.values()) {
			if (!visited.has(synth.name)) {
				sorted.unshift(synth);
				visited.add(synth.name);
			}
		}

		if (this.errors.length > 0) {
			throw new Error(
				`Schema analysis failed with ${this.errors.length} errors:\n` +
				this.errors.map((e) => `  - ${e}`).join("\n"),
			);
		}

		const plan = LayoutPlan.assert({
			...mergedSettings,
			types: sorted,
		});
		return {
			plan,
			warnings: [...(ctx?.warnings ?? []), ...this.warnings],
			errors: [...(ctx?.errors ?? []), ...this.errors],
		};
	}

	private error(msg: string) {
		this.errors.push(msg);
	}

	private warning(msg: string) {
		this.warnings.push(msg);
	}

	private toPascal(s: string): string {
		return s
			.replace(/(^|[_\s-])(\w)/g, (_, __, c) => c.toUpperCase())
			.replace(/[^a-zA-Z0-9]/g, "");
	}

	private synthesizeEnum(
		values: Array<string | { name: string; symbol?: string }>,
		hint: string,
	): string {
		const normalized = values.map((value) =>
			typeof value === "string" ? { name: value } : value,
		);
		const sorted = [...normalized].sort((a, b) => a.name.localeCompare(b.name));
		const hash = sorted
			.map((value) => `${value.name}\u0000${value.symbol ?? ""}`)
			.join("|");
		const cached = this.synthEnumsByHash.get(hash);
		if (cached) return cached.name;

		let name = this.toPascal(hint);
		if (!name) name = "AnonEnum";
		let unique = name;
		let n = 1;
		while (
			this.synthEnumNames.has(unique) ||
			this.scopeNames.includes(unique)
		) {
			unique = `${name}${++n}`;
		}

		const size =
			normalized.length <= 256 ? 1 : normalized.length <= 65536 ? 2 : 4;
		const underlyingType: "u8" | "u16" | "i32" =
			size === 1 ? "u8" : size === 2 ? "u16" : "i32";
		const ordered = [...normalized].sort((a, b) => {
			if (a.name === "none") return -1;
			if (b.name === "none") return 1;
			return 0;
		});
		const plan: EnumPlan = {
			kind: "enum",
			name: unique,
			size,
			align: size,
			paddedSize: size,
			variants: ordered.map((v, i) => ({
				name: v.name,
				value: i,
				description: "",
				...(v.symbol !== undefined ? { symbol: v.symbol } : {}),
			})),
			underlyingType,
			synthetic: true,
		};
		this.synthEnumsByHash.set(hash, plan);
		this.synthEnumNames.add(unique);
		this.resolvedPlans.set(unique, plan);
		return unique;
	}

	// Subset-enum value alignment. When a declared enum's members are all a
	// strict subset of another declared enum's members (by name), the same
	// literal must carry the same numeric value in both — a symbol has one
	// identity. This is the `MpmType: "GasType | FluidType"` case: arktype
	// flattens the union into 11 alphabetically-numbered literals, so `steam`
	// would be 4 in GasType but 9 in MpmType. Here each subset enum inherits
	// its members' values from the LARGEST superset enum, so GasType_steam ==
	// MpmType_steam everywhere. Both text (tsCodec) and binary (wgsl) exporters
	// read variant.value straight from the plan, so this one fix keeps ts↔wgsl
	// consistent. Synthetic tag enums (union discriminators) are left alone so
	// union dispatch tags stay stable.
	private alignSubsetEnums() {
		const named = [...this.resolvedPlans.values()].filter(
			(p): p is EnumPlan => p.kind === "enum" && !p.synthetic,
		);
		for (const sub of named) {
			const subNames = new Set(sub.variants.map((v) => v.name));
			// Pick the largest OTHER enum that strictly contains all of sub's
			// names (transitively the top of any subset chain). Deterministic:
			// break ties on variant count then name.
			let best: EnumPlan | null = null;
			for (const sup of named) {
				if (sup === sub || sup.variants.length <= sub.variants.length) continue;
				const supNames = new Set(sup.variants.map((v) => v.name));
				if (![...subNames].every((n) => supNames.has(n))) continue;
				if (
					!best ||
					sup.variants.length > best.variants.length ||
					(sup.variants.length === best.variants.length &&
						sup.name < best.name)
				) {
					best = sup;
				}
			}
			if (!best) continue;
			const valueByName = new Map(best.variants.map((v) => [v.name, v.value]));
			for (const v of sub.variants) {
				const aligned = valueByName.get(v.name);
				if (aligned != null) v.value = aligned;
			}
			// Widen the byte size if aligned values now exceed the subset's own
			// span (its size was computed from member count, not value range).
			const maxVal = sub.variants.reduce((m, v) => Math.max(m, v.value), 0);
			const size = maxVal <= 255 ? 1 : maxVal <= 65535 ? 2 : 4;
			if (size > sub.size) {
				sub.size = size;
				sub.align = size;
				sub.paddedSize = size;
				sub.underlyingType = size === 1 ? "u8" : size === 2 ? "u16" : "i32";
			}
		}
	}

	public getErrors() {
		return this.errors;
	}

	public getWarnings() {
		return this.warnings;
	}

	private assertField(field: unknown): Field {
		const valid = Field.and(ArkMeta)(field);
		if (valid instanceof type.errors) {
			for (const line of valid.summary.split("\n")) {
				this.error(line);
			}
			return { kind: "unit" };
		}
		return valid;
	}

	private getBooleanPrimitive(): Field {
		const base: Field = {
			kind: "primitive",
			name: "boolean",
			size: 4,
			align: 4,
			paddedSize: 4,
			bitSize: 32,
			unsigned: true,
		} as const;

		if (this.config.layout === "dbus") {
			return base;
		}

		if (this.config.layout === "std140" || this.config.layout === "std430") {
			if (this.config.autoPack) {
				return {
					...base,
					size: 1,
					align: 1,
					paddedSize: 1,
					bitSize: 1,
				} as Field;
			}

			return base;
		}

		return {
			kind: "primitive",
			name: "boolean",
			size: 1,
			align: 1,
			paddedSize: 1,
			bitSize: this.config.autoPack ? 1 : 8,
			unsigned: true,
		};
	}

	private getBuiltinPrimitive(oName: string): Field | undefined {
		const name =
			oName === "number"
				? "f64"
				: oName === "bigint"
					? "i64"
					: oName === "boolean"
						? "boolean"
						: oName;

		if (name === "boolean")
			return this.getBooleanPrimitive()

		const match = name.match(/^([ui])(\d+)$/);
		if (match) {
			const bits = parseInt(match[2]!, 10);
			if (bits < 8) {
				return {
					kind: "primitive",
					name,
					size: 1,
					align: 1,
					paddedSize: 1,
					bitSize: bits,
					unsigned: name.startsWith("u"),
					isFloat: false,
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
					unsigned: name.startsWith("u"),
					isFloat: false,
				};
			}
		}
		const fMatch = name.match(/^f(32|64)$/);
		if (fMatch) {
			const bytes = parseInt(fMatch[1]!, 10) / 8;
			return {
				kind: "primitive",
				name,
				size: bytes,
				align: bytes,
				paddedSize: bytes,
				bitSize: bytes * 8,
				unsigned: false,
				isFloat: true,
			};
		}
		return undefined;
	}

	private getPlan(name: string): TypePlan {
		if (this.resolvedPlans.has(name)) return this.resolvedPlans.get(name)!;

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
			this.warning(
				`Type ${name} is a string literal, expected a type definition.`,
			);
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

	private getLayout(field: Field): typeof TypeLayout.inferIn {
		const layout = this.getLayoutInternal(field);
		if (this.config.layout === "zero-padding") {
			return { name: "", size: layout.size, align: 1, paddedSize: layout.size };
		}
		return layout;
	}

	private getDbusLayout(field: Field): typeof TypeLayout.inferIn {
		const name = "";
		if (field.kind === "primitive") {
			let size = field.size;
			let align = field.align;

			if (field.name === "boolean" || field.name === "boolean") {
				size = 4;
				align = 4;
			} else if (field.bitSize === 64) {
				align = 8;
			} else if (field.bitSize === 32 || field.name === "string") {
				align = 4;
			} else if (field.bitSize === 16) {
				align = 2;
			}

			const paddedSize = Math.ceil(size / align) * align;
			return { name, size, align, paddedSize };
		}

		if (field.kind === "string") {
			const size = 4 + (field.maxLength || field.exactLength || 0) + 1;
			return { name, size, align: 4, paddedSize: Math.ceil(size / 4) * 4 };
		}

		if (field.kind === "array") {
			const itemLayout = this.getDbusLayout(field.item);
			const headerSize = 4;
			const align = Math.max(4, itemLayout.align);
			const bodySize =
				(field.maxLength || field.exactLength || 0) * itemLayout.paddedSize;
			const size = headerSize + bodySize;
			return { name, size, align, paddedSize: Math.ceil(size / align) * align };
		}

		if (field.kind === "reference") {
			const plan = this.getPlan(field.name);
			return {
				name,
				size: plan.size,
				align: plan.align,
				paddedSize: plan.paddedSize,
			};
		}

		if (field.kind === "inlineStruct") {
			return {
				name,
				size: field.size,
				align: field.align,
				paddedSize: field.paddedSize,
			};
		}

		return { name, size: 0, align: 1, paddedSize: 0 };
	}

	private getLayoutInternal(field: Field): typeof TypeLayout.inferIn {
		const name = "";
		if (this.config.layout === "dbus") {
			return this.getDbusLayout(field);
		}
		if (field.kind === "unit") return { name, size: 0, align: 1, paddedSize: 0 };

		if (field.kind === "primitive") {
			if ("size" in field && "align" in field) {
				let align = field.align;
				if (this.config.wordSize === "32" && field.size >= 8) {
					align = Math.min(align, 4);
				}
				const paddedSize = Math.ceil(field.size / align) * align;
				return {
					name,
					size: field.size,
					align,
					paddedSize,
				};
			}
			this.error(`Field ${JSON.stringify(field)} is missing layout metadata.`);
			return { name, size: 0, align: 1, paddedSize: 0 };
		}

		if (field.kind === "reference") {
			const plan = this.getPlan(field.name);
			return {
				name,
				size: plan.size,
				align: plan.align,
				paddedSize: plan.paddedSize ?? plan.size,
			};
		}

		if (field.kind === "array") {
			const isFixed = field.exactLength !== undefined;
			const max = isFixed
				? field.exactLength!
				: field.maxLength || field.exactLength || 0;
			const itemLayout = this.getLayoutInternal(field.item);
			const layoutMeta = field as typeof field & { size?: number; align?: number };

			let align = isFixed ? itemLayout.align : Math.max(4, itemLayout.align);
			let stride = itemLayout.paddedSize;

			// First compute the structural array ABI. Explicit size/alignment
			// metadata is applied below as the final override.
			if (this.config.layout === "std140") {
				align = Math.max(align, 16);
				// Arrays with explicit size metadata are vectors (`vec3f` is
				// `f32[] == 3`, size 12): their components stay packed.
				if (layoutMeta.size === undefined) stride = Math.ceil(stride / 16) * 16;
			}
			// Record the stride on the field so codecs and exporters step by the
			// same value the layout was computed with (std140 rounds it to 16).
			(field as { stride?: number }).stride = stride;

			const structuralSize = (isFixed ? 0 : 4) + max * stride;
			const size = layoutMeta.size ?? structuralSize;
			align = layoutMeta.align ?? align;
			const paddedSize = Math.ceil(size / align) * align;

			return { name, size, align, paddedSize };
		}

		if (field.kind === "string") {
			const size = 4 + (field.maxLength || field.exactLength || 0);
			const align = 4;
			return { name, size, align, paddedSize: Math.ceil(size / align) * align };
		}

		if (field.kind === "optional") {
			const inner = this.getLayout(field.inner);
			const align = inner.align;
			const tagSize = 1;
			const paddingBeforeData = (align - (tagSize % align)) % align;
			const totalSize = tagSize + paddingBeforeData + inner.size;
			const paddedSize = Math.ceil(totalSize / align) * align;

			return { name, size: totalSize, align, paddedSize };
		}

		if (field.kind === "inlineStruct") {
			return {
				name,
				size: field.size,
				align: field.align,
				paddedSize: field.paddedSize ?? field.size,
			};
		}

		return { name, size: 0, align: 1, paddedSize: 0 };
	}

	private isPackedField(field: FieldPlan): boolean {
		return field.bitSize > 0 && field.bitSize < field.size * 8;
	}

	private isInlineSafeField(field: Field): boolean {
		switch (field.kind) {
			case "primitive":
			case "unit":
			case "string":
				return true;

			case "array":
				return this.isInlineSafeField(field.item);

			case "optional":
				return this.isInlineSafeField(field.inner);

			case "inlineStruct":
				return field.fields.every(
					(f) =>
						!this.isPackedField(f) &&
						this.isInlineSafeField(f.type),
				);

			case "reference":
				// Sam ref jest OK — JIT może przy zagnieżdżeniu
				// wywołać codecs.get(...) zamiast dalej inline'ować.
				return true;

			default:
				return false;
		}
	}

	private analyzeTopLevel(name: string, typeDef: PopType): TypePlan {
		const description = typeDef.description ?? "";
		const obsolete = typeDef.obsolete;
		const obsoleteReason = typeDef.obsoleteReason;
		const renamedFrom = (typeDef as ArkMeta).renamedFrom;

		if (typeDef.type === "union" || typeDef.type === "enum") {
			const plan = this.analyzeUnion(name, typeDef);
			plan.description = description;
			if (obsolete) {
				plan.obsolete = true;
				if (obsoleteReason) plan.obsoleteReason = obsoleteReason;
			}
			if (renamedFrom) plan.renamedFrom = renamedFrom;
			return plan;
		}

		if (typeDef.type === "object") {
			const fieldValues = Object.values(typeDef.fields || {});
			const plan = this.analyzeStruct(name, typeDef);
			plan.description = description;
			if (obsolete) {
				plan.obsolete = true;
				if (obsoleteReason) plan.obsoleteReason = obsoleteReason;
			}
			if (renamedFrom) plan.renamedFrom = renamedFrom;
			return plan;
		}

		const field = this.resolveFieldType(typeDef, name);
		const layout = this.getLayout(field);

		return {
			kind: "alias",
			...layout,
			name,
			type: field,
			inlineSafe: this.isInlineSafeField(field),
			...(description ? { description } : {}),
			...(renamedFrom ? { renamedFrom } : {}),
		};
	}

	private analyzeStruct(
		name: string,
		typeDef: PopType & { type: "object" },
	): StructPlan {
		const fields = this.analyzeFields(typeDef.fields || {}, name);
		let structSize = 0;
		let structAlign = 1;

		if (fields.length > 0) {
			// Nie wystarczy wziąć ostatniego pola: pola bitfieldowe niosą w `size`
			// szerokość NOŚNIKA (słowa lub bajtu), nie własną. Kilka pól dzielących
			// jedno słowo raportowało więc każde pełne `size`, przez co struct
			// „kończył się" za swoim ostatnim bitem — 4× u8 pod autoPack wychodziło
			// 7 B zamiast 4. Rozmiar bierzemy z najdalej sięgającego pola, licząc
			// bitfieldy po ich realnym zasięgu bitowym.
			structSize = fields.reduce((end, f) => {
				const bitSize = f.bitSize ?? 0;
				const bitOffset = f.bitOffset ?? 0;
				const isBitfield = bitSize > 0 && (bitOffset > 0 || bitSize < f.size * 8);
				const fieldEnd = isBitfield
					? f.offset + Math.ceil((bitOffset + bitSize) / 8)
					: f.offset + f.size + f.paddingAfter;
				return Math.max(end, fieldEnd);
			}, 0);
			structAlign = fields.reduce(
				(max, f) => Math.max(max, this.getLayout(f.type).align),
				1,
			);
		} else {
			structSize = 1;
			structAlign = 1;
		}

		if (this.config.layout === "std140") {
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

	private analyzeFields(
		fieldsDict: Record<string, PopType>,
		parentName?: string,
		tagCtx?: TagContext,
	): FieldPlan[] {
		const entries = Object.entries(fieldsDict || {});
		const propsWithMeta = entries.map(([key, fieldType], i) => {
			const hint = parentName ? `${parentName}_${key}` : key;

			let type: Field;
			if (tagCtx && key === tagCtx.name) {
				type = this.assertField({
					kind: "reference",
					name: tagCtx.enumName,
					indirection: "inline",
					isForward: false,
				});
			} else {
				type = this.resolveFieldType(fieldType, undefined, hint, tagCtx);
			}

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
				renamedFrom: (fieldType as ArkMeta).renamedFrom,
				description: fieldDoc((fieldType as ArkMeta).description),
				fieldType,
			};
		});

		if (this.config.autoPack) {
			propsWithMeta.forEach((meta) => {
				const t = meta.type;
				if (t.kind === "primitive") {
					if (t.name === "boolean" || t.name === "boolean") {
						meta.type = {
							...t,
							bitSize: 1,
						};
					} else if (t.unsigned && t.bitSize !== undefined && t.bitSize <= 16) {
						meta.type = {
							...t,
						};
					} else if (t.unsigned && t.size !== undefined && t.size <= 2) {
						meta.type = {
							...t,
							bitSize: t.size * 8,
						};
					}
				}
			});
		}

		if (this.config.autoSort) {
			propsWithMeta.sort(
				(a, b) => b.align - a.align || a.originalIndex - b.originalIndex,
			);
		}

		const fields: FieldPlan[] = [];
		let currentOffset = 0;
		let currentBitOffset = 0;

		for (const meta of propsWithMeta) {
			const type = meta.type;
			const isBitwise =
				type.kind === "primitive" &&
				type.bitSize !== undefined &&
				(type.bitSize < 8 || (this.config.autoPack && type.bitSize < 32));

			if (isBitwise && type.bitSize) {
				const bitSize = isBitwise ? type.bitSize : meta.size * 8;
				const maxBits = this.config.autoPack ? 32 : 8;
				const wordSize = (this.config.autoPack && type.bitSize >= 8) ? 4 : (type.bitSize < 8 ? 1 : 4);
				if (currentBitOffset + bitSize > maxBits) {
					currentOffset += wordSize;
					currentBitOffset = 0;
				}
				// Bitfieldy szersze niż bajt są adresowane słowami: konsument liczy
				// `extractBits(raw[offset/4], (offset % 4) * 8 + bitOffset, ...)`.
				// Jeśli słowo zacznie się na niewyrównanym bajcie, ten shift wyjdzie
				// poza 32 bity i shader nie przejdzie walidacji (pole na bajcie 50 z
				// bitOffset 16 dawało shift 32). Nowe słowo musi więc startować na
				// granicy słowa.
				if (wordSize === 4 && currentBitOffset === 0 && currentOffset % 4 !== 0) {
					currentOffset += 4 - (currentOffset % 4);
				}
				fields.push({
					name: meta.key,
					type: meta.type,
					offset: currentOffset,
					bitOffset: currentBitOffset,
					bitSize: bitSize,
					size: wordSize,
					paddingAfter: 0,
					...(meta.renamedFrom ? { renamedFrom: meta.renamedFrom } : {}),
					...(meta.hasDefault ? { defaultValue: meta.defaultValue } : {}),
					...(meta.description ? { description: meta.description } : {}),
				});
				currentBitOffset += bitSize;
			} else {
				if (currentBitOffset > 0) {
					currentOffset += (this.config.autoPack ? 4 : 1);
					currentBitOffset = 0;
				}
				const paddingBefore =
					(meta.align - (currentOffset % meta.align)) % meta.align;
				currentOffset += paddingBefore;

				fields.push({
					name: meta.key,
					type: meta.type,
					offset: currentOffset,
					bitOffset: 0,
					bitSize: meta.size * 8,
					size: meta.size,
					paddingAfter: 0,
					...(meta.renamedFrom ? { renamedFrom: meta.renamedFrom } : {}),
					...(meta.hasDefault ? { defaultValue: meta.defaultValue } : {}),
					...(meta.description ? { description: meta.description } : {}),
				});
				currentOffset += meta.size;
			}
		}
		if (currentBitOffset > 0) {
			currentOffset += (this.config.autoPack ? 4 : 1);
		}

		const structAlign = fields.reduce(
			(max, f) => Math.max(max, this.getLayout(f.type).align),
			1,
		);
		const finalAlign =
			(this.config.layout === "std140") ? Math.max(structAlign, 16) : structAlign;

		for (let i = 0; i < fields.length; i++) {
			const f = fields[i]!;
			const fieldLayout = this.getLayout(f.type);
			let nextOffset = Math.ceil(currentOffset / finalAlign) * finalAlign;
			if (f.size === 0 && f.bitSize === 0) continue;
			if (f.bitSize > 0 && f.bitSize < 8) {
				let j = i + 1;
				while (j < fields.length && fields[j]!.offset === f.offset) j++;
				nextOffset =
					j < fields.length
						? fields[j]!.offset
						: Math.ceil(currentOffset / finalAlign) * finalAlign;
				f.paddingAfter = j === i + 1 ? nextOffset - (f.offset + 1) : 0;
			} else {
				nextOffset = i < fields.length - 1 ? fields[i + 1]!.offset : nextOffset;
				f.paddingAfter = nextOffset - (f.offset + fieldLayout.size);
			}
		}

		return fields;
	}

	private analyzeUnion(
		name: string,
		typeDef: PopType & { type: "union" | "enum" },
	): UnionPlan | EnumPlan {
		if (typeDef.type === "enum") {
			const variants = (typeDef.options || []).map((opt: any, i: number) => {
				if (typeof opt === "string")
					return { name: opt, value: i, description: "" };
				return {
					name: opt.label,
					value: typeof opt.value === "number" ? opt.value : i,
					description: "",
					...(opt.symbol !== undefined ? { symbol: opt.symbol } : {}),
				};
			});
			const size =
				variants.length <= 256 ? 1 : variants.length <= 65536 ? 2 : 4;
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

		const disc = (typeDef as any).discriminant || "kind";
		const variants: VariantPlan[] = (typeDef.variants || []).map(
			(branch: any, i: number) => {
				// Named references retain their declared type name. `fromArktype` may
				// attach a synthetic branch label while preserving the actual target.
				let vName = branch.type === "link" ? branch.target : branch.label;
				if (!vName) {
					if (branch.type === "object" && branch.typeString)
						vName = branch.typeString;
					else vName = `Variant${i + 1}`;
				}
				// Binary tagged unions name each variant by its discriminant value
				// (`kind: "'release'"` → `Release`), not the variant's type name.
				// GPU (std430) layouts keep the type name (custom WebGPU union handling).
				// The raw value is also kept on the variant (`discriminantValue`) so
				// text codecs can emit the original literal (`release`) — the binary
				// layout strips the kind field to a unit, which would otherwise lose it.
				let discriminantValue: string | undefined;
				let symbol: string | undefined;
				if (branch.type === "link") {
					// A variant may name an alias of the struct (`WsSetUsbConfig: "UsbConfig"`):
					// read the discriminant from the struct at the end of the link chain.
					let targetDef: any = this.schema.types[branch.target];
					const seen = new Set<string>([branch.target]);
					while (targetDef?.type === "link" && !seen.has(targetDef.target)) {
						seen.add(targetDef.target);
						targetDef = this.schema.types[targetDef.target];
					}
					const kindField: any = targetDef?.fields?.[disc];
					if (kindField?.type === "symbol" && kindField.value != null) {
						discriminantValue = String(kindField.value);
						symbol = kindField.symbol ?? discriminantValue;
						if (this.config.layout !== "std430") {
							vName = this.toPascal(discriminantValue);
						}
					}
				}
				vName = vName.replace(/[^a-zA-Z0-9_]/g, "");
				return {
					name: vName,
					type: this.resolveFieldType(branch, undefined, `${name}_${vName}`),
					...(discriminantValue != null ? { discriminantValue } : {}),
					...(symbol !== undefined ? { symbol } : {}),
					...(branch.renamedFrom ? { renamedFrom: branch.renamedFrom } : {}),
				} as VariantPlan;
			},
		);

		variants.sort((a, b) => a.name.localeCompare(b.name));

		const tagEnumName = this.synthesizeEnum(
			variants.map((v) => ({ name: v.name, symbol: (v as any).symbol })),
			`${name}Tag`,
		);
		const tagEnum = this.resolvedPlans.get(tagEnumName) as EnumPlan;
		const tagSize = tagEnum.size;
		const tagType: "u8" | "u16" | "u32" =
			tagEnum.underlyingType === "i32"
				? "u32"
				: (tagEnum.underlyingType as "u8" | "u16");

		// Attach the correct tag value from the tagEnum to each variant
		const tagByVariantName = new Map(
			tagEnum.variants.map((v: EnumVariant) => [v.name, v.value] as const),
		);
		for (const v of variants) {
			(v as any).tag = tagByVariantName.get(v.name) ?? 0;
		}

		const payloadAlign = variants.reduce(
			(max, v) =>
				Math.max(
					max,
					v.type.kind !== "unit" ? this.getLayout(v.type).align : 1,
				),
			1,
		);
		const payloadSize = variants.reduce(
			(max, v) =>
				Math.max(
					max,
					v.type.kind !== "unit" ? this.getLayout(v.type).paddedSize : 0,
				),
			0,
		);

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
			discriminant: (typeDef as any).discriminant || "kind",
		};
	}

	private resolveFieldType(
		type: PopType,
		currentTypeName?: string,
		pathHint?: string,
		tagCtx?: TagContext,
	): Field {
		if (type.type === "symbol") {
			// A single-literal discriminant (`kind: "'foo'"`) carries no payload in a
			// binary tagged union — the union's tag enum already encodes which
			// variant it is. Strip it to a zero-size unit so it occupies no space and
			// is skipped by the exporters/codec. GPU (std430) layouts keep it as a
			// self-describing single-value enum field (custom WebGPU union handling).
			if (this.config.layout === "std430") {
				const val = String(type.value);
				const synthName = this.synthesizeEnum(
					[{ name: val, symbol: (type as any).symbol ?? val }],
					pathHint || "Constant",
				);
				return this.assertField({
					kind: "reference",
					name: synthName,
					indirection: "inline",
					isForward: false,
				});
			}
			return this.assertField({ kind: "unit" });
		}

		if (type.type === "link") {
			const builtin = this.getBuiltinPrimitive(type.target);
			if (builtin) return builtin;
			return this.assertField({
				kind: "reference",
				name: type.target,
				indirection: "inline",
				isForward: false,
			});
		}

		// Explicit ABI metadata on arrays must not collapse the composite into a
		// fake primitive. Keeping kind=array preserves element stride for codecs
		// and lets getLayoutInternal() apply the configured size/alignment.
		if (type.size && type.type !== "array") {
			if (!type.align)
				throw new Error("no align on type " + JSON.stringify(type, null, 2));
			if (!type.bitSize)
				throw new Error("no bitsize on type " + JSON.stringify(type, null, 2));

			const size = type.size;
			const align = type.align;
			const bitSize = type.bitSize;
			const paddedSize = Math.ceil(size / align) * align;

			return this.assertField({
				...type,
				kind: "primitive",
				name: type.binaryType || type.type,
				size,
				align,
				paddedSize,
				bitSize,
			});
		}

		if (type.type === "string") {
			const nField: Record<string, any> = {
				kind: "string",
			};
			if (type.exactLength) nField.exactLength = type.exactLength;
			if (type.maxLength) nField.maxLength = type.maxLength;
			if (type.minLength) nField.minLength = type.minLength;
			if (type.pattern) nField.pattern = type.pattern;
			return this.assertField(nField);
		}

		if (type.type === "array") {
			const nField = {
				kind: "array",
				item: this.resolveFieldType(
					type.item,
					undefined,
					pathHint ? `${pathHint}Item` : undefined,
				),
			} as any;

			if (type.exactLength) {
				nField.minLength = type.exactLength;
				nField.maxLength = type.exactLength;
				nField.exactLength = type.exactLength;
			}

			if (type.maxLength) {
				nField.maxLength = type.maxLength;
			}

			// Lower bound only (`T[] > 0`): no effect on layout, kept for schema-level exporters.
			if (type.minLength && nField.minLength === undefined) {
				nField.minLength = type.minLength;
			}

			if (type.size !== undefined) {
				nField.size = type.size;
			}

			if (type.align !== undefined) {
				nField.align = type.align;
			}

			const length = nField.exactLength ?? nField.maxLength;
			const itemBitSize = nField.item?.bitSize;

			if (
				typeof itemBitSize === "number" &&
				Number.isFinite(itemBitSize) &&
				typeof length === "number"
			) {
				nField.bitSize = itemBitSize * length;
			}

			return this.assertField(nField);
		}

		if (type.type === "object") {
			if (!type.fields || Object.keys(type.fields).length === 0) {
				if (type.additionalProperties) {
					return this.assertField({
						kind: "map",
						keyKind: "string",
						value: { kind: "any", name: "any" },
					});
				}
				return this.assertField({ kind: "unit" });
			}

			const fields = this.analyzeFields(
				type.fields || {},
				currentTypeName,
				tagCtx,
			);
			let structSize = 0;
			let structAlign = 1;
			if (fields.length > 0) {
				const last = fields[fields.length - 1]!;
				structSize = last.offset + last.size + last.paddingAfter;
				structAlign = fields.reduce(
					(max, f) => Math.max(max, this.getLayout(f.type).align),
					1,
				);
			} else {
				structSize = 1;
				structAlign = 1;
			}
			if (this.config.layout === "std140")
				structAlign = Math.max(structAlign, 16);

			const paddedSize = Math.ceil(structSize / structAlign) * structAlign;

			return this.assertField({
				kind: "inlineStruct",
				name: pathHint ?? "",
				fields,
				size: paddedSize,
				align: structAlign,
				paddedSize,
			});
		}

		if (type.type === "enum") {
			const values = (type.options || []).map((o: any) =>
				typeof o === "string"
					? { name: o }
					: {
						name: o.label ?? String(o.value),
						...(o.symbol !== undefined ? { symbol: o.symbol } : {}),
					},
			);
			// A field that inlines a union identical to a DECLARED scope enum is
			// that enum, not a new type. Reuse the canonical name so codecs/WGSL
			// reference `MaterialPhase` instead of a synthetic duplicate named
			// after the field (`phase: "MaterialPhase"` → `MpmMaterialPhase`),
			// whose type would never be exported by tsExports.
			const names = values.map((v) => v.name);
			const nameSet = new Set(names);
			let canonical: string | undefined;
			let matches = 0;
			for (const [candidate, def] of Object.entries(this.schema.types)) {
				if (!def || def.type !== "enum" || !Array.isArray(def.options)) continue;
				if (def.options.length !== names.length) continue;
				const allMatch = def.options.every((opt: any) => {
					const n = typeof opt === "string" ? opt : (opt.label ?? String(opt.value));
					return nameSet.has(n);
				});
				if (allMatch) {
					canonical = candidate;
					matches++;
				}
			}
			if (matches === 1) {
				return this.assertField({
					kind: "reference",
					name: canonical!,
					indirection: "inline",
					isForward: false,
				});
			}
			const synthName = this.synthesizeEnum(values, pathHint || "AnonEnum");
			return this.assertField({
				kind: "reference",
				name: synthName,
				indirection: "inline",
				isForward: false,
			});
		}

		if (type.type === "union") {
			return this.assertField({ kind: "any", name: pathHint ?? "any" });
		}

		if (type.type === "any") {
			return this.assertField({ kind: "any", name: pathHint ?? "any" });
		}

		const builtin = this.getBuiltinPrimitive(type.type);
		if (builtin) {
			return { ...builtin, ...type };
		}

		return this.assertField({
			kind: "primitive",
			name: "unknown",
			size: 0,
			align: 1,
			paddedSize: 0,
		});
	}
}

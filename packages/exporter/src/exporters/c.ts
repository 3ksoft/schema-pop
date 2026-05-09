import type {
	ExporterPlugin,
	Field,
	FieldChange,
	FieldPlan,
	LayoutPlan,
	StructPlan,
	TypeDiff,
	Token,
	ScalarType,
	BaseConfig,
} from "@schema-pop/schema";
import { ExporterTools } from "../exporterTools";

export interface CConfig
	extends Omit<BaseConfig, "fieldNaming" | "typeNaming" | "commentStyle"> {
	fieldNaming?: "snake_case";
	typeNaming?: "PascalCase";
	commentStyle?: "star";
	prefix?: string;
	/**
	 * Controls the per-version prefix on every typedef and `#define`.
	 *  - `undefined` (default): prefix with the safe version identifier
	 *    (e.g. `konektor_1_0_BleMode`). Required when multiple versions
	 *    of the same schema land in one header.
	 *  - `false`: drop the prefix. Single-version schemas get the
	 *    natural `BleMode` / `BLE_MODE_OFF` names. Mirrors the Rust
	 *    exporter's `versionNamespace: false` opt-out — see P13.
	 *  - `string`: use the given prefix verbatim (e.g. `"ws"` →
	 *    `ws_BleMode`).
	 */
	versionNamespace?: false | string;
	/**
	 * If `true` (default), fields whose `Field.originalType` is set are
	 * emitted with the original C spelling instead of falling back to a
	 * `uint8_t name[size]` byte blob. The original spelling comes from
	 * an importer (clang_importer / treesitter_importer) which couldn't
	 * resolve the source type into a schema-pop shape — but the
	 * spelling itself is valid C, so we use it verbatim and the output
	 * compiles against the original headers.
	 *
	 * Tradeoff: such fields are no longer round-trippable through
	 * schema-pop's binary codec — the codec doesn't know the layout.
	 * Acceptable when the C output is consumed as a header bridge
	 * rather than serialised. Set to `false` to fall back to byte
	 * blobs and keep wire-format compatibility.
	 */
	useOriginalType?: boolean;
}

const C_PRIMITIVES: Record<string, string> = {
	u8: "uint8_t",
	i8: "int8_t",
	u16: "uint16_t",
	i16: "int16_t",
	u32: "uint32_t",
	i32: "int32_t",
	u64: "uint64_t",
	i64: "int64_t",
	f32: "float",
	f64: "double",
	bool: "bool",
	boolean: "bool",
};

export function c(config: CConfig): ExporterPlugin<CConfig> {
	const cfg: CConfig = {
		fieldNaming: "snake_case",
		typeNaming: "PascalCase",
		commentStyle: "star",
		...config,
	};
	const {
		typeName,
		fieldName,
		indent,
		mapScalarField,
		isRichType,
		toSafeVersionIdentifier,
	} = ExporterTools(cfg);
	return {
		name: "c",
		extension: "h",
		config: cfg,
		getFileHeader: () =>
			"#pragma once\n#include <stdint.h>\n#include <stdbool.h>\n\n",
		generate: (plan: LayoutPlan) => {
			let code = "";
			const mod =
				cfg.versionNamespace === "false"
					? ""
					: typeof cfg.versionNamespace === "string"
						? cfg.versionNamespace
						: toSafeVersionIdentifier(plan.version);
			const join = (a: string, b: string) => (a ? `${a}_${b}` : b);
			const refName = (n: string) => join(mod, typeName(n));

			function fieldCType(
				field: Field,
				fieldSize: number,
			): { type: string; suffix?: string } {
				if (field.kind === "reference" && field.indirection === "pointer") {
					const inner = C_PRIMITIVES[field.name] ?? refName(field.name);
					return { type: `${inner}*` };
				}
				const scalar = mapScalarField(field, C_PRIMITIVES, refName);
				if (scalar !== undefined) return { type: scalar };
				if (
					cfg.useOriginalType !== false &&
					field.kind === "any" &&
					typeof field.originalType === "string" &&
					field.originalType.length > 0
				) {
					return { type: field.originalType };
				}
				return { type: "uint8_t", suffix: `[${fieldSize}]` };
			}

			const richOpts = { allowOriginalType: cfg.useOriginalType !== false };
			for (const t of plan.types) {
				if (isRichType(t, richOpts)) {
					console.warn(
						`  ⚠ c: skipping "${t.name}" — contains rich-tier types`,
					);
					continue;
				}

				const fields = (t as StructPlan).fields;
				if (fields === undefined || fields.length === 0) {
					code += `typedef struct _${typeName(t.name)} {\n`;
					code += `${indent()}uint8_t unit;\n`;
					code += `${indent()}} _${typeName(t.name)};\n`;
					code += `\n`;
					continue;
				}

				code += `typedef struct _${typeName(t.name)} {\n`;
				for (const field of fields) {
					const ft = fieldCType(field.type, field.size);
					code += `${indent()}${ft.type} ${fieldName(field.name)}${ft.suffix || ""};\n`;
				}
				code += `${indent()}} _${typeName(t.name)};\n`;
				code += `\n`;
			}

			if (cfg.prefix) {
				for (const t of plan.types) {
					code += `#define ${cfg.prefix}_${typeName(t.name)} _${typeName(t.name)}\n`;
				}
			}

			return code;
		},
	};

	function cLiteral(value: unknown): string {
		if (typeof value === "bigint") return `${value}LL`;
		if (typeof value === "boolean") return value ? "true" : "false";
		if (typeof value === "number") return `${value}`;
		if (typeof value === "string") return JSON.stringify(value);
		return "{0}";
	}

	function languageDefault(field: Field): string {
		if (field.kind === "primitive") {
			const name = (field as any).name;
			if (name === "bool" || name === "boolean") return "false";
			return "0";
		}
		return "{0}";
	}

	function emitFieldExpr(
		change: FieldChange | undefined,
		toField: FieldPlan,
	): string {
		if (change?.kind === "renamed")
			return `src->${fieldName(change.from.name)}`;
		if (change?.kind === "type-widened")
			return `src->${fieldName(change.from.name)}`;
		if (change?.kind === "added" && change.default.kind === "literal")
			return cLiteral(change.default.value);
		if (change?.kind === "added" && change.default.kind === "language-default")
			return languageDefault(toField.type);
		if (toField.migrationMeta?.defaultValue !== undefined)
			return cLiteral(toField.migrationMeta.defaultValue);
		return `src->${fieldName(toField.name)}`;
	}

	function mapIRScalar(t: ScalarType): string {
		return C_PRIMITIVES[t] ?? "uint32_t";
	}

	function renderCExpression(tokens: Token[], fromVar: string): string {
		const stack: string[] = [];
		for (const token of tokens) {
			switch (token.kind) {
				case "ReadField":
					// TODO: nested paths
					stack.push(`${fromVar}->${fieldName(token.path[0]!)}`);
					break;
				case "Literal":
					stack.push(cLiteral(token.value));
					break;
				case "UnaryOp":
					stack.push(`(${token.operator}${stack.pop()})`);
					break;
				case "BinaryOp": {
					const r = stack.pop();
					const l = stack.pop();
					stack.push(`(${l} ${token.operator} ${r})`);
					break;
				}
				case "Convert":
					// Standard C cast for now. TODO: implement clamp strategy.
					stack.push(`((${mapIRScalar(token.target)})${stack.pop()})`);
					break;
				case "BuiltInCall": {
					const args: string[] = [];
					for (let i = 0; i < token.arity; i++) args.unshift(stack.pop()!);
					stack.push(`${token.func}(${args.join(", ")})`);
					break;
				}
			}
		}
		return stack[0] ?? "0";
	}

	function renderCMigration(
		td: TypeDiff,
		fromMod: string,
		toMod: string,
	): string {
		if (td.kind !== "changed" && td.kind !== "renamed") return "";
		const fromType = (td as any).from;
		const toType = (td as any).to;
		const fromTypeName = `${fromMod}_${typeName(fromType.name)}`;
		const toTypeName = `${toMod}_${typeName(toType.name)}`;
		const fnName = `migrate_${typeName(toType.name)}_${fromMod}_to_${toMod}`;
		const sig = `void ${fnName}(const ${fromTypeName} *src, ${toTypeName} *dst)`;
		if (td.status === "user-supplied") {
			let s = `/* schema-pop: implement \`${sig}\` in your own .c */\n`;
			const reasons = td.fieldChanges
				.filter((c) => c.status === "user-supplied")
				.map((c) => {
					switch (c.kind) {
						case "type-narrowed":
							return `field '${c.to.name}': narrowing`;
						case "type-changed":
							return `field '${c.to.name}': structural type change`;
						case "added":
							return `field '${c.field.name}': new field with no auto default`;
						case "renamed":
							return `field '${c.to.name}': renamed AND type changed`;
						default:
							return c.kind;
					}
				});
			for (const r of reasons) s += `/*   reason: ${r} */\n`;
			s += `${sig};\n`;
			return s;
		}

		if (toType.kind === "struct" && (td as any).program) {
			const program = (td as any).program as any;
			let s = `/* status: ${td.status} */\n`;
			if (td.kind === "renamed") s += `/* renamed from "${td.oldName}" */\n`;
			s += `static inline ${sig} {\n`;
			for (const assign of program.assignments) {
				const expr = renderCExpression(assign.value, "src");
				s += `${indent()}dst->${fieldName(assign.targetField)} = ${expr};\n`;
			}
			s += `}\n`;
			return s;
		}

		return (
			`/* status: ${td.status} */\n` +
			`static inline ${sig} {\n` +
			`${indent()}*dst = *(const ${toTypeName} *)src;\n` +
			`}\n`
		);
	}
}

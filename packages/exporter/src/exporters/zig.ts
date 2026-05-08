import type {
	BaseConfig,
	ExporterPlugin,
	Field,
	LayoutPlan,
	TypeDiff,
	Token,
	ScalarType,
} from "@schema-pop/schema";
import { diffPlans } from "../migrations";
import { ExporterTools } from "../exporterTools";
import { zigHarness } from "./zigHarness";

export interface ZigConfig
	extends Omit<BaseConfig, "fieldNaming" | "typeNaming" | "commentStyle"> {
	fieldNaming?: "snake_case";
	typeNaming?: "PascalCase";
	commentStyle?: "slash";
	pub?: boolean;
	includeComptimeAssertions?: boolean;
	harness?: boolean;
}

const ZIG_PRIMITIVES: Record<string, string> = {
	u8: "u8",
	i8: "i8",
	u16: "u16",
	i16: "i16",
	u32: "u32",
	i32: "i32",
	u64: "u64",
	i64: "i64",
	u128: "u128",
	i128: "i128",
	f32: "f32",
	f64: "f64",
	bool: "bool",
	boolean: "bool",
};

export function zig(config: ZigConfig): ExporterPlugin<ZigConfig> {
	const cfg: ZigConfig = {
		fieldNaming: "snake_case",
		typeNaming: "PascalCase",
		commentStyle: "slash",
		includeComptimeAssertions: true,
		...config,
	};
	const {
		typeName,
		fieldName,
		indent,
		mapScalarField,
		wrapNamespace,
		isRichType,
		toSafeVersionIdentifier,
	} = ExporterTools(cfg);

	function fieldZigType(
		field: Field,
		fieldSize: number,
		structAlign: number,
	): string {
		// Pointer indirection — self-ref structs need `*Foo` not `Foo`.
		// Pointer-to-primitive routes through the primitive map.
		if (field.kind === "reference") {
			const inner = ZIG_PRIMITIVES[field.name] ?? typeName(field.name);
			if (field.indirection === "pointer") {
				return `*${inner}`;
			}
			if (field.indirection === "reference") {
				return `*const ${inner}`;
			}
		}
		const scalar = mapScalarField(field, ZIG_PRIMITIVES, typeName);
		if (scalar !== undefined) return scalar;
		return `[${fieldSize}]u8 align(${structAlign})`;
	}

	return {
		name: "zig",
		extension: "zig",
		config: cfg,
		getFileHeader: () => 'const std = @import("std");\n\n',
		generate: (plan: LayoutPlan) => {
			let code = "";
			const deprecatedComment = (
				obsolete?: boolean,
				reason?: string,
				indent = "",
			) =>
				obsolete
					? `${indent}// DEPRECATED${reason ? `: ${reason}` : ""}\n`
					: "";
			for (const t of plan.types) {
				if (isRichType(t)) {
					console.warn(
						`  ⚠ zig: skipping "${t.name}" — contains rich-tier types`,
					);
					continue;
				}
				const tn = typeName(t.name);
				const tAny = t as any;
				code += deprecatedComment(tAny.obsolete, tAny.obsoleteReason);
				if (t.kind === "struct") {
					code += `pub const ${tn} = extern struct {\n`;
					if (t.fields.length === 0)
						code += `${indent()}_pad: [${t.paddedSize}]u8,\n`;
					let currentBitfieldOffset = -1;
					for (const f of t.fields) {
						if (f.type.kind === "unit") continue;
						const fn = fieldName(f.name);
						const fAny = f as any;
						code += deprecatedComment(
							fAny.obsolete,
							fAny.obsoleteReason,
							indent(),
						);
						if (f.bitSize && f.bitSize < 8) {
							if (currentBitfieldOffset !== f.offset) {
								code += `${indent()}_bitfield_${f.offset}: u8,\n`;
								currentBitfieldOffset = f.offset;
							}
							if (f.paddingAfter > 0)
								code += `${indent()}_pad_${f.offset}: [${f.paddingAfter}]u8,\n`;
						} else {
							const zType = fieldZigType(f.type, f.size, t.align);
							code += `${indent()}${fn}: ${zType},\n`;
							if (f.paddingAfter > 0)
								code += `${indent()}_pad_${fn}: [${f.paddingAfter}]u8,\n`;
						}
					}
					code += `};\n\n`;
				} else if (t.kind === "enum") {
					code += `pub const ${tn} = ${ZIG_PRIMITIVES[t.underlyingType] ?? "u8"};\n`;
					for (const v of t.variants) {
						code += `pub const ${tn}_${v.name}: ${tn} = ${v.value};\n`;
					}
					code += `\n`;
				} else if (t.kind === "union" || t.kind === "alias") {
					code += `pub const ${tn} = extern struct { _bytes: [${t.paddedSize}]u8 align(${t.align}) };\n\n`;
				}
			}
			return code;
		},
		wrapVersion: (version, code) =>
			wrapNamespace(version, code, {
				open: (mod) => `pub const ${mod} = struct {`,
				close: "};",
			}),
		generateMigration: (fromPlan: LayoutPlan, toPlan: LayoutPlan) => {
			const diff = diffPlans(fromPlan, toPlan);
			// Match the namespace identifier emitted by `wrapVersion` —
			// raw versions like `1.0` / `test-schema_2.0` aren't valid Zig
			// identifiers and break `migrate_X_<from>_to_<to>` symbols.
			const fromNs = toSafeVersionIdentifier(fromPlan.version);
			const toNs = toSafeVersionIdentifier(toPlan.version);
			const blocks: string[] = [];
			for (const td of diff.types) {
				const code = renderZigMigration(td, fromNs, toNs);
				if (code) blocks.push(code);
			}
			if (blocks.length === 0) return "";
			return `\n// migrations: ${fromNs} → ${toNs}\n${blocks.join("\n")}`;
		},
		...(cfg.harness
			? { getHarness: (plans: LayoutPlan[]) => zigHarness(plans) }
			: {}),
	};

	function zigLiteral(value: unknown): string {
		if (typeof value === "bigint") return `${value}`;
		if (typeof value === "boolean") return value ? "true" : "false";
		if (typeof value === "number") return `${value}`;
		if (typeof value === "string") return JSON.stringify(value);
		return ".{}";
	}

	function mapIRScalar(t: ScalarType): string {
		return ZIG_PRIMITIVES[t] ?? "u32";
	}

	function renderZigExpression(tokens: Token[], fromVar: string): string {
		const stack: string[] = [];
		for (const token of tokens) {
			switch (token.kind) {
				case "ReadField":
					stack.push(`${fromVar}.${fieldName(token.path[0]!)}`);
					break;
				case "Literal":
					stack.push(zigLiteral(token.value));
					break;
				case "UnaryOp":
					stack.push(`(${token.operator}${stack.pop()})`);
					break;
				case "BinaryOp": {
					const r = stack.pop();
					const l = stack.pop();
					const op =
						token.operator === "=="
							? "=="
							: token.operator === "!="
								? "!="
								: token.operator;
					stack.push(`(${l} ${op} ${r})`);
					break;
				}
				case "Convert": {
					const target = mapIRScalar(token.target);
					stack.push(`@as(${target}, ${stack.pop()})`);
					break;
				}
				case "BuiltInCall": {
					const args: string[] = [];
					for (let i = 0; i < token.arity; i++) args.unshift(stack.pop()!);
					stack.push(`@${token.func}(${args.join(", ")})`);
					break;
				}
			}
		}
		return stack[0] ?? "0";
	}

	function renderZigMigration(
		td: TypeDiff,
		fromNs: string,
		toNs: string,
	): string {
		if (td.kind !== "changed" && td.kind !== "renamed") return "";
		const fromType = (td as any).from;
		const toType = (td as any).to;
		const fnName = `migrate_${typeName(toType.name)}_${fromNs}_to_${toNs}`;
		const argT = `${fromNs}.${typeName(fromType.name)}`;
		const retT = `${toNs}.${typeName(toType.name)}`;
		if (td.status === "user-supplied") {
			let s = `// schema-pop: implement \`pub fn ${fnName}(src: ${argT}) ${retT}\` in your user module\n`;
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
			for (const r of reasons) s += `//   reason: ${r}\n`;
			s += `pub extern fn ${fnName}(src: ${argT}) ${retT};\n`;
			return s;
		}

		if (toType.kind === "struct" && (td as any).program) {
			const program = (td as any).program as any;
			let s = `// status: ${td.status}\n`;
			if (td.kind === "renamed") s += `// renamed from "${td.oldName}"\n`;
			s += `pub fn ${fnName}(src: ${argT}) ${retT} {\n`;
			s += `${indent()}return ${retT}{\n`;
			for (const assign of program.assignments) {
				const expr = renderZigExpression(assign.value, "src");
				s += `${indent()}${indent()}.${fieldName(assign.targetField)} = ${expr},\n`;
			}
			s += `${indent()}};\n`;
			s += `}\n`;
			return s;
		}

		return (
			`// status: ${td.status}\n` +
			`pub fn ${fnName}(src: ${argT}) ${retT} {\n` +
			`${indent()}return @as(${retT}, @bitCast(src));\n` +
			`}\n`
		);
	}
}

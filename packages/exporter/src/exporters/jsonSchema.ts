import type { BaseConfig, ExporterPlugin } from "../api";
import type { Field, FieldPlan, LayoutPlan, TypePlan } from "@schema-pop/schema";
import { ExporterTools } from "../exporterTools";

/**
 * JSON Schema (draft 2020-12) of the plan's *values* — the JSON shape of each
 * type, not its memory layout. Offsets, sizes and padding are dropped; field
 * docs, string limits and patterns are kept.
 *
 * Typical use: a contract for JSON payloads, or structured output of a language
 * model (llama.cpp / XGrammar accept JSON Schema). For the latter set
 * `optional: "nullable"` — constrained decoders emit every key, so "unknown"
 * should be `null`, not an absent key.
 *
 * Enum fields take the source literals (`symbol`, e.g. `oddzial`) by default;
 * when a variant's name differs (`Oddział`), the mapping goes into the
 * description so a reader (or a model) sees what each value means.
 *
 * Unions are emitted as `oneOf`: a unit variant is its name as a string const,
 * a payload variant is `{ kind: <name>, value: <payload> }`.
 */
export interface JsonSchemaConfig extends BaseConfig {
	/** Type placed at the schema root (`$ref` into `$defs`). Without it: `$defs` only. */
	root?: string;
	/** Optional fields: left out of `required` (default) or required and nullable. */
	optional?: "omit" | "nullable";
	/** Enum values: source literals (default) or variant names. */
	enumValues?: "symbol" | "name";
	/** `additionalProperties` on objects. Default `false`. */
	additionalProperties?: boolean;
	/** `$id` of the document. */
	id?: string;
	/** `title` of the document. */
	title?: string;
}

type Schema = Record<string, unknown>;

const INTEGER = /^[ui]\d+$/;

export function jsonSchema(config: JsonSchemaConfig = {}): ExporterPlugin<JsonSchemaConfig, string> {
	const cfg: JsonSchemaConfig = {
		fieldNaming: "original",
		typeNaming: "original",
		optional: "omit",
		enumValues: "symbol",
		additionalProperties: false,
		...config,
	};
	const { typeName, fieldName } = ExporterTools(cfg);
	const ref = (name: string): Schema => ({ $ref: `#/$defs/${typeName(name)}` });

	function primitive(name: string, meta: { min?: number; max?: number; step?: number } = {}): Schema {
		if (name === "boolean") return { type: "boolean" };
		if (name === "string") return { type: "string" };
		// A float with `step: 1` is an integer in value terms (arktype `number.integer`, Drupal integer).
		const s: Schema = { type: name === "bigint" || INTEGER.test(name) || meta.step === 1 ? "integer" : "number" };
		if (typeof meta.min === "number") s.minimum = meta.min;
		if (typeof meta.max === "number") s.maximum = meta.max;
		if (typeof meta.step === "number" && meta.step !== 1) s.multipleOf = meta.step;
		return s;
	}

	function nullable(s: Schema): Schema {
		// `$ref` can't carry a sibling type; wrap. Otherwise widen `type`.
		if (typeof s.type === "string") return { ...s, type: [s.type, "null"] };
		return { anyOf: [s, { type: "null" }] };
	}

	function field(f: Field, plan: LayoutPlan): Schema {
		switch (f.kind) {
			case "primitive":
				return primitive(f.name, f as { min?: number; max?: number; step?: number });
			case "string": {
				const s: Schema = { type: "string" };
				if (f.exactLength !== undefined) {
					s.minLength = f.exactLength;
					s.maxLength = f.exactLength;
				} else {
					if (f.minLength !== undefined) s.minLength = f.minLength;
					if (f.maxLength !== undefined) s.maxLength = f.maxLength;
				}
				if (f.pattern) s.pattern = f.pattern;
				return s;
			}
			case "array": {
				const s: Schema = { type: "array", items: field(f.item, plan) };
				if (f.exactLength !== undefined) {
					s.minItems = f.exactLength;
					s.maxItems = f.exactLength;
				} else {
					if (f.minLength !== undefined) s.minItems = f.minLength;
					if (f.maxLength !== undefined) s.maxItems = f.maxLength;
				}
				return s;
			}
			case "optional":
				return field(f.inner, plan);
			case "reference":
				return plan.types.some((t) => t.name === f.name) ? ref(f.name) : primitive(f.name);
			case "inlineStruct":
				return object(f.fields, plan);
			case "map":
				return { type: "object", additionalProperties: field(f.value, plan) };
			case "unit":
				return { type: "null" };
			default:
				return {};
		}
	}

	function object(fields: FieldPlan[], plan: LayoutPlan): Schema {
		const properties: Record<string, Schema> = {};
		const required: string[] = [];
		for (const f of fields) {
			if (f.type.kind === "unit") continue;
			const name = fieldName(f.name);
			const isOptional = f.type.kind === "optional";
			let s = field(f.type, plan);
			if (isOptional && cfg.optional === "nullable") s = nullable(s);
			if (f.description) s = { description: f.description, ...s };
			properties[name] = s;
			if (!isOptional || cfg.optional === "nullable") required.push(name);
		}
		return {
			type: "object",
			properties,
			...(required.length ? { required } : {}),
			additionalProperties: cfg.additionalProperties,
		};
	}

	function typeSchema(t: TypePlan, plan: LayoutPlan): Schema {
		const doc = (t as { description?: string }).description;
		switch (t.kind) {
			case "struct":
				return { ...(doc ? { description: doc } : {}), ...object(t.fields, plan) };
			case "enum": {
				const value = (v: (typeof t.variants)[number]) => (cfg.enumValues === "symbol" ? (v.symbol ?? v.name) : v.name);
				const labels = t.variants.filter((v) => value(v) !== v.name).map((v) => `${value(v)} = ${v.name}`);
				const description = [doc, labels.length ? labels.join(", ") : ""].filter(Boolean).join(". ");
				return { ...(description ? { description } : {}), enum: t.variants.map(value) };
			}
			case "union":
				return {
					...(doc ? { description: doc } : {}),
					oneOf: t.variants.map((v) =>
						v.type.kind === "unit"
							? { const: v.name }
							: {
									type: "object",
									properties: { kind: { const: v.name }, value: field(v.type, plan) },
									required: ["kind", "value"],
									additionalProperties: false,
								},
					),
				};
			case "alias":
				return { ...(doc ? { description: doc } : {}), ...field(t.type, plan) };
		}
	}

	return {
		name: "json-schema",
		config: cfg,
		extension: ".schema.json",
		generate: (plan: LayoutPlan) => {
			const $defs: Record<string, Schema> = {};
			for (const t of plan.types) $defs[typeName(t.name)] = typeSchema(t, plan);
			if (cfg.root && !plan.types.some((t) => t.name === cfg.root)) {
				throw new Error(`json-schema: root type '${cfg.root}' not in plan`);
			}
			const doc: Schema = {
				$schema: "https://json-schema.org/draft/2020-12/schema",
				...(cfg.id ? { $id: cfg.id } : {}),
				...(cfg.title ? { title: cfg.title } : {}),
				...(cfg.root ? ref(cfg.root) : {}),
				$defs,
			};
			return `${JSON.stringify(doc, null, 2)}\n`;
		},
	};
}

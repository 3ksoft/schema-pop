import { BaseRoot } from "arktype/schema";
import type {
	DomainNode,
	IntersectionNode,
	ProtoNode,
	StructureNode,
	UnionNode,
	UnitNode,
} from "arktype/schema";
import type { ExtractionContext, PopModule } from "@schema-pop/schema";
import {
	ArkMeta,
	Base,
	binary,
	PopSchema,
	PopSchemaSettings,
	PopSchemaSettingsDefaults,
	PopType,
} from "@schema-pop/schema";
import { type } from "arktype";
import { getConstraints } from "./shared";

const ANY = PopType.assert({
	type: "any",
	description: "Could not resolve type",
});

type Aliases = Record<string, unknown>;

/**
 * A raw user definition together with the aliases of the scope it was written in.
 * ArkType 3 canonicalizes the parsed nodes (alphabetical props, merged union
 * branches), so declaration order and variant names are only recoverable from
 * what the user wrote. Spreads (`"...": "Base"`) and names inside the definition
 * resolve against `aliases`, which differ from the root scope's for types
 * brought in from another scope (`...$materials.export()`).
 */
type RawDef = { def: unknown; aliases: Aliases | undefined };

const MAX_RAW_DEPTH = 16;

// ArkType Types are callable, so they are functions, not objects.
function isArkType(
	value: unknown,
): value is { internal: unknown; $?: { aliases?: Aliases } } {
	return typeof value === "function" && "internal" in value;
}

function lookupAlias(aliases: Aliases | undefined, name: string): unknown {
	if (!aliases) return undefined;
	return aliases[name] ?? aliases[`#${name}`];
}

// A Type taken from another scope keeps that scope on `.$`; its raw definition
// is there under the same alias name.
function resolveRawDef(
	raw: RawDef | undefined,
	name: string | undefined,
	depth = 0,
): RawDef | undefined {
	if (!raw || depth > MAX_RAW_DEPTH) return undefined;
	if (!isArkType(raw.def)) return raw;
	if (!name) return undefined;
	const aliases = raw.def.$?.aliases;
	const own = lookupAlias(aliases, name);
	if (own === undefined || own === raw.def) return undefined;
	return resolveRawDef({ def: own, aliases }, name, depth + 1);
}

function isPlainDef(def: unknown): def is Record<string, unknown> {
	return (
		!!def &&
		typeof def === "object" &&
		!Array.isArray(def) &&
		!(def instanceof RegExp)
	);
}

// The object's fields in declaration order, each with its own raw definition.
// A spread (`"...": "Base"`) contributes the base's fields at the spread's
// position; a key the object declares itself overrides the inherited one.
function declaredFields(
	raw: RawDef | undefined,
	depth = 0,
): Map<string, RawDef> | null {
	if (!raw || !isPlainDef(raw.def) || depth > MAX_RAW_DEPTH) return null;
	const fields = new Map<string, RawDef>();
	for (const [key, value] of Object.entries(raw.def)) {
		if (key === "...") {
			const base = spreadBase(value, raw.aliases, depth);
			const inherited = declaredFields(base, depth + 1);
			if (inherited) {
				for (const [k, v] of inherited) if (!fields.has(k)) fields.set(k, v);
			}
			continue;
		}
		const trimmed = key.endsWith("?") ? key.slice(0, -1) : key;
		fields.set(trimmed, { def: value, aliases: raw.aliases });
	}
	return fields;
}

function spreadBase(
	value: unknown,
	aliases: Aliases | undefined,
	depth: number,
): RawDef | undefined {
	if (typeof value === "string") {
		const name = value.trim();
		const def = lookupAlias(aliases, name);
		if (def === undefined) return undefined;
		return resolveRawDef({ def, aliases }, name, depth + 1);
	}
	if (isPlainDef(value)) return { def: value, aliases };
	return undefined;
}

const IDENTIFIER = /^#?[A-Za-z_$][\w$]*$/;

/**
 * Every exported name of each parsed node. ArkType 3 shares one node between
 * structurally equal aliases (`GPUBuffer` and `GPUDevice` both `type("object")`),
 * so a node alone does not say which alias a reference meant: the name written
 * in the raw definition does. Names that declare the type come first, and
 * `ctx.map` keeps the first name of each node.
 */
const nodeNames = new WeakMap<ExtractionContext, Map<unknown, string[]>>();

/**
 * Names whose raw definition declares the type itself, as opposed to an entry
 * that only holds a Type made elsewhere (sandblaster exports a buffer's type as
 * `_buffer_1` next to the `TargetTri` it was resolved from) or names another
 * alias (`WsOtaProgress: "OtaProgress"`).
 */
const declaringNames = new WeakMap<ExtractionContext, Set<string>>();

function namesOf(ctx: ExtractionContext, node: unknown): string[] {
	return nodeNames.get(ctx)?.get(node) ?? [];
}

function declares(ctx: ExtractionContext, name: string | undefined): boolean {
	return !!name && !!declaringNames.get(ctx)?.has(name);
}

function rawDefOf(exType: unknown, name: string): RawDef | undefined {
	const aliases = (exType as { $?: { aliases?: Aliases } }).$?.aliases;
	return resolveRawDef({ def: lookupAlias(aliases, name), aliases }, name);
}

// The alias a raw definition names directly (`"GPUBuffer"`), if any.
function referencedName(raw: RawDef | undefined): string | undefined {
	if (typeof raw?.def !== "string") return undefined;
	const name = raw.def.trim();
	return IDENTIFIER.test(name) ? name : undefined;
}

// The element alias of an array written as `"Name[]"` or `"Name[] == N"`.
function arrayItemRawDef(raw: RawDef | undefined): RawDef | undefined {
	if (typeof raw?.def !== "string") return undefined;
	const m = raw.def.trim().match(/^(#?[A-Za-z_$][\w$]*)\[\](\s*==\s*\d+)?$/);
	return m ? { def: m[1], aliases: raw.aliases } : undefined;
}

// The names of a union written as `A | B | C` where every branch is a named
// object type of the module. ArkType merges branches that differ only in a
// literal (`{ kind: 'a', ... } | { kind: 'b', ... }` → `{ kind: 'a' | 'b', ... }`)
// and sorts the rest, losing both the variants and their order; the names
// recover both. Returns null for anything else (literals, keywords, arrays,
// nested unions), which then goes through ArkType's own branches.
function namedUnionVariants(
	raw: RawDef | undefined,
	ctx: ExtractionContext,
): string[] | null {
	if (!raw || typeof raw.def !== "string") return null;
	const names = raw.def.split("|").map((p) => p.trim());
	if (names.length < 2) return null;
	for (const name of names) {
		if (!IDENTIFIER.test(name)) return null;
		const exported = (ctx.module as Record<string, any>)[name];
		const internal = exported?.internal;
		if (!(internal instanceof BaseRoot) || !namesOf(ctx, internal).includes(name)) return null;
		if (internal.is("union")) return null;
	}
	return names;
}

function assertPopType(field: unknown, ctx: ExtractionContext): PopType {
	const valid = PopType(field);
	if (valid instanceof type.errors) {
		ctx.errors.push(...valid.summary.split("\n"));
		return { type: "any" };
	}
	return valid;
}

export function fromModule(
	module: PopModule,
	options?: PopSchemaSettings,
): ExtractionContext {
	const ctx: ExtractionContext = {
		warnings: [],
		errors: [],
		map: new Map(),
		module,
		schema: PopSchema.assert({
			...PopSchemaSettingsDefaults,
			...options,
			types: {},
			functions: {},
		}),
	};

	// Skip generic definitions (arktype `GenericRoot`, e.g. the `Renamed` /
	// `Obsolete` / `Scale` markers a user adds to their scope so `"Renamed<...>"`
	// resolves). They're resolvers, not data types — a Type always has a `.kind`,
	// a generic never does. Without this they leak into the plan as bogus
	// `undefined`-typed aliases and every exporter emits junk for them.
	const isDataType = (exType: any): boolean =>
		exType != null && exType.kind !== undefined;

	// ArkType canonicalizes object properties and union branches into
	// alphabetical order, which destroys the field-declaration order
	// the user wrote in `scope({...})`. The raw definition is preserved
	// on the scope as `scope.aliases[name]` and is reachable from any
	// exported type via `.$`. We thread that raw def through extraction
	// so we can re-derive the original ordering at every nesting level.
	const rawDefs = new Map<string, RawDef | undefined>();
	const names = new Map<unknown, string[]>();
	const declaring = new Set<string>();
	nodeNames.set(ctx, names);
	declaringNames.set(ctx, declaring);
	for (const [name, exType] of Object.entries(module)) {
		if (!isDataType(exType)) continue;
		// ArkType #1827: mixing installations silently turns imported binary
		// types into unknown-input morphs before we can read their metadata.
		if (!(exType.internal instanceof BaseRoot)) {
			throw new Error(
				`Cannot extract "${name}" from another copy of ArkType. Import scope, type and binary from @schema-pop/schema and resolve arktype to one installation.`,
			);
		}
		const rawDef = rawDefOf(exType, name);
		rawDefs.set(name, rawDef);
		if (rawDef?.def !== undefined && !referencedName(rawDef)) declaring.add(name);
		names.set(exType.internal, [...(names.get(exType.internal) ?? []), name]);
	}
	for (const [node, list] of names) {
		const ordered = [
			...list.filter((n) => declaring.has(n)),
			...list.filter((n) => !declaring.has(n)),
		];
		names.set(node, ordered);
		ctx.map.set(node, ordered[0]!);
	}

	for (const [name, exType] of Object.entries(module)) {
		if (!isDataType(exType)) continue;
		ctx.schema.types[name] = extractBaseRoot(
			name,
			exType.internal,
			ctx,
			rawDefs.get(name),
		);
	}

	return ctx;
}

// Parses an arktype string union of unit literals into the user's declared
// variant order. Returns null when the string isn't a clean `'a' | 'b'`
// (e.g. it mixes a non-literal branch like `'a' | number`) — caller then
// falls back to arktype's canonical (alphabetical) order.
function parseStringUnionOrder(raw: string): string[] | null {
	const parts = raw.split("|").map((p) => p.trim());
	const result: string[] = [];
	for (const part of parts) {
		const m = part.match(/^(['"])(.*)\1$/);
		if (!m) return null;
		result.push(m[2]!);
	}
	return result;
}

function extractBaseRoot(
	label: string,
	root: BaseRoot,
	ctx: ExtractionContext,
	rawDef?: RawDef,
): PopType & ArkMeta {
	if (!root.kind) return ANY;
	// Aliases that share this node: the one the definition names wins. A
	// definition naming something outside the module (`"f32"` while only an
	// anonymous `f32` buffer root is exported) and an alias being extracted
	// itself are not links to a structural twin, unless that alias has no
	// definition of its own (a Type made elsewhere) and a twin declares the node.
	const names = namesOf(ctx, root);
	const referenced = referencedName(rawDef);
	const linkedName = referenced
		? names.includes(referenced)
			? referenced
			: undefined
		: !names.includes(label)
			? names[0]
			: !declares(ctx, label) && declares(ctx, names[0])
				? names[0]
				: undefined;

	// ArkType preserves named references by reusing the exported type's internal
	// node object inside fields/union branches. Keep that identity as a link
	// instead of flattening the referenced object into an anonymous inline type.
	// Comparing node identity avoids false links between structurally-equal types.
	if (linkedName && linkedName !== label) {
		return assertPopType(
			{
				type: "link",
				target: linkedName,
				...ArkMeta.assert(root.meta),
				label,
			},
			ctx,
		);
	}

	let popType: PopType | null = null;

	if (root.is("morph")) {
		const inputNode = root.head;
		if (inputNode) {
			popType = extractBaseRoot(label, inputNode as BaseRoot, ctx, rawDef);
		}
	}
	else if (root.is("domain")) popType = extractDomain(root, ctx);
	else if (root.is("proto")) popType = extractProto(root, ctx);
	else if (root.is("union"))
		popType = extractUnion(label, root, ctx, rawDef);
	else if (root.is("unit")) popType = extractUnit(root, ctx);
	else if (root.is("intersection")) {
		// popType = extractIntersection(label, root, ctx);
		if (root.structure?.sequence) {
			popType = extractSequence(root, root.structure, ctx, rawDef);
		} else if (root.structure?.props) {
			popType = extractObject(root, root.structure, ctx, rawDef);
		} else {
			popType = extractConstrained(root, ctx);
		}
	}

	if (!popType) return ANY;

	return assertPopType(
		{ ...popType, ...ArkMeta.assert(root.meta), label },
		ctx,
	);
}

function extractDomain(node: DomainNode, ctx: ExtractionContext): PopType {
	return assertPopType({ type: node.domain }, ctx);
}

function extractProto(node: ProtoNode, ctx: ExtractionContext): PopType {
	const target = ctx.map.get(node);
	if (!target) {
		ctx.warnings.push(
			`Could not resolve instanceof target ${node.proto.name || "<anonymous>"}: the constructor must be exported from the same ArkType scope.`,
		);
		return ANY;
	}
	return assertPopType({ type: "instanceof", target }, ctx);
}

function extractSequence(
	node: IntersectionNode,
	structure: StructureNode,
	ctx: ExtractionContext,
	rawDef?: RawDef,
): PopType {
	if (structure?.sequence) {
		const elementNode = structure.sequence.inner.variadic;
		if (elementNode) {
			return assertPopType(
				{
					type: "array",
					...getConstraints(node),
					item: extractBaseRoot(
						"Item",
						elementNode as BaseRoot,
						ctx,
						arrayItemRawDef(rawDef),
					),
				},
				ctx,
			);
		}
	}
	return ANY;
}

function extractObject(
	node: IntersectionNode,
	structure: StructureNode,
	ctx: ExtractionContext,
	rawDef?: RawDef,
): PopType & ArkMeta {
	const props = structure?.byKey;
	if (props) {
		const fields: Record<string, PopType> = {};

		// ArkType's `byKey` is alphabetized. The raw user definition keeps
		// declaration order, spreads included (`declaredFields`), so the
		// resulting `fields` dict — and thus every downstream layout/exporter —
		// follows what the user actually wrote. Props the raw definition does
		// not account for are appended in arktype's canonical order.
		const declared = declaredFields(rawDef);
		const propKeys = (() => {
			if (!declared) return Object.keys(props);
			const ordered = [...declared.keys()].filter((k) => k in props);
			const seen = new Set(ordered);
			for (const k of Object.keys(props)) {
				if (!seen.has(k)) ordered.push(k);
			}
			return ordered;
		})();

		for (const key of propKeys) {
			const exType = props[key];
			if (!exType) continue;
			// arktype prop shapes (verified via `prop.json`, the documented
			// serialization API):
			//   `x: T`     → RequiredNode      → required, no default
			//   `x: T = V` → OptionalNode + `json.default = V`
			//   `x?: T`    → OptionalNode, no `default` key in json
			//
			// A defaulted prop is `kind === "optional"` in arktype's model
			// but binary layout treats it as a concrete primitive with a
			// fallback — mark `required = true` so the analyzer doesn't
			// wrap it in `optional`. The fallback flows through
			// `extracted.default` for the analyzer to lift into
			// `migrationMeta.defaultValue`.
			const propJson = (exType as { json?: { default?: unknown } })?.json;
			const hasDefault = !!propJson && "default" in propJson;
			const defaultValue = hasDefault ? propJson.default : undefined;
			const required = exType?.kind === "required" || hasDefault;
			const value = exType?.inner.value;
			if (value) {
				// The child's own raw definition (inherited ones included) so
				// nested objects also keep declaration order at every level.
				const childRawDef = declared?.get(key);
				const extracted = extractBaseRoot(
					key,
					value as BaseRoot,
					ctx,
					childRawDef,
				);
				extracted.required = required;
				const isReadableDefault =
					hasDefault &&
					defaultValue !== undefined &&
					typeof defaultValue !== "function" &&
					!(typeof defaultValue === "string" && defaultValue.startsWith("$ark"));

				if (isReadableDefault) {
					(extracted as { default?: unknown }).default = defaultValue;
				}
				fields[key] = extracted;
			}
		}
		return assertPopType({ type: "object", fields }, ctx);
	}
	return ANY;
}

/**
 * arktype keeps `pattern` as a list of regex nodes (`string.date.iso`, `/^[a-z]+$/`, or several
 * intersected). PopType wants one source string: a single rule as is, several as lookaheads
 * from the start of the string so all must match. Assigning the node list directly failed validation and collapsed the type to `any`.
 */
function patternOf(nodes: unknown): string | undefined {
	const rules = (Array.isArray(nodes) ? nodes : [nodes])
		.map((n: any) => (typeof n === "string" ? n : n?.rule))
		.filter((r): r is string => typeof r === "string");
	if (rules.length <= 1) return rules[0];
	// Each rule searched from the start (`[\\s\\S]*?` before it), so unanchored rules work too.
	return `^${rules.map((r) => `(?=[\\s\\S]*?(?:${r}))`).join("")}`;
}

function extractConstrained(
	node: IntersectionNode,
	ctx: ExtractionContext,
): PopType {
	const i = node.inner;
	if (i.domain) {
		const result: any = { type: i.domain.domain };
		if (i.min) result.min = i.min.rule;
		if (i.max) result.max = i.max.rule;
		if (i.minLength) result.minLength = i.minLength.rule;
		if (i.maxLength) result.maxLength = i.maxLength.rule;
		if (i.pattern) result.pattern = patternOf(i.pattern);
		if (i.divisor) result.step = i.divisor.rule;
		return assertPopType(result, ctx);
	}
	return ANY;
}

export function extractIntersection(
	name: string,
	node: IntersectionNode,
	ctx: ExtractionContext,
): PopType & ArkMeta {
	const structure = node.structure;
	if (structure) {
		if (structure.sequence) {
			const elementNode = structure.sequence.inner.variadic;
			if (elementNode) {
				return assertPopType(
					{
						type: "array",
						...getConstraints(node),
						item: extractBaseRoot("Item", elementNode as BaseRoot, ctx),
					},
					ctx,
				);
			}
		}

		const props = structure?.byKey;
		if (props) {
			const fields: Record<string, PopType> = {};
			for (const [key, exType] of Object.entries(props)) {
				const required = exType?.kind === "required";
				const value = exType?.inner.value;
				if (value) {
					const extracted = extractBaseRoot(key, value as BaseRoot, ctx);
					extracted.required = required;
					fields[key] = extracted;
				}
			}
			return assertPopType({ type: "object", fields }, ctx);
		}
	}

	const i = node.inner;
	if (i.domain) {
		const result: any = { type: i.domain.domain };
		if (i.min) result.min = i.min.rule;
		if (i.max) result.max = i.max.rule;
		if (i.minLength) result.minLength = i.minLength.rule;
		if (i.maxLength) result.maxLength = i.maxLength.rule;
		if (i.pattern) result.pattern = patternOf(i.pattern);
		if (i.divisor) result.step = i.divisor.rule;
		return assertPopType(result, ctx);
	}

	throw new Error(
		`Unhandled intersection structure for node: ${node.expression}`,
	);
}

function extractUnion(
	name: string,
	node: UnionNode,
	ctx: ExtractionContext,
	rawDef?: RawDef,
): PopType {
	const branches = node.branches;
	const isBool =
		branches.length === 2 &&
		branches.every((b) => b.is("unit") && typeof b.unit === "boolean");

	if (isBool) return assertPopType({ type: "boolean" }, ctx);

	const isEnum =
		branches.length > 0 && branches.every((b) => b.is("unit"));
	if (isEnum) {
		// Arktype sorts union branches alphabetically by canonicalization,
		// which silently renumbers enum variants away from the order the
		// user typed. When the raw definition is a string like
		// `"'distance' | 'bending' | 'area' | 'anchor'"`, parse it to
		// recover the declaration order before assigning indices.
		type BranchT = (typeof branches)[number];
		let orderedBranches: readonly BranchT[] = branches;
		if (typeof rawDef?.def === "string") {
			const orderedNames = parseStringUnionOrder(rawDef.def);
			if (orderedNames) {
				const byKey = new Map<string, BranchT>();
				for (const b of branches) {
					const val = (b as UnitNode).unit ?? (b as UnitNode).jsUnit;
					byKey.set(String(val), b);
				}
				const reordered: BranchT[] = [];
				const consumed = new Set<string>();
				for (const n of orderedNames) {
					const hit = byKey.get(n);
					if (hit) {
						reordered.push(hit);
						consumed.add(n);
					}
				}
				// Tolerate any branch we didn't find in the raw text (defensive
				// for edge cases like escaped quotes) by appending in arktype's
				// canonical order.
				for (const b of branches) {
					const val = String(
						(b as UnitNode).unit ?? (b as UnitNode).jsUnit,
					);
					if (!consumed.has(val)) reordered.push(b);
				}
				if (reordered.length === branches.length) orderedBranches = reordered;
			}
		}
		return assertPopType(
			{
				type: "enum",
				options: orderedBranches.map((b) => {
					const raw = (b as UnitNode).unit ?? (b as UnitNode).jsUnit;
					const value =
						typeof raw === "string" || typeof raw === "number"
							? raw
							: String(raw);
					return {
						label: String(value),
						value,
						...(typeof raw === "string" ? { symbol: raw } : {}),
					};
				}),
			},
			ctx,
		);
	}

	// A union of named types (`"A | B | C"`): one variant per name, in the
	// declared order, even where ArkType merged or reordered the branches.
	const named = namedUnionVariants(rawDef, ctx);
	const variantRoots: BaseRoot[] = named
		? named.map((n) => (ctx.module as Record<string, any>)[n].internal)
		: (branches as readonly BaseRoot[]).slice();

	const variants: PopType[] = [];
	let i = 1;
	for (const root of variantRoots) {
		const variantName = name ? `${name}Variant${i}` : `Variant${i}`;
		const variantRaw = named ? { def: named[i - 1], aliases: rawDef?.aliases } : undefined;
		variants.push(extractBaseRoot(variantName, root, ctx, variantRaw));
		i++;
	}

	return assertPopType(
		{
			type: "union",
			discriminant: node.discriminant ? node.discriminant.path.join(".") : "",
			variants: variants,
		},
		ctx,
	);
}

function extractUnit(node: UnitNode, ctx: ExtractionContext): PopType {
	const value = String(node.unit);
	return assertPopType(
		{
			type: "symbol",
			size: 1,
			binaryType: "u8",
			value,
			symbol: value,
		},
		ctx,
	);
}

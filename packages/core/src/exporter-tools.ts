import { applyNaming } from "./utils/naming";
import type { Field, TypePlan } from "./schema/layout";
import type { NamingStrategy } from "./schema/exporter";

/**
 * Unified indent helper.
 * - `indent()` → one tab (was `INDENT()`).
 * - `indent(n)` → n tabs (was `INDENT(n)`).
 * - `indent(text)` → indent each non-empty line of `text` by one tab.
 * - `indent(text, prefix)` → indent by `prefix` (was `indentBlock(text, prefix)`).
 */
function indent(): string;
function indent(n: number): string;
function indent(text: string, prefix?: string): string;
function indent(n: number, text: string): string;
function indent(arg?: number | string, arg2?: string): string {
	if (typeof arg === "string") {
		return arg
			.split("\n")
			.map((l) => (l ? `${arg2}${l}` : l))
			.join("\n");
	} else if (typeof arg === "number" && typeof arg2 === "string") {
		return arg2
			.split("\n")
			.map((l) => indent(arg, l))
			.join("\n");
	} else return "\t".repeat(arg ?? 1);
}

function toSafeVersionIdentifier(version: string): string {
	let slug = version.replace(/[.-]/g, "_").replace(/[^a-zA-Z0-9_]/g, "");
	if (/^[0-9]/.test(slug)) slug = `v${slug}`;
	return slug;
}

export interface NamespaceWrapper {
	open: (mod: string) => string;
	close: string;
	indent?: string;
}

function wrapNamespace(
	version: string,
	body: string,
	w: NamespaceWrapper,
): string {
	const mod = toSafeVersionIdentifier(version);
	return `${w.open(mod)}\n${indent(body, w.indent ?? "\t")}${w.close}\n`;
}

/**
 * Resolves the target-language type name for a primitive or reference field.
 * Returns undefined for kinds that need recursion (array, optional, string, inlineStruct, unit).
 */
function mapScalarField(
	field: Field,
	primitives: Record<string, string>,
	refName: (n: string) => string,
	fallback?: string,
): string | undefined {
	if (field.kind === "primitive") return primitives[field.name] ?? fallback;
	if (field.kind === "reference") return refName(field.name);
	return undefined;
}

export interface RichTierOptions {
	/**
	 * Treat `kind: "any"` fields as non-rich when they carry an
	 * `originalType` spelling. Used by binary-language exporters that
	 * opt into the "splat the original type verbatim" cheat path
	 * (c / cpp / rust with `useOriginalType: true`) — those exporters
	 * can still emit the field meaningfully, just without round-trip
	 * through schema-pop's binary codec.
	 */
	allowOriginalType?: boolean;
}

/**
 * True if a Field carries no fixed memory layout (rich-tier). Recursive:
 * an array of unbounded items is rich, an optional<rich> is rich, etc.
 * Binary-tier exporters use this to skip types they can't honestly emit.
 */
function isRichField(f: Field, opts: RichTierOptions = {}): boolean {
	if (f.kind === "any") {
		if (opts.allowOriginalType && (f as any).originalType) return false;
		return true;
	}
	if (f.kind === "map") return true;
	if (f.kind === "primitive" && (f as any).popKind === "rich") return true;
	if (f.kind === "array") return isRichField(f.item, opts);
	if (f.kind === "optional") return isRichField(f.inner, opts);
	if (f.kind === "inlineStruct")
		return f.fields.some((fp) => isRichField(fp.type, opts));
	return false;
}

/**
 * True if a TypePlan is binary-emittable. Wraps `isRichField` over all
 * fields/variants so an exporter can decide to skip the whole type with a
 * single check.
 */
function isRichType(t: TypePlan, opts: RichTierOptions = {}): boolean {
	if (t.kind === "struct")
		return t.fields.some((f) => isRichField(f.type, opts));
	if (t.kind === "union")
		return t.variants.some((v) => isRichField(v.type as Field, opts));
	if (t.kind === "alias") return isRichField(t.type, opts);
	return false;
}

export interface ExporterToolsKit {
	indent: typeof indent;
	wrapNamespace: typeof wrapNamespace;
	toSafeVersionIdentifier: typeof toSafeVersionIdentifier;
	mapScalarField: typeof mapScalarField;
	isRichField: typeof isRichField;
	isRichType: typeof isRichType;
	typeName: (n: string) => string;
	fieldName: (n: string) => string;
	wrapBlock: (code: string) => string;
}

/**
 * Build a per-exporter helper kit. Naming functions are pre-bound to the exporter's config.
 * Usage: `const { typeName, fieldName, indent, mapScalarField, wrapNamespace } = ExporterTools(cfg);`
 */
export function ExporterTools(cfg: {
	typeNaming?: NamingStrategy;
	fieldNaming?: NamingStrategy;
}): ExporterToolsKit {
	return {
		indent,
		wrapNamespace,
		toSafeVersionIdentifier,
		mapScalarField,
		isRichField,
		isRichType,
		typeName: (n: string) => applyNaming(n, cfg.typeNaming ?? "original"),
		fieldName: (n: string) => applyNaming(n, cfg.fieldNaming ?? "original"),
		wrapBlock: (code: string) => `{\n${indent(code)}\n}`,
	};
}

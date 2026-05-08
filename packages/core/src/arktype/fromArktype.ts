import { Module, type Type as ArkType } from "arktype";
import type { PopSchema, PopType } from "@schema-pop/schema";
import { POP_META_KEYS, type ArkNodeJson } from "./shared";

export type FromArktypeOpts = {
	label?: string;
	scopeExports?: Record<string, ArkType>;
	scopeId?: string;
	aliases?: string[];
	skipName?: string;
};

type AliasRegistry = {
	scopeId: string;
	byHash: Map<string, string>;
	skipName: string;
};

/**
 * Decode an ArkType schema into a PopType descriptor.
 */
export function fromArktype(t: ArkType, opts: FromArktypeOpts = {}): PopType {
	const label = opts.label ?? "Field";
	const registry = opts.scopeExports
		? buildAliasRegistry(
				opts.scopeExports,
				opts.scopeId ?? "schema",
				opts.aliases,
				opts.skipName ?? label,
			)
		: null;

	const json = (t as any).json as ArkNodeJson;
	return jsonToField(json, label, registry);
}

/**
 * Convert a complete ArkType Module (record of types) into a PopSchema.
 */
export function fromModule(module: Module): PopSchema {
	const fields: Record<string, PopType> = {};
	for (const [name, t] of Object.entries(module)) {
		// ArkType instances are functions or objects with a .json property
		if (t && (typeof t === "function" || typeof t === "object") && "json" in t) {
			fields[name] = fromArktype(t as any);
		}
	}
	return {
		types: fields,
		functions: {},
	} as PopSchema;
}

// ── Private Decoders ──────────────────────────────────────────────────────────

function buildAliasRegistry(
	exports: Record<string, ArkType>,
	scopeId: string,
	aliases: string[] | undefined,
	skipName: string,
): AliasRegistry {
	const byHash = new Map<string, string>();
	const names = aliases ?? Object.keys(exports);

	for (const name of names) {
		const t = (exports[name] as any).json as ArkNodeJson;
		if (!t || typeof t !== "object") continue;
		if (!aliases && !isStructuredJson(t)) continue;

		const hash = canonicalize(t);
		if (!byHash.has(hash)) byHash.set(hash, name);
	}
	return { scopeId, byHash, skipName };
}

function jsonToField(
	json: unknown,
	label: string,
	registry: AliasRegistry | null,
): PopType {
	if (typeof json === "string") {
		if (json.startsWith("$") && registry) {
			return {
				label,
				type: "link",
				target: `#/schemas/${registry.scopeId}/${json.slice(1)}`,
			} as PopType;
		}
		return jsonToField({ domain: json }, label, registry);
	}

	if (!isRecord(json)) return { label, type: "any" } as PopType;

	const node = json as ArkNodeJson;
	if (registry && isStructuredJson(node)) {
		const match = registry.byHash.get(canonicalize(node));
		if (match && match !== registry.skipName) {
			return {
				label,
				type: "link",
				target: `#/schemas/${registry.scopeId}/${match}`,
			} as PopType;
		}
	}

	const rootMeta = readMeta(node.meta);
	if (typeof rootMeta["ref"] === "string" && rootMeta["ref"].length > 0) {
		const linked = { label, type: "link", target: rootMeta["ref"] } as PopType;
		applyMetaToField(linked, rootMeta);
		return linked;
	}

	if (Array.isArray(json)) return handleUnion(json, label, rootMeta, registry);
	if (Array.isArray(node.branches))
		return handleUnion(node.branches, label, rootMeta, registry);

	const domainStr =
		typeof node.domain === "string"
			? node.domain
			: isRecord(node.domain) && typeof node.domain["domain"] === "string"
				? (node.domain["domain"] as string)
				: undefined;

	let field: Record<string, unknown> = { label, type: "any" };

	if (node.proto === "Array") {
		field["type"] = "array";
		field["item"] = jsonToField(node.sequence, "Item", registry);
		const minL = unwrapNum(node.minLength);
		const maxL = unwrapNum(node.maxLength);
		if (minL !== undefined) field["minItems"] = minL;
		if (maxL !== undefined) field["maxItems"] = maxL;
	} else if (domainStr === "object") {
		field["type"] = "object";
		const fields: Record<string, unknown> = {};
		for (const r of node.required ?? []) {
			fields[r.key] = {
				...jsonToField(r.value, r.key, registry),
				required: true,
			};
		}
		for (const o of node.optional ?? []) {
			const sub = {
				...jsonToField(o.value, o.key, registry),
				required: false,
			} as any;
			if (o.default !== undefined) sub.default = o.default;
			fields[o.key] = sub;
		}
		field["fields"] = fields;
	} else if (domainStr === "string") {
		field["type"] = "string";
		const minL = unwrapNum(node.minLength);
		const maxL = unwrapNum(node.maxLength);
		if (minL !== undefined) field["minLength"] = minL;
		if (maxL !== undefined) field["maxLength"] = maxL;
		const pat = node.pattern;
		if (Array.isArray(pat) && pat.length > 0) field["pattern"] = String(pat[0]);
		else if (typeof pat === "string") field["pattern"] = pat;
	} else if (domainStr === "number") {
		field["type"] = "number";
		const minV = unwrapNum(node.min);
		const maxV = unwrapNum(node.max);
		const stepV = unwrapNum(node.divisor);
		if (minV !== undefined) field["min"] = minV;
		if (maxV !== undefined) field["max"] = maxV;
		if (stepV !== undefined) field["step"] = stepV;
	} else if (domainStr === "boolean") {
		field["type"] = "boolean";
	}

	const f = field as PopType;
	applyMetaToField(f, rootMeta);
	return f;
}

// ── Utils ─────────────────────────────────────────────────────────────────────

function handleUnion(
	branches: unknown[],
	label: string,
	meta: Record<string, unknown>,
	registry: AliasRegistry | null,
): PopType {
	if (branches.every((b) => isRecord(b) && "unit" in b)) {
		const units = branches.map((b: any) => b.unit);
		const isBool = units.every((u) => typeof u === "boolean") && units.length === 2;
		const field = isBool
			? { label, type: "boolean" }
			: { label, type: "enum", options: units.map(String) };
		applyMetaToField(field as PopType, meta);
		return field as PopType;
	}
	const first = jsonToField(branches[0], label, registry);
	const desc = `union of ${branches.length} variants`;
	const m = { ...meta, description: meta["description"] ? `${meta["description"]}; ${desc}` : desc };
	applyMetaToField(first, m);
	return first;
}

function readMeta(meta: unknown): Record<string, unknown> {
	if (!meta) return {};
	if (typeof meta === "string")
		return meta.startsWith("ref:")
			? { ref: meta.slice(4) }
			: { description: meta };
	if (!isRecord(meta)) return {};
	const out: Record<string, unknown> = {};
	const m = meta as Record<string, any>;
	if (typeof m["description"] === "string") out["description"] = m["description"];
	if (typeof m["ref"] === "string") out["ref"] = m["ref"];
	if (typeof m["SCHEMA_POP_KIND"] === "string")
		out["SCHEMA_POP_KIND"] = m["SCHEMA_POP_KIND"];
	if (typeof m["type"] === "string") out["type"] = m["type"];

	for (const key of POP_META_KEYS) {
		if (key in m) out[key] = m[key];
	}
	return out;
}

function applyMetaToField(field: PopType, m: Record<string, unknown>): void {
	const f = field as any;
	if (m["description"]) f.description = m["description"];
	if (m["SCHEMA_POP_KIND"]) f.popKind = m["SCHEMA_POP_KIND"];
	if (m["type"]) f.binaryType = m["type"];
	for (const key of POP_META_KEYS) {
		if (m[key] !== undefined) f[key] = m[key];
	}
	if (
		f.type === "any" &&
		typeof m["description"] === "string" &&
		m["description"].startsWith("ref:")
	) {
		f.type = "link";
		f.target = m["description"].slice(4);
		delete f.description;
	}
}

function isRecord(val: unknown): val is Record<string, unknown> {
	return typeof val === "object" && val !== null;
}

function isStructuredJson(node: ArkNodeJson): boolean {
	return (
		node.domain === "object" ||
		node.proto === "Array" ||
		Array.isArray(node.branches)
	);
}

function unwrapNum(v: unknown): number | undefined {
	if (typeof v === "number") return v;
	if (isRecord(v) && typeof v["rule"] === "number") return v["rule"] as number;
	return undefined;
}

function canonicalize(json: unknown): string {
	if (!isRecord(json) && !Array.isArray(json)) return JSON.stringify(json);
	if (Array.isArray(json)) return `[${json.map(canonicalize).join(",")}]`;
	const keys = Object.keys(json).sort();
	return `{${keys
		.map((k) => `${JSON.stringify(k)}:${canonicalize((json as any)[k])}`)
		.join(",")}}`;
}

import { type } from "arktype";
import { PopType } from "schema-pop";

export const WalkResult = type({
	source: "string",
	items: type.Record("string", PopType),
	skipped: [{ name: "string", reason: "string" }, "[]"],
	errors: "string[]",
});

export type WalkResult = typeof WalkResult.infer;

export class DocTracker {
	private lines: string[] = [];

	addCommentNode(text: string) {
		if (text.startsWith("/**") || text.startsWith("/*")) {
			const match = text.match(/^\/\*+([\s\S]*?)\*+\/$/);
			if (match && match[1]) {
				const cleaned = match[1]
					.split("\n")
					.map((l) => l.replace(/^\s*\*\s?/, "").trim())
					.filter(Boolean);
				this.lines.push(...cleaned);
			}
		} else if (text.startsWith("///")) {
			this.lines.push(text.replace(/^\/\/\/\s?/, "").trim());
		} else if (text.startsWith("//")) {
			this.lines.push(text.replace(/^\/\/\s?/, "").trim());
		}
	}

	consume(): string | undefined {
		if (this.lines.length === 0) return undefined;
		const doc = this.lines.join("\n");
		this.lines = [];
		return doc;
	}

	clear() {
		this.lines = [];
	}
}

export abstract class BaseImporter {
	protected sourcePath: string;
	protected items: Record<string, PopType> = {};
	protected skipped: { name: string; reason: string }[] = [];
	protected errors: string[] = [];
	protected extraKnownNames: Set<string>;
	protected docs = new DocTracker();

	constructor(
		sourcePath: string,
		opts: { extraKnownNames?: readonly string[] } = {},
	) {
		this.sourcePath = sourcePath;
		this.extraKnownNames = new Set(opts.extraKnownNames ?? []);
	}

	protected error(msg: string): void {
		this.errors.push(msg);
	}

	public getErrors(): string[] {
		return this.errors;
	}

	protected skip(name: string, reason: string): void {
		this.skipped.push({ name, reason });
	}

	protected ensureLabels(typeDef: unknown, fallbackLabel: string): void {
		if (typeof typeDef !== "object" || typeDef === null) return;
		const node = typeDef as Record<string, unknown>;
		if (!node["label"]) node["label"] = fallbackLabel;
		if (node["type"] === "array" && node["item"]) {
			this.ensureLabels(node["item"], `${fallbackLabel}Item`);
		}
		if (
			node["type"] === "object" &&
			typeof node["fields"] === "object" &&
			node["fields"] !== null
		) {
			for (const [k, v] of Object.entries(
				node["fields"] as Record<string, unknown>,
			)) {
				this.ensureLabels(v, k);
			}
		}
		if (node["type"] === "union" && Array.isArray(node["variants"])) {
			(node["variants"] as unknown[]).forEach((v, i) => {
				const label = (v as Record<string, unknown>)["label"];
				this.ensureLabels(
					v,
					typeof label === "string" ? label : `${fallbackLabel}Variant${i + 1}`,
				);
			});
		}
		if (node["type"] === "function" && Array.isArray(node["args"])) {
			(node["args"] as unknown[]).forEach((a, i) => {
				const arg = a as Record<string, unknown>;
				const argName =
					typeof arg["name"] === "string"
						? arg["name"]
						: `${fallbackLabel}Arg${i + 1}`;
				this.ensureLabels(arg["type"], argName);
			});
			if (node["returns"]) {
				this.ensureLabels(node["returns"], `${fallbackLabel}Return`);
			}
		}
	}

	protected assertType(field: unknown, fallbackLabel: string): PopType {
		this.ensureLabels(field, fallbackLabel);

		const valid = PopType(field);
		if (valid instanceof type.errors) {
			for (const e of Object.values(valid.entries)) {
				this.error(`Invalid type for '${fallbackLabel}': ${e.message}`);
			}
			return {
				type: "any",
				label: fallbackLabel,
				originalType: "unknown",
			} as PopType;
		}
		return valid;
	}

	protected addItem(
		name: string,
		typeDef: unknown,
		description?: string,
	): void {
		if (description && typeof typeDef === "object" && typeDef !== null) {
			(typeDef as Record<string, unknown>)["description"] = description;
		}
		const valid = this.assertType(typeDef, name);
		this.items[name] = valid;
	}

	public finalize(): WalkResult {
		const definedKeys = new Set([
			...Object.keys(this.items),
			...this.extraKnownNames,
		]);

		for (const item of Object.values(this.items)) {
			this.downgradeBrokenLinks(item, definedKeys);
		}

		return {
			source: this.sourcePath,
			items: this.items,
			skipped: this.skipped,
			errors: this.errors,
		};
	}

	private downgradeBrokenLinks(t: PopType, knownKeys: Set<string>): void {
		if (t.type === "link") {
			if (!knownKeys.has(t.target)) {
				const orig = t.target;
				const label = t.label || orig;
				const mut = t as unknown as Record<string, unknown>;
				for (const k of Object.keys(t)) delete mut[k];
				mut["type"] = "any";
				mut["originalType"] = orig;
				mut["label"] = label;
			}
		} else if (t.type === "array") {
			this.downgradeBrokenLinks(t.item, knownKeys);
		} else if (t.type === "object" && t.fields) {
			for (const v of Object.values(t.fields)) {
				this.downgradeBrokenLinks(v, knownKeys);
			}
		} else if (t.type === "union" && t.variants) {
			for (const v of t.variants) {
				this.downgradeBrokenLinks(v, knownKeys);
			}
		} else if (t.type === "function") {
			for (const a of t.args) {
				this.downgradeBrokenLinks(a.type, knownKeys);
			}
			this.downgradeBrokenLinks(t.returns, knownKeys);
		}
	}
}

export function resolveScalarType(
	text: string,
	primitiveMap: Record<string, string>,
): PopType {
	const binType = primitiveMap[text];
	if (binType) {
		if (binType === "bool")
			return { type: "boolean", binaryType: "bool" } as PopType;
		return { type: "number", binaryType: binType } as PopType;
	}
	return { type: "link", target: text } as PopType;
}

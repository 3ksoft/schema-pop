import { type } from "arktype";
import { PopType } from "./fields";

export interface WalkResult {
	source: string;
	items: Record<string, PopType>;
	skipped: { name: string; reason: string }[];
	errors: string[];
}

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
	protected items: Record<string, PopType>;
	protected skipped: { name: string; reason: string }[];
	protected errors: string[];
	protected extraKnownNames: Set<string>;
	protected docs: DocTracker;
	protected sourcePath: string;

	constructor(
		sourcePath: string,
		opts: { extraKnownNames?: readonly string[] } = {},
	) {
		this.sourcePath = sourcePath;
		this.items = {};
		this.skipped = [];
		this.errors = [];
		this.extraKnownNames = new Set(opts.extraKnownNames || []);
		this.docs = new DocTracker();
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

	protected ensureLabels(typeDef: any, fallbackLabel: string): void {
		if (typeof typeDef === "object" && typeDef !== null) {
			if (!typeDef.label) typeDef.label = fallbackLabel;
			if (typeDef.type === "array" && typeDef.item) {
				this.ensureLabels(typeDef.item, `${fallbackLabel}Item`);
			}
			if (typeDef.type === "object" && typeDef.fields) {
				for (const [k, v] of Object.entries(typeDef.fields)) {
					this.ensureLabels(v, k);
				}
			}
			if (typeDef.type === "union" && typeDef.variants) {
				typeDef.variants.forEach((v: any, i: number) => {
					this.ensureLabels(v, v.label || `${fallbackLabel}Variant${i + 1}`);
				});
			}
			if (typeDef.type === "function" && typeDef.args) {
				typeDef.args.forEach((a: any, i: number) => {
					this.ensureLabels(a.type, a.name || `${fallbackLabel}Arg${i + 1}`);
				});
				if (typeDef.returns) {
					this.ensureLabels(typeDef.returns, `${fallbackLabel}Return`);
				}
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
		return valid as PopType;
	}

	protected addItem(
		name: string,
		typeDef: unknown,
		description?: string,
	): void {
		if (typeof typeDef === "object" && typeDef !== null) {
			if (description) (typeDef as any).description = description;
		}
		const valid = this.assertType(typeDef, name);
		this.items[name] = valid;
	}

	public finalize(): WalkResult {
		const definedKeys = new Set([
			...Object.keys(this.items),
			...this.extraKnownNames,
		]);

		for (const k in this.items) {
			this.downgradeBrokenLinks(this.items[k] as PopType, definedKeys);
		}

		return {
			source: this.sourcePath,
			items: this.items,
			skipped: this.skipped,
			errors: this.errors,
		};
	}

	private downgradeBrokenLinks(t: PopType, knownKeys: Set<string>): void {
		const anyT = t as any;
		if (anyT.type === "link") {
			if (!knownKeys.has(anyT.target)) {
				const orig = anyT.target;
				for (const k of Object.keys(anyT)) delete anyT[k];
				anyT.type = "any";
				anyT.originalType = orig;
				anyT.label = anyT.label || orig;
			}
		} else if (anyT.type === "array") {
			this.downgradeBrokenLinks(anyT.item as PopType, knownKeys);
		} else if (anyT.type === "object" && anyT.fields) {
			for (const k in anyT.fields) {
				this.downgradeBrokenLinks(anyT.fields[k] as PopType, knownKeys);
			}
		} else if (anyT.type === "union" && anyT.variants) {
			for (const v of anyT.variants) {
				this.downgradeBrokenLinks(v as PopType, knownKeys);
			}
		} else if (anyT.type === "function") {
			if (anyT.args) {
				for (const a of anyT.args) {
					this.downgradeBrokenLinks(a.type as PopType, knownKeys);
				}
			}
			if (anyT.returns) {
				this.downgradeBrokenLinks(anyT.returns as PopType, knownKeys);
			}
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

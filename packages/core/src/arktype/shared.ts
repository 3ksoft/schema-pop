import type { PopType } from "@schema-pop/schema";

export const POP_META_KEYS = [
	"size",
	"align",
	"scale",
	"addr",
	"isBinary",
	"obsolete",
	"obsoleteReason",
	"renamedFrom",
	"originalType",
] as const;

export type PopMetaKey = (typeof POP_META_KEYS)[number];

/**
 * Represents the internal ArkType node structure in JSON format.
 * Used for lossless reverse-engineering of schemas.
 */
export interface ArkNodeJson {
	meta?: Record<string, unknown>;
	domain?: string | { domain: string };
	proto?: string;
	branches?: unknown[];
	sequence?: unknown;
	minLength?: number | { rule: number };
	maxLength?: number | { rule: number };
	required?: { key: string; value: unknown }[];
	optional?: { key: string; value: unknown; default?: unknown }[];
	pattern?: string | string[];
	min?: number | { rule: number };
	max?: number | { rule: number };
	divisor?: number | { rule: number };
	unit?: unknown;
	[key: string]: unknown;
}

export type ArkPopMeta = {
	SCHEMA_POP_KIND?: "binary" | "bitwise" | "reserved" | "rich";
	type?: string;
	ref?: string;
	description?: string;
	default?: unknown;
} & Partial<Record<PopMetaKey, unknown>>;

export function applyCommonMeta(def: PopType, meta: ArkPopMeta): ArkPopMeta {
	if (def.description) meta.description = def.description;
	if (def.default !== undefined) meta.default = def.default;

	const d = def as Record<string, unknown>;
	if (typeof d["popKind"] === "string")
		meta.SCHEMA_POP_KIND = d["popKind"] as any;
	if (typeof d["binaryType"] === "string") meta.type = d["binaryType"] as string;

	for (const key of POP_META_KEYS) {
		if (d[key] !== undefined) meta[key] = d[key];
	}

	return meta;
}

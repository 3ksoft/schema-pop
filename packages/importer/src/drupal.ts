import * as fs from "node:fs/promises";
import * as path from "node:path";
import YAML from "yaml";
import type { PopType } from "@schema-pop/schema";
import { BaseImporter, type WalkResult } from "./toolkit";

/**
 * Drupal configuration export (`drush cex` → `config/sync`) → schema-pop types.
 *
 * One `object` type per bundle (`node.type.page.yml` → `Page`), built from
 * `field.storage.<entity>.<field>.yml` (type, cardinality, storage settings) and
 * `field.field.<entity>.<bundle>.<field>.yml` (label, description, required,
 * per-bundle settings). Field docs = label + description, so the schema carries
 * the editor-facing meaning of every field.
 *
 * The output is a *content* view, not Drupal's storage shape: an entity
 * reference becomes the referenced item's title (`string`, target recorded in
 * `originalType`), `text_long` is plain text (the text format is a site setting,
 * not content). Field types whose structure lives in module PHP code (custom
 * field types, `image`, `file`, `metatag`, …) are reported in `skipped`.
 */

export interface DrupalImportOptions {
	/** Entity type whose bundles to import. Default `node`. */
	entityType?: string;
	/** Only these bundles (machine names). Default: all bundles of `entityType`. */
	bundles?: readonly string[];
	/** Add the base `title` field (not part of field config). Default `true`. */
	includeTitle?: boolean;
}

export type DrupalWalkResult = WalkResult & {
	/** Type name → Drupal bundle id, e.g. `Jednostka` → `node.jednostka`. */
	bundles: Record<string, string>;
};

/** Config files of the bundle-type entity per content entity type. */
const BUNDLE_CONFIG: Record<string, string> = {
	node: "node.type",
	taxonomy_term: "taxonomy.vocabulary",
	media: "media.type",
	paragraph: "paragraphs.paragraphs_type",
	block_content: "block_content.type",
};

type Yaml = Record<string, any>;

const pascal = (s: string) =>
	s
		.split(/[^a-zA-Z0-9]+/)
		.filter(Boolean)
		.map((p) => p[0]!.toUpperCase() + p.slice(1))
		.join("");

export class DrupalConfigImporter extends BaseImporter {
	static readonly importerInfo = {
		name: "DrupalConfig",
		supportedExtensions: [".yml"],
		description: "Drupal config/sync directory: bundles and their fields",
	};

	/**
	 * @param files config file name (`field.storage.node.body.yml`) → YAML text.
	 *   Only the files this importer understands are read; others are ignored.
	 */
	public walkFiles(files: Record<string, string>, opts: DrupalImportOptions = {}): DrupalWalkResult {
		const entityType = opts.entityType ?? "node";
		const bundlePrefix = BUNDLE_CONFIG[entityType] ?? `${entityType}.type`;
		const parse = (name: string): Yaml | undefined => {
			const text = files[name];
			if (text === undefined) return undefined;
			try {
				return YAML.parse(text) as Yaml;
			} catch (e) {
				this.error(`${name}: ${(e as Error).message}`);
				return undefined;
			}
		};

		const bundleIds = Object.keys(files)
			.filter((f) => f.startsWith(`${bundlePrefix}.`) && f.endsWith(".yml"))
			.map((f) => f.slice(bundlePrefix.length + 1, -4))
			.filter((b) => !opts.bundles || opts.bundles.includes(b))
			.sort();
		for (const b of opts.bundles ?? []) {
			if (!bundleIds.includes(b)) this.error(`bundle ${entityType}.${b}: no ${bundlePrefix}.${b}.yml`);
		}

		const bundles: Record<string, string> = {};
		for (const bundle of bundleIds) {
			const def = parse(`${bundlePrefix}.${bundle}.yml`) ?? {};
			const typeName = pascal(bundle);
			bundles[typeName] = `${entityType}.${bundle}`;

			const fields: Record<string, PopType> = {};
			if (opts.includeTitle !== false && entityType === "node") {
				const override = parse(`core.base_field_override.node.${bundle}.title.yml`);
				fields["title"] = {
					type: "string",
					maxLength: 255,
					description: override?.label ?? "Tytuł",
					required: true,
				} as PopType;
			}

			const prefix = `field.field.${entityType}.${bundle}.`;
			for (const file of Object.keys(files).filter((f) => f.startsWith(prefix) && f.endsWith(".yml")).sort()) {
				const field = parse(file);
				if (!field) continue;
				const fieldName: string = field.field_name ?? file.slice(prefix.length, -4);
				const storage = parse(`field.storage.${entityType}.${fieldName}.yml`);
				if (!storage) {
					this.error(`${typeName}.${fieldName}: missing field.storage.${entityType}.${fieldName}.yml`);
					continue;
				}
				const pop = this.mapField(`${typeName}.${fieldName}`, field, storage);
				if (pop) fields[fieldName] = pop;
			}

			this.addItem(typeName, {
				type: "object",
				fields,
				description: [def.name, def.description].filter(Boolean).join(" — ") || undefined,
			} as PopType);
		}

		return { ...this.finalize(), bundles };
	}

	/** Reads every `*.yml` from a `config/sync` directory. */
	public async walkDirectory(dir: string, opts: DrupalImportOptions = {}): Promise<DrupalWalkResult> {
		const names = (await fs.readdir(dir)).filter((n) => n.endsWith(".yml"));
		const files: Record<string, string> = {};
		await Promise.all(names.map(async (n) => (files[n] = await fs.readFile(path.join(dir, n), "utf8"))));
		return this.walkFiles(files, opts);
	}

	private mapField(qName: string, field: Yaml, storage: Yaml): PopType | undefined {
		const fieldType: string = storage.type ?? field.field_type;
		const single = this.mapValue(qName, fieldType, field, storage);
		if (!single) return undefined;

		const doc = [field.label, field.description].map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
		const cardinality = Number(storage.cardinality ?? 1);
		const meta = {
			description: [...doc, single.description].filter(Boolean).join(" — ") || undefined,
			required: field.required === true,
		};
		delete (single as any).description;
		if (cardinality === 1) return { ...single, ...meta } as PopType;
		return {
			type: "array",
			item: single,
			...(cardinality > 1 ? { maxLength: cardinality } : {}),
			...(field.required === true ? { minLength: 1 } : {}),
			...meta,
		} as PopType;
	}

	private mapValue(qName: string, fieldType: string, field: Yaml, storage: Yaml): (PopType & { description?: string }) | undefined {
		const s: Yaml = { ...(storage.settings ?? {}), ...(field.settings ?? {}) };
		const str = (extra: Record<string, unknown> = {}) => ({ type: "string", originalType: fieldType, ...extra }) as PopType;
		switch (fieldType) {
			case "string":
				return str(s.max_length ? { maxLength: Number(s.max_length) } : {});
			case "string_long":
			case "text":
			case "text_long":
			case "text_with_summary":
			case "telephone":
				return str();
			case "email":
				// Bez `\s` w klasie znaków — gramatyki dekodowania (llama.cpp) tego nie przyjmują.
				return str({ pattern: "^[^@ ]+@[^@ ]+$" });
			case "uri":
				return str();
			case "integer":
			case "decimal":
			case "float":
				return {
					type: "number",
					originalType: fieldType,
					...(fieldType === "integer" ? { step: 1 } : {}),
					...(s.min !== undefined && s.min !== "" && s.min !== null ? { min: Number(s.min) } : {}),
					...(s.max !== undefined && s.max !== "" && s.max !== null ? { max: Number(s.max) } : {}),
				} as PopType;
			case "boolean":
				return { type: "boolean", originalType: fieldType } as PopType;
			case "list_string":
			case "list_integer":
			case "list_float": {
				const values: { value: string | number; label: string }[] = Array.isArray(s.allowed_values)
					? s.allowed_values
					: Object.entries(s.allowed_values ?? {}).map(([value, label]) => ({ value, label: String(label) }));
				if (!values.length) {
					this.skip(qName, `${fieldType} without allowed_values (allowed_values_function: ${s.allowed_values_function || "—"})`);
					return undefined;
				}
				return {
					type: "enum",
					originalType: fieldType,
					// The machine key (`oddzial`) is what Drupal stores; `label` (`Oddział`) is what editors see.
					options: values.map((v) => ({ label: String(v.label), value: v.value, symbol: String(v.value) })),
				} as PopType;
			}
			case "datetime":
				return s.datetime_type === "date"
					? str({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "RRRR-MM-DD" })
					: str({ pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}$", description: "RRRR-MM-DDTgg:mm:ss" });
			case "daterange":
				return {
					type: "object",
					originalType: fieldType,
					fields: {
						value: { type: "string", description: "początek", required: true },
						end_value: { type: "string", description: "koniec", required: false },
					},
				} as PopType;
			case "link":
				return {
					type: "object",
					originalType: fieldType,
					fields: {
						uri: { type: "string", description: "adres", required: true },
						title: { type: "string", description: "tekst odnośnika", required: false },
					},
				} as PopType;
			case "entity_reference": {
				const target: string = s.target_type ?? "?";
				const bundles = Object.keys(s.handler_settings?.target_bundles ?? {});
				const ref = `${target}${bundles.length ? `:${bundles.join("|")}` : ""}`;
				return str({
					originalType: `entity_reference:${ref}`,
					description: `odwołanie do ${ref} — nazwa (tytuł) wskazanego elementu`,
				});
			}
			default:
				this.skip(qName, `field type ${fieldType}: structure defined in module code, not in config`);
				return undefined;
		}
	}
}

export async function importDrupalConfig(dir: string, opts: DrupalImportOptions = {}): Promise<DrupalWalkResult> {
	return new DrupalConfigImporter(dir).walkDirectory(dir, opts);
}

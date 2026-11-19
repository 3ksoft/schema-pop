import { describe, expect, test } from "bun:test";
import { type } from "arktype";
import { DrupalConfigImporter } from "../../src/drupal";
import { WalkResult } from "../../src/toolkit";

// A minimal `config/sync`: one bundle, one field of each kind the importer maps,
// one custom field type it must skip, and a field of another bundle it must ignore.
const storage = (name: string, fieldType: string, extra = "", cardinality = 1) =>
	`id: node.${name}\nfield_name: ${name}\nentity_type: node\ntype: ${fieldType}\ncardinality: ${cardinality}\n${extra}`;
const field = (bundle: string, name: string, label: string, extra = "") =>
	`id: node.${bundle}.${name}\nfield_name: ${name}\nentity_type: node\nbundle: ${bundle}\nlabel: '${label}'\n${extra}`;

const FILES: Record<string, string> = {
	"node.type.jednostka.yml": "type: jednostka\nname: Jednostka\ndescription: 'Oddział, poradnia albo pracownia.'\n",
	"node.type.budynek.yml": "type: budynek\nname: Budynek\n",
	"field.storage.node.field_telefon.yml": storage("field_telefon", "string", "settings:\n  max_length: 16\n", -1),
	"field.field.node.jednostka.field_telefon.yml": field("jednostka", "field_telefon", "Numer telefonu", "required: true\n"),
	"field.storage.node.field_rodzaj.yml": storage(
		"field_rodzaj",
		"list_string",
		"settings:\n  allowed_values:\n    - { value: oddzial, label: Oddział }\n    - { value: poradnia, label: Poradnia }\n",
	),
	"field.field.node.jednostka.field_rodzaj.yml": field("jednostka", "field_rodzaj", "Rodzaj", "description: 'Czym jest ta jednostka.'\n"),
	"field.storage.node.field_budynek_ref.yml": storage("field_budynek_ref", "entity_reference", "settings:\n  target_type: node\n"),
	"field.field.node.jednostka.field_budynek_ref.yml": field(
		"jednostka",
		"field_budynek_ref",
		"Budynek",
		"settings:\n  handler_settings:\n    target_bundles:\n      budynek: budynek\n",
	),
	"field.storage.node.field_od.yml": storage("field_od", "datetime", "settings:\n  datetime_type: date\n"),
	"field.field.node.jednostka.field_od.yml": field("jednostka", "field_od", "Od"),
	"field.storage.node.field_etr.yml": storage("field_etr", "etr_pjm_sekcja", "", -1),
	"field.field.node.jednostka.field_etr.yml": field("jednostka", "field_etr", "ETR"),
	"field.storage.node.field_pietra.yml": storage("field_pietra", "integer"),
	"field.field.node.budynek.field_pietra.yml": field("budynek", "field_pietra", "Kondygnacje"),
};

describe("DrupalConfigImporter", () => {
	const r = new DrupalConfigImporter("config/sync").walkFiles(FILES, { bundles: ["jednostka"] });
	const j = r.items["Jednostka"] as any;

	test("output is a valid WalkResult, one type per selected bundle", () => {
		expect(WalkResult(r) instanceof type.errors).toBe(false);
		expect(r.errors).toEqual([]);
		expect(Object.keys(r.items)).toEqual(["Jednostka"]);
		expect(r.bundles).toEqual({ Jednostka: "node.jednostka" });
		expect(j.description).toBe("Jednostka — Oddział, poradnia albo pracownia.");
	});

	test("title, label + description as field docs, required", () => {
		expect(Object.keys(j.fields).sort()).toEqual(["field_budynek_ref", "field_od", "field_rodzaj", "field_telefon", "title"]);
		expect(j.fields.title).toMatchObject({ type: "string", required: true });
		expect(j.fields.field_rodzaj.description).toBe("Rodzaj — Czym jest ta jednostka.");
		expect(j.fields.field_rodzaj.required).toBe(false);
	});

	test("cardinality -1 → array; storage max_length kept", () => {
		expect(j.fields.field_telefon).toMatchObject({ type: "array", minLength: 1, item: { type: "string", maxLength: 16 } });
	});

	test("list_string → enum with labels, machine key as symbol", () => {
		expect(j.fields.field_rodzaj.options).toEqual([
			{ label: "Oddział", value: "oddzial", symbol: "oddzial" },
			{ label: "Poradnia", value: "poradnia", symbol: "poradnia" },
		]);
	});

	test("entity reference → title of the target, target kept in originalType", () => {
		expect(j.fields.field_budynek_ref).toMatchObject({ type: "string", originalType: "entity_reference:node:budynek" });
	});

	test("date-only datetime → string with a date pattern", () => {
		expect(j.fields.field_od.pattern).toBe("^\\d{4}-\\d{2}-\\d{2}$");
	});

	test("custom field type → skipped with a reason, not guessed", () => {
		expect(r.skipped.map((s) => s.name)).toEqual(["Jednostka.field_etr"]);
	});

	test("unknown bundle → error", () => {
		const bad = new DrupalConfigImporter("config/sync").walkFiles(FILES, { bundles: ["nie_ma"] });
		expect(bad.errors.length).toBe(1);
	});
});

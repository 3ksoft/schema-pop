/// <reference types="@types/bun" />
import { describe, expect, test } from "bun:test";
import { SchemaAnalyzer } from "@schema-pop/core";
import { jsonSchema } from "@schema-pop/exporter";

// A content-style schema as an importer emits it: docs, optional fields,
// a labelled enum with source literals, a pattern, an array.
const SCHEMA = {
	types: {
		Unit: {
			type: "object",
			description: "Hospital unit",
			fields: {
				title: { type: "string", maxLength: 255, required: true, description: "Name" },
				kind: {
					type: "enum",
					required: false,
					description: "Kind",
					options: [
						{ label: "Ward", value: "ward", symbol: "ward" },
						{ label: "Out-patient clinic", value: "clinic", symbol: "clinic" },
					],
				},
				since: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", required: false },
				phones: { type: "array", item: { type: "string", maxLength: 16 }, required: false },
				floors: { type: "number", step: 1, min: 0, required: false },
				lat: { type: "number", min: -90, max: 90, required: false },
				name: { type: "string", minLength: 1, required: false },
				tags: { type: "array", item: { type: "string" }, minLength: 1, required: false },
			},
		},
	},
	functions: {},
};

describe("json-schema exporter", () => {
	const { plan } = new SchemaAnalyzer().analyze(SCHEMA as any);

	test("field docs reach the plan (FieldPlan.description)", () => {
		const unit = plan.types.find((t) => t.name === "Unit") as any;
		expect(unit.fields.find((f: any) => f.name === "title").description).toBe("Name");
	});

	test("omit: optional fields not required; docs, limits, pattern kept", () => {
		const doc = JSON.parse(jsonSchema({ root: "Unit" }).generate(plan));
		expect(doc.$ref).toBe("#/$defs/Unit");
		const u = doc.$defs.Unit;
		expect(u.description).toBe("Hospital unit");
		expect(u.required).toEqual(["title"]);
		expect(u.additionalProperties).toBe(false);
		expect(u.properties.title).toEqual({ description: "Name", type: "string", maxLength: 255 });
		expect(u.properties.since.pattern).toBe("^\\d{4}-\\d{2}-\\d{2}$");
		expect(u.properties.phones).toEqual({ type: "array", items: { type: "string", maxLength: 16 } });
	});

	test("enum: source literals, labels in the description", () => {
		const doc = JSON.parse(jsonSchema({}).generate(plan));
		const kindRef = doc.$defs.Unit.properties.kind.$ref as string;
		const e = doc.$defs[kindRef.split("/").pop()!];
		expect(e.enum).toEqual(["ward", "clinic"]);
		expect(e.description).toBe("ward = Ward, clinic = Out-patient clinic");
		const byName = JSON.parse(jsonSchema({ enumValues: "name" }).generate(plan));
		expect(byName.$defs[kindRef.split("/").pop()!].enum).toEqual(["Ward", "Out-patient clinic"]);
	});

	test("nullable: every key required, optional ones accept null", () => {
		const u = JSON.parse(jsonSchema({ optional: "nullable" }).generate(plan)).$defs.Unit;
		expect(u.required.sort()).toEqual(["floors", "kind", "lat", "name", "phones", "since", "tags", "title"]);
		expect(u.properties.title.type).toBe("string");
		expect(u.properties.since.type).toEqual(["string", "null"]);
		expect(u.properties.kind.anyOf[1]).toEqual({ type: "null" });
	});

	test("bounds: integer, minimum/maximum, minLength, minItems", () => {
		const u = JSON.parse(jsonSchema({}).generate(plan)).$defs.Unit.properties;
		expect(u.floors).toEqual({ type: "integer", minimum: 0 });
		expect(u.lat).toEqual({ type: "number", minimum: -90, maximum: 90 });
		expect(u.name).toEqual({ type: "string", minLength: 1 });
		expect(u.tags).toEqual({ type: "array", items: { type: "string" }, minItems: 1 });
	});

	test("unknown root → error", () => {
		expect(() => jsonSchema({ root: "Nope" }).generate(plan)).toThrow();
	});
});

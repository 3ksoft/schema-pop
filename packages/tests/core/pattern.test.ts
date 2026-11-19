/// <reference types="@types/bun" />
import { describe, expect, test } from "bun:test";
import { scope } from "arktype";
import { fromModule, SchemaAnalyzer } from "@schema-pop/core";

describe("arktype string patterns", () => {
	const $ = scope({
		Code: /^[a-z0-9]+$/,
		Day: "string.date.iso",
		Both: ["/^a/", "&", "/b$/"],
		Row: { code: "Code", day: "Day", both: "Both" },
	});

	test("a regex string keeps its pattern instead of collapsing to any", () => {
		const s = fromModule($.export());
		expect((s.schema.types as any).Code).toMatchObject({ type: "string", pattern: "^[a-z0-9]+$" });
		expect((s.schema.types as any).Day.type).toBe("string");
		expect(typeof (s.schema.types as any).Day.pattern).toBe("string");
	});

	test("intersected patterns: every rule must match (lookaheads)", () => {
		const s = fromModule($.export());
		const p = (s.schema.types as any).Both.pattern as string;
		expect(new RegExp(p).test("axb")).toBe(true);
		expect(new RegExp(p).test("axc")).toBe(false);
	});

	test("the pattern reaches the layout plan", () => {
		const { plan } = new SchemaAnalyzer().analyze($);
		const code = plan.types.find((t) => t.name === "Code") as any;
		expect(code.type).toMatchObject({ kind: "string", pattern: "^[a-z0-9]+$" });
	});
});

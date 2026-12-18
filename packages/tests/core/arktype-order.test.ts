import { describe, it, expect } from "bun:test";
import { binary, scope } from "@schema-pop/schema";
import { fromModule } from "../../core/src/arktype";

// ArkType 3 canonicalizes what it parses: object props come out alphabetical and
// union branches that differ only in a literal are merged into one. fromModule
// recovers variants and declaration order from the raw definitions.
describe("fromModule: declared variants and field order", () => {
	const fieldsOf = (t: unknown) =>
		Object.keys((t as { fields: Record<string, unknown> }).fields);

	it("keeps one variant per named branch, in declared order", () => {
		const $ = scope({
			...binary.import(),
			Tri: { a: "u32", b: "u32", c: "u32" },
			Bending: { "...": "Tri", kind: "'bending'" },
			Area: { "...": "Tri", kind: "'area'" },
			Distance: { a: "u32", b: "u32", kind: "'distance'" },
			Constraint: "Distance | Bending | Area",
		});
		const ctx = fromModule($.export() as never);
		expect(ctx.errors).toEqual([]);
		const union = ctx.schema.types.Constraint as {
			type: string;
			variants: { type: string; target?: string }[];
		};
		expect(union.type).toBe("union");
		expect(union.variants.map((v) => v.target)).toEqual([
			"Distance",
			"Bending",
			"Area",
		]);
	});

	it("puts spread fields at the spread, nested spreads included", () => {
		const $ = scope({
			...binary.import(),
			Base: { zeta: "u32", alpha: "u32" },
			Mid: { "...": "Base", mid: "u32" },
			Leaf: { "...": "Mid", leaf: "u8", beta: "u32" },
		});
		const ctx = fromModule($.export() as never);
		expect(fieldsOf(ctx.schema.types.Leaf)).toEqual([
			"zeta",
			"alpha",
			"mid",
			"leaf",
			"beta",
		]);
	});

	it("keeps declaration order of a type brought in from another scope", () => {
		const $other = scope({
			...binary.import(),
			Material: { zeta: "f32 = 1", alpha: "f32 = 0", mid: "f32 = 0" },
		});
		const $ = scope({
			...binary.import(),
			...$other.export(),
			Holder: { material: "Material" },
		});
		const ctx = fromModule($.export() as never);
		expect(fieldsOf(ctx.schema.types.Material)).toEqual([
			"zeta",
			"alpha",
			"mid",
		]);
	});
});

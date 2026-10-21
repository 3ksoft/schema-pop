/// <reference types="@types/bun" />
import { describe, expect, test } from "bun:test";
import { scope } from "arktype";
import { binary, wgsl as wgslSchema } from "../../schema/src";
import { wgsl } from "../../exporter/src";
import { analyze } from "./utils";
import { fromModule, SchemaAnalyzer } from "../../core/src";

function gen(s: any, cfg: Parameters<typeof wgsl>[0] = { dest: "out.wgsl" }) {
	return wgsl(cfg).generate(analyze(scope({ ...wgslSchema.import(), ...s }), "v1"));
}

function genStd430(
	s: any,
	cfg: Parameters<typeof wgsl>[0] = { dest: "out.wgsl" },
) {
	return wgsl(cfg).generate(
		analyze(scope({ ...wgslSchema.import(), ...s }), "v1", "std430"),
	);
}

describe("wgsl exporter — primitive types", () => {
	test("generates proper unpacker for small types", () => {
		const sc = scope({
			...wgslSchema.import(),
			Color: "u8[] == 4",
			Struct: {
				field: "Color"
			}
		});
		const mod = sc.export();
		const schema = fromModule(mod);
		const { plan } = new SchemaAnalyzer().analyze(schema);
		const out = wgsl({ outputStyle: "helpers" }).generate(plan);
		expect(out).not.toContain("NaN");
	});


	test("u8/u16/u32 all collapse to u32", () => {
		const out = gen({ S: { a: "u8", b: "u16", c: "u32" } });
		// every field should appear, all typed as u32
		expect(out).toMatch(/a:\s*u32/);
		expect(out).toMatch(/b:\s*u32/);
		expect(out).toMatch(/c:\s*u32/);
	});

	test("i8/i16/i32 all collapse to i32", () => {
		const out = gen({ S: { a: "i8", b: "i16", c: "i32" } });
		expect(out).toMatch(/a:\s*i32/);
		expect(out).toMatch(/b:\s*i32/);
		expect(out).toMatch(/c:\s*i32/);
	});

	test("f32 emits f32", () => {
		const out = gen({ S: { x: "f32" } });
		expect(out).toContain("x: f32");
	});
});

describe("wgsl exporter — vectors and arrays", () => {
	test("f32[] == 2/3/4 lower to vec2/3/4<f32>", () => {
		const out = gen({
			S: { a: "f32[] == 2", b: "f32[] == 3", c: "f32[] == 4" },
		});
		expect(out).toMatch(/a:\s*(@size\(\d+\)\s*)?vec2<f32>/);
		expect(out).toMatch(/b:\s*(@size\(\d+\)\s*)?vec3<f32>/);
		expect(out).toMatch(/c:\s*(@size\(\d+\)\s*)?vec4<f32>/);
	});

	test("i32[] == 2 lowers to vec2<i32>", () => {
		const out = gen({ S: { v: "i32[] == 2" } });
		expect(out).toMatch(/v:\s*(@size\(\d+\)\s*)?vec2<i32>/);
	});

	test("fixed-length arrays > 4 emit array<T, N>", () => {
		const out = gen({ S: { hits: "i32[] == 16" } });
		expect(out).toMatch(/hits:\s*(@size\(\d+\)\s*)?array<i32,\s*16>/);
	});
});

describe("wgsl exporter — alias", () => {
	test("alias to f32 vector emits `alias Name = vecN<f32>;`", () => {
		const out = gen({ Vec2: "f32[] == 2" });
		expect(out).toContain("alias Vec2 = vec2<f32>;");
	});

	test("alias to i32 vector emits IVec form", () => {
		const out = gen({ IVec2: "i32[] == 2" });
		expect(out).toContain("alias IVec2 = vec2<i32>;");
	});
});

describe("wgsl exporter — struct shape", () => {
	test("struct emits header + closing brace", () => {
		const out = gen({ S: { x: "f32" } });
		expect(out).toMatch(/struct S \{[\s\S]*\};/);
	});

	test("nested struct via reference emits referenced type name", () => {
		const out = gen({
			Particle: { pos: "f32[] == 2", mass: "f32" },
			Body: { p: "Particle" },
		});
		expect(out).toContain("struct Particle");
		expect(out).toContain("struct Body");
		expect(out).toMatch(/p:\s*Particle/);
	});

	test("packed struct with nested struct reference uses unpack_words_to_ helper", () => {
		// A small struct (TypesMask) that gets packed into a shared word,
		// referenced by a larger struct. The unpack should call the nested
		// struct's unpack_words_to_ helper, not try to construct it with
		// extractBits as a single-argument constructor.
		const out = gen({
			TypesMask: { type: "u8", flags: "u8" },
			Container: {
				id: "u32",
				mask: "TypesMask",
			},
		});
		expect(out).toContain("struct TypesMask");
		expect(out).toMatch(/unpack_words_to_types_mask\(/);
		// Should NOT emit a broken single-argument struct constructor
		expect(out).not.toMatch(/TypesMask\(extractBits/);
		expect(out).not.toMatch(/types_mask = TypesMask\(/);
	});

	test("unions should pack properly", () => {
		const out = gen({
			None: { kind: "'none'" },
			Some: { kind: "'some'", value: "u32" },
			AnyOf: "None | Some",
		});
		expect(out).not.toContain("array<u32, 1>");

	});

	test("tagged union of differently-sized structs lowers to a word-array alias", () => {
		const out = gen({
			Zone: {
				kind: "'zone'",
				bounds: "vec4f",
			},
			Obstacle: {
				kind: "'obstacle'",
				pos: ["vec2f", "=", () => [0, 0]],
				rotation: "f32",
				material: { mass: "f32" },
				enabled: "boolean = true",
				static: "boolean = true",
				round: "boolean = true"
			},
			GameObject: "Zone | Obstacle"
		});
		// Union is emitted as a flat u32-word alias sized to the largest variant.
		expect(out).toMatch(/alias GameObject = array<u32, \d+>;/);
		expect(out).toContain("struct Zone");
		expect(out).toContain("struct Obstacle");
		// Full codegen body is prod-validated (salina); lock it as a snapshot.
		expect(out).toMatchSnapshot();
	});

	test("a multi-word inline struct keeps the following fields at their plan offsets", () => {
		const out = genStd430({
			Config: {
				nested: { a: "f32", b: "f32", c: "f32", d: "f32" },
				terrainSize: "f32",
			},
		});
		// Lowered to its own words, not collapsed to a single u32 — collapsing
		// silently shifted `terrainSize` 12 bytes down, so every consumer read a
		// neighbouring field instead of the one it asked for.
		expect(out).toContain("nested: array<u32, 4>");
		expect(out).toMatch(/out\.terrainSize = bitcast<f32>\(raw\[4u\]\)/);
		expect(out).toMatch(/out\[4u\] = bitcast<u32>\(unpacked\.terrainSize\)/);
	});

	test("a struct with atomics keeps references to primitive aliases typed", () => {
		const sc = scope({
			...wgslSchema.import(),
			Stats: { count: "au32 = 0", area: "f32 = 0" },
		});
		// Module shaped like Sandblaster's per-program roots: an anonymous root
		// for a bare `f32` buffer turns `area` into a reference to that alias.
		const { plan } = new SchemaAnalyzer().analyze(
			{ _b: sc.type("f32"), Stats: sc.resolve("Stats") } as any,
			{ schemaName: "S", layout: "std430", mode: "binary", autoPack: false },
		);
		const out = wgsl({ outputStyle: "types" }).generate(plan);
		// The alias is host-shareable as is; lowering it to raw words emitted
		// `area: u32` and every `stats.area = <f32>` failed to compile.
		expect(out).toContain("alias _b = f32;");
		expect(out).toContain("count: atomic<u32>");
		expect(out).toContain("area: _b");
	});

});

describe("wgsl exporter — global literal symbols", () => {
	test("uses one WGSL symbol identity across singleton fields, enums and union tags", () => {
		const out = genStd430({
			Number: {
				kind: "'number'",
				maxLength: "u16",
				minLength: "u16",
			},
			String: {
				kind: "'string'",
				maxLength: "u16",
				minLength: "u16",
				encoding: "'utf-8' | 'ascii'",
			},
			Array: {
				kind: "'array'",
				maxItems: "u16",
				minItems: "u16",
				allowDuplicates: "boolean",
			},
			Primitives: "'number' | 'string'",
			TelemetryTypes: "'string' | 'array'",
			DecodeTelemetry: "String | Array",
		});

		// The global registry is still emitted — it has its own consumers.
		expect(out).toMatch(/const SMB_string: u32 = \d+u;/);
		expect(out).toMatch(/const SMB_array: u32 = \d+u;/);

		// But enum constants and union tags carry ENUM-LOCAL ordinals, identical
		// to what every other exporter emits. These values cross the CPU/GPU
		// boundary in shared memory: tsCodec writes `variant.value`, so a WGSL
		// shader comparing against a global symbol id would silently mismatch,
		// and enum values used as array indices (materials[SolidType_rock])
		// would run off the end of the array.
		expect(out).toContain("const StringKind_string: StringKind = 0u;");
		expect(out).toContain("const ArrayKind_array: ArrayKind = 0u;");
		expect(out).not.toMatch(/const \w+Kind_\w+: \w+ = SMB_/);

		const tagOf = (name: string) =>
			Number(out.match(new RegExp(`const DecodeTelemetryTag_${name}: DecodeTelemetryTag = (\\d+)u;`))?.[1]);
		const stringTag = tagOf("String");
		const arrayTag = tagOf("Array");
		expect(Number.isInteger(stringTag)).toBe(true);
		expect(Number.isInteger(arrayTag)).toBe(true);
		// The tag written by the packer must be the same ordinal the constant names.
		expect(out).toMatch(
			new RegExp(`fn pack_decode_telemetry_from_string[\\s\\S]*?insertBits\\([^\\n]*, ${stringTag}u,`),
		);
		expect(out).toMatch(
			new RegExp(`fn pack_decode_telemetry_from_array[\\s\\S]*?insertBits\\([^\\n]*, ${arrayTag}u,`),
		);
	});

	test("autoSort controls WGSL symbol indexing", () => {
		const sc = scope({
			...wgslSchema.import(),
			First: { kind: "'zeta'" },
			Second: { kind: "'alpha'" },
		});

		const unsortedPlan = new SchemaAnalyzer().analyze(fromModule(sc.export()), {
			layout: "std430",
			mode: "binary",
			autoSort: false,
		}).plan;
		const sortedPlan = new SchemaAnalyzer().analyze(fromModule(sc.export()), {
			layout: "std430",
			mode: "binary",
			autoSort: true,
		}).plan;

		const unsorted = wgsl({ dest: "out.wgsl" }).generate(unsortedPlan);
		const sorted = wgsl({ dest: "out.wgsl" }).generate(sortedPlan);
		expect(unsorted).toContain("const SMB_zeta: u32 = 0u;");
		expect(unsorted).toContain("const SMB_alpha: u32 = 1u;");
		expect(sorted).toContain("const SMB_alpha: u32 = 0u;");
		expect(sorted).toContain("const SMB_zeta: u32 = 1u;");
	});
});

describe("wgsl exporter — padding", () => {
	// std430: f32 followed by vec4<f32> forces 12 bytes of trailing padding
	// on the f32 (vec4 needs 16-byte alignment). Clean fixture for padding
	// without u8→u32 widening side-effects.
	const padFixture = { S: { tag: "f32", v: "f32[] == 4" } };

	test("std430 struct with alignment gap emits the referenced type name", () => {
		const out = genStd430(padFixture);
		expect(out).toContain("struct S");
		expect(out).toMatch(/tag:\s*f32/);
		// Full padding/layout body is prod-validated; lock it as a snapshot.
		expect(out).toMatchSnapshot();
	});

	test("paddingStyle 'size' output is stable", () => {
		const out = genStd430(padFixture, {
			dest: "out.wgsl",
			paddingStyle: "size",
		});
		expect(out).toContain("struct S");
		expect(out).toMatchSnapshot();
	});
});

describe("wgsl exporter — f64", () => {
	// WGSL has no 64-bit float. The current exporter degrades f64 to a single
	// u32 word rather than throwing. NOTE: this is lossy/silent — flagged for a
	// future warning path; snapshot pins the present behaviour.
	test("f64 degrades to u32 (no throw)", () => {
		let out = "";
		expect(() => {
			out = gen({ S: { x: "f64" } });
		}).not.toThrow();
		expect(out).toMatch(/x:\s*u32/);
		expect(out).toMatchSnapshot();
	});
});

describe("wgsl exporter — boolean", () => {
	// WGSL has no `boolean`, and `bool` is not host-shareable — a struct using
	// either is rejected by the driver. A boolean lowers exactly like `u1`: a
	// u32 field carrying 0/1, packed into a single bit of the word.
	// WGSL has no `boolean`, and `bool` is not host-shareable — a struct using
	// either is rejected by the driver. A boolean lowers to a u32 field carrying
	// 0/1. How WIDE it is in memory is a layout question, not a type question:
	// under autoPack it collapses to a single bit, otherwise it keeps its word.
	test("boolean lowers to a u32 field, never to a WGSL `boolean`", () => {
		const out = genStd430({ S: { flag: "boolean" } });
		expect(out).toMatch(/flag:\s*u32/);
		expect(out).not.toMatch(/\bboolean\b/);
		expect(out).toMatchSnapshot();
	});
});

describe("wgsl exporter — bitfields", () => {
	// New codegen expands sub-byte fields into u32 struct fields and reads/writes
	// them from a shared word via extractBits/insertBits in unpack_words_to_*.
	test("sub-byte fields expand to u32 struct fields with word-packed helpers", () => {
		const out = gen({ Flags: { a: "u1", b: "u3", c: "u4" } });
		expect(out).toContain("struct Flags");
		expect(out).toMatch(/a:\s*u32/);
		expect(out).toMatch(/b:\s*u32/);
		expect(out).toMatch(/c:\s*u32/);
		expect(out).toMatch(/fn unpack_words_to_flags\(/);
		expect(out).toMatch(/fn pack_flags_to_words\(/);
		expect(out).toMatch(/extractBits\(/);
		expect(out).toMatch(/insertBits\(/);
		expect(out).toMatchSnapshot();
	});

	test("fields spanning two bytes still round-trip through pack/unpack helpers", () => {
		const out = gen({ Wide: { x: "u5", y: "u5" } });
		expect(out).toContain("struct Wide");
		expect(out).toMatch(/fn unpack_words_to_wide\(/);
		expect(out).toMatch(/fn pack_wide_to_words\(/);
		expect(out).toMatchSnapshot();
	});
});

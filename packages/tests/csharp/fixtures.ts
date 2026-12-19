import { scope } from "arktype";
import { fromModule, SchemaAnalyzer } from "@schema-pop/core";
import { binary, wgsl, type LayoutPlan } from "@schema-pop/schema";

/**
 * Schemas for the C# codec tests. Each one stresses a different part of the
 * layout; together they cover what the C# exporter promises:
 *
 *   std430   vec3f next to a scalar, a tagged union shaped like Salina's
 *            `GameObject` (none / Force / Heater) in a fixed array, an array
 *            of structs whose elements carry trailing padding
 *   std140   a plain `f32[] == 3` (stride rounded to 16) next to a vec3f
 *            (components packed), enum field
 *   packed   autoPack: several fields sharing one 32-bit unit
 *   bits     sub-byte fields (`u3`, `u5`) sharing one byte, without autoPack
 *   aligned  8/16/64-bit integers and f64 in the plain C ABI
 */

// `u64`/`i64` are ArkType `bigint`, which the PopType union has no branch for:
// fromModule reports this error per field, yet the plan still gets the right
// 8-byte primitive. Tolerated here so the aligned plan can cover 64-bit ints.
const BIGINT_ERROR = /^type must be "object", "array"/;

function analyze(mod: any, settings: Record<string, unknown>): LayoutPlan {
	const { plan, errors } = new SchemaAnalyzer().analyze(fromModule(mod.export()), {
		mode: "binary",
		endian: "le",
		version: "1.0.0",
		...settings,
	} as any) as any;
	const real = (errors ?? []).filter((e: string) => !BIGINT_ERROR.test(e));
	if (real.length) throw new Error(`analyze: ${real.join("; ")}`);
	return plan;
}

export const gameScope = () =>
	scope({
		...wgsl.import(),
		none: { kind: "'none'" },
		ForceField: "'force' | 'vortex' | 'drive'",
		Force: {
			kind: "'force'",
			field: "ForceField",
			enabled: "boolean",
			pos: "vec2f",
			force: "vec2f",
			objectId: "u32",
			strength: "f32",
		},
		Heater: { kind: "'heater'", pos: "vec3f", power: "f32" },
		GameObject: "none | Force | Heater",
		Particle: { pos: "vec3f", mass: "f32", flags: "u32", vel: "vec2f" },
		Slot: { id: "u32", weight: "f32", tag: "u8" },
		// mat3x3f = vec3f[] == 3: an array of vectors, column stride 16.
		Transform: { basis: "mat3x3f", scale: "f32" },
		Scene: {
			objects: "GameObject[] == 3",
			slots: "Slot[] == 2",
			count: "u32",
		},
	});

export function buildPlans() {
	const std430 = analyze(gameScope(), { layout: "std430", schemaName: "Std430" });

	const std140 = analyze(
		scope({
			...wgsl.import(),
			Mode: "'off' | 'linear' | 'smooth'",
			Uniforms: { gains: "f32[] == 3", dir: "vec3f", scale: "f32", mode: "Mode", frame: "u32" },
		}),
		{ layout: "std140", schemaName: "Std140" },
	);

	const packed = analyze(
		scope({
			...wgsl.import(),
			Cell: { visible: "boolean", layer: "u4", id: "u16", weight: "f32", alive: "boolean" },
		}),
		{ layout: "std430", autoPack: true, schemaName: "Packed" },
	);

	const bits = analyze(
		scope({
			...binary.import(),
			Flags: { low: "u3", high: "u5", mode: "u2", count: "u16", value: "u32" },
		}),
		{ schemaName: "Bits" },
	);

	const aligned = analyze(
		scope({
			...binary.import(),
			Wide: { id: "u64", delta: "i64", ratio: "f64", small: "i16", tiny: "i8", word: "u16", flag: "u8" },
			Pair: { left: "Wide", right: "Wide", n: "i32" },
		}),
		{ schemaName: "Aligned", wordSize: "64" },
	);

	return { std430, std140, packed, bits, aligned };
}

export type PlanId = keyof ReturnType<typeof buildPlans>;

/** C# namespace per plan. */
export const NAMESPACES: Record<PlanId, string> = {
	std430: "Pop.Std430",
	std140: "Pop.Std140",
	packed: "Pop.Packed",
	bits: "Pop.Bits",
	aligned: "Pop.Aligned",
};

const v2 = (x: number, y: number) => [x, y];
const v3 = (x: number, y: number, z: number) => [x, y, z];

/**
 * Records per (plan, type), in PopCodec's value shape. Floats are exact in
 * f32 so a value printed by .NET compares equal to the one decoded in JS.
 */
export const RECORDS: { plan: PlanId; type: string; values: unknown[] }[] = [
	{
		plan: "std430",
		type: "Particle",
		values: [
			{ pos: v3(1.5, -2.25, 3), mass: 0.5, flags: 0xdeadbeef, vel: v2(4, -8) },
			{ pos: v3(-1, 0.125, 1024), mass: 7.75, flags: 3, vel: v2(0.5, 0.25) },
		],
	},
	{
		plan: "std430",
		type: "GameObject",
		values: [
			{ kind: "none" },
			{
				kind: "force",
				field: "vortex",
				enabled: true,
				pos: v2(10, -20),
				force: v2(0.5, 9.75),
				objectId: 42,
				strength: 2.5,
			},
			{ kind: "heater", pos: v3(1, 2, 3), power: 100.5 },
		],
	},
	{
		plan: "std430",
		type: "Transform",
		values: [
			{ basis: [v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1)], scale: 2 },
			{ basis: [v3(0.5, -1, 2), v3(3, 4, -5), v3(6.25, 7, 8)], scale: -0.5 },
		],
	},
	{
		plan: "std430",
		type: "Scene",
		values: [
			{
				objects: [
					{ kind: "heater", pos: v3(-1, -2, -3), power: 1 },
					{ kind: "none" },
					{
						kind: "force",
						field: "drive",
						enabled: false,
						pos: v2(1, 2),
						force: v2(3, 4),
						objectId: 7,
						strength: -1.5,
					},
				],
				slots: [
					{ id: 1, weight: 0.25, tag: 200 },
					{ id: 2, weight: -0.75, tag: 9 },
				],
				count: 3,
			},
			{
				objects: [{ kind: "none" }, { kind: "none" }, { kind: "heater", pos: v3(0, 0, 1), power: 2 }],
				slots: [
					{ id: 10, weight: 1, tag: 1 },
					{ id: 20, weight: 2, tag: 2 },
				],
				count: 1,
			},
		],
	},
	{
		plan: "std140",
		type: "Uniforms",
		values: [
			{ gains: v3(1, 2, 3), dir: v3(0, 1, 0), scale: 0.5, mode: "smooth", frame: 99 },
			{ gains: v3(-4, 0.25, 8), dir: v3(1, 0, -1), scale: 2, mode: "off", frame: 100 },
		],
	},
	{
		plan: "packed",
		type: "Cell",
		values: [
			{ visible: true, layer: 9, id: 0xbeef, weight: 1.25, alive: false },
			{ visible: false, layer: 15, id: 1, weight: -3, alive: true },
		],
	},
	{
		plan: "bits",
		type: "Flags",
		values: [
			{ low: 5, high: 17, mode: 3, count: 0x1234, value: 0xcafebabe },
			{ low: 7, high: 31, mode: 1, count: 1, value: 2 },
		],
	},
	{
		plan: "aligned",
		type: "Pair",
		values: [
			{
				left: { id: 1_000_000_007, delta: -42, ratio: 0.125, small: -300, tiny: -7, word: 65535, flag: 1 },
				right: { id: 3, delta: 9_000_000_000, ratio: -1e10, small: 300, tiny: 127, word: 0, flag: 255 },
				n: -1,
			},
			{
				left: { id: 0, delta: 0, ratio: 0, small: 0, tiny: 0, word: 1, flag: 0 },
				right: { id: 2 ** 40, delta: -(2 ** 40), ratio: 3.5, small: -1, tiny: -128, word: 2, flag: 2 },
				n: 2_000_000_000,
			},
		],
	},
];

/// <reference types="@types/bun" />
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";
import { scope } from "arktype";
import { createRuntimeCodec, fromModule, SchemaAnalyzer } from "@schema-pop/core";
import { binary, type Field, type LayoutPlan, type TypePlan } from "@schema-pop/schema";
import { exportPlan, toPascalCase } from "@schema-pop/exporter";
import { buildPlans, NAMESPACES, RECORDS, type PlanId } from "./fixtures";

/**
 * C# exporter + codec against PopCodec, byte for byte.
 *
 *   1. generate one `.g.cs` per plan in csharp/fixtures.ts
 *   2. encode RECORDS with PopCodec (`createRuntimeCodec`) into `<id>.pop.bin`
 *   3. build a plain .NET console project (no Godot) with Harness.cs,
 *      Checks.cs and a generated case table, warnings as errors, C# 10
 *   4. the harness decodes every record, dumps it as JSON and re-encodes it
 *      into a buffer pre-filled with 0xCD; Checks.cs writes its own values
 *
 * The .NET part needs `dotnet` (in `nix develop`); without it those tests
 * soft-skip. Generation errors are checked without .NET.
 */

const LONG_TIMEOUT = 300_000;
const TMP_ROOT = join(import.meta.dirname, "..", ".tmp");
mkdirSync(TMP_ROOT, { recursive: true });
const TMP = mkdtempSync(join(TMP_ROOT, "csharp-"));
const OUT = join(TMP, "out");

const dotnet = Bun.which("dotnet");
const plans = buildPlans();
const caseId = (plan: PlanId, type: string) => `${plan}.${type}`;

// ── Expected values in the shape System.Text.Json prints the C# records ──

const pascal = (s: string) => toPascalCase(s);
const member = (name: string, enclosing: string) => {
	const m = pascal(name);
	return m === enclosing ? `${m}_` : m;
};

function typeOf(plan: LayoutPlan, name: string): TypePlan {
	const t = plan.types.find((x) => x.name === name);
	if (!t) throw new Error(`no type ${name}`);
	return t;
}

const isSilent = (plan: LayoutPlan, f: Field) =>
	f.kind === "unit" ||
	(f.kind === "reference" &&
		(() => {
			const t = typeOf(plan, f.name);
			return t.kind === "enum" && t.variants.length === 1;
		})());

function expectedType(plan: LayoutPlan, name: string, v: any): any {
	const t = typeOf(plan, name);
	const T = pascal(t.name);
	switch (t.kind) {
		case "enum":
			return pascal(String(v));
		case "alias":
			return expectedField(plan, t.type, v);
		case "struct": {
			const out: Record<string, unknown> = {};
			for (const f of t.fields) {
				if (isSilent(plan, f.type)) continue;
				out[member(f.name, T)] = expectedField(plan, f.type, v[f.name]);
			}
			return out;
		}
		case "union": {
			const variant = t.variants.find((x: any) => (x.discriminantValue ?? x.name) === v[t.discriminant ?? "kind"]);
			if (!variant) throw new Error(`${name}: no variant for ${JSON.stringify(v)}`);
			const tagEnum = typeOf(plan, `${t.name}Tag`) as any;
			const tagName = tagEnum.variants.find((x: any) => x.value === variant.tag).name;
			const out: Record<string, unknown> = { Tag: pascal(tagName) };
			const target = variant.type.kind === "reference" ? typeOf(plan, variant.type.name) : undefined;
			const empty = target?.kind === "struct" && target.fields.every((f) => isSilent(plan, f.type));
			if (!empty) out[member(variant.name, T)] = expectedField(plan, variant.type, v);
			return out;
		}
	}
}

function expectedField(plan: LayoutPlan, f: Field, v: any): any {
	switch (f.kind) {
		case "primitive":
			return v;
		case "reference":
			return expectedType(plan, f.name, v);
		case "array": {
			const isVector =
				f.item.kind === "primitive" && f.item.name === "f32" && (f.exactLength ?? 0) >= 2 && (f.exactLength ?? 0) <= 4;
			if (isVector) return Object.fromEntries(["X", "Y", "Z", "W"].slice(0, f.exactLength).map((k, i) => [k, v[i]]));
			return Array.from(v as ArrayLike<unknown>, (x) => expectedField(plan, f.item, x));
		}
		default:
			throw new Error(`no expectation for ${f.kind}`);
	}
}

/** Keeps only the keys `expected` has: a union record prints every variant's payload, only the active one counts. */
function pick(actual: any, expected: any): any {
	if (Array.isArray(expected)) return (actual as any[]).map((a, i) => pick(a, expected[i]));
	if (expected && typeof expected === "object") {
		return Object.fromEntries(Object.keys(expected).map((k) => [k, pick(actual?.[k], expected[k])]));
	}
	return actual;
}

// ── PopCodec side ──

function encode(plan: LayoutPlan, type: string, values: unknown[]): Uint8Array {
	const t = typeOf(plan, type);
	const stride = t.paddedSize ?? t.size ?? 0;
	const buf = new ArrayBuffer(stride * values.length);
	const view = new DataView(buf);
	const codec = createRuntimeCodec(plan).get(type);
	values.forEach((v, i) => codec.serialize(v, view, i * stride));
	return new Uint8Array(buf);
}

function decodeAll(plan: LayoutPlan, type: string, bytes: Uint8Array): unknown[] {
	const t = typeOf(plan, type);
	const stride = t.paddedSize ?? t.size ?? 0;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const codec = createRuntimeCodec(plan).get(type);
	return Array.from({ length: bytes.byteLength / stride }, (_, i) => codec.deserialize(view, i * stride));
}

const recordsOf = (plan: PlanId, type: string) => RECORDS.find((r) => r.plan === plan && r.type === type)!.values;

// ── Generation (no .NET needed) ──

describe("csharp exporter: generation", () => {
	test("every fixture plan generates", () => {
		for (const [id, plan] of Object.entries(plans)) {
			const code = exportPlan(plan, "csharp", { namespace: NAMESPACES[id as PlanId] });
			expect(code).toContain(`namespace ${NAMESPACES[id as PlanId]}`);
		}
	});

	test("layout constants come from the plan", () => {
		const code = exportPlan(plans.std430, "csharp", {});
		const go = typeOf(plans.std430, "GameObject") as any;
		expect(code).toContain(`public const int Size = ${go.paddedSize};`);
		// Same payload offset formula as the WGSL exporter and PopCodec.
		expect(code).toContain("public const int PayloadOffset = 16;");
		const std140 = exportPlan(plans.std140, "csharp", {});
		const gains = (typeOf(plans.std140, "Uniforms") as any).fields.find((f: any) => f.name === "gains");
		expect(gains.type.stride).toBe(16);
		// `f32[] == 3` in std140 is a Vector3 whose components sit 16 bytes apart.
		expect(std140).toContain("BP.ReadSingleLittleEndian(src.Slice(16))");
		expect(std140).toContain("BP.ReadSingleLittleEndian(src.Slice(32))");
	});

	const planOf = (def: Record<string, unknown>, settings: Record<string, unknown> = {}) =>
		new SchemaAnalyzer().analyze(fromModule(scope({ ...binary.import(), ...def } as any).export()), {
			mode: "binary",
			layout: "std430",
			...settings,
		} as any).plan;

	test.each([
		[{ Player: { id: "u32", name: "string <= 16" } }, /unsupported field kind "string" at Player\.name/],
		[{ Bag: { items: "u32[] <= 8" } }, /unsupported dynamic array \(maxLength 8\) at Bag\.items/],
		[{ Inner: { a: "u32" }, Outer: { list: "Inner[] <= 4" } }, /unsupported dynamic array .* at Outer\.list/],
		[{ Big: { v: "u128" } }, /unsupported primitive "u128" at Big\.v/],
	])("unsupported shape stops generation with type and field path (%#)", (def, message) => {
		expect(() => exportPlan(planOf(def), "csharp", {})).toThrow(message);
	});

	test("a plan without fixed offsets is rejected", () => {
		const plan = planOf({ A: { x: "u32" } }, { layout: "dynamic" });
		expect(() => exportPlan(plan, "csharp", {})).toThrow(/layout "dynamic" has no fixed offsets/);
	});
});

// ── .NET round trip ──

describe("csharp exporter: .NET codec against PopCodec", () => {
	let built = false;

	beforeAll(async () => {
		if (!dotnet) return;
		mkdirSync(OUT, { recursive: true });
		for (const [id, plan] of Object.entries(plans)) {
			writeFileSync(join(TMP, `${id}.g.cs`), exportPlan(plan, "csharp", { namespace: NAMESPACES[id as PlanId] }));
		}
		const calls = RECORDS.map(({ plan, type, values }) => {
			writeFileSync(join(OUT, `${caseId(plan, type)}.pop.bin`), encode(plans[plan], type, values));
			const T = `${NAMESPACES[plan]}.${pascal(type)}`;
			const C = `${T}Codec`;
			return `\t\tHarness.RoundTrip<${T}>(dir, "${caseId(plan, type)}", ${C}.Stride, ${C}.ReadAt, ${C}.WriteAt);`;
		});
		writeFileSync(join(TMP, "Cases.g.cs"), `public static class Cases\n{\n\tpublic static void Run(string dir)\n\t{\n${calls.join("\n")}\n\t}\n}\n`);
		copyFileSync(join(import.meta.dirname, "Harness.cs"), join(TMP, "Harness.cs"));
		copyFileSync(join(import.meta.dirname, "Checks.cs"), join(TMP, "Checks.cs"));
		const major = (await $`${dotnet} --version`.text()).trim().split(".")[0];
		writeFileSync(
			join(TMP, "harness.csproj"),
			`<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net${major}.0</TargetFramework>
    <LangVersion>10</LangVersion>
    <Nullable>enable</Nullable>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <AssemblyName>harness</AssemblyName>
  </PropertyGroup>
</Project>
`,
		);
	}, LONG_TIMEOUT);

	afterAll(() => {
		rmSync(TMP, { recursive: true, force: true });
	});

	test(
		"generated code builds in a plain .NET project and the harness runs",
		async () => {
			if (!dotnet) {
				console.log("⏭️  no dotnet — run inside `nix develop` for the C# codec check");
				return;
			}
			const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" };
			const build = await $`${dotnet} build -c Release -o bin -nologo -v q`.cwd(TMP).env(env).nothrow().quiet();
			if (build.exitCode !== 0) console.error(build.stdout.toString());
			expect(build.exitCode, "dotnet build").toBe(0);
			const run = await $`${dotnet} bin/harness.dll ${OUT}`.cwd(TMP).env(env).nothrow().quiet();
			if (run.exitCode !== 0) console.error(run.stdout.toString(), run.stderr.toString());
			expect(run.exitCode, "harness").toBe(0);
			expect(run.stdout.toString().trim()).toBe("ok");
			built = true;
		},
		LONG_TIMEOUT,
	);

	for (const { plan, type, values } of RECORDS) {
		const id = caseId(plan, type);
		test(`${id}: C# decodes PopCodec bytes to the same values and re-encodes them byte for byte`, () => {
			if (!dotnet) return;
			expect(built, "harness ran").toBe(true);
			const popBytes = encode(plans[plan], type, values);
			const csBytes = new Uint8Array(readFileSync(join(OUT, `${id}.cs.bin`)));
			expect(Array.from(csBytes)).toEqual(Array.from(popBytes));
			const expected = values.map((v) => expectedType(plans[plan], type, v));
			const actual = JSON.parse(readFileSync(join(OUT, `${id}.cs.json`), "utf8"));
			expect(pick(actual, expected)).toEqual(expected);
		});
	}

	test("records built in C# are what PopCodec writes and reads", () => {
		if (!dotnet) return;
		expect(built, "harness ran").toBe(true);
		const particles = new Uint8Array(readFileSync(join(OUT, "cs_particles.bin")));
		expect(Array.from(particles)).toEqual(Array.from(encode(plans.std430, "Particle", recordsOf("std430", "Particle"))));
		expect(decodeAll(plans.std430, "Particle", particles)).toEqual(recordsOf("std430", "Particle"));

		// Union variants `none` and `force`: tag and payload offset must match.
		const objectValues = [{ kind: "none" }, recordsOf("std430", "GameObject")[1]];
		const objects = new Uint8Array(readFileSync(join(OUT, "cs_objects.bin")));
		expect(Array.from(objects)).toEqual(Array.from(encode(plans.std430, "GameObject", objectValues)));
		expect(decodeAll(plans.std430, "GameObject", objects)).toEqual(objectValues);
	});
});

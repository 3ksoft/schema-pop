import { describe, it, expect } from "bun:test";
import { binary, scope, type } from "@schema-pop/schema";
import { fromModule } from "../../core/src/arktype";
import { SchemaAnalyzer } from "../../core/src";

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

	it("tells apart aliases that share one node, by the name a definition uses", () => {
		// ArkType 3 gives structurally equal aliases the same node.
		const Buffer = type("object").as<{ buffer: true }>();
		const Device = type("object").as<{ device: true }>();
		const $ = scope({
			...binary.import(),
			Buffer,
			Device,
			Slot: { device: "Device", buffer: "Buffer", pool: "Buffer[] == 2" },
		});
		const ctx = fromModule($.export() as never);
		expect((ctx.schema.types.Buffer as { type: string }).type).not.toBe("link");
		expect((ctx.schema.types.Device as { type: string }).type).not.toBe("link");
		const fields = (ctx.schema.types.Slot as {
			fields: Record<string, { target?: string; item?: { target?: string } }>;
		}).fields;
		expect(fields.device!.target).toBe("Device");
		expect(fields.buffer!.target).toBe("Buffer");
		expect(fields.pool!.item!.target).toBe("Buffer");
	});

	it("links an exported Type without a definition of its own to the alias that declares it", () => {
		// sandblaster's surgical module: a buffer's type under a synthetic key,
		// next to the scope alias it was resolved from (same node in ArkType 3).
		const $ = scope({
			...binary.import(),
			TargetTri: { c: "u32", a: "u32", b: "u32" },
			Holder: { tri: "TargetTri" },
		});
		const exported = $.export();
		const module = {
			_buffer_1: $.type("TargetTri"),
			TargetTri: exported.TargetTri,
			Holder: exported.Holder,
		};
		const ctx = fromModule(module as never);
		expect(ctx.errors).toEqual([]);
		expect(ctx.schema.types._buffer_1).toMatchObject({ type: "link", target: "TargetTri" });
		expect(fieldsOf(ctx.schema.types.TargetTri)).toEqual(["c", "a", "b"]);
		const tri = (ctx.schema.types.Holder as { fields: Record<string, { target?: string }> })
			.fields.tri!;
		expect(tri.target).toBe("TargetTri");
	});

	it("names a struct by its definition and tags variants that are its aliases by kind", () => {
		const $ = scope({
			...binary.import(),
			UsbConfig: { kind: "'usbConfig'", port: "u8", enabled: "boolean" },
			WifiConfig: { kind: "'wifiConfig'", ssid: "string<=8", channel: "u8" },
			SetUsb: "UsbConfig",
			SetWifi: "WifiConfig",
			SetCommand: "SetUsb | SetWifi",
		});
		const ctx = fromModule($.export() as never);
		expect(ctx.errors).toEqual([]);
		expect((ctx.schema.types.UsbConfig as { type: string }).type).toBe("object");
		expect(ctx.schema.types.SetUsb).toMatchObject({ type: "link", target: "UsbConfig" });
		expect(fieldsOf(ctx.schema.types.WifiConfig)).toEqual(["kind", "ssid", "channel"]);

		const { plan } = new SchemaAnalyzer().analyze(ctx.schema, {
			version: "1.0",
			mode: "binary",
		});
		const union = plan.types.find((t) => t.name === "SetCommand") as {
			variants: { name: string; discriminantValue?: string }[];
		};
		expect(union.variants.map((v) => [v.name, v.discriminantValue])).toEqual([
			["UsbConfig", "usbConfig"],
			["WifiConfig", "wifiConfig"],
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

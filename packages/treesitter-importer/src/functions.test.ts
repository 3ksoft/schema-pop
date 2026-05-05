import { describe, expect, test } from "bun:test";
import { parseSource } from "./parser";
import { walkRustFile } from "./walk-rust";
import { walkCFile } from "./walk-c";
import { walkCppFile } from "./walk-cpp";

async function rustIR(src: string) {
	const t = await parseSource("rust", src);
	return walkRustFile(t, "<test>");
}
async function cIR(src: string) {
	const t = await parseSource("c", src);
	return walkCFile(t, "<test>");
}
async function cppIR(src: string) {
	const t = await parseSource("cpp", src);
	return walkCppFile(t, "<test>");
}

describe("function extraction — Rust", () => {
	test("free fn with primitive args + return", async () => {
		const r = await rustIR(`
            pub fn add(a: u32, b: u32) -> u32 { a + b }
        `);
		const fn = r.items["add"]!;
		expect(fn.type).toBe("function");
		if (fn.type !== "function") throw new Error();
		expect(fn.args.map((a: any) => a.name)).toEqual(["a", "b"]);
		expect(fn.args.map((a: any) => a.type.binaryType)).toEqual(["u32", "u32"]);
		expect((fn.returns as any).binaryType).toBe("u32");
		expect(fn.abi).toBeUndefined();
	});

	test('extern "C" function picks up abi', async () => {
		const r = await rustIR(`pub extern "C" fn cb(x: i32) {}`);
		const fn = r.items["cb"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.abi).toBe("C");
		expect(fn.returns).toMatchObject({ type: "unit" });
	});

	test("foreign mod block applies abi to all signatures", async () => {
		const r = await rustIR(`
            extern "C" {
                pub fn libc_sleep(secs: u32) -> i32;
                pub fn libc_exit(code: i32);
            }
        `);
		const sleepFn = r.items["libc_sleep"]!;
		expect(sleepFn.type).toBe("function");
		expect((sleepFn as any).abi).toBe("C");

		const exitFn = r.items["libc_exit"]!;
		expect(exitFn.type).toBe("function");
		expect((exitFn as any).abi).toBe("C");
	});

	test("generic fn → skipped", async () => {
		const r = await rustIR(`pub fn id<T>(x: T) -> T { x }`);
		expect(Object.keys(r.items)).not.toContain("id");
		expect(r.skipped[0]?.reason).toContain("generic");
	});

	test("doc-comment hoisted onto fn", async () => {
		const r = await rustIR(`
            /// Compute checksum.
            pub fn checksum(data: u32) -> u32 { 0 }
        `);
		const fn = r.items["checksum"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.description).toContain("Compute checksum");
	});
});

describe("function extraction — C", () => {
	test("prototype with primitives + void return", async () => {
		const r = await cIR(`void device_reset(uint32_t id);`);
		const fn = r.items["device_reset"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.args[0]).toMatchObject({
			name: "id",
			type: { type: "number", binaryType: "u32" },
		});
		expect(fn.returns).toMatchObject({ type: "unit" });
	});

	test("zero args (void) — empty args array", async () => {
		const r = await cIR(`uint32_t get_tick(void);`);
		const fn = r.items["get_tick"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.args).toEqual([]);
		expect((fn.returns as any).binaryType).toBe("u32");
	});

	test("multiple args + reference return", async () => {
		const r = await cIR(`
            typedef struct { uint8_t x; } Battery;
            Battery* battery_get(uint32_t id, uint8_t flags);
        `);
		const fn = r.items["battery_get"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.args).toHaveLength(2);
		expect(fn.args[0]?.name).toBe("id");
		expect(fn.args[1]?.name).toBe("flags");
	});

	test("doc-comment hoisted (Doxygen /** ... */)", async () => {
		const r = await cIR(`
            /** Compute CRC. */
            uint32_t crc32(const uint8_t* data, uint32_t len);
        `);
		const fn = r.items["crc32"]!;
		if (fn.type !== "function") throw new Error();
		expect(fn.description).toContain("Compute CRC");
	});
});

describe("function extraction — C++", () => {
	test("free function in namespace", async () => {
		const r = await cppIR(`
            namespace okon {
                uint32_t do_thing(uint8_t x);
            }
        `);
		const fn = r.items["okon::do_thing"]!;
		if (fn.type !== "function") throw new Error();
		expect((fn.returns as any).binaryType).toBe("u32");
	});

	test("template function → silently skipped", async () => {
		const r = await cppIR(`
            template <typename T>
            T identity(T x) { return x; }
            uint32_t plain(uint8_t x);
        `);
		expect(Object.keys(r.items)).toEqual(["plain"]);
	});
});

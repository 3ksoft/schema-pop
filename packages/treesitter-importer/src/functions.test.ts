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
	test("free fn with primitive args + return -> skipped", async () => {
		const r = await rustIR(`
            pub fn add(a: u32, b: u32) -> u32 { a + b }
        `);
		expect(r.skipped.some((s) => s.name === "add")).toBe(true);
	});

	test('extern "C" function -> skipped', async () => {
		const r = await rustIR(`pub extern "C" fn cb(x: i32) {}`);
		expect(r.skipped.some((s) => s.name === "cb")).toBe(true);
	});

	test("foreign mod block applies abi to all signatures -> skipped", async () => {
		const r = await rustIR(`
            extern "C" {
                pub fn libc_sleep(secs: u32) -> i32;
                pub fn libc_exit(code: i32);
            }
        `);
		expect(r.skipped.some((s) => s.name === "libc_sleep")).toBe(true);
		expect(r.skipped.some((s) => s.name === "libc_exit")).toBe(true);
	});

	test("generic fn → skipped", async () => {
		const r = await rustIR(`pub fn id<T>(x: T) -> T { x }`);
		expect(r.skipped.some((s) => s.name === "id")).toBe(true);
	});
});

describe("function extraction — C", () => {
	test("prototype with primitives + void return -> skipped", async () => {
		const r = await cIR(`void device_reset(uint32_t id);`);
		expect(r.skipped.some((s) => s.name === "device_reset")).toBe(true);
	});

	test("zero args (void) -> skipped", async () => {
		const r = await cIR(`uint32_t get_tick(void);`);
		expect(r.skipped.some((s) => s.name === "get_tick")).toBe(true);
	});

	test("multiple args + reference return -> skipped", async () => {
		const r = await cIR(`
            typedef struct { uint8_t x; } Battery;
            Battery* battery_get(uint32_t id, uint8_t flags);
        `);
		expect(r.skipped.some((s) => s.name === "battery_get")).toBe(true);
	});
});

describe("function extraction — C++", () => {
	test("free function in namespace -> skipped", async () => {
		const r = await cppIR(`
            namespace okon {
                uint32_t do_thing(uint8_t x);
            }
        `);
		expect(r.skipped.some((s) => s.name === "do_thing")).toBe(true);
	});

	test("template function → skipped", async () => {
		const r = await cppIR(`
            template <typename T>
            T identity(T x) { return x; }
            uint32_t plain(uint8_t x);
        `);
		expect(r.skipped.some((s) => s.name === "plain")).toBe(true);
	});
});

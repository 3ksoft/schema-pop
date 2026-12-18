import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { binary, scope } from "@schema-pop/schema";
import { fromModule } from "@schema-pop/core";

test("a linked consumer cannot silently lose u32 metadata with a second ArkType", async () => {
	const dir = mkdtempSync(join(tmpdir(), "schema-pop-arktype-"));
	try {
		const entry = import.meta.resolve("arktype");
		const out = dirname(Bun.fileURLToPath(entry));
		const copy = join(dir, "node_modules", "arktype");
		cpSync(dirname(out), copy, { recursive: true });
		const other: typeof import("arktype") = await import(join(copy, "out/index.js"));
		const def = { ...binary.import(), Header: { length: "u32" } } as const;
		expect(() => fromModule(other.scope(def).export())).toThrow("another copy of ArkType");
		expect(fromModule(scope(def).export()).schema.types.Header).toMatchObject({
			fields: { length: { binaryType: "u32" } },
		});
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

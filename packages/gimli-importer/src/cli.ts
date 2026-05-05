#!/usr/bin/env bun
import { parseArgs } from "node:util";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { extractMetadata } from "./index";

const HELP = `schema-pop-import-dwarf — extract schema from an ELF binary with DWARF debug info

Usage:
  schema-pop-import-dwarf <input.elf> -o <output.json> [options]

Options:
  -o, --output <path>   Output JSON file (required)
  -h, --help            Show this help
`;

async function main() {
	const { values, positionals } = parseArgs({
		args: process.argv.slice(2),
		options: {
			output: { type: "string", short: "o" },
			help: { type: "boolean", short: "h" },
		},
		strict: false,
		allowPositionals: true,
	});

	if (values.help || positionals.length === 0) {
		process.stdout.write(HELP);
		process.exit(values.help ? 0 : 1);
	}

	const input = positionals[0]!;
	const output = values.output as string | undefined;
	if (!output) {
		console.error("error: --output is required");
		process.exit(2);
	}

	const absInput = path.resolve(input);
	const absOutput = path.resolve(output);
	
	try {
		const elfBuffer = await fs.readFile(absInput);
		console.log(`Analyzing ${absInput}...`);
		
		const metadata = await extractMetadata(new Uint8Array(elfBuffer));

		await fs.mkdir(path.dirname(absOutput), { recursive: true });
		await fs.writeFile(absOutput, JSON.stringify(metadata, null, 2));
		console.log(
			`✅ Result saved to: ${path.relative(process.cwd(), absOutput)}`,
		);
	} catch (e) {
		console.error("Error during DWARF extraction:", e);
		process.exit(1);
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});

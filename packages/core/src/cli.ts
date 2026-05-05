#!/usr/bin/env bun
/// <reference types="node" />

import cac from "cac";
import * as path from "node:path";
import * as Bun from "bun";
import { buildConfig, type ExporterPlugin, SchemaAnalyzer } from "./index";
import type { PopSchema } from "./schema/fields";

const EMIT_PACKAGE_BY_TYPE: Record<string, "core" | "extra"> = {
	rust: "core",
	c: "core",
	cpp: "core",
	ts: "core",
	zig: "core",
	go: "core",
	random: "core",
	md: "core",
	"ts-codec": "core",
	html: "extra",
	wgsl: "extra",
	glsl: "extra",
	svg: "extra",
	openapi: "extra",
	mermaid: "extra",
	"nuxt-ui": "extra",
	nuxtUi: "extra",
	brainfuck: "extra",
	bf: "extra",
	jsonSchema: "extra",
	"json-schema": "extra",
};

const EMIT_FACTORY_BY_TYPE: Record<string, string> = {
	"nuxt-ui": "nuxtUi",
	bf: "brainfuck",
	"json-schema": "jsonSchema",
};

const Targets = [
	"rust",
	"c",
	"cpp",
	"go",
	"ts",
	"zig",
	"md",
	"html",
	"wgsl",
	"glsl",
	"svg",
	"openapi",
	"nuxt-ui",
	"mermaid",
] as const;

type Targets = (typeof Targets)[number];

async function resolveModule(moduleName: string): Promise<any> {
	const resolvePaths = [process.cwd(), require("os").homedir()];
	let resolvedPath: string | null = null;

	for (const p of resolvePaths) {
		try {
			resolvedPath = import.meta.resolve(
				moduleName,
				path.join(p, "node_modules"),
			);
			if (resolvedPath) break;
		} catch (e) {
			if (e instanceof Error) console.error(e);
		}
	}

	try {
		return await import(resolvedPath ?? moduleName);
	} catch (e) {
		console.error(
			`schema-pop: failed to load ${moduleName}. Run: bun add -d ${moduleName}`,
		);
		if (e instanceof Error) console.error(e);
		process.exit(2);
	}
}

async function loadExporter(
	type: string,
): Promise<{ name: string; instance: ExporterPlugin<any> } | null> {
	const pkg = EMIT_PACKAGE_BY_TYPE[type];
	if (!pkg) return null;

	const factoryName = EMIT_FACTORY_BY_TYPE[type] ?? type;
	const moduleName =
		pkg === "core"
			? "@schema-pop/core-exporters"
			: "@schema-pop/extra-exporters";

	const mod = await resolveModule(moduleName);
	const factory = mod[factoryName];

	if (typeof factory !== "function") {
		console.error(`Exporter "${factoryName}" not found in ${moduleName}`);
		process.exit(2);
	}

	return { name: type, instance: factory({}) };
}

async function loadImporter() {
	const mod = await resolveModule(`@schema-pop/treesitter-importer`);
	return mod.parseSource;
}

async function build(input: string, output: string, type: Targets) {
	const sources = new Map<string, string>();
	const results = new Map<string, string>();

	if (input.endsWith(".config.ts")) {
		await buildConfig(input);
	} else if (/[*?[\]{}]/.test(input)) {
		const glob = new Bun.Glob(input);
		for await (const file of glob.scan(".")) {
			sources.set(file, await Bun.file(file).text());
		}
	} else {
		const file = Bun.file(input);
		if (await file.exists()) {
			sources.set(path.basename(input), await file.text());
		} else {
			console.error(`File not found: ${input}`);
			return;
		}
	}

	const parseSource = await loadImporter();
	const exporterData = await loadExporter(type);

	if (!exporterData) {
		console.error(`Unknown target: ${type}`);
		process.exit(2);
	}
	const getSchema = async (name: string, source: string) => {
		if (name.endsWith(".pop.json")) return JSON.parse(source) as PopSchema;
		return await parseSource(type, source);
	};

	for (const [name, source] of sources) {
		try {
			const schema = await getSchema(name, source);
			const analyzer = new SchemaAnalyzer(schema);
			const plan = analyzer.analyze("1.0.0");
			const generated = await exporterData.instance.generate(plan);

			const content =
				typeof generated === "string"
					? generated
					: JSON.stringify(generated, null, 2);
			results.set(name, content);
		} catch (err) {
			console.error(`Error processing ${name}:`, err);
		}
	}

	for (const [name, content] of results) {
		const outName = name.replace(/\.pop\.(ts|json|tsx)$/, "") + `.${type}`; // prosta zmiana rozszerzenia
		const outPath =
			output === "stdout"
				? null
				: output.endsWith("/")
					? path.join(output, outName)
					: output;

		if (!outPath) {
			console.log(`--- Result for ${name} ---`);
			console.log(content);
		} else {
			await Bun.write(outPath, content);
			console.log(`Generated: ${outPath}`);
		}
	}
}

const cli = cac("schema-pop");

cli
	.command("[build]", "Build schemas")
	.option("-i, --input <path>", "Input file or glob")
	.option("-o, --output <path>", "Output path", { default: "stdout" })
	.option("-t, --type <name>", "Target language", { default: "ts" })
	.action(async (options) => {
		if (!options.input) {
			cli.outputHelp();
			return;
		}
		await build(options.input, options.output, options.type);
	});

cli.help();
cli.parse();

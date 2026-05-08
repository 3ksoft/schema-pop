#!/usr/bin/env node
import { glob, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import * as path from "node:path";
import { type } from "arktype";
import cac from "cac";
import {
	buildConfig,
	type ExporterPlugin,
	SchemaAnalyzer,
} from "../../core/src/index";
import { PopSchema, CliParserSchema } from "@schema-pop/schema";

const cli = cac("schema-pop");

cli
	.command("[...args]", "Build & Convert Schemas")
	.option("-o, --output <path>", "Output path")
	.option("-t, --type <name>", "Target language")
	.action(async (args, options) => {
		const config = CliParserSchema({
			input: args,
			output: options.output ?? "",
			type: options.type ?? "ts",
		});
		if (config instanceof type.errors) {
			console.error("Could not parse arguments");
			for (const e of config) console.error(e.message);
			return;
		}
		console.log(`🛠️ Processing ${config.inputs.length} files`);
		const schemas = await getAllSchemas(config.inputs);
		const combinedSchema = combineSchemas(schemas);
	});
cli.parse();

async function getAllSchemas(inputs: InputFile[]): Promise<PopSchema[]> {
	const schemas: PopSchema[] = [];
	for (const input of inputs) {
		const importer = loadImporter();
	}
	return schemas;
}

async function resolveModule(moduleName: string): Promise<any> {
	const resolvePaths = [process.cwd(), homedir()];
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
			`schema-pop: failed to load ${moduleName}. Run: npm install -D ${moduleName}`,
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
		pkg === "core" ? "@schema-pop/exporter" : "@schema-pop/exporter";

	const mod = await resolveModule(moduleName);
	const factory = mod[factoryName];

	if (typeof factory !== "function") {
		console.error(`Exporter "${factoryName}" not found in ${moduleName}`);
		process.exit(2);
	}

	return { name: type, instance: factory({}) };
}

async function loadImporter() {
	const mod = await resolveModule(`@schema-pop/importer`);
	if (mod.fromFileName) return mod.fromFileName;
	// old API: parseSource(lang, source) — detect lang from extension ourselves
	const parseSource = mod.parseSource;
	return async (filename: string, source: string) => {
		const ext = path.extname(filename).toLowerCase();
		const lang = EXT_TO_LANG[ext];
		if (!lang) throw new Error(`Cannot infer language from: ${filename}`);
		return parseSource(lang, source);
	};
}

async function build(input: string, output: string, type: Targets) {
	const sources = new Map<string, string>();
	const results = new Map<string, string>();

	if (/[*?[\]{}]/.test(input)) {
		for await (const file of glob(input, { cwd: "." })) {
			sources.set(file, await readFile(file, "utf-8"));
		}
	} else {
		try {
			sources.set(path.basename(input), await readFile(input, "utf-8"));
		} catch {
			console.error(`File not found: ${input}`);
			return;
		}
	}

	const fromFileName = await loadImporter();
	const exporterData = await loadExporter(type);

	if (!exporterData) {
		console.error(`Unknown target: ${type}`);
		process.exit(2);
	}
	const getSchema = async (name: string, source: string) => {
		if (name.endsWith(".pop.json")) return JSON.parse(source) as PopSchema;

		if (name.endsWith(".config.ts")) {
			return await buildConfig(input);
		}
		return await fromFileName(name, source);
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
			await mkdir(path.dirname(outPath), { recursive: true });
			await writeFile(outPath, content, "utf-8");
			console.log(`Generated: ${outPath}`);
		}
	}
}

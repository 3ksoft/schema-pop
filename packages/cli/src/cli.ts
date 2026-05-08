#!/usr/bin/env node
import { glob, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import * as path from "node:path";
import { type } from "arktype";
import cac from "cac";
import { SchemaAnalyzer } from "@schema-pop/core";
import {
	CliParserSchema,
	type ExporterPlugin,
	type PopSchema,
} from "@schema-pop/schema";
import { IMPORTER_REGISTRY, EXPORTER_REGISTRY } from "@schema-pop/schema";

const cli = cac("schema-pop");

const EXT_TO_LANG: Record<string, string> = Object.fromEntries(
	Object.entries(IMPORTER_REGISTRY).map(([ext, lang]) => [ext, lang]),
);

const EMIT_FACTORY_BY_TYPE: Record<string, string> = Object.fromEntries(
	Object.entries(EXPORTER_REGISTRY).map(([type, factory]) => [type, factory]),
);

const EMIT_PACKAGE_BY_TYPE: Record<string, string> = {
	core: "core",
	extra: "@schema-pop/exporter-extra",
};

cli
	.command("[.args...]", "Build & Convert Schemas")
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
		const exporterData = await loadExporter(config.target.type);
		if (!exporterData) {
			console.error(`Unknown target: ${config.target.type}`);
			process.exit(2);
		}

		for (const schema of schemas) {
			try {
				const analyzer = new SchemaAnalyzer(schema);
				const plan = analyzer.analyze("1.0.0");
				const generated = await exporterData.instance.generate(plan);

				const content =
					typeof generated === "string"
						? generated
						: JSON.stringify(generated, null, 2);

				for (const input of config.inputs) {
					if (
						input.path ===
							config.inputs.find((i) => i.path === schema.name)?.path ||
						schema.name.endsWith(".pop.json") ||
						schema.name.endsWith(".pop.config.ts")
					) {
						const outName =
							input.path.replace(/\.pop\.(ts|json|tsx)$/, "") +
							`.${config.target.type}`;
						const outPath =
							config.target.path === "stdout"
								? null
								: config.target.path.endsWith("/")
									? path.join(config.target.path, outName)
									: config.target.path;

						if (!outPath) {
							console.log(`--- Result for ${input.path} ---`);
							console.log(content);
						} else {
							await mkdir(path.dirname(outPath), { recursive: true });
							await writeFile(outPath, content, "utf-8");
							console.log(`Generated: ${outPath}`);
						}
					}
				}
			} catch (err) {
				console.error(`Error processing ${schema.name}:`, err);
			}
		}
	});

cli.parse();

async function getAllSchemas(inputs: { path: string }[]): Promise<PopSchema[]> {
	const schemas: PopSchema[] = [];
	for (const input of inputs) {
		const importer = loadImporter();
		try {
			const source = await readFile(input.path, "utf-8");
			const schema = await importer(input.path, source);
			if (schema) schemas.push(schema);
		} catch (e) {
			console.error(`Failed to load ${input.path}:`, e);
		}
	}
	return schemas;
}

async function combineSchemas(schemas: PopSchema[]): Promise<PopSchema> {
	if (schemas.length === 0) return { types: {} };
	if (schemas.length === 1) return schemas[0];

	const combined: PopSchema = {
		types: {},
	};
	for (const schema of schemas) {
		for (const [name, def] of Object.entries(schema.types)) {
			combined.types[name] = def;
		}
	}
	return combined;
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

function loadImporter(): (
	path: string,
	content: string,
) => PopSchema | undefined {
	const importerName = Object.keys(IMPORTER_REGISTRY).find(
		(ext) => (IMPORTER_REGISTRY as Record<string, string>)[ext],
	);
	if (!importerName) throw new Error("No importer found");

	const name =
		Object.entries(IMPORTER_REGISTRY).find(([_, lang]) =>
			lang === importerName ? true : false,
		)?.[0] ?? ".ts";

	return async function (
		path: string,
		content: string,
	): Promise<PopSchema | undefined> {
		const factory = EXT_TO_LANG[path.match(/\.(\w+)$/)?.[0] ?? ".ts"];
		if (!factory) return undefined;

		const importer = await resolveModule(`@schema-pop/importer-${factory}`);
		const plugin = importer[factory];
		if (!plugin) return undefined;

		const schema = plugin({
			name: path.match(/\.pop\.(ts|json|tsx)$/)?.[0]
				? path.replace(/\.pop\.(ts|json|tsx)$/, "")
				: path,
			contents: content,
			config: null,
		});
		if (schema) return schema;

		return schema?.types ? schema : undefined;
	};
}

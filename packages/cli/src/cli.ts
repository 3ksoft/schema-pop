#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import * as path from "node:path";
import { execSync } from "node:child_process";
import { type } from "arktype";
import cac from "cac";

import { fromModule, SchemaAnalyzer } from "@schema-pop/core";
import { CliParserSchema, PopSchema } from "@schema-pop/schema";

const cli = cac("schema-pop");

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
			console.error("❌ Could not parse arguments");
			for (const e of config) console.error(e.message);
			process.exit(1);
		}

		console.log(`🛠️  Processing ${config.inputs.length} files...`);

		for (const input of config.inputs) {
			try {
				const filePath = path.resolve(input.path);
				const ext = path.extname(filePath).slice(1);
				let schema: any = undefined;

				// --- KROK OPCJONALNY: BEZPOŚREDNIE ŁADOWANIE (SKIP IMPORTER) ---

				// A. Obsługa JSON (jeśli to już jest gotowy PopSchema)
				if (ext === "json") {
					try {
						const raw = await readFile(filePath, "utf-8");
						const data = JSON.parse(raw);
						// Sprawdzamy czy to pasuje do naszego schematu
						const validated = PopSchema(data);
						if (!(validated instanceof type.errors)) {
							schema = validated;
							console.log(`✨ ${input.path}: Loaded directly as JSON schema`);
						}
					} catch { /* nie jest poprawnym JSONem lub schematem - spróbujemy importerem */ }
				}


				// B. Obsługa TS/JS (jeśli plik eksportuje schemat ArkType)
				if (!schema && ["ts", "js", "tsx", "jsx"].includes(ext)) {
					try {
						// Bun potrafi importować .ts bezpośrednio
						const mod = await import(filePath);
						schema = fromModule(mod);
						if (schema) {
							console.log(`✨ ${input.path}: Extracted schema from module`);
						}
						
					} catch {  }
				}

				// 2. KROK STANDARDOWY: IMPORTER (jeśli skróty nie zadziałały)
				if (!schema) {
					const importerPkg = await smartResolve("@schema-pop/importer", filePath);
					const source = await readFile(filePath, "utf-8");
					const importerFunc = importerPkg[ext] || importerPkg.default;
					
					if (typeof importerFunc === "function") {
						schema = await importerFunc({
							name: filePath.replace(/\.pop\.(ts|json|tsx)$/, ""),
							contents: source,
							config: null,
						});
					}
				}

				if (!schema || !schema.types) {
					console.warn(`⚠️ Skipped ${input.path}: No valid schema types found`);
					continue;
				}

				// 3. ANALIZA I EKSPORT (API bez zmian)
				const analyzer = new SchemaAnalyzer(schema);
				const plan = analyzer.analyze("1.0.0");

				const exporterPkg = await smartResolve("@schema-pop/exporter", filePath);
			
				const targetType = config.target.type;
				const generated = exporterPkg.exportPlan(plan, targetType, {});

				// 4. ZAPIS
				const content = typeof generated === "string" 
					? generated 
					: JSON.stringify(generated, null, 2);

				const outName = filePath.replace(/\.pop\.(ts|json|tsx)$/, "") + `.${targetType}`;
				const outPath = config.target.path === "stdout"
					? null
					: config.target.path.endsWith("/")
						? path.join(config.target.path, outName)
						: config.target.path;

				if (!outPath) {
					console.log(`\n--- Result for ${input.path} ---`);
					console.log(content);
				} else {
					await mkdir(path.dirname(outPath), { recursive: true });
					await writeFile(outPath, content, "utf-8");
					console.log(`✅ Generated: ${outPath}`);
				}
			} catch (err) {
				console.error(`❌ Error processing ${input.path}:`, err);
			}
		}
	});

cli.parse();


// ==========================================
// FUNKCJE POMOCNICZE
// ==========================================

async function smartResolve(moduleName: string, contextPath: string): Promise<any> {
	const searchPaths = [
		path.dirname(contextPath),
		process.cwd(),
	];
	console.info(`🛠️  Loading ${moduleName}...`)
	console.info(`👀 Checking local installation`)

	for (const baseDir of searchPaths) {
		try {
			const baseUrl = `file://${path.join(baseDir, "index.js")}`;
			const resolved = import.meta.resolve(moduleName, baseUrl);
			if (resolved) {
				console.info(`✅ Using ${moduleName} at ${baseDir}`)
				return await import(resolved);
			}
		} catch {}
	}
	console.info(`👁️ Checking global paths`)

	const globalBases = [
		path.join(homedir(), ".bun", "install", "global", "node_modules"),
		getNpmGlobalRoot(),
		"/home/kr/Documents/schema-pop/packages/importer/dist",
		"/home/kr/Documents/schema-pop/packages/exporter/dist"
	];

	
	for (const base of globalBases) {
		if (!base) continue;
		
		const fullPath = path.join(base, moduleName);
		try {
			console.info(`✅ Using ${moduleName} at ${base}`)
			return await import(fullPath);
		} catch {
			console.info(`Checking ${path}`)
		}
	}

	throw new Error(
		`Module "${moduleName}" not found. ` +
		`Please install it locally in your project or globally via 'bun install -g ${moduleName}'.`
	);
}

/**
 * Pobiera ścieżkę do globalnych modułów NPM.
 */
function getNpmGlobalRoot(): string | null {
	try {
		return execSync("npm root -g", { stdio: "pipe", encoding: "utf-8" }).trim();
	} catch {
		return null;
	}
}
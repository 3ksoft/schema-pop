import { fromFileName } from "@schema-pop/treesitter-importer";
import { SchemaAnalyzer } from "schema-pop";
import * as coreExporters from "@schema-pop/core-exporters";
import * as extraExporters from "@schema-pop/extra-exporters";

const EMIT_PACKAGE_BY_TYPE: Record<string, "core" | "extra"> = {
	rust: "core",
	c: "core",
	cpp: "core",
	ts: "core",
	zig: "core",
	go: "core",
	random: "core",
	md: "core",
	tsCodec: "core",
	html: "extra",
	wgsl: "extra",
	glsl: "extra",
	svg: "extra",
	openapi: "extra",
	mermaid: "extra",
	nuxtUi: "extra",
	brainfuck: "extra",
	jsonSchema: "extra",
};

const wasmHook = async (name: string) => {
	const url = `${import.meta.env.BASE_URL}wasm/${name}`;
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Failed to fetch ${url}`);
	return res.arrayBuffer();
};

export interface AnalyzeResult {
	schema: Awaited<ReturnType<typeof fromFileName>>;
	plan: ReturnType<SchemaAnalyzer["analyze"]> | null;
	typesCount: number;
	errors: string[];
	warnings: string[];
	error?: string;
}

export async function analyze(
	fileName: string,
	text: string,
): Promise<AnalyzeResult> {
	const schema = await fromFileName(fileName, text, { treeSitterWasmHook: wasmHook });
	const typesCount = Object.keys(schema.items).length;
	const analyzer = new SchemaAnalyzer(schema.items, { mode: "rich" });
	try {
		const plan = analyzer.analyze("1.0.0");
		return { schema, plan, typesCount, errors: [], warnings: analyzer.getWarnings() };
	} catch (err) {
		return {
			schema,
			plan: null,
			typesCount,
			errors: analyzer.getErrors(),
			warnings: analyzer.getWarnings(),
			error: String(err),
		};
	}
}

export async function convert(
	fileName: string,
	text: string,
	targetFormat: string,
): Promise<string> {
	// 1. Importer
	const schema = await fromFileName(fileName, text, { treeSitterWasmHook: wasmHook });

	// 2. Analyzer
	const analyzer = new SchemaAnalyzer(schema.items, { mode: "rich" });
	const plan = analyzer.analyze("1.0.0");

	// 3. Exporter
	const pkg = EMIT_PACKAGE_BY_TYPE[targetFormat];
	if (!pkg) {
		throw new Error(`Unknown target format: ${targetFormat}`);
	}

	const mod = pkg === "core" ? coreExporters : extraExporters;
	const factory = (mod as any)[targetFormat];

	if (typeof factory !== "function") {
		throw new Error(
			`Exporter factory "${targetFormat}" not found in ${pkg}-exporters`,
		);
	}

	const exporterData = { name: targetFormat, instance: factory({}) };
	const generated = await exporterData.instance.generate(plan);

	return typeof generated === "string"
		? generated
		: JSON.stringify(generated, null, 2);
}

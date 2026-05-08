import { type LayoutPlan, type ExporterPlugin } from "@schema-pop/schema";

import { c, type CConfig } from "./exporters/c";
import { cpp, type CppConfig } from "./exporters/cpp";
import { go, type GoConfig } from "./exporters/go";
import { md, type MdConfig } from "./exporters/md";
import { random, type RandomConfig } from "./exporters/random";
import { rust, type RustConfig } from "./exporters/rust";
import { ts, type TsConfig } from "./exporters/ts";
import { tsCodec, type TsCodecConfig } from "./exporters/tsCodec";
import { zig, type ZigConfig } from "./exporters/zig";
import { brainfuck, type BrainfuckConfig } from "./exporters/bf";
import { glsl, type GlslConfig } from "./exporters/glsl";
import { html, type HtmlConfig } from "./exporters/html";
import { jsonSchema, type JsonSchemaConfig } from "./exporters/jsonSchema";
import { mermaid, type MermaidConfig } from "./exporters/mermaid";
import { nuxtUi, type NuxtUiConfig } from "./exporters/vueNuxtUi";
import { openapi, type OpenApiConfig } from "./exporters/openapi";
import { svg, type SvgConfig } from "./exporters/svg";
import { wgsl, type WgslConfig } from "./exporters/wgsl";
import { zigMatcher, type ZigMatcherConfig } from "./exporters/zigMatcher";

export type ExporterTarget =
	| "c"
	| "cpp"
	| "go"
	| "md"
	| "random"
	| "rust"
	| "ts"
	| "ts-codec"
	| "zig"
	| "zig-matcher"
	| "bf"
	| "brainfuck"
	| "glsl"
	| "html"
	| "json-schema"
	| "mermaid"
	| "nuxt-ui"
	| "openapi"
	| "svg"
	| "wgsl";

export type ExporterConfigMap = {
	c: CConfig;
	cpp: CppConfig;
	go: GoConfig;
	md: MdConfig;
	random: RandomConfig;
	rust: RustConfig;
	ts: TsConfig;
	"ts-codec": TsCodecConfig;
	zig: ZigConfig;
	"zig-matcher": ZigMatcherConfig;
	bf: BrainfuckConfig;
	brainfuck: BrainfuckConfig;
	glsl: GlslConfig;
	html: HtmlConfig;
	"json-schema": JsonSchemaConfig;
	mermaid: MermaidConfig;
	"nuxt-ui": NuxtUiConfig;
	openapi: OpenApiConfig;
	svg: SvgConfig;
	wgsl: WgslConfig;
};

/**
 * Pobiera instancję pluginu eksportera dla zadanego celu.
 */
export function getExporter<T extends ExporterTarget>(
	target: T,
	config?: ExporterConfigMap[T],
): ExporterPlugin<any> {
	const cfg: any = config || {};
	switch (target) {
		case "c":
			return c(cfg);
		case "cpp":
			return cpp(cfg);
		case "go":
			return go(cfg);
		case "md":
			return md(cfg);
		case "random":
			return random(cfg);
		case "rust":
			return rust(cfg);
		case "ts":
			return ts(cfg);
		case "ts-codec":
			return tsCodec(cfg);
		case "zig":
			return zig(cfg);
		case "zig-matcher":
			return zigMatcher(cfg);
		case "bf":
		case "brainfuck":
			return brainfuck(cfg);
		case "glsl":
			return glsl(cfg);
		case "html":
			return html(cfg);
		case "json-schema":
			return jsonSchema(cfg);
		case "mermaid":
			return mermaid(cfg);
		case "nuxt-ui":
			return nuxtUi(cfg);
		case "openapi":
			return openapi(cfg);
		case "svg":
			return svg(cfg);
		case "wgsl":
			return wgsl(cfg);
		default:
			throw new Error(`Unknown exporter target: ${target}`);
	}
}

export interface ExportOptions<T extends ExporterTarget> {
	target: T;
	config?: ExporterConfigMap[T];
	version?: string;
	endian?: "le" | "be";
	wordSize?: 32 | 64;
	layoutType?: "aligned" | "packed" | "std140" | "std430";
	mode?: "binary" | "rich";
}

export function exportPlan<T extends ExporterTarget>(
	plan: LayoutPlan,
	target: T,
	config?: ExporterConfigMap[T],
): string | Record<string, string> {
	const plugin = getExporter(target, config);
	const generated = plugin.generate(plan);

	if (typeof generated === "string") {
		const header = plugin.getFileHeader?.() ?? "";
		const footer = plugin.getFileFooter?.() ?? "";
		const wrapped = plugin.wrapVersion
			? plugin.wrapVersion(plan.version, generated)
			: generated;
		return header + wrapped + footer;
	}

	return generated;
}

export function exportMigration<T extends ExporterTarget>(
	from: LayoutPlan,
	to: LayoutPlan,
	target: T,
	config?: ExporterConfigMap[T],
): string | Record<string, string> {
	const plugin = getExporter(target, config);
	return plugin.generateMigration?.(from, to) ?? "";
}

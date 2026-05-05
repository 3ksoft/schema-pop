import { Parser, Language, type Tree } from "web-tree-sitter";

export type Lang =
	| "rust"
	| "c"
	| "cpp"
	| "typescript"
	| "php"
	| "java"
	| "python"
	| "go"
	| "c_sharp"
	| "kotlin"
	| "objc"
	| "swift"
	| "dart"
	| "scala"
	| "elixir";

let initialized = false;
const parsers = new Map<Lang, Parser>();

async function defaultWasmPath(lang: Lang): Promise<string> {
	const file = `tree-sitter-${lang}.wasm`;
	// Browser: grammar WASMs are served from /wasm/ (copied there by the Vite plugin).
	if (!import.meta.url.startsWith("file:")) {
		return `/wasm/${file}`;
	}
	// Node / Bun: resolve via filesystem.
	const { existsSync } = await import("node:fs");
	const { dirname, resolve } = await import("node:path");
	const { fileURLToPath } = await import("node:url");
	const here = dirname(fileURLToPath(import.meta.url));
	const candidates = [
		resolve(here, "../wasm", file),
		resolve(here, "../../wasm", file),
	];
	for (const c of candidates) if (existsSync(c)) return c;
	throw new Error(`${file} not found (looked in: ${candidates.join(", ")})`);
}

export async function getParser(
	lang: Lang,
	wasmPath?: string,
): Promise<Parser> {
	const cached = parsers.get(lang);
	if (cached) return cached;
	if (!initialized) {
		// In browser, tree-sitter.wasm is served from /wasm/ (same as grammar files).
		const initOpts = import.meta.url.startsWith("file:")
			? {}
			: { locateFile: (name: string) => `/wasm/${name}` };
		await Parser.init(initOpts);
		initialized = true;
	}
	const language = await Language.load(
		wasmPath ?? (await defaultWasmPath(lang)),
	);
	if (!language) throw new Error(`Failed to load tree-sitter-${lang} language`);
	const p = new Parser();
	p.setLanguage(language);
	parsers.set(lang, p);
	return p;
}

export async function parseSource(lang: Lang, source: string): Promise<Tree> {
	const p = await getParser(lang);
	const tree = p.parse(source);
	if (!tree) throw new Error(`tree-sitter parse returned null (${lang})`);
	return tree;
}

// Back-compat wrappers used by the original Rust importer code.
export const getRustParser = (wasmPath?: string) => getParser("rust", wasmPath);
export const parseRust = (source: string) => parseSource("rust", source);

import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import ui from "@nuxt/ui/vite";
import vue from "@vitejs/plugin-vue";
import path from "path";
import { defineConfig, type Plugin } from "vite";
import vueDevTools from "vite-plugin-vue-devtools";
import { appConfig } from "./src/config/appConfig";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

function copyWasmPlugin(): Plugin {
	return {
		name: "copy-wasm",
		buildStart() {
			const dest = resolve(__dirname, "public/wasm");
			mkdirSync(dest, { recursive: true });

			// Grammar WASMs from treesitter-importer
			const grammarSrc = resolve(__dirname, "../treesitter-importer/wasm");
			for (const f of readdirSync(grammarSrc)) {
				if (f.endsWith(".wasm")) copyFileSync(join(grammarSrc, f), join(dest, f));
			}

			// Core tree-sitter.wasm from web-tree-sitter — search in bun's cache
			const candidates = [
				resolve(__dirname, "../../node_modules/web-tree-sitter/tree-sitter.wasm"),
				...readdirSync(resolve(__dirname, "../../node_modules/.bun"))
					.filter((d) => d.startsWith("web-tree-sitter@"))
					.map((d) =>
						resolve(
							__dirname,
							`../../node_modules/.bun/${d}/node_modules/web-tree-sitter/tree-sitter.wasm`,
						),
					),
			];
			const wtsSrc = candidates.find(existsSync);
			if (!wtsSrc) throw new Error("tree-sitter.wasm not found in node_modules");
			copyFileSync(wtsSrc, join(dest, "tree-sitter.wasm"));
		},
	};
}

// https://vite.dev/config/
export default defineConfig(() => ({
	server: {
		port: 3000,
		open: true,
	},
	build: {
		outDir: path.resolve(__dirname, "../server/web_dist"),
		emptyOutDir: true,
	},
	plugins: [
		copyWasmPlugin(),
		vue(),
		vueDevTools(),
		ui({
			autoImport: {
				imports: ["vue", "vue-router", "pinia", "@vueuse/core"],
				dirs: [
					"src/stores",
					"src/types",
					"src/composables",
					"src/components/graph/composables",
				],
			},
			components: {
				dirs: ["src/views", "src/components", "src/components/graph"],
			},
			ui: appConfig.ui as any,
		}),
	],

	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
}));

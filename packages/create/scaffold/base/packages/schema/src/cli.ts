import * as process from "node:process";
import { buildConfig } from "schema-pop";

console.log("🚀 Building schema...");
buildConfig("pop.config.ts")
	.then(() => {
		console.log("✨ Schema build complete.");
	})
	.catch(() => {
		console.error("❌ Schema build failed:");
		process.exit(1);
	});

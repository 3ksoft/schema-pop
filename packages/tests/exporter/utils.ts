import { binary } from "@schema-pop/schema";
import { SchemaAnalyzer } from "@schema-pop/schema";

void binary;

export function analyze(s: any, version: string, layoutType: any = "aligned") {
	return new SchemaAnalyzer(s, {
		wordSize: 64,
		autoLayout: false,
		layoutType,
		mode: "binary",
	}).analyze(version, "le");
}

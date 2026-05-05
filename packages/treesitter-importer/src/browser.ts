// Browser-compatible entry — only exports what works without Node.js built-ins.
// Node-specific functions (importFile, fileToArktypeScope) live in index.ts.
export { emitArktypeScope } from "./emit";
export type { EmitOptions, ExtraScope } from "./emit";
export { getParser, getRustParser, parseRust, parseSource } from "./parser";
export type { Lang } from "./parser";
export { walkCFile } from "./walk-c";
export { walkCppFile } from "./walk-cpp";
export { walkCSharpFile } from "./walk-csharp";
export { walkDartFile } from "./walk-dart";
export { walkElixirFile } from "./walk-elixir";
export { walkGoFile } from "./walk-go";
export { walkJavaFile } from "./walk-java";
export { walkKotlinFile } from "./walk-kotlin";
export { walkObjcFile } from "./walk-objc";
export { walkPhpFile } from "./walk-php";
export { walkPythonFile } from "./walk-python";
export { walkRustFile } from "./walk-rust";
export { walkScalaFile } from "./walk-scala";
export { walkSwiftFile } from "./walk-swift";
export { walkTsFile } from "./walk-ts";

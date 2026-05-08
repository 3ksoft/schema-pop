import type { ExporterPlugin } from "./api";
export interface PopConfig {
    /**
     * Glob patterns (or single string) for schema files to discover.
     * Default when omitted: `./**\/*.pop.ts`. Resolved relative to the
     * config file's directory.
     */
    schemas?: string | string[];
    /**
     * Output root. Per-target `dest` wins when set; otherwise the
     * builder lands generated files at `<destDir>/<schemaName>.<ext>`.
     */
    destDir?: string;
    /**
     * Default exporters applied to every discovered schema. Each
     * schema's `schemaPop({ extendsTargets: false }, ...)` wrap can
     * replace this list; the default appends.
     */
    targets?: ExporterPlugin<any>[];
    /**
     * Layout / inference defaults. Schemas can override per file via
     * `schemaPop({ ... }, scope({...}))`.
     */
    endian?: "le" | "be";
    wordSize?: "32" | "64";
    autoLayout?: boolean;
    layout?: "aligned" | "zero-padding" | "std140" | "std430" | "dynamic";
    mode?: "binary" | "rich";
}
export declare function defineConfig(config: PopConfig): PopConfig;
//# sourceMappingURL=config.d.ts.map
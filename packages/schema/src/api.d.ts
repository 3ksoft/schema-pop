import type { LayoutPlan } from "./layout";
export declare const exporter: import("arktype").Module<{
    NamingStrategy: "snake_case" | "camelCase" | "PascalCase" | "original";
    CommentStyle: "slash" | "star" | "xml" | "hash" | "none";
    ExportStrategy: "inline" | "standalone" | "barrel";
    BaseConfig: {
        dest?: string;
        fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
        exportStrategy?: "inline" | "standalone" | "barrel";
        prependToFile?: string;
        appendToFile?: string;
        noHeader?: boolean;
        noWrap?: boolean;
    };
}>;
export declare const BuildTarget: import("arktype/internal/variants/object.ts").ObjectType<{
    path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
    type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
}, {
    BuildTarget: {
        path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
        type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
    };
    InputFile: {
        path: string;
        language: string;
    };
    AllowedLanguagesSchema: string;
    Config: {
        inputs: {
            path: string;
            language: string;
        }[];
        target: {
            path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
            type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
        };
    };
    AllowedTypesSchema: "c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig";
    AllowedExtensionsSchema: ".ts" | ".tsx" | ".rs" | ".c" | ".h" | ".cpp" | ".cc" | ".hpp" | ".go" | ".py" | ".java" | ".cs" | ".kt" | ".swift" | ".php" | ".dart" | ".scala" | ".ex" | ".exs" | ".m";
}>, InputFile: import("arktype/internal/variants/object.ts").ObjectType<{
    path: string;
    language: string;
}, {
    BuildTarget: {
        path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
        type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
    };
    InputFile: {
        path: string;
        language: string;
    };
    AllowedLanguagesSchema: string;
    Config: {
        inputs: {
            path: string;
            language: string;
        }[];
        target: {
            path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
            type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
        };
    };
    AllowedTypesSchema: "c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig";
    AllowedExtensionsSchema: ".ts" | ".tsx" | ".rs" | ".c" | ".h" | ".cpp" | ".cc" | ".hpp" | ".go" | ".py" | ".java" | ".cs" | ".kt" | ".swift" | ".php" | ".dart" | ".scala" | ".ex" | ".exs" | ".m";
}>, Config: import("arktype/internal/variants/object.ts").ObjectType<{
    inputs: {
        path: string;
        language: string;
    }[];
    target: {
        path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
        type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
    };
}, {
    BuildTarget: {
        path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
        type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
    };
    InputFile: {
        path: string;
        language: string;
    };
    AllowedLanguagesSchema: string;
    Config: {
        inputs: {
            path: string;
            language: string;
        }[];
        target: {
            path: import("arktype/internal/attributes.ts").Default<string, "stdout">;
            type: import("arktype/internal/attributes.ts").Default<"c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig", "ts">;
        };
    };
    AllowedTypesSchema: "c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig";
    AllowedExtensionsSchema: ".ts" | ".tsx" | ".rs" | ".c" | ".h" | ".cpp" | ".cc" | ".hpp" | ".go" | ".py" | ".java" | ".cs" | ".kt" | ".swift" | ".php" | ".dart" | ".scala" | ".ex" | ".exs" | ".m";
}>;
export type BuildTarget = typeof BuildTarget.infer;
export type InputFile = typeof InputFile.infer;
export type Config = typeof Config.infer;
export declare const CliParserSchema: import("arktype/internal/variants/object.ts").ObjectType<(In: {
    input: string | string[];
    output?: string;
    type?: string;
}) => import("arktype").Out<{
    inputs: {
        path: string;
        language: string;
    }[];
    target: {
        path: string;
        type: "c" | "rust" | "cpp" | "go" | "bf" | "glsl" | "html" | "json:random" | "json:schema" | "md" | "md:mermaid" | "svg" | "ts:codec" | "ts:arktype" | "ts" | "vue:nuxt" | "wgsl" | "zig:matcher" | "zig";
    };
}>, {}>;
export declare const NamingStrategy: import("arktype/internal/variants/string.ts").StringType<"snake_case" | "camelCase" | "PascalCase" | "original", {
    NamingStrategy: "snake_case" | "camelCase" | "PascalCase" | "original";
    CommentStyle: "slash" | "star" | "xml" | "hash" | "none";
    ExportStrategy: "inline" | "standalone" | "barrel";
    BaseConfig: {
        dest?: string;
        fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
        exportStrategy?: "inline" | "standalone" | "barrel";
        prependToFile?: string;
        appendToFile?: string;
        noHeader?: boolean;
        noWrap?: boolean;
    };
}>, CommentStyle: import("arktype/internal/variants/string.ts").StringType<"slash" | "star" | "xml" | "hash" | "none", {
    NamingStrategy: "snake_case" | "camelCase" | "PascalCase" | "original";
    CommentStyle: "slash" | "star" | "xml" | "hash" | "none";
    ExportStrategy: "inline" | "standalone" | "barrel";
    BaseConfig: {
        dest?: string;
        fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
        exportStrategy?: "inline" | "standalone" | "barrel";
        prependToFile?: string;
        appendToFile?: string;
        noHeader?: boolean;
        noWrap?: boolean;
    };
}>, ExportStrategy: import("arktype/internal/variants/string.ts").StringType<"inline" | "standalone" | "barrel", {
    NamingStrategy: "snake_case" | "camelCase" | "PascalCase" | "original";
    CommentStyle: "slash" | "star" | "xml" | "hash" | "none";
    ExportStrategy: "inline" | "standalone" | "barrel";
    BaseConfig: {
        dest?: string;
        fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
        exportStrategy?: "inline" | "standalone" | "barrel";
        prependToFile?: string;
        appendToFile?: string;
        noHeader?: boolean;
        noWrap?: boolean;
    };
}>, BaseConfig: import("arktype/internal/variants/object.ts").ObjectType<{
    dest?: string;
    fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
    typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
    commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
    exportStrategy?: "inline" | "standalone" | "barrel";
    prependToFile?: string;
    appendToFile?: string;
    noHeader?: boolean;
    noWrap?: boolean;
}, {
    NamingStrategy: "snake_case" | "camelCase" | "PascalCase" | "original";
    CommentStyle: "slash" | "star" | "xml" | "hash" | "none";
    ExportStrategy: "inline" | "standalone" | "barrel";
    BaseConfig: {
        dest?: string;
        fieldNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        typeNaming?: "snake_case" | "camelCase" | "PascalCase" | "original";
        commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
        exportStrategy?: "inline" | "standalone" | "barrel";
        prependToFile?: string;
        appendToFile?: string;
        noHeader?: boolean;
        noWrap?: boolean;
    };
}>;
export type NamingStrategy = typeof NamingStrategy.infer;
export type CommentStyle = typeof CommentStyle.infer;
export type ExportStrategy = typeof ExportStrategy.infer;
export type BaseConfig = typeof BaseConfig.infer;
export interface ExporterPlugin<TConfig extends BaseConfig = BaseConfig> {
    name: string;
    config: TConfig;
    /**
     * Default file extension (without leading dot) for output files
     * when the user sets `defineConfig.destDir` instead of explicit
     * `dest` per target. Falls back to `name` when omitted.
     */
    extension?: string;
    generate: (plan: LayoutPlan) => string | Record<string, string>;
    wrapVersion?: (version: string, code: string) => string;
    getFileHeader?: () => string;
    getFileFooter?: () => string;
    generateMigration?: (fromPlan: LayoutPlan, toPlan: LayoutPlan) => string;
    getHarness?: (plans: LayoutPlan[]) => Record<string, string>;
    /**
     * Aggregate every per-schema file written by this plugin instance
     * into the same directory and return additional barrel files
     * (`{ filename: contents }`) to drop next to them. Used by the TS
     * exporter to emit `index.ts` so consumers can
     * `import { ... } from "./schema"` instead of cherry-picking each
     * `<schemaName>.ts` by hand.
     */
    getIndex?: (files: {
        dest: string;
        schemaName: string;
    }[]) => Record<string, string>;
}
//# sourceMappingURL=api.d.ts.map
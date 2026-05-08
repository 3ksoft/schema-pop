import { PopSchema, Field, LayoutPlan } from "@schema-pop/schema";
export interface MigrationPlan {
    typeName: string;
    kind: "struct" | "enum" | "union" | "alias";
    fields: {
        targetName: string;
        sourceName: string | null;
        targetType: Field;
        sourceType: Field | null;
    }[];
    variants: {
        targetName: string;
        sourceName: string | null;
        targetType?: Field;
        sourceType?: Field | null;
    }[];
}
export declare const AnalyzerConfig: import("arktype/internal/variants/object.ts").ObjectType<{
    wordSize: import("arktype/internal/attributes.ts").Default<"32" | "64", "32">;
    autoLayout: import("arktype/internal/attributes.ts").Default<boolean, true>;
    layoutType: import("arktype/internal/attributes.ts").Default<"aligned" | "zero-padding" | "std140" | "std430" | "dynamic" | "dbus", "aligned">;
    mode: import("arktype/internal/attributes.ts").Default<"binary" | "rich", "rich">;
}, {}>;
export type AnalyzerConfig = typeof AnalyzerConfig.infer;
export declare class SchemaAnalyzer {
    private schema;
    private scopeNames;
    private resolvedPlans;
    private visiting;
    private errors;
    private warnings;
    private config;
    private synthEnumsByHash;
    private synthEnumNames;
    constructor(schema: PopSchema, config?: AnalyzerConfig);
    private error;
    private warning;
    private toPascal;
    private synthesizeEnum;
    getErrors(): string[];
    getWarnings(): string[];
    private assertField;
    private getBuiltinPrimitive;
    private getPlan;
    analyze(version: string, endian?: "le" | "be"): LayoutPlan;
    static analyzeMigration(planFrom: LayoutPlan, planTo: LayoutPlan): MigrationPlan[];
    private getLayout;
    private getDbusLayout;
    private getLayoutInternal;
    private analyzeTopLevel;
    private analyzeStruct;
    private analyzeFields;
    private analyzeUnion;
    private resolveFieldType;
}
//# sourceMappingURL=analyzer.d.ts.map
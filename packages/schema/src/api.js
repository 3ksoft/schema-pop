import { type } from "arktype";
import { EXPORTER_REGISTRY, IMPORTER_REGISTRY } from "./registry";
const AllowedExtensionsSchema = type.enumerated(...Object.keys(IMPORTER_REGISTRY));
const AllowedLanguagesSchema = type.enumerated(...Array.from(new Set(Object.values(IMPORTER_REGISTRY))));
const AllowedTypesSchema = type.enumerated(...Object.keys(EXPORTER_REGISTRY));
export const exporter = type.module({
    NamingStrategy: "'snake_case' | 'camelCase' | 'PascalCase' | 'original'",
    CommentStyle: "'slash' | 'star' | 'xml' | 'hash' | 'none'",
    ExportStrategy: "'standalone' | 'inline' | 'barrel'",
    BaseConfig: {
        "dest?": "string",
        "fieldNaming?": "NamingStrategy",
        "typeNaming?": "NamingStrategy",
        "commentStyle?": "CommentStyle",
        "exportStrategy?": "ExportStrategy",
        "prependToFile?": "string",
        "appendToFile?": "string",
        "noHeader?": "boolean",
        "noWrap?": "boolean",
    },
});
const CliConfig = type.module({
    AllowedTypesSchema: AllowedTypesSchema,
    AllowedExtensionsSchema: AllowedExtensionsSchema,
    AllowedLanguagesSchema: AllowedLanguagesSchema,
    BuildTarget: {
        path: "string = 'stdout'",
        type: "AllowedTypesSchema='ts'",
    },
    InputFile: {
        path: "string",
        language: "AllowedLanguagesSchema",
    },
    Config: {
        inputs: "InputFile[]",
        target: "BuildTarget",
    },
});
function findLanguage(filepath) {
    for (const [k, val] of Object.entries(IMPORTER_REGISTRY)) {
        if (filepath.endsWith(k)) {
            return val;
        }
    }
    return IMPORTER_REGISTRY[".ts"];
}
export const { BuildTarget, InputFile, Config } = CliConfig;
export const CliParserSchema = type({
    "output?": "string",
    "type?": "string",
    input: "string | string[]",
}).pipe((data) => {
    var input = (typeof data.input === "string") ? [data.input] : data.input;
    const parsedInputs = input.map((filepath) => {
        return InputFile({
            path: filepath,
            language: findLanguage(filepath),
        });
    });
    const buildTarget = BuildTarget({
        path: data.output,
        type: data.type,
    });
    return Config({
        inputs: parsedInputs,
        target: buildTarget,
    });
});
export const { NamingStrategy, CommentStyle, ExportStrategy, BaseConfig } = exporter;

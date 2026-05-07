import { regex } from "arkregex";
import { type } from "arktype";

export const SemVer = regex(
	"^(?<major>\\d+)\\.(?<minor>\\d+)\\.(?<patch>\\d+)$",
);

export const schema = type.module({
	Base: {
		// Field kind
		popKind: "'rich' | 'bitwise' | 'binary' | 'reserved'",

		// Rich
		label: "string",
		"typeString?": "string",
		"default?": "unknown.any",
		"description?": "string",
		"required?": "boolean",
		"weight?": "number",
		"example?": "unknown.any",

		// Binary
		"size?": "number",
		"align?": "number",
		"binaryType?": "string",
		"scale?": "number",
		"addr?": "number",
		"isBinary?": "boolean",
		"obsolete?": "boolean",
		"obsoleteReason?": "string",
		"renamedFrom?": "string",
		"originalType?": "string",
	},

	String: {
		"...": "Base",
		type: "'string'",
		"default?": "string",
		"minLength?": "number",
		"maxLength?": "number",
		"pattern?": "string",
	},

	Number: {
		"...": "Base",
		type: "'number'",
		"default?": "number",
		"min?": "number",
		"max?": "number",
		"step?": "number",
	},

	Boolean: {
		"...": "Base",
		type: "'boolean'",
		"default?": "boolean",
	},

	EnumOption: {
		label: "string",
		value: "string | number",
	},

	Enum: {
		"...": "Base",
		type: "'enum'",
		options: "string[] | EnumOption[]",
		"default?": "string | number",
	},

	Array: {
		"...": "Base",
		type: "'array'",
		item: "PopType",
		"default?": "unknown.any[]",
		"minItems?": "number",
		"maxItems?": "number",
		"additionalItems?": "boolean",
		"uniqueItems?": "boolean",
	},

	Object: {
		"...": "Base",
		"default?": "unknown.any",
		type: "'object'",
		fields: { "[string]": "PopType" },
		"additionalProperties?": "boolean",
	},

	Any: {
		"...": "Base",
		type: "'any'",
		"default?": "unknown.any",
	},

	Link: {
		"...": "Base",
		type: "'link'",
		target: "string",
		"spread?": "boolean",
	},

	Union: {
		"...": "Base",
		type: "'union'",
		variants: "PopType[]",
	},

	Unit: {
		"...": "Base",
		type: "'unit'",
	},

	PopFunction: {
		type: "'function'",
		args: "PopType[]", // Not specific to prevent compiler too large to serialize error
		returns: "PopType",
		"abi?": "string",
	},

	LayoutType:
		"'aligned' | 'zero-padding' | 'std140' | 'std430' | 'dynamic' | 'dbus'",

	PopSchema: {
		types: "Record<string, PopType>",
		functions: "Record<string, PopFunction>",
		"schemaName?": "string",
		endian: "'le' | 'be' = 'le'",
		wordSize: "'32' | '64' = '64'",
		autoLayout: "boolean = true",
		layout: "LayoutType = 'aligned'",
		mode: "'binary' | 'rich' = 'binary'",
		"version?": SemVer,
	},
	PopType:
		"String | Number | Boolean | Enum | Array | Object | Any | Link | Union | Unit",
});

export const {
	Base,
	String,
	Number,
	Boolean,
	Enum,
	EnumOption,
	Array,
	Object,
	Any,
	Link,
	Union,
	PopSchema,
	PopType,
} = schema;

export type Base = typeof Base.infer;
export type String = typeof String.infer;
export type Number = typeof Number.infer;
export type Boolean = typeof Boolean.infer;
export type Enum = typeof Enum.infer;
export type EnumOption = typeof EnumOption.infer;
export type Array = typeof Array.infer;
export type Object = typeof Object.infer;
export type Any = typeof Any.infer;
export type Link = typeof Link.infer;
export type Union = typeof Union.infer;
export type PopSchema = typeof PopSchema.infer;
export type PopType = typeof PopType.infer;

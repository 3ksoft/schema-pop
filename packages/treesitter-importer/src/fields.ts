// DO NOT CHANGE

import { scope } from "arktype";

export const $ = scope({
	Value: "unknown.any",
	Base: {
		label: "string",
		"typeString?": "string",
		"default?": "Value",
		"description?": "string",
		"required?": "boolean",
		"weight?": "number",
		"example?": "unknown.any",
		"popKind?": "'bitwise' | 'binary' | 'reserved'",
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

	Text: {
		"...": "Base",
		type: "'text'",
		"default?": "string",
		"pattern?": "string",
		"minLength?": "number",
		"maxLength?": "number",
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

	FnArg: {
		"name?": "string",
		type: "PopType",
		"description?": "string",
	},

	Fn: {
		"...": "Base",
		type: "'function'",
		args: "FnArg[]",
		returns: "PopType",
		"abi?": "string",
	},

	Unit: {
		"...": "Base",
		type: "'unit'",
	},

	SchemaRef: { $ref: "string" },
	PopSchema: "Record<string, PopType> | SchemaRef",
	PopType:
		"String | Text | Number | Boolean | Enum | Array | Object | Any | Link | Union | Fn | Unit",
});

export const {
	Value,
	Base,
	String,
	Text,
	Number,
	Boolean,
	EnumOption,
	Enum,
	Array,
	Object,
	Any,
	Link,
	Union,
	FnArg,
	Fn,
	Unit,
	SchemaRef,
	PopSchema,
	PopType,
} = $.export();

export type Value = typeof Value.infer;
export type Base = typeof Base.infer;
export type String = typeof String.infer;
export type Text = typeof Text.infer;
export type Number = typeof Number.infer;
export type Boolean = typeof Boolean.infer;
export type EnumOption = typeof EnumOption.infer;
export type Enum = typeof Enum.infer;
export type Array = typeof Array.infer;
export type Object = typeof Object.infer;
export type Any = typeof Any.infer;
export type Link = typeof Link.infer;
export type Union = typeof Union.infer;
export type FnArg = typeof FnArg.infer;
export type Fn = typeof Fn.infer;
export type Unit = typeof Unit.infer;
export type SchemaRef = typeof SchemaRef.infer;
export type PopSchema = typeof PopSchema.infer;
export type PopType = typeof PopType.infer;

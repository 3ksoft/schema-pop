# Exporters

Exporters translate the **Linear Layout Plan (LLP)** into source code or auxiliary artifacts. Each is a stateless plugin function (see [writing your own](./exporters/writing_own_exporters.md)).

## Built-in exporters

### `@schema-pop/exporter`

| Exporter   | Output                                | Notes                                                                                                                                                                                                                                             |
| ---------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rust`     | `.rs` `#[repr(C, align(N))]`          | Opaque byte fallback for non-scalar fields, optional buildable harness                                                                                                                                                                            |
| `c`        | `.h` `typedef struct`                 | FFI-safe, version-prefixed type names                                                                                                                                                                                                             |
| `cpp`      | `.hpp` `struct alignas(N)`            | Bitfield support, optional buildable harness                                                                                                                                                                                                      |
| `zig`      | `.zig` `extern struct`                | Field-level `align()` for opaque payloads, optional buildable harness                                                                                                                                                                             |
| `csharp`   | `.g.cs` records + binary codec        | Types, layout constants and `Read`/`Write` in one file; no dependency beyond the .NET base library (works in Godot). See [C# exporter](#c-exporter)                                                                                              |
| `ts`       | `.ts` interfaces + optional codec     | JSDoc comments, optional `PopCodec` glue + `LAYOUT_PLAN` JSON dump                                                                                                                                                                                |
| `random`   | `.json` randomized fixtures           | Used by the ABI test harness                                                                                                                                                                                                                      |
| `ts-codec` | lightweight typescript codec          | Converts to/from binary representation                                                                                                                                                                                                            |
| `html`        | self-contained `.html` docs         | Multi-version sidebar, ⌘K search, compare overlay, inline SVG mem viz                                                                                                                                                                      |
| `svg`         | one `.svg` per type                 | `bars` / `grid` modes, CSS-var-driven theming                                                                                                                                                                                              |
| `json-schema` | `.schema.json` (draft 2020-12)      | Value shape, not layout: field docs, string limits, patterns, enums as source literals (labels in `description`); `optional: "nullable"` for LLM structured output |
| `wgsl`        | `.wgsl` storage/uniform struct      | `std140` / `std430` layout strategies                                                                                                                                                                                                      |
| `md`          | `.md` documentation                 | One section per type with field tables, sizes, alignment; functions section when present; optional `preamble`                                                                                                                              |
| `mermaid`     | `.mmd` / fenced markdown ER diagram | Class-diagram-style graph of types + references, configurable orientation (LR/TB), GitHub-renderable by default                                                                                                                            |


## TypeScript exporter scope

The `ts` exporter emits **type-level** declarations: `interface`s,
`type` aliases for unions, and an optional `LAYOUT_PLAN` JSON dump.
It is NOT a drop-in replacement for the source arktype scope:

- **No runtime validators.** The generated file has no `.assert(...)`
  / `.allows(...)` methods. If you need runtime shape-checking (e.g.
  validating a JSON payload before binary-encoding it), keep using
  arktype directly:
  ```ts
  import { type } from "arktype";
  import { WsMessage } from "./generated"; // type-only
  import * as schema from "./schema"; // runtime arktype
  schema.WsMessage.assert(input); // validate at runtime
  ```
- **No codec methods on the types.** Binary encode/decode goes
  through `PopCodec`, not on the generated interface.
- **No description-string runtime preservation.** `Describe<T, "doc">`
  surfaces as a TS JSDoc comment but isn't introspectable at runtime
  through the generated interface.

The exporter exists for **type-level ergonomics in downstream code**
(GUI props, function signatures) and **JSON-structure documentation**.
For the binary side, pair it with `PopCodec`; for runtime validation,
pair it with the original arktype scope.

## C# exporter

`csharp` emits one `.g.cs` file that holds the C# types, the layout constants
and a binary codec. All of it comes from the LLP: offsets, array strides, bit
positions, union tag and payload offsets. The file only needs the .NET base
library (`System.Buffers.Binary`, `System.Numerics`), so it compiles in a plain
.NET project as well as in Godot. The generated code needs C# 10 or newer.

```ts
import { exportPlan } from "@schema-pop/exporter";

const code = exportPlan(plan, "csharp", { namespace: "Game.Gpu" });
await Bun.write("Gpu.g.cs", code);
```

| Option        | Default               | Meaning                          |
| ------------- | --------------------- | -------------------------------- |
| `namespace`   | `SchemaPop.Generated` | C# namespace of every type       |
| `typeNaming`  | `PascalCase`          | Naming of types and enum members |
| `fieldNaming` | `PascalCase`          | Naming of record fields          |

### What it generates

| Schema                            | C#                                                                         |
| --------------------------------- | -------------------------------------------------------------------------- |
| struct `T`                        | `partial record struct T` with public fields, plus `static class TCodec`   |
| enum                              | `enum : byte / ushort / int` with the plan's values                        |
| tagged union `U`                  | `partial record struct U` with `Tag`, one field per variant, `FromX(...)`  |
| alias                             | the target type at every use site, plus `static class ACodec`              |
| `f32[] == 2..4` (`vec2f`…`vec4f`) | `System.Numerics.Vector2/3/4`                                              |
| other fixed arrays                | `T[]` (`vec3f[] == 3` → `Vector3[]`)                                       |
| `u8`…`u64`, `i8`…`i64`            | `byte`, `sbyte`, `ushort`, `short`, `uint`, `int`, `ulong`, `long`         |
| `f32`, `f64`, `boolean`           | `float`, `double`, `bool` (stored in the plan's width, e.g. 4 B in std430) |
| `u1`…`u7`, autoPack fields        | bitfields read and written by `bitOffset` / `bitSize`                      |

A `kind: "'literal'"` field in a union variant carries no data: the union tag
already holds it, so the record has no field for it. A variant whose struct
holds nothing else, like `none`, gets `FromNone()` and no payload field.

`TCodec` holds:

- `Size`, `Align`, `Stride` (the distance between records in an array buffer)
  and the nested classes `Offsets`, `BitOffsets`, `BitSizes`, `Lengths` and
  `Strides`. A union codec also has `TagOffset`, `TagSize`, `PayloadOffset`
  and `Tags`.
- `Read(ReadOnlySpan<byte>)` and `Write(Span<byte>, in T)`. A full write zeroes
  padding, unused bits and the bytes a union variant does not use.
- `ReadAt(buffer, index)` and `WriteAt(buffer, index, in value)` for record
  `index` of an array buffer. `WriteAt` leaves the other records alone.
- `Read<Field>` / `Write<Field>` for each field. Writing a bitfield changes
  only its own bits and keeps the rest of the unit.
- `Read<Field>At` / `Write<Field>At` for one element of an array field.

Byte order follows `plan.endian`. A buffer that is too short throws
`ArgumentException` before anything is written, and an index out of range
throws `ArgumentOutOfRangeException`. Reading an unknown union tag throws
`InvalidDataException`.

```csharp
var buf = new byte[GameObjectCodec.Stride * 2];
GameObjectCodec.WriteAt(buf, 0, GameObject.FromNone());
GameObjectCodec.WriteAt(buf, 1, GameObject.FromForce(new Force { ObjectId = 42 }));
// upload buf to the GPU, run the shader, read it back …
var second = GameObjectCodec.ReadAt(buf, 1);
if (second.Tag == GameObjectTag.Force) Use(second.Force);
```

### Scope

The exporter accepts any layout with fixed offsets: `std430`, `std140` and
`aligned`. The plan's `mode` does not matter. Generation stops with the type
name and field path, e.g. `csharp: unsupported field kind "string" at
Player.name`, on:

- strings, optionals, maps, `unknown`
- dynamic arrays (`T[] <= N`)
- pointer or reference indirection
- anonymous inline structs (declare them as named types instead)
- 128-bit integers
- `dynamic` and `dbus` layouts

Name clashes are resolved like this: a field named after its enclosing type
gets a trailing `_` (field `force` in struct `Force` → `Force_`), and C#
keywords are escaped with `@`.

### Tests

`packages/tests/csharp/csharp-codec.test.ts` builds the generated code in a
plain .NET project (C# 10, warnings as errors). It then checks, byte for byte,
that the C# codec and `PopCodec` read and write each other's data. The schemas
cover std430 with a tagged union, std140 strides, autoPack, sub-byte fields and
64-bit integers. Run it inside `nix develop`, which provides `dotnet`. Without
`dotnet`, the .NET part is skipped.

## Concepts

### Topological ordering

Types in the LLP are pre-sorted so dependencies always come before referencing types. Your exporter can render them in `plan.types` order without checking.

### Naming strategies

Each exporter accepts `fieldNaming` and `typeNaming` from `BaseConfig` (`snake_case` / `camelCase` / `PascalCase` / `original`). This lets `voltage_level` in Rust point to the same byte offset as `voltageLevel` in TypeScript without changing the schema. See [naming-strategies.md](./naming-strategies.md).

### Multi-file output

`generate(plan)` can return a `Record<filename, content>` instead of a string. Useful for one-file-per-type targets like SVG.

### Auxiliary files via `getHarness`

`getHarness(plans)` lets an exporter emit buildable test harnesses, package manifests, build scripts, etc. The Rust / C++ / Zig / Brainfuck exporters use this to ship a working ABI test harness alongside the generated structs.

### Deprecation propagation

`Obsolete<T, "reason">` in the schema flows through to language-native deprecation:

- Rust: `#[deprecated(note = "...")]`
- C++: `[[deprecated("...")]]`
- TS: JSDoc `@deprecated reason`
- Zig: `// DEPRECATED: ...` comment
- HTML: pill + strikethrough + reason in the field row

## Configuration shape

Every exporter's config extends `BaseConfig`:

```ts
interface BaseConfig {
  dest?: string; // output path (file or directory)
  fieldNaming?: NamingStrategy;
  typeNaming?: NamingStrategy;
  commentStyle?: "slash" | "star" | "xml" | "hash" | "none";
  prependToFile?: string;
  appendToFile?: string;
  noHeader?: boolean;
  noWrap?: boolean;
}
```

Individual exporters extend this with target-specific options (e.g. `harness: boolean` for Rust/C++/Zig, `mode: "bars" | "grid"` for SVG, `viz: ExporterPlugin` for HTML).

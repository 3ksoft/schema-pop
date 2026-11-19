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

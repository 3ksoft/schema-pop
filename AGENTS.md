# schema-pop — agent notes

Memory-layout-first schemas: an ArkType scope → Linear Layout Plan (exact byte/bit offsets) →
exporters (WGSL, TS codec, Rust, C, C++, Zig, docs…). Start with `docs/architecture.md`;
exporters `docs/exporters.md`, codec `docs/codec.md`, importers `docs/schema-importers.md`.

## Where it sits

Bottom of the WebGPU stack: `@schema-pop/*` → `@sandblaster/core` → salina → games / pirapitinga.
`@krystal/schema` and `pirapitinga` (`schema`, `shared`, `web`) use it directly too.

- Consumers get each package's **`dist/`** (`exports` → `./dist/index.js`) through `bun link`.
  After changing `src/`, run `bun run build` from the root. It builds schema → core → exporter
  in order and re-links them. Then rebuild sandblaster (`bun run build` there), because it
  re-exports this vocabulary into WGSL.
- A change in layout or WGSL output changes every generated artifact downstream (salina, krystal).
  Treat it as an ABI change.

## Packages

| package | role |
|---|---|
| `packages/schema` | ArkType vocabulary and markers (`u32`, `Binary<>`, `Bit<>`, `Obsolete<>`…) |
| `packages/core` | schema analyzer → layout plan, `PopCodec` runtime |
| `packages/exporter` | built-in exporters (WGSL, TS, Rust, C…) |
| `packages/importer` | JSON Schema / other formats → schema-pop |
| `packages/tests` | cross-package tests |
| `packages/bench` | codec benchmarks (on demand only) |

## Commands

```sh
bun run build        # schema → core → exporter, each built and bun-linked
bun run typecheck
cd packages/tests && bun test     # or bun test inside a single package
bun run format       # biome
```

Releases: `RELEASING.md`. Known ArkType quirks: `notes/arktype-bug/`.

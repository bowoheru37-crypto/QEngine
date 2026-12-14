# Mungil Language and WebAssembly Toolchain

**Status:** experimental browser-first v0.1 slice, implemented on the consolidated QEngine Mungil branch.  
**Scope:** safe numeric expression language, deterministic bytecode VM, WebAssembly MVP emitter, browser workbench, local import/export and preview.

## Architecture

```text
.mungil source
    │
    ▼
bounded tokenizer → recursive-descent parser → expression AST
    │                                      │
    ▼                                      ▼
MGB1 binary encoder                 WebAssembly MVP emitter
    │                                      │
    ▼                                      ▼
checksum/version validator          WebAssembly.compile validation
    │
    ▼
bounded stack VM → deterministic numeric result
```

The compiler is implemented in `src/lib/mungilToolchain.ts`; the browser workbench is `src/components/MungilWorkbenchView.tsx`. The workbench is a lazy-loaded QEngine navigation tab and does not replace the existing game generator, HTML runtime, or Godot integration.

## Language v0.1

Accepted source forms:

```mungil
fn main() -> f64 {
  return (12 + 8) * 2 - 6 / 3;
}
```

or a compact expression:

```mungil
return (8 - 2) / 3;
```

Supported syntax: finite decimal constants, parentheses, unary minus, addition, subtraction, multiplication, division, optional `return` and the `fn main() -> f64` wrapper. Operator precedence follows conventional arithmetic. Line comments beginning with `//` are supported.

The initial slice intentionally does not support variables, functions beyond main, strings, booleans, conditionals, loops, arrays, structs, memory, pointers, filesystem, network, imports, host calls, concurrency, game APIs, physics APIs, asset APIs or GPU shaders. These are future language/runtime milestones, not implied capabilities.

## MGB1 bytecode format

All integer fields are little-endian.

| Offset | Width | Meaning |
|---|---:|---|
| 0 | 4 | Magic bytes `MGB1` |
| 4 | 2 | Bytecode version (1) |
| 6 | 2 | Flags (must be zero) |
| 8 | 4 | Payload length |
| 12 | 4 | FNV-1a payload checksum |
| 16 | variable | Instructions and HALT terminator |

Opcode set:

| Opcode | Name | Operand | Semantics |
|---|---|---|---|
| `0x01` | CONST_F64 | 8-byte IEEE-754 f64 | Push finite constant |
| `0x10` | ADD_F64 | none | Pop two, push sum |
| `0x11` | SUB_F64 | none | Pop two, push difference |
| `0x12` | MUL_F64 | none | Pop two, push product |
| `0x13` | DIV_F64 | none | Pop two, reject zero divisor |
| `0x14` | NEG_F64 | none | Negate top value |
| `0xff` | HALT | none | End program |

The decoder rejects unknown versions/flags/opcodes, invalid lengths, truncated operands, non-finite constants, checksum mismatches, trailing bytes, excessive instruction count, stack underflow and non-finite results. Limits: source 16 KiB, 256 AST nodes/instructions, 64 levels of parser nesting and 64 stack values. These parser limits reject deeply nested or oversized expressions before recursive bytecode generation/evaluation. Imported files are capped at 64 KiB in the workbench.

FNV-1a is an integrity check against accidental corruption, not a cryptographic authenticity signature.

## WebAssembly output

The compiler emits a minimal WebAssembly MVP module exporting a no-argument `run() -> f64` function. It maps the expression AST to f64 constants and arithmetic operators. No imports, linear memory, tables, start function, host bindings or dynamic code loading are emitted.

The workbench validates imported `.wasm` modules with `WebAssembly.compile` but deliberately does not instantiate or execute arbitrary imported modules. Generated modules can be downloaded for controlled external use. This avoids treating untrusted WASM as safe merely because it parses.

## Workbench capabilities

- Edit and compile `.mungil` source locally in the browser.
- Execute compiler-produced MGB1 bytecode in the bounded VM.
- Import `.mungil` source and `.mbc` bytecode; validate imported `.wasm`.
- Preview the deterministic numeric result and compiler diagnostics.
- Export source `.mungil`, binary `.mbc`, and WebAssembly `.wasm`.
- No source upload to a server is required by this workbench.

## Verification

The dedicated test suite `server/mungilToolchain.test.ts` covers arithmetic precedence, bytecode execution, WASM compilation/instantiation of compiler-generated output, malformed source, unsupported identifiers, division by zero and bytecode corruption. The suite is included in `bun run test:planning-adapter`.

## Roadmap to a complete language and engine ecosystem

The next stages require separate designs and acceptance evidence:

1. Language foundations: an experimental typed-source slice now supports `f64` / `bool`, lexical `let` bindings, nested scopes, shadowing and structured diagnostics. Functions/calls, modules/imports, strings, collections, user-defined types, control flow, source maps and a stable standard library remain unfinished.
2. Compiler infrastructure: typed IR validation, bounded source parsing, constant folding and a fuel-bounded typed interpreter now exist as a separate experimental path documented in [MUNGIL_TYPED_LANGUAGE.md](./MUNGIL_TYPED_LANGUAGE.md). Typed-to-MGB1 code generation, a separately versioned compact bytecode, debug metadata, assembler and package manifest remain unfinished.
3. Runtime: sandboxed WASM execution, fuel/instruction budgets, memory quotas, capability-based host ABI, cancellation and deterministic replay.
4. Game APIs: input, scene graph, entity/component model, math, vectors, matrices, transforms, camera, animation, audio, events and fixed-step simulation.
5. Physics: collision shapes, broadphase/narrowphase, integration, constraints, deterministic stepping and cross-runtime conformance tests.
6. Graphics: WebGPU/WebGL capability negotiation, render graph, materials, shader compilation, textures, meshes, skeletal animation and 2D/3D pipelines.
7. Assets and interchange: upload/download, content-addressed asset manifests, previews and validated import/export adapters for GLB/glTF, FBX, images, audio, GIF, scenes and maps. Format adapters must be implemented and tested individually; an extension allow-list is not an importer.
8. Tooling: IDE/editor, language server, formatter, linter, debugger, profiler, SDK, package manager, project templates and reproducible builds.
9. Networking: explicit network permissions, multiplayer protocols, replication, streaming, offline cache and conflict handling.
10. Platform targets: browser/PWA first; desktop/mobile packaging only after runtime portability and platform-specific security reviews.

No full game runtime, physics engine, asset conversion suite, multiplayer stack, CAD/EDA toolchain or native OS SDK is claimed by v0.1.

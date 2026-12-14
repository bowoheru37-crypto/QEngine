# Mungil Language — Compact, Portable Language Design

**Status:** proposed architecture baseline; experimental implementation remains v0.1.
**Decision:** optimize for measured footprint, portability, safety, deterministic behavior and progressive capability growth. Do not claim universal superiority over existing languages.

## Product thesis

Mungil is a small-core, capability-oriented language with a compact portable execution format and replaceable backends. Its differentiator is not maximal syntax or a monolithic runtime: it is the ability to start extremely small and add only the capabilities a program needs.

## Design principles

1. **Small core, optional everything else.** Keep lexer/parser, type/semantic rules, IR contracts and bytecode validation independent of UI, engine and platform adapters.
2. **One semantic contract, multiple targets.** Define observable language behavior once; interpreter, MGB VM, WASM and future native backends must pass the same conformance suite.
3. **Portable by construction.** Specify integer widths, byte order, floating-point behavior, overflow, alignment, calling conventions and serialization. Never expose OS or kernel APIs directly in the language core.
4. **Capabilities, not ambient authority.** Filesystem, network, clocks, randomness, threads, GPU and devices are unavailable unless explicitly granted by a host capability manifest.
5. **Deterministic by default.** Seeded randomness, stable module resolution, canonical serialization, reproducible builds and explicit nondeterministic APIs.
6. **Memory and execution budgets.** Bound stack, heap, recursion, imports, instructions/fuel, compilation work and cancellation. Validate before execution.
7. **Typed and diagnosable.** Evolve from expression-only v0.1 toward typed IR, explicit effects, source spans, stable diagnostic codes and useful error recovery.
8. **Interoperable, not coupled.** Stable C ABI/WASM component or host adapters where appropriate; avoid making any one ABI the language semantics.
9. **Compatibility is versioned.** Version source grammar, bytecode, package manifest, host ABI and standard library independently; define migrations and reject unknown required features.
10. **Benchmark honestly.** Compare size, startup, throughput, memory, compile time, safety and portability against suitable baselines using reproducible workloads.

## Language layers

- **L0 — Core:** literals, expressions, variables, lexical scopes, functions, immutable-by-default bindings, explicit mutability, modules and structured diagnostics.
- **L1 — Types:** fixed-width integers, f32/f64, bool, unit, arrays/slices, records/enums, option/result, generics only when justified by implementation cost.
- **L2 — Effects and capabilities:** explicit host effects and capability declarations; no implicit filesystem/network/device access.
- **L3 — Systems:** bounded allocation, ownership/borrowing or another formally specified memory-safety model, atomics and concurrency only after a sound memory model exists.
- **L4 — QEngine domain packages:** scene/entity/component, input, math, animation, audio, physics and render interfaces as optional versioned libraries, not hardwired language keywords.

## Compiler and runtime architecture

Source -> bounded lexer/parser -> typed AST -> typed, canonical IR -> verified optimization passes -> target backend.

The canonical IR must be target-neutral, typed, versioned, serializable and verifiable. Optimization passes must preserve semantics and be independently testable. Debug/source-map metadata is optional and stored outside stripped release artifacts.

Backends:
- **MGB:** compact deterministic bytecode for the small interpreter/VM.
- **WASM:** portable sandbox target; host access only through explicit imports/capabilities.
- **Native:** future optional architecture-specific code generation; never required for the portable core.
- **Reference interpreter:** semantic oracle for differential conformance tests.

## Compactness strategy

- Use a compact opcode set and variable-length integer encoding for small integers and indices.
- Encode common constants with compact tagged forms; retain exact f32/f64 forms where required.
- Use constant pools, deduplicated strings/types and canonical module tables.
- Separate debug symbols, source maps and profiler data from release bytecode.
- Eliminate unused functions/modules through reachability-based dead-code elimination.
- Keep standard library packages independently linkable; avoid a mandatory monolithic runtime.
- Prefer static linking for tiny targets and lazy/dynamic loading only where the platform supports it safely.
- Compress distributable packages as an optional transport layer; do not confuse compressed archive size with in-memory executable size.
- Measure code size, metadata, runtime, stack, heap and peak memory separately.

**Proposed experiments, not achieved measurements:** empty MGB program 32–64 bytes; small arithmetic program 32–128 bytes; minimal runtime 4–32 KiB. Establish baselines before treating these as acceptance thresholds. Current MGB1 arithmetic constants use 8-byte f64 operands and a 16-byte header, so these targets require a separately versioned compact format and must not silently reinterpret MGB1.

## Portability matrix

The language core should be platform-neutral. Actual target support is a separately verified matrix:
- Browser/PWA: WASM execution and browser capability adapter.
- Linux, Windows, macOS: native host adapters and/or WASM runtime.
- Android, iOS: WASM or native runtime only after packaging, sandbox and device tests.
- x86-64, ARM64, ARM32, RISC-V and WebAssembly: backend support must be proven by build and conformance tests.
- Different kernels: no direct kernel assumptions in the compiler/IR; host adapters isolate platform APIs.

“Cross-platform” does not mean every feature exists everywhere. Each capability reports supported, emulated, unavailable or denied, with a tested fallback where possible.

## Security invariants

- Never use eval or dynamic source execution.
- Imported bytecode/WASM is untrusted; parse, validate, meter and sandbox it.
- A checksum detects accidental corruption, not malicious tampering; use cryptographic hashes for package identity and signatures for authenticity where required.
- No network/filesystem/device access without explicit capability grants.
- Enforce memory, stack, fuel, recursion, module-size and cancellation limits.
- Validate integer overflow, bounds, pointer/reference lifetime and concurrency rules before exposing low-level facilities.
- Keep secrets out of compiled artifacts, source maps and logs.

## Compatibility and evolution

Maintain separate version identifiers for language grammar, typed IR, MGB bytecode, package manifest, host ABI and standard library. New readers must reject unsupported required features; optional metadata may be ignored only when specified. Never change MGB1 semantics in place. Introduce MGB2 only with golden fixtures, version negotiation, fuzzing, differential execution and migration tooling.

## Validation gates

1. Grammar/type checker tests and stable diagnostic snapshots.
2. IR verifier, optimizer equivalence and deterministic-build tests.
3. Golden bytecode fixtures, malformed-input fuzzing and decoder resource limits.
4. Differential interpreter/MGB/WASM execution across numeric edge cases.
5. Capability-denial tests, fuel/memory exhaustion, cancellation and sandbox escape tests.
6. Cross-platform build/conformance matrix on real CI runners or documented emulators.
7. Size benchmarks reporting source, bytecode, WASM, stripped runtime, compressed package, peak RAM and startup separately.
8. Compatibility tests across supported format versions.

## Delivery sequence

1. Preserve and harden v0.1/MGB1; fix correctness defects and retain regression fixtures.
2. Specify L0 grammar, types, semantics, diagnostics and canonical typed IR.
3. Add compact MGB2 as a parallel format; keep MGB1 reader compatibility.
4. Add verifier, reference interpreter, optimizer and differential conformance suite.
5. Implement capability manifest and metered WASM execution.
6. Integrate optional QEngine APIs through versioned host packages.
7. Add language tooling (formatter, linter, disassembler, debugger, profiler, SDK).
8. Expand native/mobile/desktop targets only after portability and security evidence.

## Current implementation boundary

The repository currently has an experimental numeric expression compiler, MGB1 encoder/decoder, deterministic stack VM and minimal compiler-generated WASM emitter in `src/lib/mungilToolchain.ts`. This is not yet a general-purpose typed language, native compiler, complete WASM sandbox or cross-platform game engine. The design above is a roadmap and acceptance contract, not a claim that these milestones are already delivered.

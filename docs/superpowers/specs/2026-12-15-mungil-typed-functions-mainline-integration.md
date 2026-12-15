# Mungil Typed Functions — Mainline Integration Plan

**Date:** 2026-12-15  
**Status:** implementation boundary approved for isolated development; feature not yet implemented  
**Target branch:** `dev/mungil-typed-functions-mainline`  
**Compatibility baseline:** current `main` Mungil v0.3.0, MGB1 v0.1 and MGB2/WASM32

## Decision

Develop the `f64 | bool` typed frontend as a separate, provider-independent compiler/runtime layer. Do not add a second named-function implementation to the production `src/lib/mungilToolchain.ts` parser or duplicate its MGB2/WASM32 function machinery.

The existing production toolchain already supports numeric named functions, MGB2 `CALL/RET`, WASM32 calls, a 32-function ceiling, 16 parameters per function, call-depth 32 and fuel metering. Its function ABI is currently `f64` parameters and `f64` results. The typed frontend's bool values and bool signatures are a distinct capability and must not be represented as natively supported by that backend.

## Scope of this milestone

- Add a typed program representation with a bounded function signature registry and explicit function/call nodes.
- Support `f64` and `bool` parameter and result types.
- Permit declarations only at the outermost source block.
- Permit calls to earlier functions and direct self-recursion; reject forward references and mutual recursion.
- Enforce exact arity, argument types, return type, unique function names and unique parameter names.
- Isolate function parameter/local scopes; prohibit captures and host capabilities.
- Evaluate call arguments left-to-right exactly once.
- Enforce independent node/depth, fuel and call-depth limits.
- Keep this frontend interpreter-only for now. No MGB1/MGB2/WASM bytecode changes in this milestone.

## Resource ceilings

| Resource | Default and hard ceiling |
|---|---:|
| Functions | 64 |
| Parameters per function | 16 |
| Total parameters | 256 |
| Call depth | 32 |

All caller-provided limits must be normalized to positive safe integers and clamped to hard ceilings. Existing source-byte, token, node, expression-depth, binding and runtime-fuel budgets remain in force.

## Security prerequisite: normalize before use

The experimental typed IR must not validate an untrusted object graph and then continue reading the original graph. The current branch implementation has this validation/use gap in both semantic checking and optimization.

Implement a single structural normalization boundary that:
- accepts only plain objects with approved own data properties;
- rejects accessors, symbol keys, unexpected keys, exotic prototypes, cycles, shared-node aliasing if the IR contract requires a tree, sparse arrays and malformed descriptors;
- catches reflection failures from hostile proxies;
- enforces shape node/depth budgets during traversal;
- copies accepted values into a fresh trusted tree using descriptor values only.

Semantic checking, optimization and runtime must consume only the normalized snapshot. No property access on caller-owned IR may occur after normalization. Tests must prove that accessors are never invoked and hostile/mutating proxies cannot change the values subsequently checked or executed.

## Implementation sequence

1. Refactor typed IR normalization and route checker/optimizer/runtime through the normalized snapshot. Add adversarial tests first.
2. Add `TypedProgram`, `TypedFunction`, `function` and `call` representation; keep function signatures separate from lexical variable environments.
3. Extend parser grammar and source-span diagnostics for outermost declarations, parameter annotations, return annotations and calls.
4. Add static checking for ordering, direct recursion, scope isolation, exact arity/types and all function budgets.
5. Add isolated runtime frames, deterministic argument evaluation, fuel accounting and call-depth enforcement.
6. Add compiler integration tests and update the development log/handoff.
7. Run focused typed tests, full mainline test/build/lint gates, then exact-head CI. Do not mark complete based on tests from the older PR head.

## Acceptance and non-goals

Acceptance includes valid f64/bool calls; exact arity/type diagnostics; duplicate/unknown/nested/forward/mutual rejection; direct recursion success and bounded failure; no captures; exactly-once argument evaluation; adversarial IR rejection; deterministic fuel; and regression checks for MGB1, MGB2 and WASM32.

Not included: modules/imports, closures, first-class functions, host callbacks, bytecode opcodes, typed lowering, WASM bool ABI or changing production MGB1/MGB2 formats.

## Relationship to PR #38

PR #38 remains open and Draft on `dev/mungil-language`. It is not rebased, merged, retargeted or force-pushed. This branch is a clean development line from current `main` to prevent old experimental commits from obscuring the integration work. Any eventual PR should be reviewed against current mainline and exact-head CI before the feature is considered complete.

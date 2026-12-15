# Mungil Typed Functions — Mainline Integration Plan

**Date:** 2026-12-15  
**Status:** implemented on the isolated development branch; exact-head CI passed on `6c6142b42a314c9c489a1eb539ca523d7780bffe` (2026-12-15).  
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


## Implementation checkpoint (2026-12-15)

The typed function frontend is now implemented in the isolated typed modules:

- IR call expressions and signature-aware checking.
- Typed program envelope with bounded normalization and aggregate expression-node accounting.
- Parser grammar for ordered function declarations, typed parameters/returns, and calls.
- Earlier-function visibility and direct self-recursion; forward and mutual references rejected.
- Isolated parameter frames, left-to-right exactly-once argument evaluation, fuel and call-depth metering.
- Program compiler/runtime APIs and focused adversarial/regression tests.
- User-facing module reference: `docs/MUNGIL_TYPED_FUNCTIONS.md`.

The focused typed suite passed 45 tests (0 failures) at exact source head `50348fbdd4f7467b658d308c56c11d2bea00d9d6`. Exact-head GitHub Actions passed: production build/typecheck, lint/security/script checks, planning-adapter tests (57 passed), production Docker smoke, GitHub Pages build/artifact verification, Agent API container, secret scanning, Chromium desktop/mobile E2E, Godot headless validation, and Lighthouse/Web Vitals thresholds. The implementation remains interpreter-only; no MGB1/MGB2/WASM32 or production toolchain code was changed. The implementation remains interpreter-only; no MGB1/MGB2/WASM32 or production toolchain code was changed.



## Exact-head verification — 2026-12-15

The documentation synchronization commit is included in exact head `6c6142b42a314c9c489a1eb539ca523d7780bffe`. All five pull-request workflows completed successfully on that exact SHA:

- QEngine Agent API Container — run `49465537509`: success.
- Build and deploy QEngine Web — run `49465537497`: success.
- Secret scanning — run `49465537457`: success.
- Validate QEngine Web — run `49465537450`: success.
- QEngine Web E2E — run `49465537355`: success.

The branch is 53 commits ahead and 0 behind `main`; PR #76 is open, Draft and reported mergeable. This is CI evidence, not approval to merge. PR #38 remains open and Draft on its original branch. No MGB1/MGB2/WASM32 backend compatibility claim is made by this frontend milestone. Any subsequent source or documentation commit must receive its own exact-head validation before acceptance.


## Parser identifier boundary and final CI evidence — 2026-12-15

- The source parser now applies the canonical `isValidMungilIdentifier` check to function and parameter names at token-consumption time. Reserved and overlong identifiers fail with `SOURCE_FUNCTION_NAME` / `SOURCE_PARAMETER_NAME` diagnostics anchored to the offending token span.
- Regression coverage includes reserved function name `true`, reserved parameter name `let`, and a 65-character identifier.
- The max-function-count fixture uses `func0..func64`; the former `f64` fixture collided with the reserved `f64` type keyword and did not isolate the function-count boundary.
- Corrected exact source/test head: `97aee4272121faa0f4b439ef0c5fffdd9f8801b0`.
- All five exact-head PR workflows passed: Validate QEngine Web `49506208640`; QEngine Web E2E `49506208876`; QEngine Agent API Container `49506208106`; Build and deploy QEngine Web `49506208532`; Secret scanning `49506208526`.
- The pull-request Build/deploy workflow result is not a production deployment confirmation. PR #76 remains Draft pending review; PR #38 and production MGB1/MGB2/WASM32 contracts remain unchanged.


## Local binding identifier validation — 2026-12-15

- Parser applies the canonical identifier validator to local `let` binding names as well as function and parameter identifiers. Invalid/reserved and overlong binding names report `SOURCE_BINDING_NAME` at the source token span.
- Tests assert rejection of reserved name `let`, a 65-character identifier, and exact diagnostic start/end offsets.
- Exact code/test head `2379a24f036ec330652b8722e8a2a3a323b6a105` passed all five PR workflows: Validate `49509284423`, Secret scanning `49509284416`, Agent API Container `49509284462`, Web E2E `49509284437`, Build/deploy workflow `49509284408`.
- GitHub Pages deploy job was skipped on the PR event; this is not a deployment confirmation. PR #76 remains Draft; stable production contracts were not changed.

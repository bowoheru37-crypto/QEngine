# Mungil Language — Persistent Development Handoff

> **Purpose:** This is the authoritative restart point for Mungil Language work on this branch. Read it and the linked design/specification before making changes. Do not repeat completed audits or reimplement completed features unless a regression is demonstrated.

- Repository: https://github.com/bowoheru37-crypto/QEngine
- Active branch: `dev/mungil-language`
- Tracking PR: https://github.com/bowoheru37-crypto/QEngine/pull/38
- PR base: `integration/ready-for-main`
- Related tracking issue: #30
- Last inspected PR head at handoff refresh: `19daabede13a83bff4498db48503cad01acfd77b`
- Last code-validated head: `5a55f1b39ee7e028aa888b2c849fc064a16556cf`
- Last implementation validation: all recorded gates passed on the code-validated head; the later commits were documentation-only and were not revalidated by CI.
- Last handoff refresh: 2026-12-15.

## 1. Mandatory continuation protocol

At the start of every future session:

1. Read this document completely.
2. Read the latest entries at the end of [DEVELOPMENT_LOG.md](../DEVELOPMENT_LOG.md).
3. Read the active feature specification: [Mungil Typed Functions Design](superpowers/specs/2026-12-14-mungil-functions-design.md).
4. Inspect the live PR #38 head and branch status. Never assume the SHAs in this document are still the latest.
5. Compare the requested work against sections 3–7 below. Work only on an open item or a verified regression.
6. Before editing, inspect the exact current source and tests on the active branch. Do not rely on stale local snippets or a previous session's source copy.
7. After each meaningful change, update this handoff and DEVELOPMENT_LOG.md in the same work batch. Record file paths, commit SHA, tests, exact result, and any unverified claim.
8. Run relevant tests and exact-head CI. A previous green run does not validate a later code commit.
9. Keep PR #38 open and draft until acceptance gates pass and the repository owner explicitly authorizes merge. Do not close Issue #30 prematurely.

## 2. Architecture and compatibility decisions

- Preserve the repository's established directory structure: `src/`, `app/`, and `Engine/`. Do not restructure these directories.
- Mungil's experimental typed frontend/IR/runtime stays isolated from the stable MGB1 v0.1 bytecode and VM contract.
- Do not change MGB1 v0.1 encoding, decoding, opcode meanings, stack semantics, or workbench import/export while implementing the typed-function milestone.
- Do not introduce function opcodes or claim compact bytecode support for typed functions in the first function milestone.
- Keep execution deterministic, bounded, and capability-free. No ambient filesystem, network, process, clock, randomness, dynamic evaluation/import, reflection, or arbitrary host callbacks.
- Treat parser output as untrusted at public IR boundaries. Validate object shape, prototypes, descriptors/accessors, cycles/shared references, depth, nodes, and resource budgets before recursive traversal or execution.
- Do not weaken any existing limits merely to make a test pass. Any limit change needs an explicit rationale, tests, and documentation.
- The long-term goal of very small artifacts is a design objective, not a verified size claim. Measure source, bytecode, runtime and bundle sizes separately before making size/performance claims.

## 3. Implemented capabilities — do not rebuild

The following capabilities were present on the last inspected code head. Recheck current source before relying on implementation details, but do not duplicate them:

### Stable MGB1 toolchain and workbench
- MGB1 encoder, decoder, and VM baseline.
- Strict decoder input budgets and pre-execution stack validation.
- Deterministic disassembler.
- Browser-local workbench compile/run preview.
- `.mungil` and `.mbc` import/export.
- Compiler-generated WASM output.
- Arbitrary imported WASM is validation-only using `WebAssembly.compile`; it is not instantiated or executed.

### Experimental typed language
- Typed IR for `f64` and `bool`.
- Typed source parser and typed compiler entry points: `compileMungilTypedSource` and `runMungilTypedSource`.
- Semantic type checks, lexical scopes, nested blocks, shadowing, and constant folding.
- Deterministic interpreter for `f64` and `bool`.
- Boolean short-circuit behavior.
- Fuel/step and depth budgets.
- Division-by-zero and non-finite numeric checks.
- No ambient host capabilities.

### Public IR hardening
- Structural preflight for malformed shapes, unsupported kinds, cycles/shared references, non-plain objects, accessors, hostile Proxy traps, and bounded nodes/depth.
- Public `optimizeTypedIR` validates caller-provided IR before recursion; private recursive folding helper is only entered after validation.
- Regression tests cover cyclic IR and accessor-backed fields, including ensuring getters are not invoked.

## 4. Recorded implementation commits

| Commit | Change |
|---|---|
| `cad83dbbcc01196f3b7ee23d3f83c6ad785f9500` | Harden public optimizer: validate untrusted IR before recursive folding. |
| `36e0fd1b76b2be6cb2efeaf3241efa9452f28a7c` | Add cyclic/accessor-backed optimizer regression tests. |
| `106025c087780a902aa27e4be976fb47358b0e73` | Documentation update for optimizer hardening. |
| `5a55f1b39ee7e028aa888b2c849fc064a16556cf` | Development log update; last code-validated head. |
| `2d44f6251a4cb425cab3efcf91e58fcd7f1246f4` | Add typed-functions design specification. |
| `7913ea3377e24fbec5820de9ccb3b2cc3a48965b` | Update development log; last previously inspected PR head. |

## 5. Verification ledger

Exact-head CI results recorded for code head `5a55f1b39ee7e028aa888b2c849fc064a16556cf`:

| Gate | Run ID | Recorded result |
|---|---:|---|
| Validate QEngine Web — push | `49339786220` | Passed |
| Validate QEngine Web — PR | `49339795425` | Passed |
| QEngine Web E2E — PR | `49339795432` | Passed; Chromium desktop/mobile, PWA, game/offline, Godot 4 headless, Lighthouse threshold gates |
| Secret scan — push | `49339786146` | Passed |
| Secret scan — PR | `49339795475` | Passed |

Important qualification: these results validate the listed code head only. The later PR head `7913ea3377e24fbec5820de9ccb3b2cc3a48965b` contains documentation updates; no workflow run was returned for those documentation-only commits. Recheck exact-head CI after the next code change.

## 6. Current active milestone — named typed functions

**Status: design specified; implementation not yet completed.**

Authoritative specification: [2026-12-14-mungil-functions-design.md](superpowers/specs/2026-12-14-mungil-functions-design.md).

Target syntax:

```mungil
{
  fn add(left: f64, right: f64) -> f64 {
    left + right
  }

  add(20, 22)
}
```

Contract:
- Function syntax: `fn name(param: type, ...) -> type { expression }`.
- Parameter and result types initially `f64` and `bool`.
- Non-empty function body returns its final expression implicitly; no explicit `return` statement in this slice.
- Statically resolved positional calls only.
- Function declarations only in the outermost source block; functions are not first-class.
- Earlier declarations and direct self-recursion are permitted. Forward and mutual recursion are deferred.
- No closures/captures. A function body sees its parameters and itself only.
- Signatures are maintained separately from lexical variable scopes and registered before checking a body to permit direct recursion.
- Runtime arguments evaluate left-to-right exactly once; each call receives a fresh parameter scope.
- Calls and expressions consume fuel; call depth is independently bounded.
- No host functions or ambient capabilities.

Initial hard ceilings from the design:
- 64 functions.
- 16 parameters per function.
- 256 total parameters.
- Call depth 32.
- Existing source/token/node/depth/binding/fuel limits remain active.
- Limit overrides must normalize to positive safe integers and clamp to hard ceilings.

### Function implementation sequence (remaining)

1. **IR + structural preflight + semantic checker**
   - Add function declaration and call node types.
   - Extend preflight to validate descriptors, bodies, call arguments, function/parameter counts, cycles, accessors, prototypes, depth and nodes.
   - Add a separate bounded function-signature environment.
   - Validate duplicate names, parameter names, known functions, exact arity, argument types and result annotations.
   - Permit direct recursion only; reject forward/mutual references as specified.
2. **Optimizer**
   - Validate once at the public boundary.
   - Use private recursive helpers for function bodies and call arguments.
   - Never recursively traverse untrusted IR before preflight.
3. **Parser**
   - Add bounded tokens/grammar for declarations, parameter lists, result annotations and calls.
   - Preserve source spans and stable diagnostic codes.
   - Reject nested declarations, unsupported constructs and malformed/over-budget input cleanly.
4. **Runtime**
   - Use a separate function-definition environment.
   - Evaluate arguments left-to-right exactly once.
   - Create and discard a fresh parameter scope per invocation.
   - Enforce fuel and call-depth ceilings before entering function bodies.
   - Preserve finite-number and division-by-zero rules; do not expose host exception details.
5. **Tests**
   - Valid f64/bool functions and calls.
   - Arity/type mismatch, unknown/duplicate function, duplicate parameter diagnostics.
   - Direct recursion success within budgets and clean call-depth/fuel failures.
   - Left-to-right exactly-once argument evaluation.
   - No capture of outer locals; no local leakage.
   - Reject nested declarations, function-as-value, forward calls and mutual recursion.
   - Malformed, cyclic, accessor-backed, Proxy-hostile and over-budget function IR.
   - Optimizer/runtime cannot bypass validation or resource ceilings.
6. **Integration and release gates**
   - Update exports/API only where needed.
   - Keep MGB1 v0.1 regression suite green.
   - Update user/developer documentation and this handoff.
   - Run the full root validation, desktop/mobile E2E, Lighthouse and secret-scan workflows on the exact final code head.
   - Update PR #38 and Issue #30 with exact evidence. Do not merge without explicit authorization.

## 7. Source map

Primary source files (verify paths and current contents before editing):
- `src/lib/mungilTypedIR.ts` — typed IR, structural validation, semantic checks, optimizer.
- `src/lib/mungilTypedParser.ts` — typed source parser.
- `src/lib/mungilTypedRuntime.ts` — deterministic typed interpreter.
- `src/lib/mungilTypedCompiler.ts` — typed compile/run entry points.
- `src/lib/mungilToolchain.ts` — MGB1 toolchain and compatibility-sensitive code.
- `server/mungilTypedIR.test.ts` — typed IR and optimizer regression tests.
- `docs/superpowers/specs/2026-12-14-mungil-functions-design.md` — approved first-function milestone contract.
- `docs/DEVELOPMENT_LOG.md` — chronological work log.

## 8. Definition of done for every development slice

A slice is not complete merely because code was written. It must have:
- Implementation and focused regression tests.
- Existing Mungil/MGB1 tests passing.
- Static/type/build validation passing.
- Security/resource-boundary tests passing.
- Exact commit SHA and CI run IDs recorded.
- Updated developer docs, this handoff and chronological log.
- Explicitly listed remaining gaps; no implied or unsupported claims.

## 9. Session update template

Append a dated entry to `docs/DEVELOPMENT_LOG.md` and update this handoff:

```md
### YYYY-MM-DD — concise milestone name

- Starting PR head:
- Scope:
- Files changed:
- Commits:
- Tests and exact results:
- Exact-head CI run IDs:
- Security/resource-boundary review:
- Compatibility impact (MGB1 v0.1):
- Blockers / unresolved risks:
- Next action (only unfinished work):
```

**Non-negotiable:** never say “Mungil is finished” or “all features are complete” while any milestone or release gate remains open. Distinguish implemented, tested, CI-verified, deployed, and released states.

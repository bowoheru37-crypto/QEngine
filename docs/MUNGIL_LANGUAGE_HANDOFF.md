# Mungil Language — Current Development Handoff

> Current continuation point for Mungil work in QEngine. Use the canonical toolchain, typed-functions contract, execution ledger and chronological log below. Do not revive or copy older branch implementations without a file- and behavior-level comparison.

- Repository: https://github.com/bowoheru37-crypto/QEngine
- Mainline baseline for this integration: aef4490d151dd5e9e52b3e740900df401ea71a11
- Active selective integration PR: [#79 — Mungil Workbench](../pull/79)
- Historical source PR: [#38 — Mungil VM and Workbench](../pull/38) (Draft; not merged)
- Tracking issue: [#30 — Mungil Language/WASM toolchain](../issues/30)
- Selective integration branch: integration/mungil-workbench-mainline
- Code head with completed exact-head CI: b814a26f199694d22136c5d2ec15f42d4189d019
- Last verified code-head CI date: 2026-12-15

## 1. Canonical ownership

| Capability | Canonical source |
|---|---|
| Production Mungil compiler, MGB1/MGB2 encoders/decoders, VM and WASM32 emitter | src/lib/mungilToolchain.ts |
| Experimental typed expression IR, structural normalization and semantic checking | src/lib/mungilTypedIR.ts |
| Typed source parser and typed program parser | src/lib/mungilTypedParser.ts |
| Typed function declarations, signatures, validation, optimization and execution | src/lib/mungilTypedFunctions.ts |
| Typed compiler entry points | src/lib/mungilTypedCompiler.ts |
| Typed interpreter/runtime | src/lib/mungilTypedRuntime.ts |
| Typed function contract and limits | [Mungil Typed Functions](MUNGIL_TYPED_FUNCTIONS.md) |
| Production toolchain, bytecode and WASM contract | [Mungil Language/WASM Toolchain](MUNGIL_LANGUAGE_WASM_TOOLCHAIN.md) |
| Browser workbench integration under review | src/components/MungilWorkbenchView.tsx in PR #79 |

Do not add another compiler, VM, typed IR, asset store, schema owner, or parallel workbench implementation where these canonical modules already provide the capability.

## 2. Current implementation state

### Production Mungil toolchain

- Mainline toolchain version is v0.3.0.
- Legacy MGB1 v1 remains supported for backward compatibility.
- MGB2 v2 compact bytecode and WASM32 MVP emission are implemented in the canonical toolchain.
- The compiler exposes bounded parsing/execution, optimization and portability diagnostics.
- The current Web IDE already integrates Mungil compile/export and MGB2/WASM paths.

### Experimental typed frontend

- Typed f64/bool IR, source parsing, typed named functions and deterministic interpreter are present in main.
- Function calls are interpreter-only in the current typed frontend; do not claim typed-function lowering to MGB2 or WASM32.
- Typed execution remains isolated from the production numeric MGB1/MGB2/WASM32 ABI.
- See [Mungil Typed Functions](MUNGIL_TYPED_FUNCTIONS.md) for accepted syntax, limits, API and backend boundary.

### Browser Workbench — PR #79

- Adds MungilWorkbenchView.tsx as a lazy-loaded main navigation view.
- Reuses compileMungil, runMungilBytecode and inspectMungilBytecode from the current mainline toolchain.
- Does not copy the older compiler/runtime implementation from PR #38.
- Browser regression coverage includes MGB1 arithmetic, MGB2 loops/mutable locals, source import/export, bytecode import/export and validation-only WASM import.
- Imported WASM is compiled for validation only; the workbench does not instantiate or execute arbitrary imported WASM.
- PR #79 is a bounded integration slice. It does not complete every issue #30 acceptance criterion.

## 3. Exact-head verification ledger

Code head: b814a26f199694d22136c5d2ec15f42d4189d019

| Workflow | Run ID | Result |
|---|---:|---|
| Secret scanning | 49575884806 | PASS |
| Build and deploy QEngine Web | 49575884834 | PASS |
| Validate QEngine Web | 49575884667 | PASS |
| QEngine Web E2E | 49575884653 | PASS |

The E2E run passed project-scoped IndexedDB asset-store tests, legacy PWA browser tests, root React desktop/mobile/game/offline E2E (including the new Workbench test), Godot 4 headless validation, three Lighthouse audits and enforced Lighthouse/Web Vitals thresholds. Lighthouse artifact: qengine-lighthouse-report (16896284782).

These results apply to the listed code head only. A later documentation commit must receive its own exact-head workflow evidence before PR #79 is promoted.

## 4. PR #38 reconciliation disposition

PR #38 is highly divergent from current main and must not be merged wholesale. The branch contains overlapping and older lineages.

- Selected and ported: the unique browser workbench view and focused browser test, through main-based PR #79.
- Already present in main: typed IR/parser/compiler/runtime/function implementation and test suites; canonical asset types, asset store and world-document contracts. Re-copying these would create duplicate or conflicting ownership.
- Not ported pending separate audit: AssetWorkspace.tsx, assetPipeline.ts, assetBundle.ts, and related older asset-workspace code. Main already owns project asset import/export, asset manifests, project asset bundles, asset storage and world-document validation. Compare behavior, quota/error handling, import safety, migration and UI reachability before deciding whether any truly unique capability remains.
- Documentation: the old branch handoff and typed-language notes contain stale branch pointers and milestone statements. This handoff replaces the stale continuation instructions; the canonical typed-functions and toolchain documents remain the technical contracts.
- Keep PR #38 Draft/open as historical source until every remaining unique change is classified as ported, already present, superseded with evidence, or intentionally deferred. Do not delete its branch or rewrite history.

## 5. Next gated actions

1. Complete review and merge PR #79 only while its latest head remains clean and all exact-head workflows pass.
2. Verify post-merge main workflows and update issue #30, this handoff, the execution ledger and development log with the merge SHA and run IDs.
3. Continue a separate file/behavior-level audit of the remaining PR #38 asset workspace and documentation changes.
4. Port only capabilities that are demonstrably absent from main and do not duplicate assetManifest, projectAssetImport, projectAssetBundle, assetStore, worldDocuments, AssetStudioView or ProjectAssetLibrary.
5. Keep issue #30 open until typed backend lowering, modules/imports, source maps/debugging, explicit capability/host ABI, complete workbench acceptance and remaining release gates are genuinely satisfied.

## 6. Session closeout requirements

For every meaningful slice, record changed paths, design decisions, exact commit SHA, focused test commands/results, exact-head workflow run IDs, security/resource-boundary review, compatibility impact, blockers and the next unfinished action. Distinguish implemented, test-passed, CI-verified, merged, deployed and production-accepted states. Never infer completion from a green workflow alone.

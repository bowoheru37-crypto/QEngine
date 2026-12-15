# QEngine Repository Audit — 2026-12-15

**Snapshot time:** 2026-12-15 10:53 WIB (03:53 UTC)  
**Repository:** https://github.com/bowoheru37-crypto/QEngine  
**Audit mode:** read-only inspection followed by documentation-only reconciliation on the governed integration branch.  
**Default branch:** `main`  
**Release target:** `main`

> This report is a point-in-time inventory, not a claim that all product acceptance criteria are complete. GitHub live state and exact commit/run IDs take precedence over older checkpoint prose. Historical commits, PRs, branches, logs and decisions are retained.

## 1. Verified repository baseline

| Item | Observed value |
|---|---|
| Main SHA | `495c90942a0a934638d7a4b9db6159b13b4531fd` |
| Governed integration SHA | `d74f506c4fb4efc72d7c22d321186bf56b51960d` |
| Integration comparison | 94 commits ahead, 0 behind `main` |
| Branches | 43 |
| Pull requests returned by GitHub | 61 total: 48 merged, 8 closed without merge, 5 open |
| Open non-PR issues | 12 |
| Recursive Git tree | 7,693 entries; not truncated |
| GitHub Actions workflow files | 8 |
| Repository rulesets endpoint | Empty list |
| Branch list protected flag | All 43 returned as `protected: false` |

Direct branch-protection detail could not be read because the GitHub integration returned HTTP 403 for that endpoint. The observed branch flags and empty rulesets are sufficient to raise a governance finding, but do not establish which protection controls may exist outside those readable endpoints.

## 2. Open pull requests and current disposition

| PR | Head → base | State | Exact-head evidence observed |
|---|---|---|---|
| [#75 Universal Game DNA](https://github.com/bowoheru37-crypto/QEngine/pull/75) | `feat/universal-game-dna-consolidation` → `integration/asset-workspace-mainline` | Draft, open | Validate `49457114964`, E2E `49457114976`, Secret Scanning `49457115086`: all PASS on `91831b8a9a6d033611c0dec1709f0e693146f8c9`. |
| [#74 governed integration](https://github.com/bowoheru37-crypto/QEngine/pull/74) | `integration/asset-workspace-mainline` → `main` | Draft, open | Validate `49431391520`, Agent API `49431391892`, MCP `49431391545`, Secret Scanning `49431391473`, Pages build `49431391326`: PASS on `d74f506c4fb4efc72d7c22d321186bf56b51960d`. Web E2E `49431391363`: FAIL. |
| [#73 Mungil Web IDE regression](https://github.com/bowoheru37-crypto/QEngine/pull/73) | `test/mungil-webide-browser-regression` → `main` | Open, non-draft | Validate `49390265001` and Secret Scanning `49390264949`: PASS. E2E `49390264953`: FAIL on the recorded head. |
| [#38 Mungil language](https://github.com/bowoheru37-crypto/QEngine/pull/38) | `dev/mungil-language` → `integration/ready-for-main` | Draft, open | Historical head checks `49343327415`, `49343327368`, `49343327265`: E2E, Secret Scanning and Validate PASS. Not current Web integration acceptance. |
| [#29 Mungil 2.0](https://github.com/bowoheru37-crypto/QEngine/pull/29) | `feat/mungil-engine-2-universal-game-intelligence` → `main` | Draft, open | Historical head checks `49109723402`, `49109723448`, `49109723393`, `49109723390`: Secret Scanning, Agent API, Validate and E2E PASS. Roadmap remains broader than the implemented foundation. |

### E2E failure diagnostics requiring follow-up

- PR #74 run `49431391363`: `tests/root-app.spec.js:233`, Project Asset Studio test could not locate `label` containing `Tambah aset` and its nested file input; expected accept string `.png,.webp,.gif,.mp3,.ogg,.wav`. 21 tests passed and one failed. Lighthouse thresholds themselves passed in this run. The failing locator/test contract needs reconciliation with the actual UI; do not weaken the assertion without verifying intended behavior.
- PR #73 run `49390264953`: `tests/root-app.spec.js:955`, Web IDE test could not find button `Compile MGB2 + WASM`. 22 tests passed and one failed. Verify the current UI label and workflow before changing the test or UI.

These failures are historical to their recorded SHAs. Re-run the full required matrix on the exact final candidate head after any correction or documentation commit. Do not treat a newer unrelated PR's green checks as evidence for these heads.

## 3. Open issues

The 12 open non-PR issues observed are:

- [#71 Firebase web configuration and Google authorized domain](https://github.com/bowoheru37-crypto/QEngine/issues/71) — owner-side Firebase configuration/provider/domain action remains required.
- [#36 Web Asset Pipeline](https://github.com/bowoheru37-crypto/QEngine/issues/36) — umbrella acceptance remains open; do not close from code-presence alone.
- [#30 Mungil Language / WASM toolchain](https://github.com/bowoheru37-crypto/QEngine/issues/30) — broad language, bytecode, sandbox and engine integration scope.
- [#28 Mungil 2.0 P8](https://github.com/bowoheru37-crypto/QEngine/issues/28) — hybrid generation, agent workflow, quality gates and playable artifacts.
- [#27 Mungil 2.0 P7](https://github.com/bowoheru37-crypto/QEngine/issues/27) — UI/UX, I/O and accessibility.
- [#26 Mungil 2.0 P6](https://github.com/bowoheru37-crypto/QEngine/issues/26) — gameplay, AI, world simulation and progression.
- [#25 Mungil 2.0 P5](https://github.com/bowoheru37-crypto/QEngine/issues/25) — character, movement, animation and physics.
- [#24 Mungil 2.0 P4](https://github.com/bowoheru37-crypto/QEngine/issues/24) — design intelligence and audiovisual systems.
- [#23 Mungil 2.0 P3](https://github.com/bowoheru37-crypto/QEngine/issues/23) — latent variation and Concept Lock.
- [#22 Mungil 2.0 P2](https://github.com/bowoheru37-crypto/QEngine/issues/22) — semantic understanding and embedding adapters.
- [#21 Mungil 2.0 P1](https://github.com/bowoheru37-crypto/QEngine/issues/21) — Universal Game DNA schemas/contracts.
- [#20 Mungil 2.0 P0](https://github.com/bowoheru37-crypto/QEngine/issues/20) — baseline, adapter, rights and repository audit.

Issues #20–#30 are staged roadmap work, not permission to duplicate or restart existing implementations. Link each acceptance criterion to its canonical implementation and tests before changing status.

## 4. Complete branch inventory

All branches returned by GitHub at snapshot time are listed below. Branches are retained as audit evidence; this audit does not delete or rewrite any branch.

| Branch | Head (short SHA) | Current classification |
|---|---:|---|
| `bowoheru37-crypto-patch-1` | `8ca8536` | Unmapped historical candidate; inspect PR/commit references before action |
| `chore/render-ai-env-alignment` | `2e5a2f2` | Historical merged work |
| `deploy/render-docker-staging-blueprint` | `b71e52e` | Historical merged work |
| `dev/asset-pipeline` | `3ceffca` | Historical/deferred workstream |
| `dev/editor-workspace` | `13200e3` | Shared-head branch; likely placeholder/alias, verify before action |
| `dev/game-intelligence` | `13200e3` | Shared-head branch; likely placeholder/alias, verify before action |
| `dev/gameplay-runtime` | `13200e3` | Shared-head branch; likely placeholder/alias, verify before action |
| `dev/mungil-language` | `cfb7e3b` | Open PR #38 |
| `dev/physics-runtime` | `13200e3` | Shared-head branch; likely placeholder/alias, verify before action |
| `dev/quality-engineering` | `5763f3e` | Historical/deferred workstream |
| `dev/web-runtime` | `13200e3` | Shared-head branch; likely placeholder/alias, verify before action |
| `docs/current-web-audit-checkpoint` | `8ce8462` | Historical documentation PR |
| `docs/final-p5-handoff` | `36e9805` | Historical documentation PR |
| `docs/google-ai-studio-web-roadmap` | `863cd61` | Historical documentation PR |
| `docs/post-audit-merge-record` | `ea527bf` | Historical documentation PR |
| `docs/update-port-and-security-roadmap` | `2469a32` | Historical documentation PR |
| `docs/web-completion-inventory` | `bf4979d` | Historical documentation PR |
| `docs/web-first-production-roadmap` | `302ddc0` | Historical documentation PR |
| `feat/godot-game-orchestration-roadmap` | `b3ddaaf` | Historical closed PR; do not reopen by default |
| `feat/mungil-engine-2-universal-game-intelligence` | `202c15d` | Open PR #29 |
| `feat/mungil-engine-headless-integration` | `0c9ecc9` | Historical merged work |
| `feat/prompt-studio-capability-orchestrator` | `dcf20e9` | Historical merged work |
| `feat/repository-aware-prompt-workflow` | `c3e4aea` | Historical merged work |
| `feat/src-pwa-offline-godot3d-quality` | `35976c1` | Historical merged work |
| `feat/universal-game-dna-consolidation` | `91831b8` | Open PR #75 |
| `feat/web-game-prompt-studio` | `77f2976` | Historical closed work |
| `feat/web-game-prompt-studio-app` | `d1c4a08` | Historical merged work |
| `fix/ai-studio-sync-mainline` | `68242cd` | Historical merged work |
| `fix/production-port-and-source-rate-limit` | `8d23adb` | Historical merged work |
| `fix/prompt-studio-brief-orchestration` | `7811ff5` | Historical merged work |
| `fix/restore-preact-lock-after-ai-studio` | `a1ffcd9` | Historical closed work; preserve until reference audit |
| `fix/web-asset-studio-capability-copy` | `5b3569c` | Historical merged work |
| `integration/asset-workspace-mainline` | `d74f506` | Canonical active Web integration; PR #74 |
| `integration/ready-for-main` | `0f02942` | Historical integration base for Mungil PR #38 |
| `main` | `495c909` | Default/release branch |
| `refactor/unify-web-pwa-src` | `6256879` | Historical closed work |
| `release/mungil-v0.1-toolchain` | `83d1bdb` | Historical merged work |
| `release/universal-game-dna-v1` | `288bdb8` | Historical merged work |
| `security/firebase-api-key-hardening` | `b8fd6d8` | Historical merged work |
| `security/firestore-rules-emulator-coverage` | `0156179` | Historical closed/superseded work; preserve |
| `security/firestore-rules-emulator-coverage-v2` | `d4cdf21` | Historical merged work |
| `security/shared-rate-limit-and-reference-allowlist` | `a1c93dc` | Historical merged work |
| `test/mungil-webide-browser-regression` | `36e6242` | Open PR #73 |

Five `dev/*` branches share the exact same full SHA `13200e3725db4c6ddc6fec792238c7e0557db79e`. This is confirmed ref duplication, not proof that branch deletion is safe. Check issue references, PRs, commit ancestry and external automation before consolidating or deleting.

## 5. Workflow inventory

The repository contains these eight workflow files:

- `.github/workflows/deploy-qengine-web.yml`
- `.github/workflows/e2e-qengine-web.yml`
- `.github/workflows/firebase-rules.yml`
- `.github/workflows/import-godot-source.yml`
- `.github/workflows/qengine-agent-api.yml`
- `.github/workflows/qengine-mcp.yml`
- `.github/workflows/secret-scan.yml`
- `.github/workflows/validate-qengine.yml`

The root package scripts currently expose build, lint, planning-adapter, world-document and asset-manifest test suites. The required CI workflow includes those suites plus production PORT and Docker smoke checks. Workflow presence is not evidence that every workflow is required on every PR; inspect each trigger and path filter before changing CI policy.

## 6. Findings and control actions

### High priority

1. **Branch governance:** all 43 branch refs report unprotected and the rulesets endpoint returns no rulesets. Configure and verify protection for `main` and the canonical integration branch in GitHub settings; require PR reviews/status checks, restrict force pushes/deletion, and require current branches. This requires owner/admin UI/API access not available through the read endpoint used for this audit.
2. **Documentation drift:** governance's current-status header and historical live checkpoint claim no active PR and an older main baseline. The live repository has main `495c909`, integration `d74f506`, PR #74 and stacked PR #75. This report and the new governance/ledger entries supersede stale checkpoint summaries without deleting historical evidence.
3. **Exact-head E2E failures:** fix or correctly reconcile the two failing test/UI contracts in PR #74 and #73; re-run complete E2E on final candidate heads.
4. **Firebase owner blocker:** Issue #71 remains open because public web-app configuration values and Google provider/authorized-domain settings are not present/verified in the repository workflow. Do not commit API keys or secrets into source; configure the documented public build variables in repository settings and Firebase Console.

### Medium priority

5. **Branch aliases:** five development refs share one identical commit. Keep them until their references and intended purpose are verified; then close stale references through a separately reviewed cleanup.
6. **PR sequencing:** preserve the governed mainline order: PR #74 is the integration candidate to main; PR #75 is stacked on that integration branch and must not be promoted independently of its base. PR #73, #38 and #29 are separate Mungil/test workstreams; do not merge them into #74 without explicit dependency and scope review.
7. **Large integration delta:** integration is 94 commits ahead and 0 behind main. Review the full 29-file PR diff and its 94-commit history by logical work unit; do not infer low risk from the changed-file count.
8. **Dependency integrity:** `package.json` and `bun.lock` are the dependency source pair. Preserve frozen-lockfile CI. A full advisory/license/provenance audit and automated dependency update policy were not established by this GitHub inventory; run them before release. React and Preact both exist in the root dependency graph and should be treated as potentially intentional across the root app and legacy static app, not removed without import/bundle and compatibility proof.

### Existing scope boundaries retained

- Main browser app remains in `src/`; `apps/qengine-prompt-studio/` remains a legacy static application until an explicit migration acceptance.
- Preserve QDAS-001 directory structure and existing canonical generation, asset, world-document, Mungil and Firebase ownership boundaries.
- Keep Firebase/Gemini credentials server-side where privileged; do not add duplicate provider, persistence, project identity, asset or DNA pipelines.
- Browser E2E does not replace physical itel A70 verification.
- Provider mocks do not prove live credentials, quotas, billing or model quality.
- Schema validation/build success does not prove game playability, actual asset rendering, full glTF dependency resolution, FBX support, or production operations.
- No issue, PR or roadmap phase is closed by this audit.

## 7. Release/merge gate

Do not merge PR #74 or #75 as part of this documentation audit. Before promotion, require:

- Current PR base/head and merge-base review.
- Exact final-head Validate, Web E2E, Agent API, MCP, Secret Scanning and applicable Pages/container checks.
- Focused tests for changed schemas, prompt presets, binary parsing, asset import and provider lifecycle.
- No unresolved high-severity dependency/security findings.
- Firebase owner configuration and authorized-domain/provider verification for the relevant production feature.
- Physical target-device acceptance and deployment/rollback evidence before claiming overall production readiness.
- Ledger, development log, issue acceptance and PR description updated with exact SHAs and workflow IDs.

## 8. Documentation ownership

- `docs/INTEGRATION_GOVERNANCE.md`: branch/PR ownership, promotion rules and live integration pointer.
- `docs/WEB_EXECUTION_LEDGER.md`: current execution state, exact-head evidence, blockers and next actions.
- `docs/DEVELOPMENT_LOG.md`: chronological record of meaningful changes and validation.
- This file: dated repository-wide audit inventory and findings.
- Feature-specific contracts/roadmaps remain authoritative for their respective domains; do not copy their full content into this audit.

**Audit disposition:** repository inventory and documentation reconciliation are recorded. Product-wide completion, merge readiness, branch protection, full dependency security, live Firebase configuration and physical-device acceptance remain open.

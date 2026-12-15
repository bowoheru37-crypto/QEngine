# AI Agent Resource-Abuse Security Audit

**Date:** 2026-12-15  
**Repository:** `bowoheru37-crypto/QEngine`  
**Scope:** Static repository inspection for unauthorized cryptocurrency mining, GPU abuse, covert compute, and persistence/tunneling behavior.

## Executive result

No confirmed cryptocurrency miner, mining-pool endpoint, wallet address, XMRig reference, reverse-SSH command, or covert GPU workload was identified in the searches and files inspected for this audit.

This is a **limited static review**, not proof that the deployed service, CI runners, dependency supply chain, or developer machines are clean. No suspicious file was deleted because no malicious artifact was established. Normal engine GPU rendering/lightmapping and ordinary SSH deployment references must not be removed as false positives.

## Evidence inspected

- `package.json`: application scripts and declared runtime/development dependencies. No `preinstall` or `postinstall` lifecycle script was present in the inspected manifest.
- `server.ts`: Express application, authenticated agent API, generation pipeline, rate limiting, provider calls, and URL validation. No direct process-spawn, miner launch, wallet, or mining-pool behavior was identified in the inspected content.
- `server/agentApi.integration.test.ts`: subprocess use is test-only; it starts the local Node server with a mock provider, verifies agent bearer authentication, and tests cancellation. This is not evidence of a production miner.
- `Dockerfile`: multi-stage Bun build/runtime image and non-root `bun` runtime user. No miner installation or launch command was identified.
- Repository code searches: `xmrig`, `cryptominer`, `stratum`, wallet/pool terms, reverse SSH, `/dev/tcp`, common download-and-execute patterns, and GPU miner indicators returned no confirmed malicious implementation. Broad matches for words such as “mining” and “GPU” were ordinary engine/editor/game terminology.

## Required follow-up before declaring clean

The GitHub repository view cannot inspect live host processes, deployed container state, provider-side activity, GPU telemetry, external DNS/firewall logs, organization secrets, or the actual dependency artifacts installed on a runner. Complete these operational checks:

1. Inspect all GitHub Actions workflow files and runner configuration. Prefer GitHub-hosted ephemeral runners; isolate and rebuild any self-hosted runner with unexplained resource/network activity.
2. Review workflow permissions; set least privilege and pin third-party actions to immutable commit SHAs. Do not expose secrets to untrusted pull-request code.
3. Generate and review an SBOM; run lockfile-aware dependency and vulnerability scans; inspect package lifecycle scripts and newly introduced transitive dependencies.
4. Inspect deployed process trees, container image layers, startup commands, scheduled tasks, and persistence locations for unexpected binaries or services.
5. Correlate GPU/CPU utilization with authorized jobs. Alert on sustained unexplained utilization, unexpected GPU device access, mining-pool/Stratum traffic, wallet-related destinations, and outbound SSH tunnels.
6. Restrict egress from build/agent workloads to explicitly required destinations. Deny arbitrary outbound SSH and mining protocols unless explicitly approved.
7. Run agents in disposable, non-privileged sandboxes with no host Docker socket, no ambient cloud credentials, bounded CPU/memory/GPU/time, read-only source mounts where possible, and explicit approval for network or shell access.
8. Rotate credentials only if logs or incident evidence indicate exposure; revoke suspicious sessions/tokens and preserve forensic logs first.


## Additional workflow review

A targeted review of the repository's principal workflows found:

- The inspected workflows use GitHub-hosted `ubuntu-latest` runners; the search found no `self-hosted` runner declaration.
- Several workflows declare narrow `contents: read` permissions, including the agent API, MCP bridge, and secret scan workflows.
- Third-party actions are referenced by movable version tags (for example `actions/checkout@v4`, `oven-sh/setup-bun@v2`, and `gitleaks/gitleaks-action@v2`) rather than immutable full commit SHAs. This is a supply-chain hardening opportunity, not evidence of compromise.
- `.github/workflows/import-godot-source.yml` declares `contents: write` and pushes extracted archive contents directly to `main`. This is the highest-privilege workflow identified in the inspected set. Keep this workflow tightly scoped, require trusted reviewed archive input, validate archive contents/symlinks and extracted paths, and consider replacing direct push with a reviewed pull request. Its write permission is workflow-purpose-related and is not itself proof of malicious behavior.
- The deployment workflow requests Pages deployment permissions (`pages: write`, `id-token: write`) for its deployment job; those are expected for GitHub Pages publishing but should remain isolated from untrusted PR execution.

These workflow findings have been added to the follow-up remediation checklist. No workflow was modified as part of this audit because the current evidence does not establish compromise and workflow behavior changes require separate CI validation.

## Safe-remediation rule

Do not delete ordinary GPU rendering code, game “mining” features, cryptographic libraries, SSH deployment support, or test subprocess code solely because a keyword matches. If operational evidence confirms compromise, isolate the affected runner/host, preserve logs and image/disk evidence, rotate exposed credentials, rebuild from a known-good commit, and remove only the verified malicious artifact.

## Status

- [x] Initial targeted static search performed.
- [x] Core application manifest, server entrypoint, agent integration test, and Dockerfile inspected.
- [x] No confirmed malicious artifact found in inspected material.
- [x] Targeted review of principal workflow runner types and declared permissions.\n- [ ] Full workflow inventory, action SHA pinning, and archive-import hardening.
- [ ] Dependency/SBOM and artifact provenance scan.
- [ ] Deployed host/container process and network telemetry review.
- [ ] GPU resource anomaly review.
- [ ] End-to-end security validation and sign-off.

**Disposition:** No malware removal or production-clean claim is justified by current evidence. This report records the evidence and the remaining operational verification required.

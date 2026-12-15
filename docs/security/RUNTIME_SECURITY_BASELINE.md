# QEngine Runtime Security Baseline

**Scope:** all QEngine web applications, root server/API, MCP service, build artifacts, and the main repository.
**Status:** implementation baseline; deployment controls require operator configuration and live verification.

## 1. Runtime secrets and encryption

- Store production credentials only in the deployment platform's encrypted secret store or a managed secret manager/KMS. Inject them at process start with narrowly scoped service identities.
- Do not commit secrets, place them in Vite `VITE_*` variables, bake them into Docker build arguments/layers, or embed them in browser bundles. Values prefixed with `VITE_` are public client configuration.
- Encrypt sensitive persistent application data using authenticated encryption (for example AES-256-GCM) with keys held outside the application and rotated through KMS/secret manager. Never implement encryption with a hard-coded key or a key derived from a public constant.
- Use TLS for service-to-service traffic. MCP requires HTTPS for remote QEngine API origins and validates bearer credentials.
- Keep access tokens short-lived where supported, separate MCP and upstream API credentials, and rotate them after suspected exposure.

## 2. In-memory secret handling

- Keep secrets out of logs, error messages, telemetry, URLs, crash dumps, and test artifacts.
- Minimize secret copies and lifetime. Authentication code wipes temporary Node.js Buffer copies after constant-time comparison.
- This wipe is best-effort only: JavaScript strings are immutable, garbage collection is nondeterministic, and runtimes/OSes may create additional copies. Do not claim complete memory zeroization.
- Run services as non-root, isolate workloads, restrict process debugging/ptrace and core dumps where platform controls permit, and avoid shared-host execution of untrusted agents.

## 3. Code and artifact integrity

- Production browser builds must not publish source maps by default. Enable them only for controlled private analysis.
- Treat minification as a size/performance feature, not a security boundary. Avoid obfuscation that conceals behavior from defenders or scanners.
- Generate SHA-256 manifests for release artifacts and verify them before deployment/distribution. For Windows PE files, verify Authenticode signatures and trusted publisher identity; do not mutate PE headers, inject code, or bypass analysis.
- Preserve build provenance (source commit, lockfile, toolchain version, workflow run, artifact digest) with each release.

## 4. CI/CD and dependencies

- Use frozen lockfile installs and ephemeral hosted runners. Keep workflow permissions job-scoped and minimal.
- Pin third-party GitHub Actions to reviewed immutable commit SHAs, update them through a controlled dependency process, and keep untrusted pull-request jobs isolated from deployment secrets.
- Produce an SBOM and scan direct/transitive dependencies. Review lifecycle scripts and provenance for newly introduced packages.
- Do not execute untrusted archive contents or downloaded binaries without validating file types, paths, symlinks, provenance, and hashes.

## 5. Required validation

- Unit tests cover valid, invalid, malformed, and length-mismatched bearer credentials.
- CI must run root TypeScript/lint/tests, MCP unit tests, production build, and browser E2E.
- Deployment verification must check security headers/TLS, secret exposure in built assets, artifact digest, and runtime configuration without printing secret values.
- Operational sign-off requires live container/process/network/CPU/GPU telemetry review; repository inspection alone cannot certify a deployed host clean.

## 6. Explicit exclusions

No stealth execution, process injection, anti-debugging, AV/EDR evasion, PE header tampering, hidden GPU workloads, or covert persistence. Supported controls are encryption with externally managed keys, least privilege, memory-copy minimization, integrity verification, signing, and transparent auditability.

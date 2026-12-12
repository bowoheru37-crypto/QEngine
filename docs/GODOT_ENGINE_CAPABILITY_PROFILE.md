# QEngine Godot Engine Capability Profile

> Audit snapshot: 2026-12-13. Source ref inspected: `feat/repository-aware-prompt-workflow`, commit `c3e4aea3e2ca0521b2b34e74a47a25c0e29c03af`. Revalidate this profile against the current branch before relying on it.

## 1. Verified identity and maturity

- Embedded source root: `engine/godot/`.
- Engine identity from `engine/godot/version.py`: Godot Engine **4.8.0-rc** (`major=4, minor=8, patch=0, status=rc`).
- Build system: SCons (`engine/godot/SConstruct`, `SCsub` hierarchy).
- Language/toolchain: predominantly C/C++; platform build scripts are Python; Android export uses the Android platform sources and Gradle project.
- Scope: a large source snapshot, not a prebuilt editor executable, runtime binary, or ready-to-use Android export template.
- Repository tree inspection found 7,491 paths under `engine/godot/` in the audited tree. This count is a snapshot, not a promise about future revisions.

**Production decision (2026-12-13): the embedded source is now behind upstream.** Godot 4.8 stable was officially released on 2026-12-10. The official `4.8-stable` tag resolves to commit `6b1d9928daae3867beddb1110a99468b4b09cf34`, whose `version.py` reports `status = "stable"`. The QEngine archive manifest identifies its original archive as Godot 4.8.0 RC, and the embedded `version.py` still reports `status = "rc"`. Therefore, the recommended production baseline is to synchronize `engine/godot/` to the exact official stable tag/commit—not to build production games from the older RC snapshot. Keep the current snapshot and provenance recorded until the stable source sync has been reviewed and verified.

Official source release asset: `godot-4.8-stable.tar.xz`, SHA-256 `c2686fa37cee39830d25424722d9d17a2c942e062efab5792cc0faeae43303d4` (54.3 MB). Verify this hash before extraction and record the exact upstream commit. Do not replace the source tree from an unverified mirror or moving branch.

After sync, rebuild the editor and matching Android export templates from the same stable commit, validate a sample project, export a debug APK and run device tests. Do not mark the engine production-ready before those gates pass.

## 2. Confirmed capability areas

The following are confirmed by source-tree paths, not claims that binaries have already been built or tested.

| Area | Evidence in source tree | What QEngine can orchestrate |
|---|---|---|
| Core runtime | `core/`, `main/` | Project runtime, scene/resource execution, input, object and rendering lifecycle |
| Drivers/rendering | `drivers/`, GLES3/Vulkan and platform drivers | Select renderer based on target hardware and project needs |
| Editor | `editor/` | Editor build, project import, editor-based validation and export configuration |
| Build system | `SConstruct`, `SCsub`, `methods.py`, `platform_methods.py` | Reproducible SCons build profiles and build diagnostics |
| Platform abstraction | `platform/` | Platform-specific build and export capability discovery |
| Android platform | `platform/android/`, Android input handler, export and Gradle sources | Android engine templates and APK/AAB export pipeline once toolchain and templates exist |
| Modules | `modules/` | Inventory built-in engine modules and map project needs to available modules |
| Editor export | `editor/export/` | Export presets, templates, Android export and signing workflow |
| Version metadata | `version.py` | Version pinning and compatibility checks |

A source path is evidence of implementation presence only. Capability states must be recorded independently as: source-present, buildable, built, configured, executable, tested, and production-approved.

## 3. Android facts confirmed from source

From `engine/godot/platform/android/detect.py`:

- Minimum Android API enforced by this source snapshot: **24**.
- Android NDK version expected by this source snapshot: **29.0.14206865**.
- SDK root is discovered from `ANDROID_HOME` or `ANDROID_SDK_ROOT`.
- Supported architecture identifiers include `arm32`, `arm64`, `x86_32`, and `x86_64`.
- The default Android build flags in this detector are `arch=arm64` and `target=template_debug`.
- `generate_android_binaries` / `generate_apk` is an optional SCons setting that invokes Gradle to generate Android binaries after building the Android library.
- The build detector can install the expected NDK using Android SDK command-line tools if the configured SDK is available.

These are engine-source defaults, not a complete release policy. QEngine must read and validate the actual Gradle configuration, Android SDK platform/build-tools, Java/JDK compatibility, export templates, and Android project requirements before building. Never assume the SDK/NDK/JDK is installed just because source support exists.

## 4. What is not yet verified

Do not claim any of the following until the relevant job is executed and evidence is saved:

- Successful native build of the embedded Godot editor.
- Successful Android debug or release template build.
- A matching Godot export-template package installed for the chosen engine build.
- Android SDK, command-line tools, platform-tools, build-tools, JDK, and NDK installed and compatible.
- A working game project template or reusable QEngine gameplay framework.
- Successful APK/AAB export, signing, installation, launch, touch/input, lifecycle, performance, or thermal testing on a physical Android device.
- iOS export or signing readiness.
- MungilEngine or other imported plugin pack redistribution rights. Check `THIRD_PARTY_NOTICES.md` and provenance; do not ship assets/plugins with unclear licenses.

## 5. Toolchain contract for the future runner

The runner must detect and report, not guess:

1. Host OS/architecture and available CPU, RAM, disk.
2. Exact Godot source commit and version metadata.
3. Python and SCons versions required by this source revision.
4. C/C++ compiler and linker versions.
5. Android SDK root, installed platforms, build-tools and command-line tools.
6. Android NDK version matching the source snapshot.
7. JDK version required by the Gradle wrapper and Android Gradle Plugin in the embedded Android project.
8. Export-template version/hash matching the engine build.
9. Available renderer/backend and target ABIs.
10. License/notice manifest and artifact provenance.

Prefer a pinned container/toolchain image and cached immutable dependencies. Store cache keys using OS, architecture, Godot commit, SCons/compiler, SDK/NDK/JDK and build flags. Never cache signing keys or credentials.

## 6. Engine upgrade policy

- Pin the engine source commit; do not follow a moving branch at build time.
- Upgrade only through a dedicated change with upstream release notes, compatibility analysis, clean engine build, template regeneration, sample-project regression tests, and Android device smoke test.
- Treat project format changes and export-template mismatches as explicit migration risks.
- Keep local QEngine engine patches isolated, documented, and rebased deliberately.
- Keep upstream Godot code as unmodified as possible; prefer scripts, templates, plugins and project-level code for QEngine features.
- Preserve MIT license and all applicable third-party notices when distributing engine binaries.


## 7. Additional Android Gradle configuration confirmed

The audited `engine/godot/platform/android/java/app/config.gradle` confirms:

- Android Gradle Plugin: `8.13.2`.
- Compile SDK: `36`.
- Target SDK: `36`.
- Minimum SDK: `24`.
- Android build-tools: `36.1.0`.
- Java compatibility: `JavaVersion.VERSION_17`.
- Kotlin: `2.1.21`.
- Android NDK: `29.0.14206865`.

The NDK and min-SDK values agree with `platform/android/detect.py`. These are the checked-in project settings for this source snapshot. A runner must still verify installed packages and Gradle wrapper compatibility at runtime; the configuration file does not prove the host has these dependencies installed.


## 8. Stable-source synchronization record and next procedure

- Official release: https://github.com/godotengine/godot/releases/tag/4.8-stable (published 2026-12-10).
- Official tag: `4.8-stable`.
- Exact tag commit: `6b1d9928daae3867beddb1110a99468b4b09cf34`.
- Official source archive: `godot-4.8-stable.tar.xz`.
- Published SHA-256: `c2686fa37cee39830d25424722d9d17a2c942e062efab5792cc0faeae43303d4`.
- Current QEngine source archive remains the earlier 4.8.0 RC snapshot; stable source synchronization is **planned, not yet performed**.

Recommended controlled sync:
1. Download the official source asset over HTTPS and verify the published SHA-256.
2. Resolve and record the tag commit; verify `version.py` says `status = "stable"`.
3. Extract to a temporary directory, validate archive paths, source tree completeness, required third-party files and license notices.
4. Compare the existing RC tree against stable source and identify local patches/changes before replacement.
5. Replace `engine/godot/` on a dedicated branch, update `Compressedfile.zip` only if its role and storage cost remain justified, and update `SOURCE_ARCHIVES.md`.
6. Build a pinned editor/headless binary and Android debug/release templates from the same commit.
7. Run engine/project import tests, sample project tests, Android export, emulator install/launch, then physical-device smoke tests.
8. Merge only after source integrity, licensing, CI and build evidence are reviewed.

References:
- https://docs.godotengine.org/en/stable/engine_details/development/compiling/compiling_for_android.html
- https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html

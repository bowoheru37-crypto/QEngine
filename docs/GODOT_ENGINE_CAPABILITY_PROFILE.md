# QEngine Godot Engine Capability Profile

> Audit snapshot: 2026-12-13. Source ref inspected: `feat/repository-aware-prompt-workflow`, commit `c3e4aea3e2ca0521b2b34e74a47a25c0e29c03af`. Revalidate this profile against the current branch before relying on it.

## 1. Verified identity and maturity

- Embedded source root: `engine/godot/`.
- Engine identity from `engine/godot/version.py`: Godot Engine **4.8.0-rc** (`major=4, minor=8, patch=0, status=rc`).
- Build system: SCons (`engine/godot/SConstruct`, `SCsub` hierarchy).
- Language/toolchain: predominantly C/C++; platform build scripts are Python; Android export uses the Android platform sources and Gradle project.
- Scope: a large source snapshot, not a prebuilt editor executable, runtime binary, or ready-to-use Android export template.
- Repository tree inspection found 7,491 paths under `engine/godot/` in the audited tree. This count is a snapshot, not a promise about future revisions.

**Production caution:** the embedded version is a release candidate. Do not label it production-stable or silently upgrade it. Pin the exact Git commit, record its license/third-party notices, run the engine build and game compatibility suite, and decide explicitly whether to retain the RC or move to a verified stable release.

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

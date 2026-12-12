# Godot Engine Capability Profile — Deferred Reference

> **Current project scope:** QEngine work is focused exclusively on the Prompt Studio website and browser-game prompt generation. This document is retained as repository reference only. Do not build, patch, upgrade, compile, or integrate the embedded Godot engine during the current web-game phase.

## Why this document exists

The repository contains `engine/godot/` source. It may be useful in a later phase, but source presence does not establish that a ready-to-run editor, export templates, toolchain, or Android pipeline exists.

## Deferred verification checklist

When (and only when) native Godot work is explicitly reopened:
- Re-audit the current engine source version and exact commit.
- Verify provenance, license and third-party notices.
- Confirm editor/runtime binaries and matching export templates.
- Verify SCons/compiler toolchain and host support.
- Inspect Android Gradle configuration, SDK/NDK/JDK requirements.
- Build from a pinned source revision and generate matching templates.
- Run sample project import, headless tests, export and physical-device validation.
- Record all evidence before claiming production readiness.

## Current guardrail

- Do not modify `engine/godot/` as part of Prompt Studio or browser-game work.
- Do not add Android SDK/NDK/JDK setup, APK/AAB export, iOS signing, or native runner tasks to current milestones.
- Do not route normal browser games to Godot by default. Recommend web-native technology based on project requirements.
- Godot Web export may be considered only as a future, separately scoped option after browser compatibility, payload size, threading/cross-origin isolation, input and deployment constraints are verified.
- Preserve the source tree and its existing license/provenance files unchanged.

This file is not a current engine readiness certification. All claims must be revalidated against the exact repository revision if this scope is reopened.

# QEngine asset-format acceptance matrix

**Audit date:** 2026-12-29  
**Branch:** `integration/qengine-pr119-pr120-reconcile`  
**Delivery:** Draft PR #122  
**Scope:** Existing browser/web asset paths only. This matrix distinguishes format recognition from validated end-to-end support.  
**Current source/test checkpoint:** `5595be6e48ee3e0e4e75e93567a92e58fbc784d6`.  
**Current asset contract:** Project Asset Library intake is still limited to PNG, WebP, GIF, SVG, MP3, OGG, WAV, ADTS AAC, and bounded SMF 0/1 PPQN MIDI. Project ZIP bundle additionally accepts validated project JSON. JPEG, WebM/MP4, GLB/glTF/FBX and standalone TSCN import are not yet end-to-end Project Asset Library capabilities.  
**Current MIDI boundary:** MIDI remains event data, not recorded audio. The browser preview is a bounded simple Web Audio oscillator (maximum 30 seconds / 128 note events), not a General MIDI/soundfont engine. ZIP round-trip preserves source bytes; editing, SMPTE timing and SMF format 2 are unsupported.  
**Exact-head CI:** all six workflows passed on `5595be6e48ee3e0e4e75e93567a92e58fbc784d6`: Build/Deploy artifact `52358701365`; Validate `52358701381`; Secret Scanning `52358701497`; MCP Bridge `52358701350`; Agent API Container `52358701432`; Chromium E2E `52358701579`. Build/Deploy's GitHub Pages deployment/smoke stage was skipped by the PR policy; this is not a live production deployment.  
**Browser/runtime evidence:** root React mobile/game/offline E2E 32/32; IndexedDB asset-store and legacy PWA browser test steps passed; Godot 4.8 headless fixture smoke passed without script/runtime error. The Space Boss Shooter scenario now records a boss defeat, transitions to the next wave and retains its unchanged survival/no-game-over assertions. This CI evidence does not establish physical Android acceptance or Godot Editor visual/material/animation round-trip.  
**Lighthouse (three runs):** Performance 98/99/99 (median 99); Accessibility/Best Practices/SEO 100 each; LCP 1,984.96/1,878.97/1,879.22 ms (median 1,879.22 ms); CLS 0; TBT 0 ms; unused JavaScript 54,265 B (62.17% below 143,445 B baseline); guest-route Firebase Auth transfer 0 B.  
**Delivery status:** PR #122 remains Draft/open and mergeable; `main` remains unchanged. This matrix records the verified intake boundary, not full coverage of every typed format.

## Current implementation boundaries

AAC Project Asset Library support is limited to structurally validated ADTS streams (`.aac`). Containerized AAC such as `.m4a` remains outside this contract; do not infer codec/container support from the shared AAC codec name.

| Format / family | Legacy game attachment parser | Typed asset contract | Project Asset Library intake | Project ZIP bundle | Current acceptance note |
|---|---|---|---|---|---|
| PNG | Recognized | Yes | Yes | Yes | Signature/dimension checks exist; preserve SVG/bitmap safety and size limits. |
| JPEG | Not in legacy picker list | Yes | No | No | Typed contract entry alone does not establish intake support. |
| WebP | Recognized | Yes | Yes | Yes | Signature/dimension checks exist; round-trip still needs explicit fixtures. |
| GIF | Recognized | Yes | Yes | Yes | Animation metadata exists in legacy path; preview and frame/memory limits need acceptance. |
| SVG | Recognized | Yes | Yes | Yes | Sanitizer exists; retain script/style/external-resource adversarial tests. |
| MP3 | Recognized | Yes | Yes | Yes | Audio duration/preview and bounded decode need acceptance. |
| WAV | Recognized | Yes | Yes | Yes | Procedural WAV generation and import exist; validate duration/size and playback lifecycle. |
| OGG | Recognized | Yes | Yes | Yes | Import/preview round-trip requires fixtures. |
| AAC (ADTS) | Recognized | Yes | Yes | Yes | Canonical `audio/aac` contract; bounded ADTS frame walk derives duration and rejects truncated frames, reserved sample-rate indices and mixed-rate streams. Project Library and ZIP round-trip tests added. This is raw ADTS AAC only, not MP4/M4A AAC; browser/device playback compatibility still needs acceptance. |
| MIDI / MID | Recognized, separate MIDI parser | **Yes** | **Yes** | **Yes** | Bounded Standard MIDI File format 0/1 PPQN with strict chunk, VLQ, channel/meta/SysEx event and timing checks. Canonical preview mode `midi` exposes a simple Web Audio oscillator preview (maximum 30 seconds / 128 note events), not a General MIDI/soundfont engine. ZIP round-trip preserves exact source bytes and preview metadata. SMPTE timing, SMF format 2 and editing remain unsupported. |
| WebM | Recognized by legacy parser | Yes | No | No | Container may carry audio and/or video; classify tracks/codecs instead of assuming audio. |
| MP4 | Recognized by legacy parser | Yes | No | No | Video container inspection exists; Project Library and ZIP path absent. |
| GLB | Recognized by legacy parser | Yes | No | No | Preview summary exists; full model parse/render, bounds and mobile memory acceptance remain separate. |
| glTF | Recognized by legacy parser | Yes | No | No | External URI dependencies must be safely packaged or deterministically rejected. |
| FBX | Recognized by legacy parser | Yes | No | No | Summary recognition is not proof of full preview/import/export fidelity. |
| JSON | Recognized for typed/project data | Yes | No (not in media allowlist) | Yes | Validate schema and reference graph; do not treat arbitrary JSON as a trusted asset. |
| ZIP | Project transport/container | N/A | N/A | Yes | Strict preflight exists; enforce path, count, compressed/uncompressed size, ratio, CRC and rollback. |
| TSCN | Generated Godot scene output | No | No | Not as standalone media | Current generated Godot export emits scene files; safe TSCN import/parser is a separate capability. |

## Limits currently visible in source

- Legacy attached game assets: **350 KiB per file**, up to **8 files**, with an aggregate server-side cap of **1.6 MB**.
- Project Asset Library import: **10 MiB per file**; PNG/WebP dimension and pixel limits are enforced in the import inspector.
- Project asset manifest: **50 MiB per asset**, **200 MiB per project**, up to **200 assets**, **1,000 references**, and **128 KiB manifest**.
- Project asset ZIP bundle: **20 MiB compressed archive**, **18 MiB uncompressed**, bounded entry count and compression ratio; ZIP64/encryption/unsafe paths and malformed record structures are rejected.

Limits are distinct by workflow and must not be silently merged or relaxed. Re-evaluate them against browser memory and low-end Android constraints before extending any path.

## Required canonical integration sequence

1. Extend the versioned `QEngineAssetFormat` / kind-to-format contract once, including MIME and explicit capability metadata. Keep compatibility with existing serialized manifests.
2. Implement one signature and structural validator per format; extension and MIME headers are hints only. Bound parsing work, dimensions, duration, frame count, node/material/animation count and decoded memory.
3. Add safe preview adapters: bitmap/SVG, audio, video and 3D. Release object URLs, media elements, workers and GPU resources on replacement, cancellation and unmount.
4. Add project-library persistence and manifest validation only after import fixtures pass. Preserve source bytes/checksum and distinguish normalized/sanitized preview bytes where necessary.
5. Extend ZIP bundle serialization/import with dependencies, normalized paths, size/count/ratio checks, checksum verification and atomic rollback. glTF external references must resolve within the archive or fail closed.
6. Bind assets to scene/map/level/game roles through stable references, not duplicated inline blobs. Preserve existing generated-game compatibility and project identity isolation.
7. Extend Godot export with correct resource paths and generated scene bindings; verify headless export and editor save/reopen where available. Do not infer TSCN import support from TSCN generation.
8. Add malformed/adversarial fixtures, desktop/mobile E2E, cancellation/recovery/quota tests and low-memory profiling before marking any format ACCEPTED.

## Non-goals for this pass

- No broad new media dependency or native runtime introduced.
- No extension-only allowlist expansion.
- No unsafe FBX/TSCN parsing or arbitrary external glTF fetch.
- No claim of live local AI/media inference from source presence alone.

**Tracking:** Issue #36 (asset import/preview/workspace/export), #110 (2D assets), #111 (3D/audio/video), #30 (Mungil and Web IDE lifecycle). Draft PR #122 is the combined current integration surface; `main` remains unchanged.


## Standards and implementation references

- [MIDI Association — Standard MIDI Files](https://midi.org/standard-midi-files): official SMF interchange purpose and specification entry point. This implementation accepts a bounded subset (format 0/1, PPQN) and explicitly rejects format 2 and SMPTE timing.
- [MIDI Association — About MIDI, Part 4: MIDI Files](https://midi.org/about-midi-part-4midi-files): explains that SMF stores time-stamped MIDI instructions/events rather than recorded audio; playback requires a player/sound engine. This is why QEngine stores MIDI as event data and does not expose an HTML audio player.
- [Khronos — glTF 2.0 Specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html): authoritative GLB/glTF scene, buffer, material, skin and animation structure. External URI dependencies must be resolved or safely rejected before ZIP acceptance.
- [Godot — Asset import process](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/import_process.html): imported resource handling and runtime loading constraints.
- [Godot — TSCN file format](https://docs.godotengine.org/en/stable/engine_details/file_formats/tscn.html): scene text format; parsing must validate resource paths, external resources and allowed node/property types rather than trusting arbitrary text.

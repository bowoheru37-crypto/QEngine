# Mungil Language and WebAssembly Toolchain

**Status:** v0.4.0 Universal Portable Language, Ultra-Compact Dual Bytecode (`MGB1` v1 + `MGB2` v2), Zero-Import WebAssembly MVP (`WASM32`), Freestanding Zero-OS-Header ISO C99 Header Emitter (`.h` with `<stdint.h>` only), and Verified `f64`/`bool` Typed-to-Native Bridge (`MUNGIL_TYPED_FUNCTIONS.md`).  
**Scope:** ultra-compact deterministic language, AST constant propagation & inlining & tree-shaking optimizer, dual bytecode VM (`MGB1` backward-compatible + `MGB2` compact varint/`CONST_Q4`/constant-pool encoding), WASM32 native emitter, freestanding C99 header generator, source minifier, capability-based cross-OS/kernel/hardware portability matrix, Web IDE / Workbench / Quality Center integration. See [Mungil Language Handoff](MUNGIL_LANGUAGE_HANDOFF.md) for current integration state.

## Design Philosophy — Synthesis Across Programming Language History

Mungil is designed by extracting proven strengths across computing history while eliminating classic runtime, binary-size, garbage-collection, and OS-lock-in weaknesses:

| Heritage | Strength Adopted | Weakness Eliminated |
|---|---|---|
| **C / Zig** | Zero hidden GC pauses, explicit value semantics, tiny binary footprint, freestanding zero-OS header output (`<stdint.h>` only) | Raw pointer UB, preprocessor fragility, `<stdio.h>`/`<math.h>` OS header coupling |
| **Rust** | Immutable-by-default bindings (`let` vs `let mut`), expression-oriented `if`/`match` blocks, compile-time immutability & loop checks | Heavy borrow-checker complexity and slow builds for compact simulation scripts |
| **Elixir / F# / ML** | Left-to-right data-flow pipes (`x \|> fn(arg)` -> `fn(x, arg)`), ergonomic `match` value dispatch (`0 \| 1 => ...`) | Closures/GC allocation overhead inside tight hot simulation loops |
| **Forth / WASM / BEAM** | Stack VM compactness (`MGB2` 1–2B opcodes), sub-millisecond dispatch, deterministic fuel-metered halting safety | Unreadable RPN syntax (Forth) or heavyweight BEAM runtime |
| **WASI / Capability-Secure Systems** | Zero ambient authority; explicit declared `cap <name>;` capability ports (`pure-math` / `deterministic-sim` / `host-bounded`) | Kernel-specific POSIX/Win32/NDK syscalls breaking cross-OS portability |

Result: **one ultra-small binary** (plus zero-dependency freestanding C99 header and zero-import WASM32 MVP module) that compiles in sub-millisecond time, requires **zero OS/kernel syscalls**, avoids cross-CPU float drift via native `q16()` fixed-point quantization, and runs bit-identically across WebAssembly browsers, Android/iOS WebView, Linux/macOS/Windows x86_64/ARM64/RISC-V hosts, Edge workers, and bare-metal embedded VMs.

## Language v0.4.0 Features (100% Backward Compatible with v0.1 – v0.3)

```mungil
// Mungil v0.4.0 — Zero-Alloc Match, Pipe & Cross-OS Kernel
cap sim.q16;
cap io.deterministic;
const GRAVITY = 9.75;

fn impulse(vel: f64, tier: f64) -> f64 {
  let bonus = match tier {
    0 => 1.0,
    1 | 2 => 1.5,
    _ => 2.25,
  };
  return (vel + GRAVITY * 0.25) * bonus;
}

fn main(tier: f64, steps: f64) -> f64 {
  let mut vel = 12;
  for i in 0..=4 {
    if i >= steps { break; }
    if i == 1 { continue; }
    vel = vel |> impulse(tier) |> clamp(-180, 180);
  }
  assert(vel >= 0);
  return vel |> q16;
}
```

Supported constructs:
- **Constants & Bindings**: top-level `const NAME = constexpr;` (0 runtime bytes via compile-time substitution), `let name = expr;` (immutable by default), and `let mut name = expr;` (`=`, `+=`, `-=`, `*=`, `/=` validated statically).
- **Functions & User Shadowing**: Pure `fn name(p1: f64, ...) -> f64 { ... }` plus parametric `main(...) -> f64` (`run(...)` in WASM32 / `mgl_run(...)` in C99). Declared user functions cleanly shadow built-in intrinsic names if overloaded.
- **Data-Flow & Pattern Matching**: Pipe operator `|>` (zero-overhead AST desugaring into first-argument function/intrinsic calls) and `match expr { pat1 | pat2 => val, _ => fallback }` expression blocks.
- **Control Flow & Safety**: Expression & statement `if cond { ... } else { ... }`, `while cond { ... }`, `for i in start..end { ... }` & inclusive `start..=end`, `break` / `continue` inside loops (checked at compile time), and `assert(cond);` (compile-time proved assertions emit 0 bytes; runtime failures emit `TRAP` in MGB2 and WASM `unreachable`).
- **Operators**: `+`, `-`, `*`, `/`, `%`, unary `-`, `!`, `==`, `!=`, `<`, `<=`, `>`, `>=`, short-circuit `&&`, `||`.
- **28 Deterministic Portable Intrinsics** (parity across JS VM, MGB2, WASM32 MVP, and freestanding C99):
  - Core math: `abs`, `min`, `max`, `clamp`, `lerp`, `sqrt`, `floor`, `ceil`, `round`
  - Fixed-point & hashing: `q16`, `rebase`, `step_hash`
  - Trigonometry & geometry: `sin`, `cos`, `tan`, `wrap_angle`, `atan2`, `hypot`, `dot2`, `dist2`
  - Calculus & signal helpers: `smoothstep`, `deriv_step`, `integ_step`, `sq`, `sign`, `fract`, `step`, `fma`
- **Comments**: `// line` and `/* block */`.

## Optimization Pipeline & Extreme Compactness (Source -> MGB2 -> WASM32 -> C99)

1. **`minifyMungilSource()`**: strips comments, redundant whitespace, and trailing semicolons before `}` (for `MUNGIL_V4_UNIVERSAL_PRESET`: `519 B` -> `338 B`).
2. **AST Constant Propagation & Algebraic Reduction**: evaluates `const` declarations, immutable `let` numeric bindings, pure `match`/`if`, `--x`, `x + 0`, `x * 1`, `x * 0`, `fma(a, b, 0)` at compile time.
3. **Dead-Code & Dead-Let Stripping**: removes unreachable statements after `return`/`break`/`continue`, removes always-true compile-time `assert(1)`, and strips unused pure immutable `let` bindings.
4. **Small Pure Leaf Inlining & Dead-Function Tree Shaking**: inlines single-return leaf helper functions (`<= 14` AST nodes) and prunes unreachable helper functions from `MGB2`, `WASM32`, and `C99` outputs.
5. **Ultra-Compact MGB2 Encoding (`consts`, varints, inline Q4)**:
   - `CONST_ZERO` (`0x00`), `CONST_ONE` (`0x01`), `CONST_NEG_ONE` (`0x02`) — 1 byte
   - `CONST_I8` (`0x03`) — 2 bytes signed integer
   - `CONST_Q4` (`0x06`) — 2 bytes dyadic 1/16th fractions (`0.25`, `0.5`, `1.5`, `2.25`, `2.4375`, `-0.5`, etc.), avoiding 5–9 byte constant pool slots
   - `CONST_VARINT` (`0x04`) ZigZag SLEB32, deduplicated `constPool` (`0x05`), 1-byte `GET_LOCAL_0..3` / `SET_LOCAL_0..3`, 10-byte FNV-1a header.
   - Example: `MUNGIL_V4_UNIVERSAL_PRESET` compiles to **`154 B` MGB2**, **`354 B` standalone WASM32 MVP**, and **`1,700 B` freestanding C99 header**.
6. **Freestanding ISO C99 Emitter (`emitMungilPortableC99`)**:
   - Emits self-contained `.h` header using `#include <stdint.h>` **only** (zero `<stdio.h>`, `<stdlib.h>`, `<math.h>`), prefix-scoped include guards (`MUNGIL_<PREFIX>KERNEL_H`), transitive-only intrinsic emission, optional fuel-meter loop guards, and verified `-Wall -Wextra -Werror` compilation under `gcc -std=c99`.

Legacy `MGB1` v1 (`compileMungil` on pure v0.1 source without compact flags) remains untouched for 100% backward compatibility.

## Cross-Platform / Cross-Hardware / Cross-Kernel / Cross-OS Matrix

`analyzeMungilPortability()` reports two contract views:
1. Backward-compatible 3-target `targetMatrix` (`wasm32-mvp`, `mgb2-vm`, `qengine-fixed-step`).
2. Full 5-layer `universalTargets` matrix:
   - `wasm32-mvp` (`browser-edge`: Chrome/Safari/Firefox/PWA, Cloudflare Workers, Wasmtime)
   - `mgb2-vm` (`embedded-mcu`: Node/Deno/Bun, Web Workers, ESP32/RP2040/Cortex-M stack VMs)
   - `c99-freestanding` (`native-os`: Linux/macOS/Windows/Android NDK/iOS/FreeBSD/Bare-Metal across x86_64, ARM64, RISC-V 64, ARMv7)
   - `qengine-fixed-step` (`kernel-abi`: QEngine lockstep replay ABI with IEEE-754 parity)
   - `wasi-capability-sandbox` (`sandbox`: explicit `cap <port>;` manifest + fuel ceiling, zero ambient OS syscalls)

## Web Audiovisual Backend (`HTML / CSS / JS / SVG / Web AudioWorklet`)

Added on `2026-12-23` inside canonical `src/lib/mungilToolchain.ts` (re-exported via `src/lib/workspaceAdapter.ts`), reusing the existing parser, optimizer, and intrinsic collector with zero external runtime dependencies:

- **`MUNGIL_V4_AV_PRESET`**: demonstrates `cap audio.dsp; cap visual.canvas;`, `harmonic_osc`, and `main(phase: f64, mod: f64) -> f64` using `wrap_angle`, `sin`, `cos`, `smoothstep`, `fract`, `lerp`, `clamp`, and `q16`.
- **`emitMungilWebJsModule(source, options?)`**: zero-dependency ES Module exporting `MUNGIL_META`, `run`, `sampleWave`, and `createMungilWebModule` (prefers WASM32 with pure JS fallback, fuel-metered loops, `assert` traps, and reserved-word-safe identifier escaping via `safeJsIdent`).
- **`emitMungilWebAudioWorklet(source, options?)`**: Web Audio `AudioWorkletProcessor` (`registerProcessor`) with `frequency`/`gain`/`mod` `parameterDescriptors`, `port.onmessage` control updates, finite/soft-clip guard, and click-free envelope.
- **`emitMungilWebSvgLayer(source, options?)`**: procedural `<svg>` waveform sampled directly from compiled `MGB2` bytecode (standard `xmlns="http://www.w3.org/2000/svg"`, XML-escaped text, zero `<script>`, zero external URLs).
- **`emitMungilWebAudiovisualBundle(source, options?)`**: emits a 15-file Web Media & WebGL package (`index.html`, `styles.css`, `logic.js`, `audio-worklet.js`, `audio-spatial-3d.js`, `media-webp-webm.js`, `visual.svg`, `shader-2d.glsl`, `shader-3d.glsl`, `webgl-runtime.js`, `video-recorder.js`, `video-timeline.vtt`, `media-manifest.json`, `manifest.webmanifest`, `source.min.mgl`) with `media-manifest.json` schema `qengine.mungil.web-media/v2` plus a sandboxed `previewHtml` with mode switching (`WebGL 3D` / `WebGL 2D` / `Canvas 2D`), pointer-linked listener orbit, live AudioWorklet & 3D HRTF Surround playback (`Putar Audio 3D`, `360° Orbit HRTF` / `Front Stage Wide` / `Dome Ambient`, reverb & orbit speed sliders), `Snapshot WebP` (PNG fallback), `Snapshot PNG`, muxed `Rekam WebM` (`MediaRecorder` combining video + `spatialEngine.getAudioStream()`), `prefers-reduced-motion`, and `<360px`-safe responsive CSS.
- **`MUNGIL_V4_WEBGL_3D_PRESET`**: WebGL 2D/3D raymarched SDF & audio-reactive preset (`cap audio.dsp; cap visual.webgl2d; cap visual.webgl3d; cap video.timeline;`).
- **`MUNGIL_V4_SURROUND_3D_PRESET`**: 3D surround ambient audio + WebGL 3D + WebP/WebM preset (`cap audio.dsp; cap audio.spatial3d; cap visual.webgl3d; cap media.webp; cap media.webm;`).
- **`emitMungilWebWavBytes(source, options?)`**: pure-JS 16-bit mono PCM `RIFF/WAVE` (`.wav`) encoder with click-free fade and soft-clip guard.
- **`emitMungilWebSurroundWavBytes(source, options?)`**: pure-JS 2-channel stereo interleaved 16-bit PCM `RIFF/WAVE` (`surround-3d.wav`, `byteRate = sampleRate * 4`, `blockAlign = 4`) featuring binaural ITD delay line, constant-power ILD surround panning, orbiting harmonic beds, pink-filtered air noise, cross-fed stereo ambient echo tail, soft-clip `tanh`, and click-free ADSR fade.
- **`emitMungilWebPngBytes(source, options?)`**: pure-JS RGBA PNG encoder (valid PNG signature, `IHDR`, stored-DEFLATE `IDAT` with Adler-32, `IEND`, CRC-32 per chunk) rendering deterministic interference + wave glow textures.
- **`emitMungilWebGl2dShader(source)` & `emitMungilWebGl3dShader(source)`**: Mungil-to-GLSL ES 1.00 transpiler (bounded 64-step loops, hoisted `match_expr` scrutinees, reserved-word escaping, guarded `/` & `%`) emitting fullscreen audio-reactive 2D quad shaders and 3D raymarched SDF shaders (tetrahedral normals, Blinn-Phong + Fresnel rim, ground grid, exponential fog, ACES-style tone mapping).
- **`audio-spatial-3d.js` (`createMungilSpatialSurroundEngine`)**: browser-native 3D surround sound ambient synthesizer with safe `AudioListener` updates, 4 HRTF `PannerNode` orbiting layers (sub-drone, harmonic shimmer, pink-noise atmosphere, elevated beacon), procedural stereo `ConvolverNode` reverb IR, `DynamicsCompressorNode`, `AnalyserNode`, and `MediaStreamAudioDestinationNode` (`getAudioStream()`) supporting `surround-360`, `front-stage`, and `dome-ambient`.
- **`media-webp-webm.js`**: exports `detectWebMediaCodecs()`, `encodeCanvasToWebP(canvas, quality)`, `downloadCanvasWebP(canvas, filename, quality)` (with PNG fallback), and `createMuxedWebMRecorder(canvas, audioStream, options)` prioritizing `video/webm;codecs=vp9,opus` -> `vp8,opus` -> `vp9` -> `vp8` -> `webm` -> `mp4`.
- **`emitMungilWebVideoVtt(source, options?)`, `webgl-runtime.js`, `video-recorder.js`**: synchronized `WEBVTT` cue sheet, zero-dependency WebGL2/WebGL1 runtime with `webglcontextlost`/`webglcontextrestored` handling and Canvas 2D fallback, plus `canvas.captureStream(fps)` + `MediaRecorder` WebM/MP4 recorder helper with muxed audio flag (`hasAudio`), `getElapsedMs()`, `durationMs`, and track cleanup.
- **WASM32 Nested-Intrinsic Fix (`encodeWasmProgram`)**: fixed shared temp-local (`tmpA`–`tmpE`) clobbering across nested calls in `step`, `lerp`, `rebase`, `step_hash`, `atan2`, `hypot`, `dot2`, `dist2`, `smoothstep`, and `deriv_step` by evaluating all `expr.args` onto the WASM operand stack before popping into local slots. Verified bit-exact parity across `MGB2`, `WASM32`, and emitted JS ES Module (`v4-av`, `v4-av-wrap`, `v4-webgl-3d`, `v4-surround-3d`, `v3-physics`, `v4-universal`, `js-reserved-ident`).

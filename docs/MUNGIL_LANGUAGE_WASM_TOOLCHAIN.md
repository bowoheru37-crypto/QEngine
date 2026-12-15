# Mungil Language and WebAssembly Toolchain

**Status:** v0.3.0 Portable Language & Dual Bytecode (`MGB1` v1 + `MGB2` v2) + WebAssembly MVP/WASM32 emitter + experimental `f64`/`bool` typed functions frontend (`MUNGIL_TYPED_FUNCTIONS.md`).  
**Scope:** ultra-compact deterministic language, AST constant folding & strength reduction, dual bytecode VM (`MGB1` backward-compatible + `MGB2` compact varint/constant-pool encoding), WASM32 native emitter, capability-based cross-platform portability matrix, Web IDE / Workbench integration. See [Mungil Language Handoff](MUNGIL_LANGUAGE_HANDOFF.md) for current PR/integration state.

## Design Philosophy — Synthesis Across Programming Language History

Mungil is designed by extracting proven strengths across computing history while eliminating their classic runtime, binary-size, and OS-lock-in weaknesses:

| Heritage | Strength Adopted | Weakness Eliminated |
|---|---|---|
| **C / Zig** | Zero hidden GC pauses, explicit value semantics, predictable tiny binaries, direct target parity | Raw pointer UB, preprocessor fragility, OS header coupling |
| **Rust** | Immutable-by-default bindings (`let` vs `let mut`), expression-oriented control flow, compile-time safety | High borrow-checker tax and slow compiles for rapid gameplay scripts |
| **Forth / WASM / BEAM** | Stack VM compactness, sub-millisecond dispatch, deterministic reduction/fuel metering | Unreadable RPN syntax (Forth) or heavyweight beam runtime |
| **LuaJIT / Go** | Minimalist intuitive syntax, battery-included math/gameplay workflow, fast iteration | Large runtime footprint (Go) or GC pauses & ambient host globals (Lua) |
| **WASI / Capability-Secure Systems** | Zero ambient authority; explicit declared `cap <name>;` capability ports | Kernel-specific POSIX/Win32/NDK syscalls breaking cross-OS portability |

Result: **one ultra-small binary** that compiles in sub-millisecond time, requires **zero OS/kernel syscalls**, avoids cross-CPU float drift via native `q16()` fixed-point quantization, and runs identically across WebAssembly browsers, Android ARM64 WebView, Linux/macOS/Windows x86_64/ARM64 hosts, Edge workers, and resource-constrained embedded VMs.

## Language v0.2 Features (100% Backward Compatible with v0.1)

```mungil
cap time.dt;
cap sim.q16;

fn accelerate(vel: f64, acc: f64, dt: f64) -> f64 {
  return clamp(vel + acc * dt, -240, 240);
}

fn main(dt: f64) -> f64 {
  let mut speed = 12;
  for i in 0..4 {
    speed = accelerate(speed, 18, dt);
  }
  return q16(if speed > 20 { speed } else { 20 });
}
```

Supported constructs:
- **Bindings**: `let name = expr;` (immutable by default) and `let mut name = expr;` (`=`, `+=`, `-=`, `*=`, `/=` validated at compile time).
- **Functions & Parameters**: Pure `fn name(p1: f64, ...) -> f64 { ... }` plus parametric `main(...) -> f64` (`run(...)` in WASM).
- **Control Flow**: Expression & statement `if cond { ... } else { ... }`, bounded `while cond { ... }`, and `for i in start..end { ... }` protected by deterministic fuel/gas metering.
- **Operators**: `+`, `-`, `*`, `/`, `%`, unary `-`, `!`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `&&`, `||`.
- **Portable Math & Engine Intrinsics** (native 1-byte/inline WASM32 + VM parity): `abs`, `min`, `max`, `clamp`, `lerp`, `sqrt`, `floor`, `ceil`, `round`, `q16`, `rebase`, `step_hash`.
- **Comments**: `// line` and `/* block */`.

## Optimization Pipeline & MGB2 Ultra-Compact Format

Every `compileMungilOptimized()` / v0.2 build runs deterministic optimization passes before emission:
1. **Constant Folding & Algebraic Strength Reduction** (`(100 + 35) * 1` -> `135`, `--x` -> `x`, `x + 0` -> `x`).
2. **Dead-Branch Elimination** (`if 1 > 0 { a } else { b }` -> `a`).
3. **Deduplicated Constant Pool + 1-to-2 Byte Compact Immediates**:
   - `0` -> `0x00` (1B), `1` -> `0x01` (1B), `-1` -> `0x02` (1B), signed `int8` -> `0x03 <i8>` (2B), ZigZag varint -> `0x04 <uleb>` (2–5B), `float32` / deduplicated `constPool` index -> `0x05 <idx>`.
   - 1-byte compact local slot opcodes `GET_LOCAL_0..3` (`0x20..0x23`) & `SET_LOCAL_0..3` (`0x25..0x28`).
   - 10-byte compact header (`MGB2` magic + flags + FNV-1a-32 checksum + ULEB128 payload length) vs 16-byte `MGB1` header + 9-byte literals.

Legacy `MGB1` v1 (`compileMungil` on pure v0.1 source without compact flags) remains untouched for full backward compatibility.

## Cross-Platform / Cross-Hardware / Cross-Kernel Matrix

The exported `analyzeMungilPortability()` diagnostic verifies compatibility across:
- `wasm32-mvp` (Chromium/Firefox/Safari, Android ARM64 WebView, Cloudflare/Edge Workers, Wasmtime/Wasmer)
- `mgb2-vm` (Node/Deno/Bun/Server, Web Worker, Zero-WASM / Embedded MCU stack VM)
- `qengine-fixed-step` (Q16.16 deterministic lockstep simulation across x86_64, ARM64, RISC-V; Linux, Windows, macOS, Android, iOS, Bare-Metal)

## Milestone Reconciliation (v0.1 – v0.3.0)

- **v0.1 – v0.2 (Production Core):** `MGB1` + `MGB2` ultra-compact bytecode, constant-folding/strength-reduction optimizer, WASM32 native emitter, capability-based portability analyzer, Web IDE & Quality Center integration.
- **v0.3.0 Extensions:** Experimental bounded `f64`/`bool` typed IR & function programs (`src/lib/mungilTypedIR.ts`, `mungilTypedFunctions.ts`, `mungilTypedCompiler.ts`), dedicated Mungil Workbench view (`MungilWorkbenchView.tsx`), parser-grade SVG sanitizer, validated world document contracts (`qengine.scene/v1`, `qengine.map/v1`, `qengine.level/v1`), and project asset intake/manifest persistence.
- **Typed Functions Spec:** See [Mungil Typed Functions](MUNGIL_TYPED_FUNCTIONS.md) for current bounds and serialization rules (separate from production `MGB1`/`MGB2`/`WASM32` ABI until promoted).


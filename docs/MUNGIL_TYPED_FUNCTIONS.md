# Mungil Typed Functions (`f64`/`bool` IR & Verified Native Lowering Bridge)

This module adds bounded named functions to the provider-independent `f64 | bool` typed frontend (`src/lib/mungilTypedIR.ts`, `mungilTypedParser.ts`, `mungilTypedFunctions.ts`, `mungilTypedRuntime.ts`, `mungilTypedCompiler.ts`) with full backward compatibility alongside `MGB1` v0.1, `MGB2` v0.4, `WASM32`, and freestanding `C99`.

## Source syntax

A function program uses one outer program block. Function declarations must precede the entry expression.

~~~mungil
{
  fn square(n: f64) -> f64 {
    n * n
  }

  fn dist_sq(dx: f64, dy: f64) -> f64 {
    square(dx) + square(dy)
  }

  {
    let threshold: f64 = 30;
    dist_sq(3, 4) < threshold && true
  }
}
~~~

- Parameter annotations and return annotations are mandatory.
- Function bodies are blocks (`let` bindings, expressions, unary/binary ops, typed calls).
- The entry expression is evaluated after declarations.
- Calls may target earlier functions or the current function (direct recursion).
- Forward references and mutual recursion are rejected during static checking.
- Functions cannot capture caller or outer lexical variables.
- Functions have no host callbacks, imports, I/O, or nondeterministic capabilities.

## Limits

| Resource | Default / hard ceiling |
|---|---:|
| Functions | 64 |
| Parameters per function | 16 |
| Total parameters | 256 |
| Call depth | 32 |
| Expression nodes | 512 |
| Expression depth | 64 |
| Runtime fuel | 1,024 default; 1,000,000 hard ceiling |
| Lexical bindings | 128 |

Caller overrides are normalized and clamped to hard ceilings. Program node budget is aggregate across all function bodies and the entry expression. Runtime fuel counts call nodes, argument expressions, and function-body execution.

## API

- `parseMungilTypedProgramSource(source, limits)`
- `checkTypedProgram(program, limits)`
- `normalizeTypedProgram(untrustedProgram, limits)`
- `optimizeTypedProgram(program, limits)`
- `runTypedProgram(program, runtimeLimits)`
- `compileMungilTypedProgramSource(source, limits)`
- `runMungilTypedProgramSource(source, parserLimits, runtimeLimits)`
- `lowerTypedProgramToMungilSource(program)` — lowers verified `f64`/`bool` `TypedProgram` ASTs with shadowed-safe alpha-renaming into canonical Mungil v0.4 source (`bool` normalized cleanly onto deterministic `0`/`1` `f64` values)
- `compileMungilTypedProgramToNative(source, parserLimits, runtimeLimits)` — executes the typed IR interpreter **and** compiles/verifies the lowered program through native `MGB2` bytecode, zero-import `WASM32`, minified `.min.mgl`, and freestanding `C99`, asserting exact numeric/boolean parity (`parityVerified`)

The legacy expression-only APIs (`parseMungilTypedSource`, `runTypedMungilIR`) remain intact. A call expression executes through the typed-program runtime or lowers cleanly via `compileMungilTypedProgramToNative`.

## Runtime and optimizer guarantees

- Call arguments evaluate left-to-right, exactly once.
- Each invocation receives a fresh parameter frame; local block scopes are nested inside that frame.
- Fuel and call depth are checked independently.
- The optimizer may fold pure argument expressions while preserving call semantics and evaluation order.
- Function declarations are checked in source order; each function sees earlier signatures and itself only.

## Native Backend Lowering (v0.4.0 Bridge)

Statistically validated `TypedProgram` graphs now compile directly down to native `MGB2` compact bytecode, standalone `WASM32`, and freestanding ISO `C99` headers via `compileMungilTypedProgramToNative()`:
- **Parity Verified:** `compileMungilTypedProgramToNative` runs the typed interpreter (`runMungilTypedProgramSource`) and native `MGB2`/`WASM32` execution side-by-side (`1` for `true`, `0` for `false`, `<= 1e-12` tolerance) before surfacing lowered `.mbc`/`.wasm` artifacts in `MungilWorkbenchView` and `QualityCenterView`.
- **Direct Shadowing Safety:** inner `let` bindings that shadow parameter/outer variable names within a typed function block are uniquely alpha-renamed (`_s1`, `_s2`, ...) during lowering to preserve exact lexical semantics without mutating outer bindings.

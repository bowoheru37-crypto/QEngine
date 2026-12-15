# Mungil Typed Functions (Experimental Frontend)

This module adds bounded named functions to the provider-independent f64 | bool typed frontend. It is intentionally separate from the production Mungil toolchain and does not change MGB1 v0.1, MGB2, or WASM32.

## Source syntax

A function program uses one outer program block. Function declarations must precede the entry expression.

~~~mungil
{
  fn sum(left: f64, right: f64) -> f64 {
    left + right
  };

  fn isReady(flag: bool) -> bool {
    flag
  };

  sum(20, 22)
}
~~~

- Parameter annotations and return annotations are mandatory.
- Function bodies are blocks.
- The entry expression is evaluated after declarations.
- Calls may target earlier functions or the current function (direct recursion).
- Forward references and mutual recursion are rejected.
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

- parseMungilTypedProgramSource(source, limits)
- checkTypedProgram(program, limits)
- normalizeTypedProgram(untrustedProgram, limits)
- optimizeTypedProgram(program, limits)
- runTypedProgram(program, runtimeLimits)
- compileMungilTypedProgramSource(source, limits)
- runMungilTypedProgramSource(source, parserLimits, runtimeLimits)

The legacy expression-only APIs (parseMungilTypedSource, runTypedMungilIR) remain expression-only. A call expression must be executed through the typed-program runtime so the function registry and isolated frames are available.

## Runtime and optimizer guarantees

- Call arguments evaluate left-to-right, exactly once.
- Each invocation receives a fresh parameter frame; local block scopes are nested inside that frame.
- Fuel and call depth are checked independently.
- The optimizer may fold pure argument expressions but preserves call nodes and argument order.
- Function declarations are checked in source order; each function sees earlier signatures and itself only.

## Backend boundary

This frontend is interpreter-only in this milestone. It does not lower bool values or typed function signatures to the existing numeric MGB2/WASM32 ABI. Do not claim native backend support until a separate ABI/lowering design and parity test suite are approved.

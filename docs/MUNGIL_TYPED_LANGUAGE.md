# Mungil Typed Source and Interpreter (Experimental)

**Status:** experimental typed-source slice, separate from the stable MGB1 v0.1 arithmetic compiler.
**Implementation:** `src/lib/mungilTypedParser.ts`, `src/lib/mungilTypedIR.ts`, `src/lib/mungilTypedRuntime.ts`, and `src/lib/mungilTypedCompiler.ts`.

## Implemented pipeline

```text
typed source
  -> bounded lexer/parser
  -> typed IR
  -> semantic/type/scope validation
  -> deterministic constant folding
  -> bounded interpreter
  -> f64 | bool result
```

The entry points are `compileMungilTypedSource(source)` and `runMungilTypedSource(source)`. The compiler returns the original and optimized IR plus structured diagnostics. The runner executes the optimized IR with a deterministic step budget. Neither entry point changes the MGB1 encoder, decoder, VM, bytecode version, or existing arithmetic source grammar.

## Current syntax

```mungil
{
  let score: f64 = 40;
  let ready: bool = true;
  ready && (score + 2 < 50)
}
```

Supported types: `f64` and `bool`.

Supported expressions:
- finite decimal numeric literals and `true` / `false`;
- lexical `let` bindings, optional `f64` / `bool` annotations and nested block scopes;
- unary numeric minus;
- `+`, `-`, `*`, `/`, `<`, `==`, `&&`, and `||`;
- parentheses, semicolon-separated block expressions and line comments beginning with `//`.

Precedence is conventional: `||`, `&&`, `==`, `<`, additive, multiplicative, unary, primary. Binary operators are left-associative. Logical operators are short-circuiting in the interpreter.

A block evaluates its expressions in order and returns the value of its final expression. A `let` binding is visible only in its current lexical block and nested blocks. Nested scopes may shadow outer bindings; duplicate names in the same block are rejected. Assignment and mutation are not implemented.

## Safety and deterministic limits

Parser defaults: source 16 KiB, 4,096 tokens, 512 IR nodes, depth 64 and 128 bindings. Runtime defaults: 1,024 evaluated nodes (fuel), depth 64 and 128 bindings. Positive safe-integer overrides may lower or raise these budgets; invalid overrides fall back to defaults.

The interpreter has no filesystem, network, process, clock, randomness, dynamic evaluation, imports, host functions, or ambient capabilities. It rejects invalid typed IR, unbound names, incompatible operands, division by zero and non-finite arithmetic results. Fuel and depth checks bound execution work. Logical short-circuiting avoids evaluating unreachable right-hand expressions.

The optimizer folds finite numeric and boolean literal expressions. Division by zero and non-finite folds are retained as runtime operations so that execution reports a deterministic error rather than silently changing semantics.

## Verification

The dedicated suites are:
- `server/mungilTypedIR.test.ts`
- `server/mungilTypedParser.test.ts`
- `server/mungilTypedRuntime.test.ts`
- `server/mungilTypedCompiler.test.ts`

They are included in `bun run test:planning-adapter`, which is part of the QEngine validation workflow.

## Explicit non-goals / remaining work

This slice does not yet provide functions, function calls, return statements in typed source, modules/imports, strings, collections, structs, user-defined types, pattern matching, control-flow statements, loops, mutation, closures, generics, macros, debugger/source maps, a stable standard library, typed-to-MGB1 code generation, a new compact bytecode format, or a sandboxed WASM runtime. The typed interpreter is a separate experimental execution path; it does not imply that typed programs can be exported as MGB1 or WASM.

The existing MGB1 v0.1 toolchain remains the stable, bounded numeric compiler/VM and its bytecode format remains unchanged.


## Untrusted IR boundary hardening

The `checkTypedIR` function now performs a bounded object-graph preflight before semantic traversal. It rejects malformed node shapes, unsupported node kinds, cyclic/shared object references, non-plain objects, accessor-backed fields and over-budget depth/node graphs with structured diagnostics. Accessor properties are inspected through property descriptors and are never invoked. This protects callers that construct or deserialize IR directly instead of using the source parser. Literal annotation mismatches and unknown operators still reach semantic validation and retain their specific diagnostics.


## Optimizer input boundary

The exported `optimizeTypedIR` entry point validates caller-supplied IR before recursive folding. It applies a fixed structural ceiling (512 nodes, depth 64, 128 bindings), rejects malformed/cyclic/shared/accessor-backed graphs through the same IR checker, and never invokes accessor getters. This prevents direct optimizer callers from bypassing the parser's source limits.

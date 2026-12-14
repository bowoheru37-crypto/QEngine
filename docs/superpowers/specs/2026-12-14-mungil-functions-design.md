# Mungil Typed Functions — Design

Status: proposed implementation contract
Date: 2026-12-14
Scope: isolated typed-source frontend/runtime; MGB1 v0.1 remains unchanged.

## Goal

Add named, statically typed functions and calls to the experimental typed language. Functions remain deterministic and capability-free. Parsing, validation, optimization and execution remain bounded. This milestone excludes modules, imports, host functions, dynamic dispatch, closures, mutable variables and bytecode generation.

## Initial syntax

```mungil
{
  fn add(left: f64, right: f64) -> f64 {
    left + right
  }

  add(20, 22)
}
```

- Declaration: `fn name(param: type, ...) -> type { expression }`.
- Parameter and result types: `f64` and `bool`.
- The final expression of a non-empty function body is its implicit return value; no `return` statement yet.
- Calls are statically resolved positional calls: `name(expr, ...)`.
- Declarations are allowed only in the outermost source block; functions are not first-class values.
- Calls may target earlier declarations or the current function (direct recursion). Forward and mutual recursion are deferred.
- Names follow the existing bounded identifier grammar. Duplicate function and parameter names are errors.
- Functions cannot capture outer local bindings; bodies can reference parameters and their own function name only.

## IR contract

Add `function` nodes (name, ordered parameter descriptors, body block, result type) and `call` nodes (target name, ordered arguments, result type). Function signatures live in a bounded environment separate from variable scopes. Register a function's signature before checking its body to permit direct recursion. Calls validate existence, exact arity, argument types and result annotation.

Structural preflight must inspect parameter descriptors, body and call arguments using existing plain-object/accessor/cycle defenses. Add explicit function-count, per-function parameter-count and total-parameter budgets. The public optimizer validates once, then a private recursive helper optimizes function bodies and arguments.

## Runtime contract

- Store validated definitions in a dedicated function environment, never as ordinary values.
- Evaluate arguments left-to-right exactly once; create a fresh parameter scope; execute the body; discard the scope on return.
- Every call and evaluated expression consumes fuel.
- Enforce a separate call-depth ceiling before entering a body. Direct recursion is allowed only within both limits.
- No host callbacks or ambient capabilities: no clock, randomness, filesystem, network, process access, dynamic eval/import or reflection.
- Numeric results must remain finite; division by zero remains an error. Runtime diagnostics should identify function and call span when available.

## Diagnostics

Stable codes are required for duplicate/invalid declarations, duplicate parameters, unknown function, arity mismatch, argument/result type mismatch, forbidden nested declaration, function/parameter budget exhaustion, and call-depth/fuel exhaustion. Parser diagnostics preserve source offsets; IR diagnostics use stable paths; runtime diagnostics do not leak host exception details.

## Resource limits

Initial defaults: 64 functions, 16 parameters per function, 256 total parameters, and call depth 32. Retain existing source/token/node/depth/binding/fuel budgets. Normalize overrides to positive safe integers and clamp to hard ceilings so callers cannot disable limits with huge values.

## Compatibility and rollout

- Do not change MGB1 v0.1 encoding, decoding, VM semantics or browser workbench import/export.
- Keep functions isolated in typed IR/parser/runtime until regression tests and exact-head CI pass.
- No function bytecode opcodes in this milestone.
- Later milestones: modules/imports; typed lowering; separately versioned compact bytecode; capability-based WASM runtime and explicit engine host ABI.

## Acceptance tests

1. Parse and invoke a function with valid arguments.
2. Verify f64 and bool parameters/results.
3. Verify exact arity and argument/result type diagnostics.
4. Verify unknown function and duplicate function/parameter rejection.
5. Verify self-recursion succeeds within budgets and fails cleanly at call-depth/fuel ceilings.
6. Verify left-to-right, exactly-once argument evaluation.
7. Verify locals do not leak into function bodies and outer bindings cannot be captured.
8. Verify nested declarations, function-as-value, forward calls and mutual recursion are rejected.
9. Verify malformed/cyclic/accessor-backed function IR is rejected without invoking getters.
10. Verify optimizer/runtime cannot bypass structural, node, fuel or call-depth budgets.
11. Run all existing Mungil tests and root validation, desktop/mobile E2E, Lighthouse and secret-scan gates.

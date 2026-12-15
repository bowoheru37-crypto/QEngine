import test from "node:test";
import assert from "node:assert/strict";
import { compileMungilTypedSource, runMungilTypedSource } from "../src/lib/mungilTypedCompiler";

test("composes source parsing, typed validation and constant optimization", () => {
  const compiled = compileMungilTypedSource("{ let score: f64 = 40; score + (1 + 1) }");
  assert.equal(compiled.ok, true);
  assert.equal(compiled.type, "f64");
  assert.equal(compiled.ir?.kind, "block");
  assert.equal(compiled.optimizedIR?.kind, "block");
});

test("runs typed source end-to-end with numeric and boolean results", () => {
  assert.deepEqual(runMungilTypedSource("{ let score: f64 = 40; score + 2 }"), {
    ok: true, value: 42, type: "f64", steps: 6, diagnostics: [],
  });
  const bool = runMungilTypedSource("{ let ready: bool = true; ready && (2 < 3) }");
  assert.equal(bool.ok, true);
  assert.equal(bool.value, true);
  assert.equal(bool.type, "bool");
});

test("returns structured diagnostics for syntax, type and runtime errors", () => {
  assert.equal(runMungilTypedSource("{ unknown + 1 }").diagnostics[0]?.code, "SOURCE_UNBOUND");
  assert.equal(compileMungilTypedSource("{ true + 1 }").ok, false);
  const division = runMungilTypedSource("{ 1 / 0 }");
  assert.equal(division.ok, false);
  assert.equal(division.diagnostics[0]?.code, "RUNTIME_EXECUTION");
});

test("applies parser and execution budgets without unbounded work", () => {
  assert.equal(compileMungilTypedSource("{ 1 + 2 }", { maxSourceBytes: 2 }).diagnostics[0]?.code, "SOURCE_SIZE_LIMIT");
  const limited = runMungilTypedSource("{ let value: f64 = 1; value + value + value }", {}, { maxSteps: 2 });
  assert.equal(limited.ok, false);
  assert.equal(limited.diagnostics[0]?.code, "RUNTIME_EXECUTION");
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseMungilTypedSource } from "../src/lib/mungilTypedParser";
import { runTypedMungilIR, type MungilRuntimeLimits } from "../src/lib/mungilTypedRuntime";
import type { TypedExpr } from "../src/lib/mungilTypedIR";

function run(source: string, limits: MungilRuntimeLimits = {}) {
  const parsed = parseMungilTypedSource(source);
  assert.equal(parsed.ok, true, parsed.diagnostics.map(item => item.message).join("; "));
  return runTypedMungilIR(parsed.ir!, limits);
}

test("executes typed arithmetic and lexical bindings deterministically", () => {
  assert.deepEqual(run("{ let score: f64 = 40; score + 2 }"), { value: 42, type: "f64", steps: 6 });
});

test("executes booleans, comparisons and short-circuit logic", () => {
  assert.equal(run("{ let ready: bool = true; ready && (2 < 3) }").value, true);
  assert.equal(run("{ let ready: bool = false; ready && (1 / 0 == 0) }").value, false);
  assert.equal(run("{ let ready: bool = true; ready || (1 / 0 == 0) }").value, true);
});

test("keeps lexical shadowing isolated and rejects invalid typed IR", () => {
  const result = run("{ let value: f64 = 7; { let value: bool = true; value } }");
  assert.deepEqual({ value: result.value, type: result.type }, { value: true, type: "bool" });
  const invalid: TypedExpr = { kind: "binary", op: "+", type: "f64",
    left: { kind: "boolean", value: true, type: "bool" },
    right: { kind: "number", value: 1, type: "f64" } };
  assert.throws(() => runTypedMungilIR(invalid), /IR_OPERAND_TYPE/);
});

test("rejects division by zero and non-finite arithmetic", () => {
  assert.throws(() => run("{ 1 / 0 }"), /Pembagian dengan nol/);
  const overflow: TypedExpr = { kind: "binary", op: "*", type: "f64",
    left: { kind: "number", value: Number.MAX_VALUE, type: "f64" },
    right: { kind: "number", value: 2, type: "f64" } };
  assert.throws(() => runTypedMungilIR(overflow), /finite/);
});

test("enforces deterministic fuel and depth budgets", () => {
  assert.throws(() => run("{ 1 + 2 + 3 }", { maxSteps: 2 }), /Batas node|IR_NODE_LIMIT/i);
  assert.throws(() => run("{ { { 1 } } }", { maxDepth: 2 }), /IR_DEPTH_LIMIT/i);
});

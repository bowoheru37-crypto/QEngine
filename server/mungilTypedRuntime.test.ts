import test from "node:test";
import assert from "node:assert/strict";
import { parseMungilTypedSource } from "../src/lib/mungilTypedParser";
import { runTypedMungilIR } from "../src/lib/mungilTypedRuntime";

function run(source: string, limits = {}) {
  const parsed = parseMungilTypedSource(source);
  assert.equal(parsed.ok, true, parsed.diagnostics.map(item => item.message).join("; "));
  return runTypedMungilIR(parsed.ir!, limits);
}

test("executes typed arithmetic and lexical bindings deterministically", () => {
  assert.deepEqual(run("{ let score: f64 = 40; score + 2 }"), { value: 42, type: "f64", steps: 5 });
});

test("executes booleans, comparisons and short-circuit logic", () => {
  assert.equal(run("{ let ready: bool = true; ready && (2 < 3) }").value, true);
  assert.equal(run("{ let ready: bool = false; ready && (1 / 0 == 0) }").value, false);
  assert.equal(run("{ let ready: bool = true; ready || (1 / 0 == 0) }").value, true);
});

test("keeps lexical shadowing isolated and rejects invalid typed IR", () => {
  const result = run("{ let value: f64 = 7; { let value: bool = true; value } }");
  assert.deepEqual({ value: result.value, type: result.type }, { value: true, type: "bool" });
  const parsed = parseMungilTypedSource("{ true + 1 }");
  assert.equal(parsed.ok, false);
  assert.throws(() => runTypedMungilIR(parsed.ir as never));
});

test("rejects division by zero and non-finite arithmetic", () => {
  assert.throws(() => run("{ 1 / 0 }"), /Pembagian dengan nol/);
  assert.throws(() => run("{ 1e308 * 1e308 }"), /SOURCE_CHARACTER|finite/);
});

test("enforces deterministic fuel and depth budgets", () => {
  assert.throws(() => run("{ 1 + 2 + 3 }", { maxSteps: 2 }), /budget|fuel|Batas node/i);
  assert.throws(() => run("{ (((1))) }", { maxDepth: 2 }), /depth|Kedalaman|kedalaman/i);
});

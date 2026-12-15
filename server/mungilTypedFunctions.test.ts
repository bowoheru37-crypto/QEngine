import test from "node:test";
import assert from "node:assert/strict";
import type { TypedExpr } from "../src/lib/mungilTypedIR";
import {
  checkTypedProgram,
  normalizeTypedProgram,
  optimizeTypedProgram,
  runTypedProgram,
  type TypedProgram,
} from "../src/lib/mungilTypedFunctions";

const number = (value: number): TypedExpr => ({ kind: "number", value, type: "f64" });
const bool = (value: boolean): TypedExpr => ({ kind: "boolean", value, type: "bool" });
const variable = (name: string, type: "f64" | "bool"): TypedExpr => ({ kind: "variable", name, type });
const call = (name: string, args: TypedExpr[], type: "f64" | "bool"): TypedExpr => ({ kind: "call", name, args, type });

function program(functions: TypedProgram["functions"], body: TypedExpr, type: "f64" | "bool" = "f64"): TypedProgram {
  return { kind: "program", functions, body, type };
}

test("checks and executes typed f64 and bool function signatures", () => {
  const value = program([
    { name: "sum", params: [{ name: "left", type: "f64" }, { name: "right", type: "f64" }], returnType: "f64",
      body: { kind: "binary", op: "+", type: "f64", left: variable("left", "f64"), right: variable("right", "f64") } },
    { name: "isReady", params: [{ name: "flag", type: "bool" }], returnType: "bool", body: variable("flag", "bool") },
  ], call("sum", [number(19), number(23)], "f64"));
  assert.equal(checkTypedProgram(value).ok, true);
  assert.deepEqual(runTypedProgram(value), { value: 42, type: "f64", steps: 6 });
  const boolProgram = program(value.functions, call("isReady", [bool(true)], "bool"), "bool");
  assert.deepEqual({ value: runTypedProgram(boolProgram).value, type: runTypedProgram(boolProgram).type }, { value: true, type: "bool" });
});

test("allows earlier functions and direct self recursion but rejects forward references", () => {
  const self = program([
    { name: "loop", params: [{ name: "n", type: "f64" }], returnType: "f64", body: call("loop", [variable("n", "f64")], "f64") },
  ], call("loop", [number(1)], "f64"));
  assert.equal(checkTypedProgram(self).ok, true);
  assert.throws(() => runTypedProgram(self, { maxCallDepth: 3 }), /call depth/i);

  const forward = program([
    { name: "first", params: [], returnType: "f64", body: call("later", [], "f64") },
    { name: "later", params: [], returnType: "f64", body: number(1) },
  ], call("first", [], "f64"));
  assert.ok(checkTypedProgram(forward).diagnostics.some(item => item.code === "IR_UNKNOWN_FUNCTION"));
});

test("rejects arity, argument type, result type and return type mismatches", () => {
  const fn = { name: "identity", params: [{ name: "x", type: "f64" as const }], returnType: "f64" as const, body: variable("x", "f64") };
  assert.ok(checkTypedProgram(program([fn], call("identity", [], "f64"))).diagnostics.some(item => item.code === "IR_CALL_ARITY"));
  assert.ok(checkTypedProgram(program([fn], call("identity", [bool(true)], "f64"))).diagnostics.some(item => item.code === "IR_CALL_ARGUMENT_TYPE"));
  assert.ok(checkTypedProgram(program([fn], call("identity", [number(1)], "bool"), "bool")).diagnostics.some(item => item.code === "IR_CALL_RESULT_TYPE"));
  const wrongReturn = { ...fn, returnType: "bool" as const };
  assert.ok(checkTypedProgram(program([wrongReturn], call("identity", [number(1)], "bool"), "bool")).diagnostics.some(item => item.code === "PROGRAM_RETURN_TYPE"));
});

test("isolates function frames and rejects captures from the program body", () => {
  const captures = program([
    { name: "readOuter", params: [], returnType: "f64", body: variable("outer", "f64") },
  ], { kind: "block", expressions: [
    { kind: "let", name: "outer", type: "f64", value: number(9) },
    call("readOuter", [], "f64"),
  ], type: "f64" });
  assert.ok(checkTypedProgram(captures).diagnostics.some(item => item.code === "IR_UNBOUND"));
});

test("optimizes call arguments without folding away the call boundary", () => {
  const value = program([
    { name: "identity", params: [{ name: "x", type: "f64" }], returnType: "f64", body: variable("x", "f64") },
  ], call("identity", [{ kind: "binary", op: "+", type: "f64", left: number(2), right: number(3) }], "f64"));
  const optimized = optimizeTypedProgram(value);
  assert.equal(optimized.body.kind, "call");
  if (optimized.body.kind === "call") assert.deepEqual(optimized.body.args[0], number(5));
});

test("normalizes hostile program envelopes and enforces function ceilings", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("hostile"); } });
  assert.equal(normalizeTypedProgram(hostile).ok, false);
  const tooMany = program(Array.from({ length: 65 }, (_, index) => ({
    name: "fn" + index, params: [], returnType: "f64" as const, body: number(1),
  })), number(1));
  assert.equal(normalizeTypedProgram(tooMany).ok, false);
  const accessor = Object.defineProperty({ kind: "program", functions: [], body: number(1), type: "f64" }, "body", {
    enumerable: true, get() { throw new Error("getter invoked"); },
  });
  assert.equal(normalizeTypedProgram(accessor).ok, false);
});

test("enforces the aggregate node budget across all function bodies and entry expression", () => {
  const block = () => ({ kind: "block" as const, type: "f64" as const,
    expressions: Array.from({ length: 260 }, (_, index) => number(index)) });
  const value = program([
    { name: "many", params: [], returnType: "f64", body: block() },
  ], block());
  assert.equal(normalizeTypedProgram(value, { maxNodes: 512 }).ok, false);
});

test("rejects reserved keywords used as function and parameter identifiers", () => {
  const reservedFunction = program([
    { name: "fn", params: [], returnType: "f64", body: number(1) },
  ], number(1));
  assert.ok(checkTypedProgram(reservedFunction).diagnostics.some(item => item.code === "PROGRAM_INVALID_FUNCTION_NAME"));
  const reservedParameter = program([
    { name: "identity", params: [{ name: "true", type: "bool" }], returnType: "bool", body: variable("true", "bool") },
  ], call("identity", [bool(true)], "bool"), "bool");
  assert.ok(checkTypedProgram(reservedParameter).diagnostics.some(item => item.code === "PROGRAM_INVALID_PARAMETER_NAME"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { checkTypedIR, optimizeTypedIR, type TypedExpr } from "../src/lib/mungilTypedIR";

test("checks typed arithmetic and lexical bindings", () => {
  const ir: TypedExpr = { kind: "block", type: "f64", expressions: [
    { kind: "let", name: "score", type: "f64", value: { kind: "number", value: 40, type: "f64" } },
    { kind: "binary", op: "+", type: "f64", left: { kind: "variable", name: "score", type: "f64" }, right: { kind: "number", value: 2, type: "f64" } },
  ] };
  assert.equal(checkTypedIR(ir).ok, true);
});
test("rejects unbound variables and incompatible operands", () => {
  const ir: TypedExpr = { kind: "binary", op: "+", type: "f64", left: { kind: "variable", name: "missing", type: "f64" }, right: { kind: "boolean", value: true, type: "bool" } };
  const result = checkTypedIR(ir);
  assert.equal(result.ok, false);
  assert.ok(result.diagnostics.some(item => item.code === "IR_UNBOUND"));
  assert.ok(result.diagnostics.some(item => item.code === "IR_OPERAND_TYPE"));
});
test("folds finite constants and preserves division by zero", () => {
  const sum: TypedExpr = { kind: "binary", op: "*", type: "f64", left: { kind: "binary", op: "+", type: "f64", left: { kind: "number", value: 2, type: "f64" }, right: { kind: "number", value: 3, type: "f64" } }, right: { kind: "number", value: 4, type: "f64" } };
  assert.deepEqual(optimizeTypedIR(sum), { kind: "number", value: 20, type: "f64" });
  const divZero: TypedExpr = { kind: "binary", op: "/", type: "f64", left: { kind: "number", value: 1, type: "f64" }, right: { kind: "number", value: 0, type: "f64" } };
  assert.deepEqual(optimizeTypedIR(divZero), divZero);
});
test("enforces typed IR node budgets", () => {
  const ir: TypedExpr = { kind: "block", type: "f64", expressions: [{ kind: "number", value: 1, type: "f64" }, { kind: "number", value: 2, type: "f64" }] };
  assert.equal(checkTypedIR(ir, { maxNodes: 1 }).diagnostics[0]?.code, "IR_NODE_LIMIT");
});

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

test("allows shadowing in nested blocks but rejects duplicates in one scope", () => {
  const inner: TypedExpr = { kind: "block", type: "bool", expressions: [
    { kind: "let", name: "value", type: "bool", value: { kind: "boolean", value: true, type: "bool" } },
    { kind: "variable", name: "value", type: "bool" },
  ] };
  const outer: TypedExpr = { kind: "block", type: "bool", expressions: [
    { kind: "let", name: "value", type: "f64", value: { kind: "number", value: 1, type: "f64" } },
    inner,
  ] };
  assert.equal(checkTypedIR(outer).ok, true);
  const duplicate: TypedExpr = { kind: "block", type: "f64", expressions: [
    { kind: "let", name: "x", type: "f64", value: { kind: "number", value: 1, type: "f64" } },
    { kind: "let", name: "x", type: "f64", value: { kind: "number", value: 2, type: "f64" } },
  ] };
  assert.ok(checkTypedIR(duplicate).diagnostics.some(item => item.code === "IR_DUPLICATE_BINDING"));
});
test("checks equality according to matching operand types", () => {
  const equality: TypedExpr = { kind: "binary", op: "==", type: "bool",
    left: { kind: "boolean", value: true, type: "bool" },
    right: { kind: "boolean", value: false, type: "bool" } };
  assert.equal(checkTypedIR(equality).ok, true);
  assert.deepEqual(optimizeTypedIR(equality), { kind: "boolean", value: false, type: "bool" });
});
test("rejects invalid identifiers and sanitizes invalid resource limits", () => {
  const ir: TypedExpr = { kind: "let", name: "not-valid", type: "f64", value: { kind: "number", value: 1, type: "f64" } };
  assert.ok(checkTypedIR(ir).diagnostics.some(item => item.code === "IR_INVALID_NAME"));
  const valid: TypedExpr = { kind: "number", value: 1, type: "f64" };
  assert.equal(checkTypedIR(valid, { maxNodes: -1, maxDepth: Number.NaN }).ok, true);
});

test("rejects mismatched literal annotations and unknown runtime operators", () => {
  const badNumber = { kind: "number", value: 1, type: "bool" } as unknown as TypedExpr;
  const badBoolean = { kind: "boolean", value: true, type: "f64" } as unknown as TypedExpr;
  const badOperator = { kind: "binary", op: "pow", type: "f64",
    left: { kind: "number", value: 2, type: "f64" },
    right: { kind: "number", value: 3, type: "f64" } } as unknown as TypedExpr;
  assert.ok(checkTypedIR(badNumber).diagnostics.some(item => item.code === "IR_ANNOTATION"));
  assert.ok(checkTypedIR(badBoolean).diagnostics.some(item => item.code === "IR_ANNOTATION"));
  assert.ok(checkTypedIR(badOperator).diagnostics.some(item => item.code === "IR_UNKNOWN_OPERATOR"));
});


test("rejects malformed, cyclic and accessor-backed IR without throwing", () => {
  const malformed = { kind: "binary", op: "+", type: "f64", left: null, right: null } as unknown as TypedExpr;
  assert.equal(checkTypedIR(malformed).diagnostics[0]?.code, "IR_MALFORMED");

  const cyclic = { kind: "unary", op: "-", type: "f64" } as unknown as { kind: "unary"; op: "-"; type: "f64"; value: TypedExpr };
  cyclic.value = cyclic as unknown as TypedExpr;
  assert.equal(checkTypedIR(cyclic).diagnostics[0]?.code, "IR_MALFORMED");

  const accessor = Object.defineProperty({ kind: "number", type: "f64" }, "value", {
    enumerable: true, get() { throw new Error("getter must not execute"); },
  }) as unknown as TypedExpr;
  assert.equal(checkTypedIR(accessor).diagnostics[0]?.code, "IR_MALFORMED");
});

test("enforces the depth budget during untrusted IR shape inspection", () => {
  const nested: TypedExpr = { kind: "unary", op: "-", type: "f64",
    value: { kind: "number", value: 1, type: "f64" } };
  assert.equal(checkTypedIR(nested, { maxDepth: 1 }).ok, true);
  assert.equal(checkTypedIR(nested, { maxDepth: 0 }).ok, true);
  assert.equal(checkTypedIR(nested, { maxDepth: 1 }).diagnostics.length, 0);
  const tooDeep: TypedExpr = { kind: "unary", op: "-", type: "f64",
    value: { kind: "unary", op: "-", type: "f64",
      value: { kind: "number", value: 1, type: "f64" } } };
  assert.equal(checkTypedIR(tooDeep, { maxDepth: 1 }).diagnostics[0]?.code, "IR_DEPTH_LIMIT");
});


test("contains proxy traps at the typed IR trust boundary", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("proxy trap"); } }) as TypedExpr;
  assert.equal(checkTypedIR(hostile).diagnostics[0]?.code, "IR_MALFORMED");
});


test("optimizer validates caller-supplied IR before recursive folding", () => {
  const cyclic = { kind: "unary", op: "-", type: "f64" } as unknown as TypedExpr;
  (cyclic as unknown as { value: TypedExpr }).value = cyclic;
  assert.throws(() => optimizeTypedIR(cyclic), /IR_MALFORMED/);

  let getterCalls = 0;
  const accessor = Object.defineProperty({ kind: "number", type: "f64" }, "value", {
    enumerable: true,
    get() { getterCalls++; return 1; },
  }) as unknown as TypedExpr;
  assert.throws(() => optimizeTypedIR(accessor), /IR_MALFORMED/);
  assert.equal(getterCalls, 0);
});

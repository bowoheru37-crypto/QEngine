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


test("normalizes accepted IR into a detached plain snapshot", async () => {
  const { normalizeTypedIR } = await import("../src/lib/mungilTypedIR");
  const source = { kind: "number", value: 7, type: "f64" } as const;
  const result = normalizeTypedIR(source);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  (source as { value: number }).value = 99;
  assert.deepEqual(result.ir, { kind: "number", value: 7, type: "f64" });
});

test("rejects shared-node aliases and sparse or extended expression arrays", async () => {
  const { normalizeTypedIR } = await import("../src/lib/mungilTypedIR");
  const shared = { kind: "number", value: 1, type: "f64" } as const;
  const aliased = { kind: "binary", op: "+", type: "f64", left: shared, right: shared } as unknown as TypedExpr;
  assert.equal(normalizeTypedIR(aliased).ok, false);

  const sparse = new Array(1);
  const sparseBlock = { kind: "block", expressions: sparse, type: "f64" } as unknown as TypedExpr;
  assert.equal(normalizeTypedIR(sparseBlock).ok, false);

  const extended = [{ kind: "number", value: 1, type: "f64" }] as unknown as TypedExpr[];
  Object.defineProperty(extended, "extra", { value: 1, enumerable: true });
  const extendedBlock = { kind: "block", expressions: extended, type: "f64" } as unknown as TypedExpr;
  assert.equal(normalizeTypedIR(extendedBlock).ok, false);
});

test("normalization snapshots descriptor values once and optimizer never rereads caller objects", async () => {
  const { normalizeTypedIR } = await import("../src/lib/mungilTypedIR");
  let valueReads = 0;
  const target = { kind: "number", value: 5, type: "f64" };
  const proxy = new Proxy(target, {
    getOwnPropertyDescriptor(object, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(object, key);
      if (key === "value" && descriptor && "value" in descriptor) {
        valueReads++;
        return { ...descriptor, value: valueReads === 1 ? 5 : 500 };
      }
      return descriptor;
    },
  }) as TypedExpr;
  const normalized = normalizeTypedIR(proxy);
  assert.equal(normalized.ok, true);
  assert.equal(valueReads, 1);
  if (normalized.ok) assert.deepEqual(normalized.ir, { kind: "number", value: 5, type: "f64" });
});

test("rejects non-enumerable and symbol-keyed IR properties", async () => {
  const { normalizeTypedIR } = await import("../src/lib/mungilTypedIR");
  const hidden = { kind: "number", type: "f64" };
  Object.defineProperty(hidden, "value", { value: 1, enumerable: false });
  assert.equal(normalizeTypedIR(hidden).ok, false);

  const symbolKeyed = { kind: "number", value: 1, type: "f64", [Symbol("extra")]: true };
  assert.equal(normalizeTypedIR(symbolKeyed).ok, false);
});


test("rejects Proxy objects that change the discriminant between descriptor reads", async () => {
  const { normalizeTypedIR } = await import("../src/lib/mungilTypedIR");
  let kindReads = 0;
  const target = { kind: "number", value: 3, type: "f64" };
  const changing = new Proxy(target, {
    getOwnPropertyDescriptor(object, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(object, key);
      if (key === "kind" && descriptor && "value" in descriptor) {
        kindReads++;
        return { ...descriptor, value: kindReads === 1 ? "number" : "boolean" };
      }
      return descriptor;
    },
  }) as TypedExpr;
  assert.equal(normalizeTypedIR(changing).ok, false);
});

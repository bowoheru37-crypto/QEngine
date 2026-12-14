/**
 * Typed, provider-independent Mungil IR foundation.
 * Kept separate from the stable MGB1 v0.1 compiler until compatibility gates pass.
 */
export type MungilType = "f64" | "bool";
export type TypedExpr =
  | { kind: "number"; value: number; type: "f64" }
  | { kind: "boolean"; value: boolean; type: "bool" }
  | { kind: "variable"; name: string; type: MungilType }
  | { kind: "unary"; op: "-"; value: TypedExpr; type: "f64" }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "==" | "<" | "&&" | "||"; left: TypedExpr; right: TypedExpr; type: MungilType }
  | { kind: "let"; name: string; value: TypedExpr; type: MungilType }
  | { kind: "block"; expressions: TypedExpr[]; type: MungilType };
export interface TypedDiagnostic { code: string; message: string; path: string; }
export interface TypedCheckResult { ok: boolean; type?: MungilType; diagnostics: TypedDiagnostic[]; }
export interface TypedIRLimits { maxNodes?: number; maxDepth?: number; maxBindings?: number; }
const DEFAULT_LIMITS = { maxNodes: 512, maxDepth: 64, maxBindings: 128 } as const;
type Env = Map<string, MungilType>;
const fail = (code: string, message: string, path: string): TypedDiagnostic => ({ code, message, path });

/** Validate annotations, lexical scope and operand types without executing code. */
export function checkTypedIR(root: TypedExpr, limits: TypedIRLimits = {}): TypedCheckResult {
  const positiveLimit = (value: number | undefined, fallback: number) =>
    Number.isSafeInteger(value) && value! > 0 ? value! : fallback;
  const bound = {
    maxNodes: positiveLimit(limits.maxNodes, DEFAULT_LIMITS.maxNodes),
    maxDepth: positiveLimit(limits.maxDepth, DEFAULT_LIMITS.maxDepth),
    maxBindings: positiveLimit(limits.maxBindings, DEFAULT_LIMITS.maxBindings),
  };
  const diagnostics: TypedDiagnostic[] = [];

  // IR may be supplied by callers, not only by the trusted parser. Validate its
  // object graph before semantic traversal so malformed/cyclic input cannot crash
  // the checker or bypass the resource budgets.
  let shapeNodes = 0;
  let shapeFailureCode = "IR_MALFORMED";
  const seen = new WeakSet<object>();
  const inspectShape = (value: unknown, depth: number): boolean => {
    if (depth > bound.maxDepth) { shapeFailureCode = "IR_DEPTH_LIMIT"; return false; }
    if (++shapeNodes > bound.maxNodes) { shapeFailureCode = "IR_NODE_LIMIT"; return false; }
    if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
    const object = value as Record<string, unknown>;
    const prototype = Object.getPrototypeOf(object);
    if (prototype !== Object.prototype && prototype !== null) return false;
    if (seen.has(object)) return false;
    seen.add(object);
    const descriptors = Object.getOwnPropertyDescriptors(object);
    if (Reflect.ownKeys(descriptors).some(key => typeof key !== "string" || !("value" in descriptors[key]))) return false;
    switch (object.kind) {
      case "number": return typeof object.value === "number" && typeof object.type === "string";
      case "boolean": return typeof object.value === "boolean" && typeof object.type === "string";
      case "variable": return typeof object.name === "string" && typeof object.type === "string";
      case "unary": return object.op === "-" && typeof object.type === "string" && inspectShape(object.value, depth + 1);
      case "let": return typeof object.name === "string" && typeof object.type === "string" && inspectShape(object.value, depth + 1);
      case "binary": return typeof object.op === "string" && typeof object.type === "string"
        && inspectShape(object.left, depth + 1) && inspectShape(object.right, depth + 1);
      case "block": {
        if (typeof object.type !== "string" || !Array.isArray(object.expressions) || object.expressions.length === 0) return false;
        if (Object.getPrototypeOf(object.expressions) !== Array.prototype) return false;
        for (let index = 0; index < object.expressions.length; index++) {
          const descriptor = Object.getOwnPropertyDescriptor(object.expressions, String(index));
          if (!descriptor || !("value" in descriptor) || !inspectShape(descriptor.value, depth + 1)) return false;
        }
        return true;
      }
      default: return false;
    }
  };
  let validShape = false;
  try { validShape = inspectShape(root, 0); } catch { shapeFailureCode = "IR_MALFORMED"; }
  if (!validShape) {
    return { ok: false, diagnostics: [fail(shapeFailureCode, "Typed IR has a malformed, cyclic, or over-budget object graph.", "$")] };
  }

  let nodes = 0;
  let exhausted = false;

  const visit = (node: TypedExpr, env: Env, scope: Set<string>, depth: number, path: string): MungilType => {
    if (exhausted) return node.type;
    nodes++;
    if (nodes > bound.maxNodes) {
      diagnostics.push(fail("IR_NODE_LIMIT", "Typed IR node budget exceeded.", path));
      exhausted = true;
      return node.type;
    }
    if (depth > bound.maxDepth) {
      diagnostics.push(fail("IR_DEPTH_LIMIT", "Typed IR depth budget exceeded.", path));
      return node.type;
    }
    if (node.kind === "number") {
      if (!Number.isFinite(node.value)) diagnostics.push(fail("IR_NON_FINITE", "Numeric literal must be finite.", path));
      if (node.type !== "f64") diagnostics.push(fail("IR_ANNOTATION", "Numeric literal annotation must be f64.", path));
      return "f64";
    }
    if (node.kind === "boolean") {
      if (node.type !== "bool") diagnostics.push(fail("IR_ANNOTATION", "Boolean literal annotation must be bool.", path));
      return "bool";
    }
    if (node.kind === "variable") {
      if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(node.name)) {
        diagnostics.push(fail("IR_INVALID_NAME", "Variable name is not a valid Mungil identifier.", path));
      }
      const actual = env.get(node.name);
      if (actual === undefined) diagnostics.push(fail("IR_UNBOUND", `Unbound variable '${node.name}'.`, path));
      else if (actual !== node.type) diagnostics.push(fail("IR_ANNOTATION", "Variable annotation does not match its binding.", path));
      return actual ?? node.type;
    }
    if (node.kind === "unary") {
      const actual = visit(node.value, env, scope, depth + 1, path + ".value");
      if (actual !== "f64") diagnostics.push(fail("IR_OPERAND_TYPE", "Unary minus requires an f64 operand.", path));
      if (node.type !== "f64") diagnostics.push(fail("IR_ANNOTATION", "Unary result annotation is incorrect.", path));
      return "f64";
    }
    if (node.kind === "let") {
      if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(node.name)) {
        diagnostics.push(fail("IR_INVALID_NAME", "Binding name is not a valid Mungil identifier.", path));
      }
      const actual = visit(node.value, env, scope, depth + 1, path + ".value");
      if (actual !== node.type) diagnostics.push(fail("IR_BINDING_TYPE", "Binding annotation does not match initializer.", path));
      if (scope.has(node.name)) diagnostics.push(fail("IR_DUPLICATE_BINDING", `Duplicate binding '${node.name}' in the same scope.`, path));
      else if (env.size >= bound.maxBindings) diagnostics.push(fail("IR_BINDING_LIMIT", "Lexical binding budget exceeded.", path));
      else { env.set(node.name, actual); scope.add(node.name); }
      return actual;
    }
    if (node.kind === "block") {
      const local = new Map(env);
      const localScope = new Set<string>();
      if (!node.expressions.length) {
        diagnostics.push(fail("IR_EMPTY_BLOCK", "A typed block must contain an expression.", path));
        return node.type;
      }
      let actual: MungilType = "f64";
      for (let index = 0; index < node.expressions.length && !exhausted; index++) {
        actual = visit(node.expressions[index], local, localScope, depth + 1, `${path}.expressions[${index}]`);
      }
      if (actual !== node.type) diagnostics.push(fail("IR_BLOCK_TYPE", "Block result annotation does not match its final expression.", path));
      return actual;
    }
    const left = visit(node.left, env, scope, depth + 1, path + ".left");
    const right = visit(node.right, env, scope, depth + 1, path + ".right");
    if (!["+", "-", "*", "/", "==", "<", "&&", "||"].includes(node.op)) {
      diagnostics.push(fail("IR_UNKNOWN_OPERATOR", "Typed IR contains an unsupported operator.", path));
      return node.type;
    }
    let result: MungilType = "f64";
    if (node.op === "&&" || node.op === "||") {
      if (left !== "bool" || right !== "bool") diagnostics.push(fail("IR_OPERAND_TYPE", `Operator '${node.op}' requires bool operands.`, path));
      result = "bool";
    } else if (node.op === "==") {
      if (left !== right) diagnostics.push(fail("IR_OPERAND_TYPE", "Operator '==' requires operands of the same type.", path));
      result = "bool";
    } else if (node.op === "<") {
      if (left !== "f64" || right !== "f64") diagnostics.push(fail("IR_OPERAND_TYPE", "Operator '<' requires f64 operands.", path));
      result = "bool";
    } else if (left !== "f64" || right !== "f64") {
      diagnostics.push(fail("IR_OPERAND_TYPE", `Operator '${node.op}' requires f64 operands.`, path));
    }
    if (node.type !== result) diagnostics.push(fail("IR_ANNOTATION", "Binary result annotation is incorrect.", path));
    return result;
  };

  const type = visit(root, new Map(), new Set(), 0, "$");
  return { ok: diagnostics.length === 0, type, diagnostics };
}

/** Fold pure finite literals; division by zero remains an explicit runtime operation. */
export function optimizeTypedIR(root: TypedExpr): TypedExpr {
  // This helper is public and may receive caller-constructed IR. Validate once
  // before recursive folding so cycles, accessors and hostile/deep graphs cannot
  // trigger unbounded recursion or execute attacker-controlled getters.
  const checked = checkTypedIR(root, { maxNodes: 512, maxDepth: 64, maxBindings: 128 });
  if (!checked.ok) {
    throw new Error(`Typed IR ditolak untuk optimisasi: ${checked.diagnostics.map(item => item.code).join(", ")}.`);
  }
  return optimizeTypedIRNode(root);
}

function optimizeTypedIRNode(root: TypedExpr): TypedExpr {
  if (root.kind === "let" || root.kind === "unary") {
    const value = optimizeTypedIRNode(root.value);
    if (root.kind === "unary" && value.kind === "number") return { kind: "number", value: -value.value, type: "f64" };
    return { ...root, value };
  }
  if (root.kind === "block") return { ...root, expressions: root.expressions.map(optimizeTypedIRNode) };
  if (root.kind !== "binary") return root;
  const left = optimizeTypedIRNode(root.left), right = optimizeTypedIRNode(root.right);
  if (left.kind === "number" && right.kind === "number") {
    let value: number | boolean | undefined;
    switch (root.op) {
      case "+": value = left.value + right.value; break;
      case "-": value = left.value - right.value; break;
      case "*": value = left.value * right.value; break;
      case "/": if (right.value !== 0) value = left.value / right.value; break;
      case "==": value = left.value === right.value; break;
      case "<": value = left.value < right.value; break;
    }
    if (typeof value === "boolean") return { kind: "boolean", value, type: "bool" };
    if (typeof value === "number" && Number.isFinite(value)) return { kind: "number", value, type: "f64" };
  }
  if (left.kind === "boolean" && right.kind === "boolean") {
    if (root.op === "&&") return { kind: "boolean", value: left.value && right.value, type: "bool" };
    if (root.op === "||") return { kind: "boolean", value: left.value || right.value, type: "bool" };
    if (root.op === "==") return { kind: "boolean", value: left.value === right.value, type: "bool" };
  }
  return { ...root, left, right };
}

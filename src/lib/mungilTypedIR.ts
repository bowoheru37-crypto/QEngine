/**
 * Typed, provider-independent Mungil IR foundation.
 * Kept separate from the stable MGB1 v0.1 compiler until compatibility gates pass.
 */
export type MungilType = "f64" | "bool";
export type TypedExpr =
  | { kind: "number"; value: number; type: "f64" }
  | { kind: "boolean"; value: boolean; type: "bool" }
  | { kind: "variable"; name: string; type: MungilType }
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
  const bound = { ...DEFAULT_LIMITS, ...limits }, diagnostics: TypedDiagnostic[] = [];
  let nodes = 0;
  const visit = (node: TypedExpr, env: Env, depth: number, path: string): MungilType => {
    nodes++;
    if (nodes > bound.maxNodes) { diagnostics.push(fail("IR_NODE_LIMIT", "Typed IR node budget exceeded.", path)); return node.type; }
    if (depth > bound.maxDepth) { diagnostics.push(fail("IR_DEPTH_LIMIT", "Typed IR depth budget exceeded.", path)); return node.type; }
    if (node.kind === "number") {
      if (!Number.isFinite(node.value)) diagnostics.push(fail("IR_NON_FINITE", "Numeric literal must be finite.", path));
      if (node.type !== "f64") diagnostics.push(fail("IR_ANNOTATION", "Numeric literal must have f64 type.", path));
      return "f64";
    }
    if (node.kind === "boolean") {
      if (node.type !== "bool") diagnostics.push(fail("IR_ANNOTATION", "Boolean literal must have bool type.", path));
      return "bool";
    }
    if (node.kind === "variable") {
      const actual = env.get(node.name);
      if (actual === undefined) diagnostics.push(fail("IR_UNBOUND", `Unbound variable '${node.name}'.`, path));
      else if (actual !== node.type) diagnostics.push(fail("IR_ANNOTATION", "Variable annotation does not match its binding.", path));
      return actual ?? node.type;
    }
    if (node.kind === "let") {
      const actual = visit(node.value, env, depth + 1, path + ".value");
      if (actual !== node.type) diagnostics.push(fail("IR_BINDING_TYPE", "Binding annotation does not match initializer.", path));
      if (env.has(node.name)) diagnostics.push(fail("IR_DUPLICATE_BINDING", `Duplicate binding '${node.name}' in this scope.`, path));
      if (env.size >= bound.maxBindings) diagnostics.push(fail("IR_BINDING_LIMIT", "Lexical binding budget exceeded.", path));
      env.set(node.name, actual);
      return actual;
    }
    if (node.kind === "block") {
      const local = new Map(env);
      if (!node.expressions.length) { diagnostics.push(fail("IR_EMPTY_BLOCK", "A typed block must contain an expression.", path)); return node.type; }
      let actual: MungilType = "f64";
      node.expressions.forEach((child, index) => { actual = visit(child, local, depth + 1, `${path}.expressions[${index}]`); });
      if (actual !== node.type) diagnostics.push(fail("IR_BLOCK_TYPE", "Block result annotation does not match its final expression.", path));
      return actual;
    }
    const left = visit(node.left, env, depth + 1, path + ".left");
    const right = visit(node.right, env, depth + 1, path + ".right");
    const logical = node.op === "&&" || node.op === "||";
    const expected: MungilType = logical ? "bool" : "f64";
    if (left !== expected || right !== expected) diagnostics.push(fail("IR_OPERAND_TYPE", `Operator '${node.op}' requires ${expected} operands.`, path));
    const result: MungilType = logical || node.op === "==" || node.op === "<" ? "bool" : "f64";
    if (node.type !== result) diagnostics.push(fail("IR_ANNOTATION", "Binary result annotation is incorrect.", path));
    return result;
  };
  const type = visit(root, new Map(), 0, "$");
  return { ok: diagnostics.length === 0, type, diagnostics };
}

/** Fold pure finite literals; division by zero remains an explicit runtime operation. */
export function optimizeTypedIR(root: TypedExpr): TypedExpr {
  if (root.kind === "let") return { ...root, value: optimizeTypedIR(root.value) };
  if (root.kind === "block") return { ...root, expressions: root.expressions.map(optimizeTypedIR) };
  if (root.kind !== "binary") return root;
  const left = optimizeTypedIR(root.left), right = optimizeTypedIR(root.right);
  if (left.kind === "number" && right.kind === "number" && ["+", "-", "*", "/"].includes(root.op) && !(root.op === "/" && right.value === 0)) {
    const value = root.op === "+" ? left.value + right.value : root.op === "-" ? left.value - right.value : root.op === "*" ? left.value * right.value : left.value / right.value;
    if (Number.isFinite(value)) return { kind: "number", value, type: "f64" };
  }
  if (left.kind === "boolean" && right.kind === "boolean") {
    if (root.op === "&&") return { kind: "boolean", value: left.value && right.value, type: "bool" };
    if (root.op === "||") return { kind: "boolean", value: left.value || right.value, type: "bool" };
  }
  return { ...root, left, right };
}

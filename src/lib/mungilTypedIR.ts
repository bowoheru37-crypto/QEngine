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
  | { kind: "block"; expressions: TypedExpr[]; type: MungilType }
  | { kind: "call"; name: string; args: TypedExpr[]; type: MungilType };
export interface TypedDiagnostic { code: string; message: string; path: string; }
export interface TypedCheckResult { ok: boolean; type?: MungilType; diagnostics: TypedDiagnostic[]; }
export interface TypedIRLimits { maxNodes?: number; maxDepth?: number; maxBindings?: number; }
export interface TypedFunctionSignature { params: readonly MungilType[]; returnType: MungilType; }
const DEFAULT_LIMITS = { maxNodes: 512, maxDepth: 64, maxBindings: 128 } as const;
type Env = Map<string, MungilType>;
const fail = (code: string, message: string, path: string): TypedDiagnostic => ({ code, message, path });

/**
 * Copy untrusted caller IR into a fresh, plain, data-only tree.
 * No caller-owned property is read through ordinary property access.
 */
export type TypedIRNormalization =
  | { ok: true; ir: TypedExpr }
  | { ok: false; diagnostic: TypedDiagnostic };

const IDENTIFIER = /^(?!(?:true|false|let|fn|f64|bool)$)[A-Za-z_][A-Za-z0-9_]{0,63}$/;
export function isValidMungilIdentifier(value: string): boolean { return IDENTIFIER.test(value); }

export function normalizeTypedIR(root: unknown, limits: TypedIRLimits = {}): TypedIRNormalization {
  const positiveLimit = (value: number | undefined, fallback: number) =>
    Number.isSafeInteger(value) && value! > 0 ? value! : fallback;
  const maxNodes = positiveLimit(limits.maxNodes, DEFAULT_LIMITS.maxNodes);
  const maxDepth = positiveLimit(limits.maxDepth, DEFAULT_LIMITS.maxDepth);
  let nodes = 0;
  const seen = new WeakSet<object>();

  const malformed = (code = "IR_MALFORMED"): TypedIRNormalization => ({
    ok: false,
    diagnostic: fail(code, "Typed IR has a malformed, cyclic, aliased, or over-budget object graph.", "$"),
  });

  const readRecord = (value: unknown, allowed: readonly string[], expectedKind: string): Record<string, unknown> | null => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    if (seen.has(value)) return null;
    seen.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(descriptors);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return null;
    const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of allowed) {
      const descriptor = descriptors[key];
      if (!descriptor) continue;
      if (!("value" in descriptor) || !descriptor.enumerable) return null;
      output[key] = descriptor.value;
    }
    if (output.kind !== expectedKind) return null;
    return output;
  };

  const readArray = (value: unknown, allowEmpty = false): unknown[] | null => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    if (seen.has(value)) return null;
    seen.add(value);
    const descriptors = Object.getOwnPropertyDescriptors(value) as unknown as PropertyDescriptorMap;
    const keys = Reflect.ownKeys(descriptors);
    const lengthDescriptor = descriptors["length"];
    if (!lengthDescriptor || !("value" in lengthDescriptor) || !Number.isSafeInteger(lengthDescriptor.value)) return null;
    const length = lengthDescriptor.value as number;
    if ((!allowEmpty && length <= 0) || keys.length !== length + 1) return null;
    const output: unknown[] = [];
    for (let index = 0; index < length; index++) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
      output.push(descriptor.value);
    }
    if (keys.some(key => typeof key !== "string" || (key !== "length" && !/^(0|[1-9][0-9]*)$/.test(key)))) return null;
    return output;
  };

  const copy = (value: unknown, depth: number): TypedExpr | null => {
    if (depth > maxDepth) throw new Error("IR_DEPTH_LIMIT");
    if (++nodes > maxNodes) throw new Error("IR_NODE_LIMIT");
    const kindDescriptor = typeof value === "object" && value !== null
      ? Object.getOwnPropertyDescriptor(value, "kind")
      : undefined;
    if (!kindDescriptor || !("value" in kindDescriptor) || typeof kindDescriptor.value !== "string") return null;
    const kind = kindDescriptor.value;
    if (kind === "number") {
      const o = readRecord(value, ["kind", "value", "type"], kind);
      if (!o || typeof o.value !== "number" || typeof o.type !== "string") return null;
      return { kind, value: o.value, type: o.type as "f64" };
    }
    if (kind === "boolean") {
      const o = readRecord(value, ["kind", "value", "type"], kind);
      if (!o || typeof o.value !== "boolean" || typeof o.type !== "string") return null;
      return { kind, value: o.value, type: o.type as "bool" };
    }
    if (kind === "variable") {
      const o = readRecord(value, ["kind", "name", "type"], kind);
      if (!o || typeof o.name !== "string" || typeof o.type !== "string") return null;
      return { kind, name: o.name, type: o.type as MungilType };
    }
    if (kind === "unary") {
      const o = readRecord(value, ["kind", "op", "value", "type"], kind);
      if (!o || typeof o.op !== "string" || typeof o.type !== "string") return null;
      const child = copy(o.value, depth + 1);
      return child ? { kind, op: o.op as "-", value: child, type: o.type as "f64" } : null;
    }
    if (kind === "let") {
      const o = readRecord(value, ["kind", "name", "value", "type"], kind);
      if (!o || typeof o.name !== "string" || typeof o.type !== "string") return null;
      const child = copy(o.value, depth + 1);
      return child ? { kind, name: o.name, value: child, type: o.type as MungilType } : null;
    }
    if (kind === "binary") {
      const o = readRecord(value, ["kind", "op", "left", "right", "type"], kind);
      if (!o || typeof o.op !== "string" || typeof o.type !== "string") return null;
      const left = copy(o.left, depth + 1);
      const right = copy(o.right, depth + 1);
      return left && right
        ? { kind, op: o.op as "+" | "-" | "*" | "/" | "==" | "<" | "&&" | "||", left, right, type: o.type as MungilType }
        : null;
    }
    if (kind === "call") {
      const o = readRecord(value, ["kind", "name", "args", "type"], kind);
      if (!o || typeof o.name !== "string" || typeof o.type !== "string") return null;
      const rawArgs = readArray(o.args, true);
      if (!rawArgs) return null;
      const args: TypedExpr[] = [];
      for (const argument of rawArgs) {
        const child = copy(argument, depth + 1);
        if (!child) return null;
        args.push(child);
      }
      return { kind, name: o.name, args, type: o.type as MungilType };
    }
    if (kind === "block") {
      const o = readRecord(value, ["kind", "expressions", "type"], kind);
      if (!o || typeof o.type !== "string") return null;
      const rawExpressions = readArray(o.expressions);
      if (!rawExpressions) return null;
      const expressions: TypedExpr[] = [];
      for (const expression of rawExpressions) {
        const child = copy(expression, depth + 1);
        if (!child) return null;
        expressions.push(child);
      }
      return { kind, expressions, type: o.type as MungilType };
    }
    return null;
  };

  try {
    const ir = copy(root, 0);
    if (!ir) return malformed();
    return { ok: true, ir };
  } catch (error) {
    return malformed(error instanceof Error && error.message === "IR_DEPTH_LIMIT"
      ? "IR_DEPTH_LIMIT"
      : error instanceof Error && error.message === "IR_NODE_LIMIT" ? "IR_NODE_LIMIT" : "IR_MALFORMED");
  }
}

function checkNormalizedTypedIR(root: TypedExpr, limits: TypedIRLimits = {}, signatures: ReadonlyMap<string, TypedFunctionSignature> = new Map(), initialEnv: Env = new Map()): TypedCheckResult {
  const positiveLimit = (value: number | undefined, fallback: number) =>
    Number.isSafeInteger(value) && value! > 0 ? value! : fallback;
  const bound = {
    maxNodes: positiveLimit(limits.maxNodes, DEFAULT_LIMITS.maxNodes),
    maxDepth: positiveLimit(limits.maxDepth, DEFAULT_LIMITS.maxDepth),
    maxBindings: positiveLimit(limits.maxBindings, DEFAULT_LIMITS.maxBindings),
  };
  const diagnostics: TypedDiagnostic[] = [];
  let nodes = 0;
  let exhausted = false;

  const visit = (node: TypedExpr, env: Env, scope: Set<string>, depth: number, path: string): MungilType => {
    if (exhausted) return node.type;
    if (++nodes > bound.maxNodes) {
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
      if (!IDENTIFIER.test(node.name)) diagnostics.push(fail("IR_INVALID_NAME", "Variable name is not a valid Mungil identifier.", path));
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
      if (!IDENTIFIER.test(node.name)) diagnostics.push(fail("IR_INVALID_NAME", "Binding name is not a valid Mungil identifier.", path));
      const actual = visit(node.value, env, scope, depth + 1, path + ".value");
      if (actual !== node.type) diagnostics.push(fail("IR_BINDING_TYPE", "Binding annotation does not match initializer.", path));
      if (scope.has(node.name)) diagnostics.push(fail("IR_DUPLICATE_BINDING", `Duplicate binding '${node.name}' in the same scope.`, path));
      else if (env.size >= bound.maxBindings) diagnostics.push(fail("IR_BINDING_LIMIT", "Lexical binding budget exceeded.", path));
      else { env.set(node.name, actual); scope.add(node.name); }
      return actual;
    }
    if (node.kind === "call") {
      const signature = signatures.get(node.name);
      if (!signature) {
        diagnostics.push(fail("IR_UNKNOWN_FUNCTION", "Unknown function: " + node.name + ".", path));
        for (let index = 0; index < node.args.length; index++) visit(node.args[index], env, scope, depth + 1, path + ".args[" + index + "]");
        return node.type;
      }
      if (node.args.length !== signature.params.length) diagnostics.push(fail("IR_CALL_ARITY", "Incorrect argument count for function: " + node.name + ".", path));
      for (let index = 0; index < node.args.length; index++) {
        const actual = visit(node.args[index], env, scope, depth + 1, path + ".args[" + index + "]");
        if (signature.params[index] !== undefined && actual !== signature.params[index]) diagnostics.push(fail("IR_CALL_ARGUMENT_TYPE", "Argument " + (index + 1) + " has an incompatible type.", path + ".args[" + index + "]"));
      }
      if (node.type !== signature.returnType) diagnostics.push(fail("IR_CALL_RESULT_TYPE", "Call result annotation is incorrect.", path));
      return signature.returnType;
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

  const type = visit(root, new Map(initialEnv), new Set(initialEnv.keys()), 0, "$");
  return { ok: diagnostics.length === 0, type, diagnostics };
}

/** Validate annotations and semantics using only a normalized trusted snapshot. */
export function checkTypedIR(root: TypedExpr, limits: TypedIRLimits = {}): TypedCheckResult {
  const normalized = normalizeTypedIR(root, limits);
  if (!normalized.ok) return { ok: false, diagnostics: [normalized.diagnostic] };
  return checkNormalizedTypedIR(normalized.ir, limits);
}

/** Fold pure finite literals; division by zero remains an explicit runtime operation. */
export function optimizeTypedIR(root: TypedExpr): TypedExpr {
  const normalized = normalizeTypedIR(root, { maxNodes: 512, maxDepth: 64, maxBindings: 128 });
  if (!normalized.ok) throw new Error(`Typed IR ditolak untuk optimisasi: ${normalized.diagnostic.code}.`);
  const checked = checkNormalizedTypedIR(normalized.ir, { maxNodes: 512, maxDepth: 64, maxBindings: 128 });
  if (!checked.ok) throw new Error(`Typed IR ditolak untuk optimisasi: ${checked.diagnostics.map(item => item.code).join(", ")}.`);
  return optimizeTypedIRNode(normalized.ir);
}

function optimizeTypedIRNode(root: TypedExpr): TypedExpr {
  if (root.kind === "let" || root.kind === "unary") {
    const value = optimizeTypedIRNode(root.value);
    if (root.kind === "unary" && value.kind === "number") return { kind: "number", value: -value.value, type: "f64" };
    return { ...root, value };
  }
  if (root.kind === "block") return { ...root, expressions: root.expressions.map(optimizeTypedIRNode) };
  if (root.kind === "call") return { ...root, args: root.args.map(optimizeTypedIRNode) };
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

export function checkTypedIRWithSignatures(root: TypedExpr, signatures: ReadonlyMap<string, TypedFunctionSignature>, initialEnv: ReadonlyMap<string, MungilType> = new Map(), limits: TypedIRLimits = {}): TypedCheckResult {
  const normalized = normalizeTypedIR(root, limits);
  if (!normalized.ok) return { ok: false, diagnostics: [normalized.diagnostic] };
  return checkNormalizedTypedIR(normalized.ir, limits, signatures, new Map(initialEnv));
}


export function optimizeTypedIRWithSignatures(
  root: TypedExpr,
  signatures: ReadonlyMap<string, TypedFunctionSignature>,
  initialEnv: ReadonlyMap<string, MungilType> = new Map(),
  limits: TypedIRLimits = {},
): TypedExpr {
  const normalized = normalizeTypedIR(root, limits);
  if (!normalized.ok) throw new Error("Typed IR rejected: " + normalized.diagnostic.code + ".");
  const checked = checkNormalizedTypedIR(normalized.ir, limits, signatures, new Map(initialEnv));
  if (!checked.ok) throw new Error("Typed IR rejected: " + checked.diagnostics.map(item => item.code).join(", ") + ".");
  return optimizeTypedIRNode(normalized.ir);
}

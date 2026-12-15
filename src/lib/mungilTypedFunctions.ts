import {
  checkTypedIRWithSignatures,
  isValidMungilIdentifier,
  normalizeTypedIR,
  optimizeTypedIRWithSignatures,
  type MungilType,
  type TypedDiagnostic,
  type TypedExpr,
  type TypedFunctionSignature,
  type TypedIRLimits,
} from "./mungilTypedIR";

export interface TypedFunctionParameter { name: string; type: MungilType; }
export interface TypedFunctionDeclaration {
  name: string;
  params: TypedFunctionParameter[];
  returnType: MungilType;
  body: TypedExpr;
}
export interface TypedProgram {
  kind: "program";
  functions: TypedFunctionDeclaration[];
  body: TypedExpr;
  type: MungilType;
}
export interface TypedProgramLimits extends TypedIRLimits {
  maxFunctions?: number;
  maxParametersPerFunction?: number;
  maxTotalParameters?: number;
}
export interface TypedProgramCheckResult {
  ok: boolean;
  type?: MungilType;
  diagnostics: TypedDiagnostic[];
}
export type TypedProgramNormalization =
  | { ok: true; program: TypedProgram }
  | { ok: false; diagnostic: TypedDiagnostic };

const HARD_LIMITS = { maxFunctions: 64, maxParametersPerFunction: 16, maxTotalParameters: 256 } as const;
const diagnostic = (code: string, message: string, path: string): TypedDiagnostic => ({ code, message, path });

function plainRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const ownKeys = Reflect.ownKeys(descriptors);
  if (ownKeys.some(key => typeof key !== "string" || !keys.includes(key))) return null;
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    const descriptor = descriptors[key];
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    result[key] = descriptor.value;
  }
  return result;
}

function denseArray(value: unknown, allowEmpty = false): unknown[] | null {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
  const descriptors = Object.getOwnPropertyDescriptors(value) as unknown as PropertyDescriptorMap;
  const keys = Reflect.ownKeys(descriptors);
  const lengthDescriptor = descriptors["length"];
  if (!lengthDescriptor || !("value" in lengthDescriptor) || !Number.isSafeInteger(lengthDescriptor.value)) return null;
  const length = lengthDescriptor.value as number;
  if ((!allowEmpty && length === 0) || keys.length !== length + 1) return null;
  const result: unknown[] = [];
  for (let index = 0; index < length; index++) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
    result.push(descriptor.value);
  }
  if (keys.some(key => typeof key !== "string" || (key !== "length" && !/^(0|[1-9][0-9]*)$/.test(key)))) return null;
  return result;
}

function countExpressionNodes(root: TypedExpr): number {
  const stack: TypedExpr[] = [root];
  let count = 0;
  while (stack.length > 0) {
    const node = stack.pop()!;
    count++;
    if (node.kind === "unary" || node.kind === "let") stack.push(node.value);
    else if (node.kind === "binary") stack.push(node.left, node.right);
    else if (node.kind === "block") stack.push(...node.expressions);
    else if (node.kind === "call") stack.push(...node.args);
  }
  return count;
}

function positiveLimit(value: number | undefined, hard: number): number {
  return Number.isSafeInteger(value) && value! > 0 ? Math.min(value!, hard) : hard;
}

/** Copy the complete untrusted program envelope before any semantic inspection. */
export function normalizeTypedProgram(root: unknown, limits: TypedProgramLimits = {}): TypedProgramNormalization {
  const fail = (code = "PROGRAM_MALFORMED"): TypedProgramNormalization => ({
    ok: false,
    diagnostic: diagnostic(code, "Typed program is malformed or exceeds a structural limit.", "$"),
  });
  try {
    const source = plainRecord(root, ["kind", "functions", "body", "type"]);
    if (!source || source.kind !== "program" || (source.type !== "f64" && source.type !== "bool")) return fail();
    const safeLimits: TypedIRLimits = {
      maxNodes: positiveLimit(limits.maxNodes, 512),
      maxDepth: positiveLimit(limits.maxDepth, 64),
      maxBindings: positiveLimit(limits.maxBindings, 128),
    };
    const rawFunctions = denseArray(source.functions, true);
    if (!rawFunctions || rawFunctions.length > positiveLimit(limits.maxFunctions, HARD_LIMITS.maxFunctions)) {
      return fail("PROGRAM_FUNCTION_LIMIT");
    }
    const functions: TypedFunctionDeclaration[] = [];
    const functionNames = new Set<string>();
    let totalParams = 0;
    for (const rawFunction of rawFunctions) {
      const fn = plainRecord(rawFunction, ["name", "params", "returnType", "body"]);
      if (!fn || typeof fn.name !== "string" || (fn.returnType !== "f64" && fn.returnType !== "bool")) return fail();
      if (functionNames.has(fn.name)) return fail("PROGRAM_DUPLICATE_FUNCTION");
      functionNames.add(fn.name);
      const rawParams = denseArray(fn.params, true);
      if (!rawParams || rawParams.length > positiveLimit(limits.maxParametersPerFunction, HARD_LIMITS.maxParametersPerFunction)) {
        return fail("PROGRAM_PARAMETER_LIMIT");
      }
      totalParams += rawParams.length;
      if (totalParams > positiveLimit(limits.maxTotalParameters, HARD_LIMITS.maxTotalParameters)) return fail("PROGRAM_PARAMETER_LIMIT");
      const params: TypedFunctionParameter[] = [];
      const paramNames = new Set<string>();
      for (const rawParam of rawParams) {
        const param = plainRecord(rawParam, ["name", "type"]);
        if (!param || typeof param.name !== "string" || (param.type !== "f64" && param.type !== "bool")) return fail();
        if (paramNames.has(param.name)) return fail("PROGRAM_DUPLICATE_PARAMETER");
        paramNames.add(param.name);
        params.push({ name: param.name, type: param.type });
      }
      const body = normalizeTypedIR(fn.body, safeLimits);
      if (!body.ok) return fail(body.diagnostic.code);
      functions.push({ name: fn.name, params, returnType: fn.returnType, body: body.ir });
    }
    const body = normalizeTypedIR(source.body, safeLimits);
    if (!body.ok) return fail(body.diagnostic.code);
    const maxNodes = safeLimits.maxNodes ?? 512;
    const totalNodes = functions.reduce((total, fn) => total + countExpressionNodes(fn.body), countExpressionNodes(body.ir));
    if (totalNodes > maxNodes) return fail("IR_NODE_LIMIT");
    return { ok: true, program: { kind: "program", functions, body: body.ir, type: source.type } };
  } catch {
    return fail();
  }
}

/** Earlier declarations and direct self-recursion are allowed; forward/mutual calls are not. */
export function checkTypedProgram(root: TypedProgram, limits: TypedProgramLimits = {}): TypedProgramCheckResult {
  const normalized = normalizeTypedProgram(root, limits);
  if (!normalized.ok) return { ok: false, diagnostics: [normalized.diagnostic] };
  const boundedLimits: TypedIRLimits = {
    maxNodes: positiveLimit(limits.maxNodes, 512),
    maxDepth: positiveLimit(limits.maxDepth, 64),
    maxBindings: positiveLimit(limits.maxBindings, 128),
  };
  const signatures = new Map<string, TypedFunctionSignature>();
  const diagnostics: TypedDiagnostic[] = [];
  for (const fn of normalized.program.functions) {
    if (!isValidMungilIdentifier(fn.name)) diagnostics.push(diagnostic("PROGRAM_INVALID_FUNCTION_NAME", "Invalid function identifier.", "$.functions"));
    const paramNames = new Set<string>();
    for (const param of fn.params) {
      if (!isValidMungilIdentifier(param.name)) diagnostics.push(diagnostic("PROGRAM_INVALID_PARAMETER_NAME", "Invalid parameter identifier.", "$.functions." + fn.name));
      if (paramNames.has(param.name)) diagnostics.push(diagnostic("PROGRAM_DUPLICATE_PARAMETER", "Duplicate parameter name.", "$.functions." + fn.name));
      paramNames.add(param.name);
    }
    // Register before checking the body to permit direct recursion only.
    signatures.set(fn.name, { params: fn.params.map(param => param.type), returnType: fn.returnType });
    const env = new Map<string, MungilType>(fn.params.map(param => [param.name, param.type]));
    const checked = checkTypedIRWithSignatures(fn.body, signatures, env, boundedLimits);
    for (const item of checked.diagnostics) diagnostics.push({ ...item, path: "$.functions." + fn.name + item.path.slice(1) });
    if (checked.type !== fn.returnType) diagnostics.push(diagnostic("PROGRAM_RETURN_TYPE", "Function body does not match declared return type.", "$.functions." + fn.name));
  }
  const checkedBody = checkTypedIRWithSignatures(normalized.program.body, signatures, new Map(), boundedLimits);
  diagnostics.push(...checkedBody.diagnostics.map(item => ({ ...item, path: "$.body" + item.path.slice(1) })));
  if (checkedBody.type !== normalized.program.type) diagnostics.push(diagnostic("PROGRAM_RESULT_TYPE", "Program result annotation is incorrect.", "$.type"));
  return { ok: diagnostics.length === 0, type: checkedBody.type, diagnostics };
}

/** Optimize only validated snapshots; call argument order and call boundaries are preserved. */
export function optimizeTypedProgram(root: TypedProgram, limits: TypedProgramLimits = {}): TypedProgram {
  const normalized = normalizeTypedProgram(root, limits);
  if (!normalized.ok) throw new Error("Typed program rejected: " + normalized.diagnostic.code + ".");
  const checked = checkTypedProgram(normalized.program, limits);
  if (!checked.ok) throw new Error("Typed program rejected: " + checked.diagnostics.map(item => item.code).join(", ") + ".");
  const boundedLimits: TypedIRLimits = {
    maxNodes: positiveLimit(limits.maxNodes, 512),
    maxDepth: positiveLimit(limits.maxDepth, 64),
    maxBindings: positiveLimit(limits.maxBindings, 128),
  };
  const signatures = new Map<string, TypedFunctionSignature>(
    normalized.program.functions.map(fn => [fn.name, { params: fn.params.map(param => param.type), returnType: fn.returnType }]),
  );
  return {
    ...normalized.program,
    functions: normalized.program.functions.map(fn => ({
      ...fn,
      body: optimizeTypedIRWithSignatures(fn.body, signatures, new Map(fn.params.map(param => [param.name, param.type] as const)), boundedLimits),
    })),
    body: optimizeTypedIRWithSignatures(normalized.program.body, signatures, new Map(), boundedLimits),
  };
}


export interface TypedProgramRuntimeLimits {
  maxSteps?: number;
  maxDepth?: number;
  maxBindings?: number;
  maxCallDepth?: number;
}
export interface TypedProgramRuntimeResult {
  value: number | boolean;
  type: MungilType;
  steps: number;
}

const runtimePositive = (value: number | undefined, fallback: number, hard = Number.MAX_SAFE_INTEGER): number =>
  Number.isSafeInteger(value) && value! > 0 ? Math.min(value!, hard) : fallback;

/** Execute a checked function program with isolated frames, left-to-right arguments and bounded recursion. */
export function runTypedProgram(
  root: TypedProgram,
  limits: TypedProgramRuntimeLimits = {},
): TypedProgramRuntimeResult {
  const maxSteps = runtimePositive(limits.maxSteps, 1024, 1_000_000);
  const maxDepth = runtimePositive(limits.maxDepth, 64, 64);
  const maxBindings = runtimePositive(limits.maxBindings, 128, 128);
  const maxCallDepth = runtimePositive(limits.maxCallDepth, 32, 32);
  const normalized = normalizeTypedProgram(root, {
    maxNodes: 512,
    maxDepth: 64,
    maxBindings: 128,
  });
  if (!normalized.ok) throw new Error("Typed program rejected: " + normalized.diagnostic.code + ".");
  const program = normalized.program;
  const checked = checkTypedProgram(program, { maxNodes: maxSteps, maxDepth, maxBindings });
  if (!checked.ok) throw new Error("Typed program rejected: " + checked.diagnostics.map(item => item.code).join(", ") + ".");
  const functions = new Map(program.functions.map(fn => [fn.name, fn]));
  const scopes: Array<Map<string, number | boolean>> = [new Map()];
  let steps = 0;

  const lookup = (name: string): number | boolean => {
    for (let index = scopes.length - 1; index >= 0; index--) {
      const value = scopes[index].get(name);
      if (value !== undefined) return value;
    }
    throw new Error("Function frame binding not found.");
  };

  const evaluate = (node: TypedExpr, depth: number, callDepth: number): number | boolean => {
    if (++steps > maxSteps) throw new Error("Typed program fuel exhausted.");
    if (depth > maxDepth) throw new Error("Typed program expression depth exceeded.");
    switch (node.kind) {
      case "number": return node.value;
      case "boolean": return node.value;
      case "variable": return lookup(node.name);
      case "unary": {
        const value = evaluate(node.value, depth + 1, callDepth);
        if (typeof value !== "number") throw new Error("Unary minus requires f64.");
        const result = -value;
        if (!Number.isFinite(result)) throw new Error("Non-finite unary result.");
        return result;
      }
      case "let": {
        const value = evaluate(node.value, depth + 1, callDepth);
        const scope = scopes[scopes.length - 1];
        if (scope.has(node.name)) throw new Error("Duplicate binding in runtime scope.");
        if (scope.size >= maxBindings) throw new Error("Runtime binding budget exceeded.");
        scope.set(node.name, value);
        return value;
      }
      case "block": {
        scopes.push(new Map());
        try {
          let value: number | boolean = 0;
          for (const expression of node.expressions) value = evaluate(expression, depth + 1, callDepth);
          return value;
        } finally {
          scopes.pop();
        }
      }
      case "call": {
        const fn = functions.get(node.name);
        if (!fn) throw new Error("Unknown function: " + node.name + ".");
        if (callDepth >= maxCallDepth) throw new Error("Function call depth limit exceeded.");
        const args: Array<number | boolean> = [];
        for (const argument of node.args) args.push(evaluate(argument, depth + 1, callDepth));
        const frame = new Map<string, number | boolean>();
        for (let index = 0; index < fn.params.length; index++) frame.set(fn.params[index].name, args[index]);
        scopes.push(frame);
        try {
          return evaluate(fn.body, depth + 1, callDepth + 1);
        } finally {
          scopes.pop();
        }
      }
      case "binary": {
        const left = evaluate(node.left, depth + 1, callDepth);
        if (node.op === "&&") {
          if (typeof left !== "boolean") throw new Error("Operator && requires bool.");
          return left ? requireBool(evaluate(node.right, depth + 1, callDepth)) : false;
        }
        if (node.op === "||") {
          if (typeof left !== "boolean") throw new Error("Operator || requires bool.");
          return left ? true : requireBool(evaluate(node.right, depth + 1, callDepth));
        }
        const right = evaluate(node.right, depth + 1, callDepth);
        if (node.op === "==") return left === right;
        if (typeof left !== "number" || typeof right !== "number") throw new Error("Arithmetic requires f64.");
        if (node.op === "<") return left < right;
        if (node.op === "/" && right === 0) throw new Error("Division by zero.");
        const value = node.op === "+" ? left + right
          : node.op === "-" ? left - right
          : node.op === "*" ? left * right
          : left / right;
        if (!Number.isFinite(value)) throw new Error("Non-finite arithmetic result.");
        return value;
      }
    }
  };

  const requireBool = (value: number | boolean): boolean => {
    if (typeof value !== "boolean") throw new Error("Logical operator requires bool.");
    return value;
  };

  const value = evaluate(program.body, 0, 0);
  return { value, type: program.type, steps };
}

export const MUNGIL_TYPED_PROGRAM_SCHEMA = "mungil.typed-program/v1" as const;

export function serializeTypedProgram(program: TypedProgram, limits: TypedProgramLimits = {}): string {
  const normalized = normalizeTypedProgram(program, limits);
  if (!normalized.ok) throw new Error("Typed program rejected: " + normalized.diagnostic.code + ".");
  const checked = checkTypedProgram(normalized.program, limits);
  if (!checked.ok) throw new Error("Typed program rejected: " + checked.diagnostics.map(item => item.code).join(", ") + ".");
  return JSON.stringify({
    schemaVersion: MUNGIL_TYPED_PROGRAM_SCHEMA,
    program: normalized.program,
  }, null, 2);
}

export function deserializeTypedProgram(
  serialized: string,
  limits: TypedProgramLimits = {},
): { ok: true; program: TypedProgram } | { ok: false; error: string } {
  if (typeof serialized !== "string" || serialized.length > 64 * 1024) {
    return { ok: false, error: "PROGRAM_JSON_SIZE_LIMIT" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return { ok: false, error: "PROGRAM_JSON_INVALID" };
  }
  let candidate: unknown = parsed;
  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    Object.getPrototypeOf(parsed) === Object.prototype &&
    "schemaVersion" in parsed
  ) {
    if ((parsed as { schemaVersion?: unknown }).schemaVersion !== MUNGIL_TYPED_PROGRAM_SCHEMA) {
      return { ok: false, error: "PROGRAM_SCHEMA_UNSUPPORTED" };
    }
    candidate = (parsed as { program?: unknown }).program;
  }
  const normalized = normalizeTypedProgram(candidate, limits);
  if (!normalized.ok) return { ok: false, error: normalized.diagnostic.code };
  const checked = checkTypedProgram(normalized.program, limits);
  if (!checked.ok) {
    return { ok: false, error: checked.diagnostics.map(item => item.code).join(", ") };
  }
  return { ok: true, program: normalized.program };
}


import {
  checkTypedIRWithSignatures,
  normalizeTypedIR,
  optimizeTypedIR,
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
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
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
    const rawFunctions = denseArray(source.functions);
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
      const body = normalizeTypedIR(fn.body, limits);
      if (!body.ok) return fail(body.diagnostic.code);
      functions.push({ name: fn.name, params, returnType: fn.returnType, body: body.ir });
    }
    const body = normalizeTypedIR(source.body, limits);
    if (!body.ok) return fail(body.diagnostic.code);
    return { ok: true, program: { kind: "program", functions, body: body.ir, type: source.type } };
  } catch {
    return fail();
  }
}

/** Earlier declarations and direct self-recursion are allowed; forward/mutual calls are not. */
export function checkTypedProgram(root: TypedProgram, limits: TypedProgramLimits = {}): TypedProgramCheckResult {
  const normalized = normalizeTypedProgram(root, limits);
  if (!normalized.ok) return { ok: false, diagnostics: [normalized.diagnostic] };
  const signatures = new Map<string, TypedFunctionSignature>();
  const diagnostics: TypedDiagnostic[] = [];
  for (const fn of normalized.program.functions) {
    if (!IDENTIFIER.test(fn.name)) diagnostics.push(diagnostic("PROGRAM_INVALID_FUNCTION_NAME", "Invalid function identifier.", "$.functions"));
    const paramNames = new Set<string>();
    for (const param of fn.params) {
      if (!IDENTIFIER.test(param.name)) diagnostics.push(diagnostic("PROGRAM_INVALID_PARAMETER_NAME", "Invalid parameter identifier.", "$.functions." + fn.name));
      if (paramNames.has(param.name)) diagnostics.push(diagnostic("PROGRAM_DUPLICATE_PARAMETER", "Duplicate parameter name.", "$.functions." + fn.name));
      paramNames.add(param.name);
    }
    // Register before checking the body to permit direct recursion only.
    signatures.set(fn.name, { params: fn.params.map(param => param.type), returnType: fn.returnType });
    const env = new Map<string, MungilType>(fn.params.map(param => [param.name, param.type]));
    const checked = checkTypedIRWithSignatures(fn.body, signatures, env, limits);
    for (const item of checked.diagnostics) diagnostics.push({ ...item, path: "$.functions." + fn.name + item.path.slice(1) });
    if (checked.type !== fn.returnType) diagnostics.push(diagnostic("PROGRAM_RETURN_TYPE", "Function body does not match declared return type.", "$.functions." + fn.name));
  }
  const checkedBody = checkTypedIRWithSignatures(normalized.program.body, signatures, new Map(), limits);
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
  return {
    ...normalized.program,
    functions: normalized.program.functions.map(fn => ({ ...fn, body: optimizeTypedIR(fn.body) })),
    body: optimizeTypedIR(normalized.program.body),
  };
}

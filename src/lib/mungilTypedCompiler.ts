import { checkTypedIR, optimizeTypedIR, type MungilType, type TypedExpr, type TypedDiagnostic } from "./mungilTypedIR";
import { parseMungilTypedSource, parseMungilTypedProgramSource, type MungilParserLimits, type MungilSourceDiagnostic } from "./mungilTypedParser";
import { checkTypedProgram, optimizeTypedProgram, runTypedProgram, type TypedProgram, type TypedProgramRuntimeLimits } from "./mungilTypedFunctions";
import { runTypedMungilIR, type MungilRuntimeLimits } from "./mungilTypedRuntime";
import {
  compileMungilOptimized,
  emitMungilPortableC99,
  minifyMungilSource,
  type MungilCompileResult,
} from "./mungilToolchain";

export interface MungilTypedCompileResult {
  ok: boolean;
  ir?: TypedExpr;
  optimizedIR?: TypedExpr;
  type?: MungilType;
  diagnostics: MungilSourceDiagnostic[];
}
export interface MungilTypedExecutionResult {
  ok: boolean;
  value?: number | boolean;
  type?: MungilType;
  steps?: number;
  diagnostics: MungilSourceDiagnostic[];
}
const toSourceDiagnostics = (items: TypedDiagnostic[]): MungilSourceDiagnostic[] =>
  items.map(item => ({ code: item.code, message: item.message, offset: 0, endOffset: 0 }));

/** Compose bounded parsing, typed validation and deterministic optimization into one compiler entry point. */
export function compileMungilTypedSource(source: string, limits: MungilParserLimits = {}): MungilTypedCompileResult {
  const parsed = parseMungilTypedSource(source, limits);
  if (!parsed.ok || !parsed.ir) return { ok: false, diagnostics: parsed.diagnostics };
  const optimizedIR = optimizeTypedIR(parsed.ir);
  const checked = checkTypedIR(optimizedIR, limits);
  if (!checked.ok) return { ok: false, diagnostics: toSourceDiagnostics(checked.diagnostics) };
  return { ok: true, ir: parsed.ir, optimizedIR, type: checked.type, diagnostics: [] };
}

/** Execute typed source through the same checked compiler path with explicit runtime fuel limits. */
export function runMungilTypedSource(
  source: string,
  parserLimits: MungilParserLimits = {},
  runtimeLimits: MungilRuntimeLimits = {},
): MungilTypedExecutionResult {
  const compiled = compileMungilTypedSource(source, parserLimits);
  if (!compiled.ok || !compiled.optimizedIR) return { ok: false, diagnostics: compiled.diagnostics };
  try {
    const result = runTypedMungilIR(compiled.optimizedIR, runtimeLimits);
    return { ok: true, value: result.value, type: result.type, steps: result.steps, diagnostics: [] };
  } catch (error) {
    return {
      ok: false,
      diagnostics: [{
        code: "RUNTIME_EXECUTION",
        message: error instanceof Error ? error.message : "Eksekusi Mungil gagal.",
        offset: 0,
        endOffset: source.length,
      }],
    };
  }
}


export interface MungilTypedProgramCompileResult {
  ok: boolean;
  program?: TypedProgram;
  optimizedProgram?: TypedProgram;
  type?: MungilType;
  diagnostics: MungilSourceDiagnostic[];
}

export interface MungilTypedProgramExecutionResult {
  ok: boolean;
  value?: number | boolean;
  type?: MungilType;
  steps?: number;
  diagnostics: MungilSourceDiagnostic[];
}

export function compileMungilTypedProgramSource(source: string, limits: MungilParserLimits = {}): MungilTypedProgramCompileResult {
  const parsed = parseMungilTypedProgramSource(source, limits);
  if (!parsed.ok || !parsed.program) return { ok: false, diagnostics: parsed.diagnostics };
  const checked = checkTypedProgram(parsed.program, limits);
  if (!checked.ok) return {
    ok: false,
    diagnostics: checked.diagnostics.map(item => ({ code: item.code, message: item.message, offset: 0, endOffset: 0 })),
  };
  try {
    const optimizedProgram = optimizeTypedProgram(parsed.program, limits);
    return { ok: true, program: parsed.program, optimizedProgram, type: checked.type, diagnostics: [] };
  } catch (error) {
    return { ok: false, diagnostics: [{ code: "PROGRAM_OPTIMIZATION", message: error instanceof Error ? error.message : "Optimasi program gagal.", offset: 0, endOffset: 0 }] };
  }
}

export function runMungilTypedProgramSource(
  source: string,
  parserLimits: MungilParserLimits = {},
  runtimeLimits: TypedProgramRuntimeLimits = {},
): MungilTypedProgramExecutionResult {
  const compiled = compileMungilTypedProgramSource(source, parserLimits);
  if (!compiled.ok || !compiled.optimizedProgram) return { ok: false, diagnostics: compiled.diagnostics };
  try {
    const result = runTypedProgram(compiled.optimizedProgram, runtimeLimits);
    return { ok: true, value: result.value, type: result.type, steps: result.steps, diagnostics: [] };
  } catch (error) {
    return { ok: false, diagnostics: [{
      code: "PROGRAM_RUNTIME",
      message: error instanceof Error ? error.message : "Eksekusi program fungsi gagal.",
      offset: 0,
      endOffset: source.length,
    }] };
  }
}

export interface MungilTypedNativeBridgeResult {
  ok: boolean;
  typedValue?: number | boolean;
  typedType?: MungilType;
  typedSteps?: number;
  loweredMungilSource?: string;
  minifiedMungilSource?: string;
  nativeCompile?: MungilCompileResult;
  c99Header?: string;
  parityVerified: boolean;
  diagnostics: MungilSourceDiagnostic[];
}

function formatMungilF64Literal(val: number): string {
  if (Object.is(val, -0) || val === 0) return "0";
  return val < 0 ? `(${String(val)})` : String(val);
}

/**
 * Lower a statically checked f64/bool `TypedProgram` into canonical Mungil v0.4 source
 * so all typed functions and let/block expressions target MGB2, WASM32 MVP, and C99.
 */
export function lowerTypedProgramToMungilSource(program: TypedProgram): string {
  const lowerFnBody = (params: string[], body: TypedExpr, indent: string): string[] => {
    const lines: string[] = [];
    const seenNames = new Set<string>(params);
    const scopes: Array<Map<string, string>> = [new Map(params.map(p => [p, p]))];
    let shadowCounter = 0;

    const resolveName = (raw: string): string => {
      for (let i = scopes.length - 1; i >= 0; i -= 1) {
        const mapped = scopes[i].get(raw);
        if (mapped) return mapped;
      }
      return raw;
    };

    const declareName = (raw: string): string => {
      let target = raw;
      if (seenNames.has(target)) {
        target = `${raw}_s${++shadowCounter}`;
      }
      seenNames.add(target);
      scopes[scopes.length - 1].set(raw, target);
      return target;
    };

    const emitExpr = (expr: TypedExpr, curIndent: string): string => {
      switch (expr.kind) {
        case "number":
          return formatMungilF64Literal(expr.value);
        case "boolean":
          return expr.value ? "true" : "false";
        case "variable":
          return resolveName(expr.name);
        case "unary":
          return `(-${emitExpr(expr.value, curIndent)})`;
        case "binary":
          return `(${emitExpr(expr.left, curIndent)} ${expr.op} ${emitExpr(expr.right, curIndent)})`;
        case "call":
          return `${expr.name}(${expr.args.map(a => emitExpr(a, curIndent)).join(", ")})`;
        case "let": {
          const rhs = emitExpr(expr.value, curIndent);
          const target = declareName(expr.name);
          lines.push(`${curIndent}let ${target} = ${rhs};`);
          return target;
        }
        case "block": {
          scopes.push(new Map());
          try {
            let lastExpr = "0";
            expr.expressions.forEach((child, idx) => {
              const isLast = idx === expr.expressions.length - 1;
              if (child.kind === "let") {
                lastExpr = emitExpr(child, curIndent);
              } else {
                const lowered = emitExpr(child, curIndent);
                if (isLast) {
                  lastExpr = lowered;
                } else {
                  lines.push(`${curIndent}${lowered};`);
                }
              }
            });
            return lastExpr;
          } finally {
            scopes.pop();
          }
        }
      }
    };

    const resultExpr = emitExpr(body, indent);
    lines.push(`${indent}return ${resultExpr};`);
    return lines;
  };

  const chunks: string[] = [];
  for (const fn of program.functions) {
    const paramNames = fn.params.map(p => p.name);
    const paramList = paramNames.map(p => `${p}: f64`).join(", ");
    chunks.push(`fn ${fn.name}(${paramList}) -> f64 {`);
    chunks.push(...lowerFnBody(paramNames, fn.body, "  "));
    chunks.push(`}`);
    chunks.push("");
  }

  chunks.push(`fn main() -> f64 {`);
  chunks.push(...lowerFnBody([], program.body, "  "));
  chunks.push(`}`);
  return chunks.join("\n");
}

/**
 * Compile and execute a typed function program end-to-end across BOTH:
 * 1) Typed IR interpreter (`runMungilTypedProgramSource`)
 * 2) Canonical native backends (`MGB2` compact bytecode, `WASM32`, and freestanding `C99`)
 */
export function compileMungilTypedProgramToNative(
  source: string,
  parserLimits: MungilParserLimits = {},
  runtimeLimits: TypedProgramRuntimeLimits = {},
): MungilTypedNativeBridgeResult {
  const compiled = compileMungilTypedProgramSource(source, parserLimits);
  if (!compiled.ok || !compiled.optimizedProgram) {
    return { ok: false, parityVerified: false, diagnostics: compiled.diagnostics };
  }

  const typedExec = runMungilTypedProgramSource(source, parserLimits, runtimeLimits);
  if (!typedExec.ok || typedExec.value === undefined) {
    return { ok: false, parityVerified: false, diagnostics: typedExec.diagnostics };
  }

  const loweredMungilSource = lowerTypedProgramToMungilSource(compiled.optimizedProgram);
  try {
    const nativeCompile = compileMungilOptimized(loweredMungilSource);
    const c99Header = emitMungilPortableC99(loweredMungilSource);
    const minified = minifyMungilSource(loweredMungilSource);
    const expectedNum =
      typeof typedExec.value === "boolean" ? (typedExec.value ? 1 : 0) : typedExec.value;
    const parityVerified = Math.abs(nativeCompile.result - expectedNum) <= 1e-12;
    return {
      ok: true,
      typedValue: typedExec.value,
      typedType: typedExec.type,
      typedSteps: typedExec.steps,
      loweredMungilSource,
      minifiedMungilSource: minified,
      nativeCompile,
      c99Header,
      parityVerified,
      diagnostics: [],
    };
  } catch (error) {
    return {
      ok: false,
      typedValue: typedExec.value,
      typedType: typedExec.type,
      typedSteps: typedExec.steps,
      loweredMungilSource,
      parityVerified: false,
      diagnostics: [
        {
          code: "NATIVE_LOWERING",
          message: error instanceof Error ? error.message : "Penurunan program typed ke MGB2/WASM32 gagal.",
          offset: 0,
          endOffset: source.length,
        },
      ],
    };
  }
}

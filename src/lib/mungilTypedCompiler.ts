import { checkTypedIR, optimizeTypedIR, type MungilType, type TypedExpr, type TypedDiagnostic } from "./mungilTypedIR";
import { parseMungilTypedSource, type MungilParserLimits, type MungilSourceDiagnostic } from "./mungilTypedParser";
import { runTypedMungilIR, type MungilRuntimeLimits } from "./mungilTypedRuntime";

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

import { checkTypedIR, normalizeTypedIR, type MungilType, type TypedExpr } from "./mungilTypedIR";

export type MungilRuntimeValue = number | boolean;
export interface MungilRuntimeLimits {
  maxSteps?: number;
  maxDepth?: number;
  maxBindings?: number;
}
export interface MungilRuntimeResult {
  value: MungilRuntimeValue;
  type: MungilType;
  steps: number;
}
const DEFAULTS = { maxSteps: 1_024, maxDepth: 64, maxBindings: 128 } as const;
type Scope = Map<string, MungilRuntimeValue>;

function positive(value: number | undefined, fallback: number): number {
  return Number.isSafeInteger(value) && value! > 0 ? value! : fallback;
}

/** Execute validated typed IR with deterministic fuel, lexical scopes and no host capabilities. */
export function runTypedMungilIR(root: TypedExpr, limits: MungilRuntimeLimits = {}): MungilRuntimeResult {
  const bound = {
    maxSteps: positive(limits.maxSteps, DEFAULTS.maxSteps),
    maxDepth: positive(limits.maxDepth, DEFAULTS.maxDepth),
    maxBindings: positive(limits.maxBindings, DEFAULTS.maxBindings),
  };
  const normalized = normalizeTypedIR(root, { maxNodes: bound.maxSteps, maxDepth: bound.maxDepth, maxBindings: bound.maxBindings });
  if (!normalized.ok) throw new Error(`Typed IR ditolak: ${normalized.diagnostic.code}.`);
  const safeRoot = normalized.ir;
  const checked = checkTypedIR(safeRoot, { maxNodes: bound.maxSteps, maxDepth: bound.maxDepth, maxBindings: bound.maxBindings });
  if (!checked.ok) throw new Error(`Typed IR ditolak: ${checked.diagnostics.map(item => item.code).join(", ")}.`);

  let steps = 0;
  const scopes: Scope[] = [new Map()];
  const lookup = (name: string): MungilRuntimeValue => {
    for (let index = scopes.length - 1; index >= 0; index--) {
      const value = scopes[index].get(name);
      if (value !== undefined) return value;
    }
    throw new Error("Binding runtime tidak ditemukan.");
  };
  const visit = (node: TypedExpr, depth: number): MungilRuntimeValue => {
    if (++steps > bound.maxSteps) throw new Error("Batas fuel runtime terlampaui.");
    if (depth > bound.maxDepth) throw new Error("Batas kedalaman runtime terlampaui.");
    switch (node.kind) {
      case "number": return node.value;
      case "boolean": return node.value;
      case "variable": return lookup(node.name);
      case "unary": {
        const value = visit(node.value, depth + 1);
        if (typeof value !== "number") throw new Error("Unary minus memerlukan f64.");
        const result = -value;
        if (!Number.isFinite(result)) throw new Error("Hasil runtime bukan angka finite.");
        return result;
      }
      case "let": {
        const value = visit(node.value, depth + 1);
        const scope = scopes[scopes.length - 1];
        if (scope.has(node.name)) throw new Error("Binding duplikat pada scope runtime.");
        scope.set(node.name, value);
        return value;
      }
      case "call": {
        throw new Error("Function calls require the typed program runtime.");
      }
      case "block": {
        scopes.push(new Map());
        try {
          let value: MungilRuntimeValue = 0;
          for (const expression of node.expressions) value = visit(expression, depth + 1);
          return value;
        } finally {
          scopes.pop();
        }
      }
      case "binary": {
        const left = visit(node.left, depth + 1);
        if (node.op === "&&") {
          if (typeof left !== "boolean") throw new Error("Operator && memerlukan bool.");
          return left ? requireBoolean(visit(node.right, depth + 1)) : false;
        }
        if (node.op === "||") {
          if (typeof left !== "boolean") throw new Error("Operator || memerlukan bool.");
          return left ? true : requireBoolean(visit(node.right, depth + 1));
        }
        const right = visit(node.right, depth + 1);
        if (node.op === "==") return left === right;
        if (typeof left !== "number" || typeof right !== "number") throw new Error("Operator aritmetika memerlukan f64.");
        if (node.op === "<") return left < right;
        if (node.op === "/" && right === 0) throw new Error("Pembagian dengan nol tidak diizinkan.");
        const value = node.op === "+" ? left + right
          : node.op === "-" ? left - right
          : node.op === "*" ? left * right
          : left / right;
        if (!Number.isFinite(value)) throw new Error("Hasil runtime bukan angka finite.");
        return value;
      }
    }
  };
  const value = visit(safeRoot, 0);
  return { value, type: checked.type ?? safeRoot.type, steps };
}

function requireBoolean(value: MungilRuntimeValue): boolean {
  if (typeof value !== "boolean") throw new Error("Operator logika memerlukan bool.");
  return value;
}

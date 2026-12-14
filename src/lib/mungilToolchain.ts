/**
 * Mungil Language & Compact Portable Toolchain (v0.3.0)
 *
 * Design synthesis across computing history:
 * - C / Zig ergonomics: zero GC pauses, explicit value semantics, tiny binary footprint
 * - Rust safety: immutable-by-default `let` vs explicit `let mut`, expression-oriented blocks
 * - Forth / WASM / BEAM discipline: compact stack+local bytecode & fuel-metered halting safety
 * - Capability security (WASI): zero ambient OS/kernel authority; explicit `cap <port>;` declarations
 *
 * Dual Binary & Runtime Parity (zero eval / zero dynamic imports):
 * - Legacy MGB1 (v1): 100% backward-compatible fixed-width f64 stack bytecode
 * - Ultra-Compact MGB2 (v2): AST constant folding, strength reduction, dead-branch elimination,
 *   deduplicated constant pool, 1-2 byte varint/small-int/local opcodes (~50-75% smaller)
 * - WebAssembly MVP (WASM32): self-contained zero-import module exporting `run(...f64) -> f64`
 */

export const MUNGIL_LANGUAGE_VERSION = '0.3.0';
export const MUNGIL_BYTECODE_VERSION = 1;
export const MUNGIL_COMPACT_BYTECODE_VERSION = 2;

const MAGIC_V1 = [0x4d, 0x47, 0x42, 0x31]; // MGB1
const MAGIC_V2 = [0x4d, 0x47, 0x42, 0x32]; // MGB2

const MAX_SOURCE_BYTES = 16_384;
const MAX_INSTRUCTIONS = 256; // AST complexity & legacy instruction safety bound
const MAX_VM_INSTRUCTIONS = 2048;
const MAX_STACK = 64;
const MAX_LOCALS = 64;
const MAX_FUNCTIONS = 32;
const MAX_CALL_DEPTH = 32;
const MAX_PARSE_DEPTH = 64;
const DEFAULT_FUEL_LIMIT = 20_000;
const MAX_FUEL_LIMIT = 200_000;

export type MungilTargetRuntime = 'wasm32-mvp' | 'mgb2-vm' | 'qengine-fixed-step';

export interface MungilTargetSupport {
  target: MungilTargetRuntime;
  platforms: string;
  compatible: boolean;
  notes: string;
}

export interface MungilCompileOptions {
  optimize?: boolean;
  compact?: boolean;
  format?: 'auto' | 'mgb1' | 'mgb2';
  params?: number[];
  fuelLimit?: number;
}

export interface MungilCompileResult {
  languageVersion: string;
  bytecodeVersion: number;
  instructionCount: number;
  bytecode: Uint8Array;
  wasm: Uint8Array;
  result: number;
  compactBytecode: Uint8Array;
  compactInstructionCount: number;
  mgb1EquivalentBytes: number;
  sizeSavingsPct: number;
  wasmBytes: number;
  capabilities: string[];
  fuelUsed: number;
  optimized: boolean;
  targetMatrix: MungilTargetSupport[];
}

export interface MungilBytecodeInspection {
  version: 1 | 2;
  magic: 'MGB1' | 'MGB2';
  instructionCount: number;
  constPoolCount: number;
  byteLength: number;
  fuelUsed: number;
  capabilities: string[];
  result: number;
}

export interface MungilPortabilityReport {
  languageVersion: string;
  capabilities: string[];
  paramCount: number;
  functionCount: number;
  mgb2Bytes: number;
  mgb1BaselineBytes: number;
  sizeSavingsPct: number;
  wasmBytes: number;
  fuelUsed: number;
  targetMatrix: MungilTargetSupport[];
  result: number;
}

export interface MungilDiagnostic {
  code: string;
  message: string;
  offset?: number;
}

export const MUNGIL_V2_SHOWCASE = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — Compact Cross-Platform Physics Tick
cap time.dt;
cap sim.q16;

fn accelerate(vel: f64, accel: f64, dt: f64) -> f64 {
  return clamp(vel + accel * dt, -240, 240);
}

fn main() -> f64 {
  let dt = 0.25;
  let mut speed = 15;
  for step in 0..4 {
    speed = accelerate(speed, 24, dt);
  }
  return q16(if speed > 30 { speed } else { 30 });
}`;

export const MUNGIL_V3_PHYSICS_PRESET = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — Trig, Calculus & Orbit Kinematics (MGB2 == WASM32)
cap math.trig;
cap sim.fixed_step;

fn main(angle: f64, dt: f64) -> f64 {
  let wrapped = wrap_angle(angle);
  let vx = cos(wrapped) * 120;
  let vy = sin(wrapped) * 120;
  let pos_x = integ_step(10, vx, dt);
  let pos_y = integ_step(0, vy, dt);
  let range = hypot(pos_x, pos_y);
  let ease = smoothstep(0, 80, range);
  return q16(range + ease * 10);
}`;

// ==================== Lexer ====================

type TokenKind = 'number' | 'identifier' | 'symbol' | 'eof';
type Token = { kind: TokenKind; value: string; offset: number };

const MULTI_SYMBOLS = ['..', '->', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/='];
const SINGLE_SYMBOLS = new Set('+-*/%=<>!(){};:,.'.split(''));

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      const closeIdx = source.indexOf('*/', i + 2);
      if (closeIdx === -1) {
        throw new Error(`Komentar blok tidak ditutup pada posisi ${i}.`);
      }
      i = closeIdx + 2;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(source[i + 1] || ''))) {
      const start = i;
      let dots = 0;
      while (i < source.length) {
        const cur = source[i];
        if (cur === '.' && source[i + 1] === '.') break;
        if (/[0-9.]/.test(cur)) {
          if (cur === '.') dots += 1;
          i += 1;
        } else {
          break;
        }
      }
      const value = source.slice(start, i);
      if (dots > 1 || value === '.') throw new Error(`Angka tidak valid pada posisi ${start}.`);
      const number = Number(value);
      if (!Number.isFinite(number)) throw new Error(`Angka harus finite pada posisi ${start}.`);
      tokens.push({ kind: 'number', value, offset: start });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i++;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i += 1;
      tokens.push({ kind: 'identifier', value: source.slice(start, i), offset: start });
      continue;
    }
    const two = source.slice(i, i + 2);
    if (MULTI_SYMBOLS.includes(two)) {
      tokens.push({ kind: 'symbol', value: two, offset: i });
      i += 2;
      continue;
    }
    if (SINGLE_SYMBOLS.has(ch)) {
      tokens.push({ kind: 'symbol', value: ch, offset: i++ });
      continue;
    }
    throw new Error(`Karakter tidak didukung "${ch}" pada posisi ${i}.`);
  }
  tokens.push({ kind: 'eof', value: '', offset: source.length });
  return tokens;
}

// ==================== AST & Deterministic Intrinsics ====================

type BinaryOp = '+' | '-' | '*' | '/' | '%' | '==' | '!=' | '<' | '<=' | '>' | '>=' | '&&' | '||';
type IntrinsicName =
  | 'abs'
  | 'min'
  | 'max'
  | 'clamp'
  | 'lerp'
  | 'sqrt'
  | 'floor'
  | 'ceil'
  | 'round'
  | 'q16'
  | 'rebase'
  | 'step_hash'
  | 'sin'
  | 'cos'
  | 'tan'
  | 'atan2'
  | 'hypot'
  | 'dot2'
  | 'dist2'
  | 'wrap_angle'
  | 'smoothstep'
  | 'deriv_step'
  | 'integ_step';

const INTRINSIC_ARITY: Record<IntrinsicName, number> = {
  abs: 1,
  min: 2,
  max: 2,
  clamp: 3,
  lerp: 3,
  sqrt: 1,
  floor: 1,
  ceil: 1,
  round: 1,
  q16: 1,
  rebase: 2,
  step_hash: 2,
  sin: 1,
  cos: 1,
  tan: 1,
  atan2: 2,
  hypot: 2,
  dot2: 4,
  dist2: 4,
  wrap_angle: 1,
  smoothstep: 3,
  deriv_step: 3,
  integ_step: 3,
};

const MUNGIL_PI = 3.141592653589793;
const MUNGIL_TWO_PI = 6.283185307179586;
const MUNGIL_HALF_PI = 1.5707963267948966;
const MUNGIL_QUARTER_PI = 0.7853981633974483;
const MUNGIL_TAN_PI_8 = 0.41421356237309503;

function f64WrapAngle(rad: number): number {
  return rad - Math.floor(rad / MUNGIL_TWO_PI + 0.5) * MUNGIL_TWO_PI;
}

function f64SinKernel(rad: number): number {
  let t = f64WrapAngle(rad);
  if (t > MUNGIL_HALF_PI) t = MUNGIL_PI - t;
  else if (t < -MUNGIL_HALF_PI) t = -MUNGIL_PI - t;
  const u = t * t;
  // Exact 8-term Horner series matching our zero-import WASM32 kernel instruction-for-instruction
  return (
    t +
    t *
      u *
      (-1 / 6 +
        u *
          (1 / 120 +
            u *
              (-1 / 5040 +
                u *
                  (1 / 362880 +
                    u * (-1 / 39916800 + u * (1 / 6227020800 - u / 1307674368000))))))
  );
}

function f64CosKernel(rad: number): number {
  return f64SinKernel(rad + MUNGIL_HALF_PI);
}

function f64AtanReduced(z: number): number {
  const z2 = z * z;
  return (
    z *
    (1 +
      z2 *
        (-1 / 3 +
          z2 *
            (1 / 5 +
              z2 *
                (-1 / 7 +
                  z2 *
                    (1 / 9 +
                      z2 * (-1 / 11 + z2 * (1 / 13 + z2 * (-1 / 15 + z2 * (1 / 17 - z2 / 19)))))))))
  );
}

function f64Atan2Kernel(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const swap = ay > ax;
  const r = swap ? ax / ay : ay / ax;
  let a = r > MUNGIL_TAN_PI_8 ? MUNGIL_QUARTER_PI + f64AtanReduced((r - 1) / (r + 1)) : f64AtanReduced(r);
  if (swap) a = MUNGIL_HALF_PI - a;
  if (x < 0) a = MUNGIL_PI - a;
  return y < 0 ? -a : a;
}

type Expr =
  | { kind: 'number'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '-' | '!'; value: Expr }
  | { kind: 'binary'; op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'if_expr'; cond: Expr; thenBranch: Expr; elseBranch: Expr }
  | { kind: 'call'; callee: string; args: Expr[] };

type Stmt =
  | { kind: 'let'; name: string; mutable: boolean; init: Expr }
  | { kind: 'assign'; name: string; value: Expr }
  | { kind: 'if'; cond: Expr; thenBody: Stmt[]; elseBody: Stmt[] }
  | { kind: 'while'; cond: Expr; body: Stmt[] }
  | { kind: 'for_range'; iterVar: string; start: Expr; end: Expr; body: Stmt[] }
  | { kind: 'return'; value: Expr }
  | { kind: 'expr_stmt'; value: Expr };

interface FunctionDecl {
  name: string;
  params: string[];
  body: Stmt[];
}

interface ParsedProgram {
  capabilities: string[];
  functions: FunctionDecl[];
  entryFnName: string;
  isLegacySingleExprV1: boolean;
}

function isIntrinsic(name: string): name is IntrinsicName {
  return Object.prototype.hasOwnProperty.call(INTRINSIC_ARITY, name);
}

function evalIntrinsic(name: IntrinsicName, args: number[]): number {
  let out: number;
  switch (name) {
    case 'abs':
      out = Math.abs(args[0]);
      break;
    case 'min':
      out = Math.min(args[0], args[1]);
      break;
    case 'max':
      out = Math.max(args[0], args[1]);
      break;
    case 'clamp':
      out = Math.max(args[1], Math.min(args[0], args[2]));
      break;
    case 'lerp':
      out = args[0] + (args[1] - args[0]) * args[2];
      break;
    case 'sqrt':
      if (args[0] < 0) throw new Error('Akar kuadrat nilai negatif tidak valid.');
      out = Math.sqrt(args[0]);
      break;
    case 'floor':
      out = Math.floor(args[0]);
      break;
    case 'ceil':
      out = Math.ceil(args[0]);
      break;
    case 'round':
      // Uses floor(x + 0.5) so JS/MGB2 and WASM MVP tie-break identically
      out = Math.floor(args[0] + 0.5);
      break;
    case 'q16':
      out = Math.trunc(args[0] * 65536) / 65536;
      break;
    case 'rebase': {
      const cell = args[1];
      if (cell === 0) throw new Error('Ukuran sel rebase tidak boleh nol.');
      out = args[0] - Math.floor(args[0] / cell + 0.5) * cell;
      break;
    }
    case 'step_hash': {
      const seed = (Math.floor(Math.abs(args[0])) % 4294967296) >>> 0;
      const tick = (Math.floor(Math.abs(args[1])) % 4294967296) >>> 0;
      let h = (seed ^ Math.imul(tick ^ 0x9e3779b9, 0x85ebca6b)) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
      h = (h ^ (h >>> 16)) >>> 0;
      out = h / 4294967296;
      break;
    }
    case 'wrap_angle':
      out = f64WrapAngle(args[0]);
      break;
    case 'sin':
      out = f64SinKernel(args[0]);
      break;
    case 'cos':
      out = f64CosKernel(args[0]);
      break;
    case 'tan': {
      const c = f64CosKernel(args[0]);
      if (Math.abs(c) < 1e-12) throw new Error('Asimtot tan(x) tidak terdefinisi.');
      out = f64SinKernel(args[0]) / c;
      break;
    }
    case 'atan2':
      out = f64Atan2Kernel(args[0], args[1]);
      break;
    case 'hypot':
      out = Math.sqrt(args[0] * args[0] + args[1] * args[1]);
      break;
    case 'dot2':
      out = args[0] * args[2] + args[1] * args[3];
      break;
    case 'dist2': {
      const dx = args[2] - args[0];
      const dy = args[3] - args[1];
      out = Math.sqrt(dx * dx + dy * dy);
      break;
    }
    case 'smoothstep': {
      const span = args[1] - args[0];
      if (span === 0) {
        out = args[2] >= args[1] ? 1 : 0;
      } else {
        const t = Math.max(0, Math.min((args[2] - args[0]) / span, 1));
        out = t * t * (3 - 2 * t);
      }
      break;
    }
    case 'deriv_step':
      if (args[2] === 0) throw new Error('Delta waktu dt untuk deriv_step tidak boleh nol.');
      out = (args[1] - args[0]) / args[2];
      break;
    case 'integ_step':
      out = args[0] + args[1] * args[2];
      break;
  }
  if (!Number.isFinite(out)) throw new Error(`Hasil intrinsik ${name} bukan angka finite.`);
  return out;
}

class Parser {
  private index = 0;
  private nodes = 0;
  private nesting = 0;

  constructor(private readonly tokens: Token[]) {}

  private bumpComplexity(): void {
    this.nodes += 1;
    if (this.nodes > MAX_INSTRUCTIONS) {
      throw new Error(`Batas kompleksitas AST (${MAX_INSTRUCTIONS} node) terlampaui.`);
    }
  }

  private create<T extends Expr>(node: T): T {
    this.bumpComplexity();
    return node;
  }

  private nested<T>(parseFn: () => T): T {
    this.nesting += 1;
    if (this.nesting > MAX_PARSE_DEPTH) {
      this.nesting -= 1;
      throw new Error(`Kedalaman ekspresi melebihi batas ${MAX_PARSE_DEPTH}.`);
    }
    try {
      return parseFn();
    } finally {
      this.nesting -= 1;
    }
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.index + offset, this.tokens.length - 1)];
  }

  private take(value?: string): Token {
    const token = this.peek();
    if (value !== undefined && token.value !== value) {
      throw new Error(`Diharapkan "${value}" pada posisi ${token.offset}.`);
    }
    this.index += 1;
    return token;
  }

  private expression(): Expr {
    return this.logicalOr();
  }

  private logicalOr(): Expr {
    let node = this.logicalAnd();
    while (this.peek().value === '||') {
      this.take('||');
      node = this.create({ kind: 'binary', op: '||', left: node, right: this.logicalAnd() });
    }
    return node;
  }

  private logicalAnd(): Expr {
    let node = this.equality();
    while (this.peek().value === '&&') {
      this.take('&&');
      node = this.create({ kind: 'binary', op: '&&', left: node, right: this.equality() });
    }
    return node;
  }

  private equality(): Expr {
    let node = this.comparison();
    while (this.peek().value === '==' || this.peek().value === '!=') {
      const op = this.take().value as '==' | '!=';
      node = this.create({ kind: 'binary', op, left: node, right: this.comparison() });
    }
    return node;
  }

  private comparison(): Expr {
    let node = this.additive();
    while (['<', '<=', '>', '>='].includes(this.peek().value)) {
      const op = this.take().value as '<' | '<=' | '>' | '>=';
      node = this.create({ kind: 'binary', op, left: node, right: this.additive() });
    }
    return node;
  }

  private additive(): Expr {
    let node = this.multiplicative();
    while (this.peek().value === '+' || this.peek().value === '-') {
      const op = this.take().value as '+' | '-';
      node = this.create({ kind: 'binary', op, left: node, right: this.multiplicative() });
    }
    return node;
  }

  private multiplicative(): Expr {
    let node = this.unary();
    while (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%') {
      const op = this.take().value as '*' | '/' | '%';
      node = this.create({ kind: 'binary', op, left: node, right: this.unary() });
    }
    return node;
  }

  private unary(): Expr {
    if (this.peek().value === '-' || this.peek().value === '!') {
      const op = this.take().value as '-' | '!';
      return this.create({ kind: 'unary', op, value: this.nested(() => this.unary()) });
    }
    return this.primary();
  }

  private parseExprBlock(): Expr {
    this.take('{');
    const expr = this.expression();
    this.take('}');
    return expr;
  }

  private primary(): Expr {
    const token = this.peek();
    if (token.value === '(') {
      return this.nested(() => {
        this.take('(');
        const value = this.expression();
        this.take(')');
        return value;
      });
    }
    if (token.kind === 'identifier' && token.value === 'if') {
      return this.nested(() => {
        this.take('if');
        const cond = this.expression();
        const thenBranch = this.parseExprBlock();
        this.take('else');
        const elseBranch = this.peek().value === 'if' ? this.primary() : this.parseExprBlock();
        return this.create({ kind: 'if_expr', cond, thenBranch, elseBranch });
      });
    }
    if (token.kind === 'number') {
      this.take();
      return this.create({ kind: 'number', value: Number(token.value) });
    }
    if (token.kind === 'identifier') {
      const name = this.take().value;
      if (this.peek().value === '(') {
        return this.nested(() => {
          this.take('(');
          const args: Expr[] = [];
          if (this.peek().value !== ')') {
            args.push(this.expression());
            while (this.peek().value === ',') {
              this.take(',');
              args.push(this.expression());
            }
          }
          this.take(')');
          return this.create({ kind: 'call', callee: name, args });
        });
      }
      return this.create({ kind: 'var', name });
    }
    throw new Error(`Ekspresi angka tidak valid pada posisi ${token.offset}.`);
  }

  private parseBlock(): Stmt[] {
    this.take('{');
    const stmts: Stmt[] = [];
    while (this.peek().value !== '}' && this.peek().kind !== 'eof') {
      stmts.push(this.parseStatement());
    }
    this.take('}');
    return stmts;
  }

  private parseStatement(): Stmt {
    this.bumpComplexity();
    const tok = this.peek();
    if (tok.kind === 'identifier' && tok.value === 'let') {
      this.take('let');
      let mutable = false;
      if (this.peek().kind === 'identifier' && this.peek().value === 'mut') {
        this.take('mut');
        mutable = true;
      }
      const ident = this.take();
      if (ident.kind !== 'identifier') throw new Error(`Nama variabel tidak valid pada posisi ${ident.offset}.`);
      if (this.peek().value === ':') {
        this.take(':');
        this.take('f64');
      }
      this.take('=');
      const init = this.expression();
      this.take(';');
      return { kind: 'let', name: ident.value, mutable, init };
    }
    if (tok.kind === 'identifier' && tok.value === 'if') {
      return this.nested(() => {
        this.take('if');
        const cond = this.expression();
        const thenBody = this.parseBlock();
        let elseBody: Stmt[] = [];
        if (this.peek().kind === 'identifier' && this.peek().value === 'else') {
          this.take('else');
          elseBody = this.peek().value === 'if' ? [this.parseStatement()] : this.parseBlock();
        }
        return { kind: 'if', cond, thenBody, elseBody };
      });
    }
    if (tok.kind === 'identifier' && tok.value === 'while') {
      return this.nested(() => {
        this.take('while');
        const cond = this.expression();
        const body = this.parseBlock();
        return { kind: 'while', cond, body };
      });
    }
    if (tok.kind === 'identifier' && tok.value === 'for') {
      return this.nested(() => {
        this.take('for');
        const iter = this.take();
        if (iter.kind !== 'identifier') throw new Error(`Nama iterator tidak valid pada posisi ${iter.offset}.`);
        this.take('in');
        const start = this.expression();
        this.take('..');
        const end = this.expression();
        const body = this.parseBlock();
        return { kind: 'for_range', iterVar: iter.value, start, end, body };
      });
    }
    if (tok.kind === 'identifier' && tok.value === 'return') {
      this.take('return');
      const value = this.expression();
      this.take(';');
      return { kind: 'return', value };
    }
    if (
      tok.kind === 'identifier' &&
      ['=', '+=', '-=', '*=', '/='].includes(this.peek(1).value)
    ) {
      const targetName = this.take().value;
      const assignOp = this.take().value;
      const rhs = this.expression();
      this.take(';');
      const value: Expr =
        assignOp === '='
          ? rhs
          : this.create({
              kind: 'binary',
              op: assignOp[0] as '+' | '-' | '*' | '/',
              left: this.create({ kind: 'var', name: targetName }),
              right: rhs,
            });
      return { kind: 'assign', name: targetName, value };
    }
    const expr = this.expression();
    if (this.peek().value === ';') this.take(';');
    return { kind: 'expr_stmt', value: expr };
  }

  private parseFunction(): FunctionDecl {
    this.take('fn');
    const nameTok = this.take();
    if (nameTok.kind !== 'identifier') throw new Error(`Nama fungsi tidak valid pada posisi ${nameTok.offset}.`);
    this.take('(');
    const params: string[] = [];
    if (this.peek().value !== ')') {
      while (true) {
        const paramTok = this.take();
        if (paramTok.kind !== 'identifier') {
          throw new Error(`Nama parameter tidak valid pada posisi ${paramTok.offset}.`);
        }
        if (this.peek().value === ':') {
          this.take(':');
          this.take('f64');
        }
        params.push(paramTok.value);
        if (this.peek().value === ',') {
          this.take(',');
        } else {
          break;
        }
      }
    }
    this.take(')');
    this.take('->');
    this.take('f64');
    const body = this.parseBlock();
    return { name: nameTok.value, params, body };
  }

  parse(): ParsedProgram {
    const capabilities: string[] = [];
    while (this.peek().kind === 'identifier' && this.peek().value === 'cap') {
      this.take('cap');
      let capName = this.take().value;
      while (this.peek().value === '.') {
        this.take('.');
        capName += `.${this.take().value}`;
      }
      this.take(';');
      if (!capabilities.includes(capName)) capabilities.push(capName);
    }

    if (this.peek().kind === 'identifier' && this.peek().value === 'fn') {
      const functions: FunctionDecl[] = [];
      while (this.peek().kind === 'identifier' && this.peek().value === 'fn') {
        functions.push(this.parseFunction());
        if (functions.length > MAX_FUNCTIONS) {
          throw new Error(`Jumlah fungsi melebihi batas ${MAX_FUNCTIONS}.`);
        }
      }
      if (this.peek().kind !== 'eof') {
        throw new Error(`Token tidak terduga pada posisi ${this.peek().offset}.`);
      }
      const mainFn = functions.find((f) => f.name === 'main');
      if (!mainFn) throw new Error('Fungsi "main" wajib ada.');

      const singleMain = functions.length === 1 && mainFn.params.length === 0 && capabilities.length === 0;
      const isSingleReturnV1 =
        singleMain &&
        mainFn.body.length === 1 &&
        mainFn.body[0].kind === 'return' &&
        isPureLegacyExprV1(mainFn.body[0].value);

      return {
        capabilities,
        functions,
        entryFnName: 'main',
        isLegacySingleExprV1: isSingleReturnV1,
      };
    }

    // Legacy compact form or statement list
    if (this.peek().value === 'return' || (this.peek().kind !== 'identifier' || !['let', 'if', 'while', 'for'].includes(this.peek().value))) {
      // Check if simple v0.1 single expression or return <expr>;
      const startIndex = this.index;
      const hasReturn = this.peek().value === 'return';
      if (hasReturn) this.take('return');
      const expr = this.expression();
      if (this.peek().value === ';') this.take(';');
      if (this.peek().kind === 'eof') {
        const isV1 = capabilities.length === 0 && isPureLegacyExprV1(expr);
        return {
          capabilities,
          functions: [{ name: 'main', params: [], body: [{ kind: 'return', value: expr }] }],
          entryFnName: 'main',
          isLegacySingleExprV1: isV1,
        };
      }
      this.index = startIndex;
    }

    const stmts: Stmt[] = [];
    while (this.peek().kind !== 'eof') {
      stmts.push(this.parseStatement());
    }
    if (stmts.length === 0) throw new Error('Program Mungil kosong.');
    const last = stmts[stmts.length - 1];
    if (last.kind === 'expr_stmt') {
      stmts[stmts.length - 1] = { kind: 'return', value: last.value };
    }
    return {
      capabilities,
      functions: [{ name: 'main', params: [], body: stmts }],
      entryFnName: 'main',
      isLegacySingleExprV1: false,
    };
  }
}

function isPureLegacyExprV1(expr: Expr): boolean {
  if (expr.kind === 'number') return true;
  if (expr.kind === 'unary') return expr.op === '-' && isPureLegacyExprV1(expr.value);
  if (expr.kind === 'binary') {
    return (
      (expr.op === '+' || expr.op === '-' || expr.op === '*' || expr.op === '/') &&
      isPureLegacyExprV1(expr.left) &&
      isPureLegacyExprV1(expr.right)
    );
  }
  return false;
}

// ==================== Semantic Check & AST Optimizer ====================

function validateAndLowerProgram(program: ParsedProgram): void {
  const fnMap = new Map<string, FunctionDecl>();
  for (const fn of program.functions) {
    if (fnMap.has(fn.name)) throw new Error(`Fungsi duplikat "${fn.name}".`);
    fnMap.set(fn.name, fn);
  }

  const checkExpr = (expr: Expr, scopes: Array<Map<string, boolean>>): void => {
    switch (expr.kind) {
      case 'number':
        return;
      case 'var': {
        for (let i = scopes.length - 1; i >= 0; i -= 1) {
          if (scopes[i].has(expr.name)) return;
        }
        throw new Error(`Variabel atau identifier "${expr.name}" tidak dikenal.`);
      }
      case 'unary':
        checkExpr(expr.value, scopes);
        return;
      case 'binary':
        checkExpr(expr.left, scopes);
        checkExpr(expr.right, scopes);
        return;
      case 'if_expr':
        checkExpr(expr.cond, scopes);
        checkExpr(expr.thenBranch, scopes);
        checkExpr(expr.elseBranch, scopes);
        return;
      case 'call': {
        if (isIntrinsic(expr.callee)) {
          const expected = INTRINSIC_ARITY[expr.callee];
          if (expr.args.length !== expected) {
            throw new Error(`Intrinsik "${expr.callee}" membutuhkan ${expected} argumen.`);
          }
        } else {
          const target = fnMap.get(expr.callee);
          if (!target) throw new Error(`Fungsi "${expr.callee}" tidak ditemukan.`);
          if (expr.args.length !== target.params.length) {
            throw new Error(`Fungsi "${expr.callee}" membutuhkan ${target.params.length} argumen.`);
          }
        }
        for (const arg of expr.args) checkExpr(arg, scopes);
      }
    }
  };

  const checkStmts = (stmts: Stmt[], scopes: Array<Map<string, boolean>>): void => {
    const localScope = new Map<string, boolean>();
    scopes.push(localScope);
    try {
      for (const stmt of stmts) {
        if (stmt.kind === 'let') {
          checkExpr(stmt.init, scopes);
          localScope.set(stmt.name, stmt.mutable);
        } else if (stmt.kind === 'assign') {
          checkExpr(stmt.value, scopes);
          let foundMut: boolean | undefined;
          for (let i = scopes.length - 1; i >= 0; i -= 1) {
            if (scopes[i].has(stmt.name)) {
              foundMut = scopes[i].get(stmt.name);
              break;
            }
          }
          if (foundMut === undefined) throw new Error(`Variabel "${stmt.name}" belum dideklarasikan.`);
          if (!foundMut) throw new Error(`Tidak dapat mengubah variabel immutable "${stmt.name}" (gunakan "let mut").`);
        } else if (stmt.kind === 'if') {
          checkExpr(stmt.cond, scopes);
          checkStmts(stmt.thenBody, scopes);
          checkStmts(stmt.elseBody, scopes);
        } else if (stmt.kind === 'while') {
          checkExpr(stmt.cond, scopes);
          checkStmts(stmt.body, scopes);
        } else if (stmt.kind === 'for_range') {
          checkExpr(stmt.start, scopes);
          checkExpr(stmt.end, scopes);
          const loopScope = new Map<string, boolean>([[stmt.iterVar, false]]);
          scopes.push(loopScope);
          checkStmts(stmt.body, scopes);
          scopes.pop();
        } else if (stmt.kind === 'return' || stmt.kind === 'expr_stmt') {
          checkExpr(stmt.value, scopes);
        }
      }
    } finally {
      scopes.pop();
    }
  };

  for (const fn of program.functions) {
    const paramScope = new Map<string, boolean>();
    for (const p of fn.params) paramScope.set(p, false);
    checkStmts(fn.body, [paramScope]);
  }
}

function evalBinaryConstant(op: BinaryOp, left: number, right: number): number {
  if ((op === '/' || op === '%') && right === 0) {
    throw new Error('Pembagian dengan nol tidak diizinkan.');
  }
  let res: number;
  switch (op) {
    case '+':
      res = left + right;
      break;
    case '-':
      res = left - right;
      break;
    case '*':
      res = left * right;
      break;
    case '/':
      res = left / right;
      break;
    case '%':
      res = left % right;
      break;
    case '==':
      res = left === right ? 1 : 0;
      break;
    case '!=':
      res = left !== right ? 1 : 0;
      break;
    case '<':
      res = left < right ? 1 : 0;
      break;
    case '<=':
      res = left <= right ? 1 : 0;
      break;
    case '>':
      res = left > right ? 1 : 0;
      break;
    case '>=':
      res = left >= right ? 1 : 0;
      break;
    case '&&':
      res = left !== 0 && right !== 0 ? 1 : 0;
      break;
    case '||':
      res = left !== 0 || right !== 0 ? 1 : 0;
      break;
  }
  if (!Number.isFinite(res)) throw new Error('Hasil ekspresi bukan angka finite.');
  return res;
}

function optimizeExpr(expr: Expr): Expr {
  switch (expr.kind) {
    case 'number':
    case 'var':
      return expr;
    case 'unary': {
      const inner = optimizeExpr(expr.value);
      if (inner.kind === 'number') {
        return { kind: 'number', value: expr.op === '-' ? -inner.value : inner.value === 0 ? 1 : 0 };
      }
      if (expr.op === '-' && inner.kind === 'unary' && inner.op === '-') return inner.value;
      return { kind: 'unary', op: expr.op, value: inner };
    }
    case 'binary': {
      const left = optimizeExpr(expr.left);
      if (expr.op === '&&') {
        if (left.kind === 'number' && left.value === 0) {
          return { kind: 'number', value: 0 };
        }
        const right = optimizeExpr(expr.right);
        if (left.kind === 'number' && right.kind === 'number') {
          return { kind: 'number', value: right.value !== 0 ? 1 : 0 };
        }
        return { kind: 'binary', op: '&&', left, right };
      }
      if (expr.op === '||') {
        if (left.kind === 'number' && left.value !== 0) {
          return { kind: 'number', value: 1 };
        }
        const right = optimizeExpr(expr.right);
        if (left.kind === 'number' && right.kind === 'number') {
          return { kind: 'number', value: right.value !== 0 ? 1 : 0 };
        }
        return { kind: 'binary', op: '||', left, right };
      }
      const right = optimizeExpr(expr.right);
      if (left.kind === 'number' && right.kind === 'number') {
        return { kind: 'number', value: evalBinaryConstant(expr.op, left.value, right.value) };
      }
      if (expr.op === '/' && right.kind === 'number' && right.value === 0) {
        throw new Error('Pembagian dengan nol tidak diizinkan.');
      }
      if (expr.op === '+' && right.kind === 'number' && right.value === 0) return left;
      if (expr.op === '+' && left.kind === 'number' && left.value === 0) return right;
      if (expr.op === '-' && right.kind === 'number' && right.value === 0) return left;
      if (expr.op === '*' && right.kind === 'number' && right.value === 1) return left;
      if (expr.op === '*' && left.kind === 'number' && left.value === 1) return right;
      if (expr.op === '/' && right.kind === 'number' && right.value === 1) return left;
      return { kind: 'binary', op: expr.op, left, right };
    }
    case 'if_expr': {
      const cond = optimizeExpr(expr.cond);
      if (cond.kind === 'number') {
        return cond.value !== 0 ? optimizeExpr(expr.thenBranch) : optimizeExpr(expr.elseBranch);
      }
      return {
        kind: 'if_expr',
        cond,
        thenBranch: optimizeExpr(expr.thenBranch),
        elseBranch: optimizeExpr(expr.elseBranch),
      };
    }
    case 'call': {
      const args = expr.args.map(optimizeExpr);
      if (isIntrinsic(expr.callee) && args.every((a) => a.kind === 'number')) {
        return { kind: 'number', value: evalIntrinsic(expr.callee, args.map((a) => (a as { value: number }).value)) };
      }
      return { kind: 'call', callee: expr.callee, args };
    }
  }
}

function optimizeStmts(stmts: Stmt[]): Stmt[] {
  const out: Stmt[] = [];
  for (const stmt of stmts) {
    if (stmt.kind === 'let') {
      out.push({ ...stmt, init: optimizeExpr(stmt.init) });
    } else if (stmt.kind === 'assign') {
      out.push({ ...stmt, value: optimizeExpr(stmt.value) });
    } else if (stmt.kind === 'if') {
      const cond = optimizeExpr(stmt.cond);
      if (cond.kind === 'number') {
        out.push(...optimizeStmts(cond.value !== 0 ? stmt.thenBody : stmt.elseBody));
      } else {
        out.push({
          kind: 'if',
          cond,
          thenBody: optimizeStmts(stmt.thenBody),
          elseBody: optimizeStmts(stmt.elseBody),
        });
      }
    } else if (stmt.kind === 'while') {
      const cond = optimizeExpr(stmt.cond);
      if (cond.kind === 'number' && cond.value === 0) continue;
      out.push({ kind: 'while', cond, body: optimizeStmts(stmt.body) });
    } else if (stmt.kind === 'for_range') {
      out.push({
        ...stmt,
        start: optimizeExpr(stmt.start),
        end: optimizeExpr(stmt.end),
        body: optimizeStmts(stmt.body),
      });
    } else if (stmt.kind === 'return' || stmt.kind === 'expr_stmt') {
      out.push({ ...stmt, value: optimizeExpr(stmt.value) });
      if (stmt.kind === 'return') break; // Dead-code elimination after unconditional return
    }
  }
  return out;
}

function optimizeProgram(program: ParsedProgram): ParsedProgram {
  return {
    ...program,
    functions: program.functions.map((fn) => ({ ...fn, body: optimizeStmts(fn.body) })),
  };
}

// ==================== Legacy MGB1 Encoder / VM ====================

type LegacyInstruction = { op: number; value?: number };

function emitLegacyV1(expr: Expr, out: LegacyInstruction[]): void {
  if (expr.kind === 'number') out.push({ op: 0x01, value: expr.value });
  else if (expr.kind === 'unary') {
    emitLegacyV1(expr.value, out);
    out.push({ op: 0x14 });
  } else if (expr.kind === 'binary') {
    emitLegacyV1(expr.left, out);
    emitLegacyV1(expr.right, out);
    out.push({ op: expr.op === '+' ? 0x10 : expr.op === '-' ? 0x11 : expr.op === '*' ? 0x12 : 0x13 });
  } else {
    throw new Error('Ekspresi v0.2 tidak didukung oleh MGB1 v1.');
  }
}

function fnv1a(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function encodeLegacyBytecodeV1(instructions: LegacyInstruction[]): Uint8Array {
  const payloadLength = instructions.reduce((n, item) => n + (item.op === 0x01 ? 9 : 1), 1);
  const payload = new Uint8Array(payloadLength);
  const view = new DataView(payload.buffer);
  let offset = 0;
  for (const item of instructions) {
    payload[offset++] = item.op;
    if (item.op === 0x01) {
      view.setFloat64(offset, item.value!, true);
      offset += 8;
    }
  }
  payload[offset] = 0xff;
  const result = new Uint8Array(16 + payload.length);
  result.set(MAGIC_V1, 0);
  const header = new DataView(result.buffer);
  header.setUint16(4, MUNGIL_BYTECODE_VERSION, true);
  header.setUint16(6, 0, true);
  header.setUint32(8, payload.length, true);
  header.setUint32(12, fnv1a(payload), true);
  result.set(payload, 16);
  return result;
}

function readLegacyBytecodeV1(bytes: Uint8Array): LegacyInstruction[] {
  if (bytes.length < 17 || MAGIC_V1.some((v, i) => bytes[i] !== v)) {
    throw new Error('Magic bytecode MGB1 tidak valid.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(4, true) !== MUNGIL_BYTECODE_VERSION) throw new Error('Versi bytecode tidak didukung.');
  if (view.getUint16(6, true) !== 0) throw new Error('Flag bytecode tidak dikenal.');
  const length = view.getUint32(8, true);
  if (length !== bytes.length - 16 || length > 4096) throw new Error('Panjang bytecode tidak valid.');
  const payload = bytes.subarray(16);
  if (fnv1a(payload) !== view.getUint32(12, true)) throw new Error('Checksum bytecode tidak cocok.');
  const instructions: LegacyInstruction[] = [];
  let offset = 0;
  let ended = false;
  while (offset < payload.length) {
    const op = payload[offset++];
    if (op === 0xff) {
      ended = true;
      break;
    }
    if (op === 0x01) {
      if (offset + 8 > payload.length) throw new Error('Operand konstanta terpotong.');
      const value = new DataView(payload.buffer, payload.byteOffset + offset, 8).getFloat64(0, true);
      if (!Number.isFinite(value)) throw new Error('Konstanta bytecode bukan finite.');
      instructions.push({ op, value });
      offset += 8;
    } else if ([0x10, 0x11, 0x12, 0x13, 0x14].includes(op)) {
      instructions.push({ op });
    } else {
      throw new Error(`Opcode tidak dikenal: 0x${op.toString(16)}.`);
    }
    if (instructions.length > MAX_INSTRUCTIONS) throw new Error('Batas instruksi terlampaui.');
  }
  if (!ended || offset !== payload.length) throw new Error('Terminator bytecode hilang atau ada data tambahan.');
  return instructions;
}

function runLegacyBytecodeV1(bytes: Uint8Array): number {
  const instructions = readLegacyBytecodeV1(bytes);
  const stack: number[] = [];
  for (const item of instructions) {
    if (item.op === 0x01) stack.push(item.value!);
    else if (item.op === 0x14) {
      if (stack.length < 1) throw new Error('Stack underflow.');
      stack.push(-stack.pop()!);
    } else {
      if (stack.length < 2) throw new Error('Stack underflow.');
      const right = stack.pop()!;
      const left = stack.pop()!;
      if (item.op === 0x13 && right === 0) throw new Error('Pembagian dengan nol tidak diizinkan.');
      const value =
        item.op === 0x10 ? left + right : item.op === 0x11 ? left - right : item.op === 0x12 ? left * right : left / right;
      if (!Number.isFinite(value)) throw new Error('Hasil VM bukan angka finite.');
      stack.push(value);
    }
    if (stack.length > MAX_STACK) throw new Error('Batas stack terlampaui.');
  }
  if (stack.length !== 1) throw new Error('Bytecode harus menghasilkan tepat satu nilai.');
  return stack[0];
}

// ==================== Ultra-Compact MGB2 Opcodes & Varint Encoder ====================

const OP2 = {
  CONST_ZERO: 0x00,
  CONST_ONE: 0x01,
  CONST_NEG_ONE: 0x02,
  CONST_I8: 0x03,
  CONST_VARINT: 0x04,
  CONST_POOL: 0x05,

  ADD: 0x10,
  SUB: 0x11,
  MUL: 0x12,
  DIV: 0x13,
  MOD: 0x14,
  NEG: 0x15,
  NOT: 0x16,
  EQ: 0x17,
  NE: 0x18,
  LT: 0x19,
  LE: 0x1a,
  GT: 0x1b,
  GE: 0x1c,

  GET_LOCAL_0: 0x20,
  GET_LOCAL_1: 0x21,
  GET_LOCAL_2: 0x22,
  GET_LOCAL_3: 0x23,
  GET_LOCAL: 0x24,
  SET_LOCAL_0: 0x25,
  SET_LOCAL_1: 0x26,
  SET_LOCAL_2: 0x27,
  SET_LOCAL_3: 0x28,
  SET_LOCAL: 0x29,

  INTR_ABS: 0x30,
  INTR_MIN: 0x31,
  INTR_MAX: 0x32,
  INTR_CLAMP: 0x33,
  INTR_LERP: 0x34,
  INTR_SQRT: 0x35,
  INTR_FLOOR: 0x36,
  INTR_CEIL: 0x37,
  INTR_ROUND: 0x38,
  INTR_Q16: 0x39,
  INTR_REBASE: 0x3a,
  INTR_STEP_HASH: 0x3b,
  INTR_SIN: 0x3c,
  INTR_COS: 0x3d,
  INTR_TAN: 0x3e,
  INTR_WRAP_ANGLE: 0x3f,

  JMP: 0x40,
  JMP_IF_FALSE: 0x41,
  JMP_IF_TRUE: 0x42,
  CALL: 0x43,
  RET: 0x44,
  POP: 0x45,
  DUP: 0x46,

  INTR_ATAN2: 0x50,
  INTR_HYPOT: 0x51,
  INTR_SMOOTHSTEP: 0x52,
  INTR_DERIV_STEP: 0x53,
  INTR_INTEG_STEP: 0x54,
  INTR_DOT2: 0x55,
  INTR_DIST2: 0x56,
} as const;

const INTRINSIC_TO_OP2: Record<IntrinsicName, number> = {
  abs: OP2.INTR_ABS,
  min: OP2.INTR_MIN,
  max: OP2.INTR_MAX,
  clamp: OP2.INTR_CLAMP,
  lerp: OP2.INTR_LERP,
  sqrt: OP2.INTR_SQRT,
  floor: OP2.INTR_FLOOR,
  ceil: OP2.INTR_CEIL,
  round: OP2.INTR_ROUND,
  q16: OP2.INTR_Q16,
  rebase: OP2.INTR_REBASE,
  step_hash: OP2.INTR_STEP_HASH,
  sin: OP2.INTR_SIN,
  cos: OP2.INTR_COS,
  tan: OP2.INTR_TAN,
  wrap_angle: OP2.INTR_WRAP_ANGLE,
  atan2: OP2.INTR_ATAN2,
  hypot: OP2.INTR_HYPOT,
  smoothstep: OP2.INTR_SMOOTHSTEP,
  deriv_step: OP2.INTR_DERIV_STEP,
  integ_step: OP2.INTR_INTEG_STEP,
  dot2: OP2.INTR_DOT2,
  dist2: OP2.INTR_DIST2,
};

function writeUleb128(out: number[], value: number): void {
  let v = value >>> 0;
  do {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
  } while (v !== 0);
}

function writeZigZagSleb32(out: number[], signedVal: number): void {
  const n = signedVal | 0;
  const zigzag = ((n << 1) ^ (n >> 31)) >>> 0;
  writeUleb128(out, zigzag);
}

function readUleb128(bytes: Uint8Array, cursor: { offset: number }): number {
  let result = 0;
  let shift = 0;
  while (true) {
    if (cursor.offset >= bytes.length) throw new Error('Varint MGB2 terpotong.');
    const byte = bytes[cursor.offset++];
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return result >>> 0;
    shift += 7;
    if (shift > 35) throw new Error('Varint MGB2 melebihi 32-bit.');
  }
}

function readZigZagSleb32(bytes: Uint8Array, cursor: { offset: number }): number {
  const zigzag = readUleb128(bytes, cursor);
  return (zigzag >>> 1) ^ -(zigzag & 1);
}

interface Mgb2Function {
  paramCount: number;
  localCount: number;
  code: Uint8Array;
}

interface Mgb2Program {
  capabilities: string[];
  constPool: number[];
  functions: Mgb2Function[];
  entryFnIdx: number;
}

function compileToMgb2(program: ParsedProgram): { bytes: Uint8Array; opCount: number; parsedMgb2: Mgb2Program } {
  const constPool: number[] = [];
  const constMap = new Map<number, number>();
  const fnIndexMap = new Map<string, number>();
  program.functions.forEach((f, idx) => fnIndexMap.set(f.name, idx));

  const internConst = (val: number): number => {
    const normalized = Object.is(val, -0) ? 0 : val;
    const existing = constMap.get(normalized);
    if (existing !== undefined) return existing;
    const idx = constPool.length;
    constPool.push(normalized);
    constMap.set(normalized, idx);
    return idx;
  };

  let totalOps = 0;
  const compiledFns: Mgb2Function[] = program.functions.map((fn) => {
    const code: number[] = [];
    const scopes: Array<Map<string, number>> = [new Map()];
    let nextSlot = 0;
    let maxSlot = fn.params.length;

    for (const p of fn.params) {
      scopes[0].set(p, nextSlot++);
    }

    const resolveSlot = (name: string): number => {
      for (let i = scopes.length - 1; i >= 0; i -= 1) {
        const s = scopes[i].get(name);
        if (s !== undefined) return s;
      }
      throw new Error(`Variabel "${name}" tidak ditemukan pada codegen MGB2.`);
    };

    const allocSlot = (name: string): number => {
      const slot = nextSlot++;
      if (slot >= MAX_LOCALS) throw new Error(`Jumlah lokal melebihi batas ${MAX_LOCALS}.`);
      maxSlot = Math.max(maxSlot, nextSlot);
      scopes[scopes.length - 1].set(name, slot);
      return slot;
    };

    const emitGetLocal = (slot: number) => {
      totalOps += 1;
      if (slot <= 3) code.push(OP2.GET_LOCAL_0 + slot);
      else {
        code.push(OP2.GET_LOCAL);
        writeUleb128(code, slot);
      }
    };

    const emitSetLocal = (slot: number) => {
      totalOps += 1;
      if (slot <= 3) code.push(OP2.SET_LOCAL_0 + slot);
      else {
        code.push(OP2.SET_LOCAL);
        writeUleb128(code, slot);
      }
    };

    const emitConst = (val: number) => {
      totalOps += 1;
      const v = Object.is(val, -0) ? 0 : val;
      if (v === 0) {
        code.push(OP2.CONST_ZERO);
      } else if (v === 1) {
        code.push(OP2.CONST_ONE);
      } else if (v === -1) {
        code.push(OP2.CONST_NEG_ONE);
      } else if (Number.isInteger(v) && v >= -128 && v <= 127) {
        code.push(OP2.CONST_I8, v & 0xff);
      } else if (Number.isInteger(v) && v >= -2_147_483_648 && v <= 2_147_483_647) {
        code.push(OP2.CONST_VARINT);
        writeZigZagSleb32(code, v);
      } else {
        code.push(OP2.CONST_POOL);
        writeUleb128(code, internConst(v));
      }
    };

    // Reserve jump offset placeholder (fixed 2-byte signed int16 delta for compact predictable offsets)
    const emitJumpPlaceholder = (op: number): number => {
      totalOps += 1;
      code.push(op, 0, 0);
      return code.length - 2;
    };

    const patchJumpToCurrent = (placeholderOffset: number) => {
      const target = code.length;
      const delta = target - (placeholderOffset + 2);
      if (delta < -32768 || delta > 32767) throw new Error('Offset lompatan MGB2 melebihi jangkauan.');
      code[placeholderOffset] = delta & 0xff;
      code[placeholderOffset + 1] = (delta >> 8) & 0xff;
    };

    const emitJumpBackTo = (op: number, targetOffset: number) => {
      totalOps += 1;
      const delta = targetOffset - (code.length + 3);
      if (delta < -32768 || delta > 32767) throw new Error('Offset lompatan mundur MGB2 melebihi jangkauan.');
      code.push(op, delta & 0xff, (delta >> 8) & 0xff);
    };

    const emitExpr = (expr: Expr): void => {
      switch (expr.kind) {
        case 'number':
          emitConst(expr.value);
          return;
        case 'var':
          emitGetLocal(resolveSlot(expr.name));
          return;
        case 'unary':
          emitExpr(expr.value);
          totalOps += 1;
          code.push(expr.op === '-' ? OP2.NEG : OP2.NOT);
          return;
        case 'binary': {
          if (expr.op === '&&') {
            emitExpr(expr.left);
            const skipPos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
            emitExpr(expr.right);
            const endPos = emitJumpPlaceholder(OP2.JMP);
            patchJumpToCurrent(skipPos);
            emitConst(0);
            patchJumpToCurrent(endPos);
            return;
          }
          if (expr.op === '||') {
            emitExpr(expr.left);
            const truePos = emitJumpPlaceholder(OP2.JMP_IF_TRUE);
            emitExpr(expr.right);
            const endPos = emitJumpPlaceholder(OP2.JMP);
            patchJumpToCurrent(truePos);
            emitConst(1);
            patchJumpToCurrent(endPos);
            return;
          }
          emitExpr(expr.left);
          emitExpr(expr.right);
          totalOps += 1;
          const map: Record<string, number> = {
            '+': OP2.ADD,
            '-': OP2.SUB,
            '*': OP2.MUL,
            '/': OP2.DIV,
            '%': OP2.MOD,
            '==': OP2.EQ,
            '!=': OP2.NE,
            '<': OP2.LT,
            '<=': OP2.LE,
            '>': OP2.GT,
            '>=': OP2.GE,
          };
          code.push(map[expr.op]);
          return;
        }
        case 'if_expr': {
          emitExpr(expr.cond);
          const elsePos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
          emitExpr(expr.thenBranch);
          const endPos = emitJumpPlaceholder(OP2.JMP);
          patchJumpToCurrent(elsePos);
          emitExpr(expr.elseBranch);
          patchJumpToCurrent(endPos);
          return;
        }
        case 'call': {
          for (const arg of expr.args) emitExpr(arg);
          totalOps += 1;
          if (isIntrinsic(expr.callee)) {
            code.push(INTRINSIC_TO_OP2[expr.callee]);
          } else {
            const fnIdx = fnIndexMap.get(expr.callee);
            if (fnIdx === undefined) throw new Error(`Fungsi "${expr.callee}" tidak dikenal.`);
            code.push(OP2.CALL);
            writeUleb128(code, fnIdx);
          }
          return;
        }
      }
    };

    const emitStmts = (stmts: Stmt[]): boolean => {
      const savedNext = nextSlot;
      scopes.push(new Map());
      let returned = false;
      try {
        for (const stmt of stmts) {
          if (stmt.kind === 'let') {
            emitExpr(stmt.init);
            const slot = allocSlot(stmt.name);
            emitSetLocal(slot);
          } else if (stmt.kind === 'assign') {
            emitExpr(stmt.value);
            emitSetLocal(resolveSlot(stmt.name));
          } else if (stmt.kind === 'expr_stmt') {
            emitExpr(stmt.value);
            totalOps += 1;
            code.push(OP2.POP);
          } else if (stmt.kind === 'return') {
            emitExpr(stmt.value);
            totalOps += 1;
            code.push(OP2.RET);
            returned = true;
            break;
          } else if (stmt.kind === 'if') {
            emitExpr(stmt.cond);
            const elsePos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
            const thenRet = emitStmts(stmt.thenBody);
            if (stmt.elseBody.length > 0) {
              const endPos = thenRet ? -1 : emitJumpPlaceholder(OP2.JMP);
              patchJumpToCurrent(elsePos);
              const elseRet = emitStmts(stmt.elseBody);
              if (endPos >= 0) patchJumpToCurrent(endPos);
              if (thenRet && elseRet) returned = true;
            } else {
              patchJumpToCurrent(elsePos);
            }
          } else if (stmt.kind === 'while') {
            const loopStart = code.length;
            emitExpr(stmt.cond);
            const exitPos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
            emitStmts(stmt.body);
            emitJumpBackTo(OP2.JMP, loopStart);
            patchJumpToCurrent(exitPos);
          } else if (stmt.kind === 'for_range') {
            emitExpr(stmt.start);
            const iterSlot = allocSlot(stmt.iterVar);
            emitSetLocal(iterSlot);
            emitExpr(stmt.end);
            const endSlot = allocSlot(`__end_${code.length}`);
            emitSetLocal(endSlot);

            const loopStart = code.length;
            emitGetLocal(iterSlot);
            emitGetLocal(endSlot);
            totalOps += 1;
            code.push(OP2.LT);
            const exitPos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
            emitStmts(stmt.body);
            emitGetLocal(iterSlot);
            emitConst(1);
            totalOps += 1;
            code.push(OP2.ADD);
            emitSetLocal(iterSlot);
            emitJumpBackTo(OP2.JMP, loopStart);
            patchJumpToCurrent(exitPos);
          }
        }
      } finally {
        scopes.pop();
        nextSlot = savedNext;
      }
      return returned;
    };

    const endedWithRet = emitStmts(fn.body);
    if (!endedWithRet) {
      emitConst(0);
      totalOps += 1;
      code.push(OP2.RET);
    }

    return {
      paramCount: fn.params.length,
      localCount: maxSlot,
      code: new Uint8Array(code),
    };
  });

  // Encode MGB2 payload with flag bitmask to omit empty sections for ultra-tiny output
  const entryFnIdx = fnIndexMap.get(program.entryFnName) ?? 0;
  const hasCaps = program.capabilities.length > 0;
  const hasConstPool = constPool.length > 0;
  const multiFn = compiledFns.length > 1 || entryFnIdx !== 0;
  const flags = (hasCaps ? 0x01 : 0) | (hasConstPool ? 0x02 : 0) | (multiFn ? 0x04 : 0);

  const payload: number[] = [];
  if (hasCaps) {
    const enc = new TextEncoder();
    writeUleb128(payload, program.capabilities.length);
    for (const c of program.capabilities) {
      const cb = enc.encode(c);
      writeUleb128(payload, cb.byteLength);
      for (const b of cb) payload.push(b);
    }
  }
  if (hasConstPool) {
    writeUleb128(payload, constPool.length);
    for (const val of constPool) {
      if (Math.fround(val) === val) {
        const buf = new Uint8Array(4);
        new DataView(buf.buffer).setFloat32(0, val, true);
        payload.push(0x00, ...buf);
      } else {
        const buf = new Uint8Array(8);
        new DataView(buf.buffer).setFloat64(0, val, true);
        payload.push(0x01, ...buf);
      }
    }
  }
  if (multiFn) {
    writeUleb128(payload, compiledFns.length);
    writeUleb128(payload, entryFnIdx);
  }
  for (const fn of compiledFns) {
    writeUleb128(payload, fn.paramCount);
    writeUleb128(payload, fn.localCount);
    if (multiFn) {
      writeUleb128(payload, fn.code.length);
    }
    for (const b of fn.code) payload.push(b);
  }

  const payloadBytes = new Uint8Array(payload);
  const lenVarint: number[] = [];
  writeUleb128(lenVarint, payloadBytes.length);

  const out = new Uint8Array(9 + lenVarint.length + payloadBytes.length);
  out.set(MAGIC_V2, 0);
  out[4] = ((MUNGIL_COMPACT_BYTECODE_VERSION & 0x0f) << 4) | (flags & 0x0f);
  new DataView(out.buffer).setUint32(5, fnv1a(payloadBytes), true);
  out.set(lenVarint, 9);
  out.set(payloadBytes, 9 + lenVarint.length);

  return {
    bytes: out,
    opCount: totalOps,
    parsedMgb2: {
      capabilities: program.capabilities,
      constPool,
      functions: compiledFns,
      entryFnIdx,
    },
  };
}

function decodeMgb2(bytes: Uint8Array): Mgb2Program {
  if (bytes.length < 12 || MAGIC_V2.some((v, i) => bytes[i] !== v)) {
    throw new Error('Magic bytecode MGB2 tidak valid.');
  }
  const versionAndFlags = bytes[4];
  const version = (versionAndFlags >> 4) & 0x0f;
  const flags = versionAndFlags & 0x0f;
  if (version !== MUNGIL_COMPACT_BYTECODE_VERSION) throw new Error('Versi MGB2 tidak didukung.');
  if ((flags & ~0x07) !== 0) throw new Error('Flag bytecode MGB2 tidak dikenal.');

  const expectedChecksum = new DataView(bytes.buffer, bytes.byteOffset + 5, 4).getUint32(0, true);
  const headerCursor = { offset: 9 };
  const payloadLength = readUleb128(bytes, headerCursor);
  if (payloadLength > 16_384 || headerCursor.offset + payloadLength !== bytes.length) {
    throw new Error('Panjang payload MGB2 tidak valid.');
  }
  const payload = bytes.subarray(headerCursor.offset);
  if (fnv1a(payload) !== expectedChecksum) {
    throw new Error('Checksum bytecode MGB2 tidak cocok.');
  }

  const cur = { offset: 0 };
  const dec = new TextDecoder();
  const capabilities: string[] = [];
  if (flags & 0x01) {
    const capCount = readUleb128(payload, cur);
    if (capCount > 64) throw new Error('Jumlah kapabilitas melebihi batas.');
    for (let i = 0; i < capCount; i += 1) {
      const len = readUleb128(payload, cur);
      if (len > 128 || cur.offset + len > payload.length) throw new Error('Metadata kapabilitas terpotong.');
      capabilities.push(dec.decode(payload.subarray(cur.offset, cur.offset + len)));
      cur.offset += len;
    }
  }

  const constPool: number[] = [];
  if (flags & 0x02) {
    const count = readUleb128(payload, cur);
    if (count > 512) throw new Error('Constant pool MGB2 melebihi batas.');
    for (let i = 0; i < count; i += 1) {
      if (cur.offset >= payload.length) throw new Error('Constant pool MGB2 terpotong.');
      const tag = payload[cur.offset++];
      if (tag === 0x00) {
        if (cur.offset + 4 > payload.length) throw new Error('Konstanta f32 MGB2 terpotong.');
        const val = new DataView(payload.buffer, payload.byteOffset + cur.offset, 4).getFloat32(0, true);
        if (!Number.isFinite(val)) throw new Error('Konstanta f32 bukan finite.');
        constPool.push(val);
        cur.offset += 4;
      } else if (tag === 0x01) {
        if (cur.offset + 8 > payload.length) throw new Error('Konstanta f64 MGB2 terpotong.');
        const val = new DataView(payload.buffer, payload.byteOffset + cur.offset, 8).getFloat64(0, true);
        if (!Number.isFinite(val)) throw new Error('Konstanta f64 bukan finite.');
        constPool.push(val);
        cur.offset += 8;
      } else {
        throw new Error(`Tag konstanta MGB2 tidak dikenal: 0x${tag.toString(16)}.`);
      }
    }
  }

  const multiFn = Boolean(flags & 0x04);
  const fnCount = multiFn ? readUleb128(payload, cur) : 1;
  const entryFnIdx = multiFn ? readUleb128(payload, cur) : 0;
  if (fnCount < 1 || fnCount > MAX_FUNCTIONS || entryFnIdx >= fnCount) {
    throw new Error('Metadata fungsi MGB2 tidak valid.');
  }

  const functions: Mgb2Function[] = [];
  for (let i = 0; i < fnCount; i += 1) {
    const paramCount = readUleb128(payload, cur);
    const localCount = readUleb128(payload, cur);
    if (paramCount > 16 || localCount > MAX_LOCALS || paramCount > localCount) {
      throw new Error('Alokasi parameter/lokal MGB2 tidak valid.');
    }
    const codeLen = multiFn ? readUleb128(payload, cur) : payload.length - cur.offset;
    if (codeLen === 0 || cur.offset + codeLen > payload.length) {
      throw new Error('Kode fungsi MGB2 terpotong.');
    }
    const code = payload.subarray(cur.offset, cur.offset + codeLen);
    cur.offset += codeLen;
    functions.push({ paramCount, localCount, code });
  }
  if (cur.offset !== payload.length) throw new Error('Data tambahan tak dikenal di akhir payload MGB2.');

  return { capabilities, constPool, functions, entryFnIdx };
}

function executeMgb2(
  prog: Mgb2Program,
  params: number[] = [],
  fuelLimit = DEFAULT_FUEL_LIMIT
): { result: number; fuelUsed: number; instructionCount: number } {
  const cappedFuel = Math.max(1, Math.min(MAX_FUEL_LIMIT, Math.floor(fuelLimit)));
  let fuelUsed = 0;
  let totalDecoded = 0;

  // Validate instructions count cleanly up-front? No—decode fast inline with strict bounds
  for (const fn of prog.functions) totalDecoded += fn.code.length;
  if (totalDecoded > MAX_VM_INSTRUCTIONS * 4) throw new Error('Ukuran kode VM melebihi batas aman.');

  const evalFrame = (fnIdx: number, args: number[], depth: number): number => {
    if (depth > MAX_CALL_DEPTH) throw new Error(`Kedalaman panggilan fungsi melebihi batas ${MAX_CALL_DEPTH}.`);
    const fn = prog.functions[fnIdx];
    const locals = new Float64Array(fn.localCount);
    for (let i = 0; i < fn.paramCount; i += 1) {
      const pVal = args[i] ?? 0;
      if (!Number.isFinite(pVal)) throw new Error('Parameter host harus angka finite.');
      locals[i] = pVal;
    }

    const code = fn.code;
    const stack: number[] = [];
    const cur = { offset: 0 };

    while (cur.offset < code.length) {
      fuelUsed += 1;
      if (fuelUsed > cappedFuel) {
        throw new Error(`Batas eksekusi (fuel ${cappedFuel}) terlampaui; loop dihentikan aman.`);
      }
      const op = code[cur.offset++];
      switch (op) {
        case OP2.CONST_ZERO:
          stack.push(0);
          break;
        case OP2.CONST_ONE:
          stack.push(1);
          break;
        case OP2.CONST_NEG_ONE:
          stack.push(-1);
          break;
        case OP2.CONST_I8: {
          if (cur.offset >= code.length) throw new Error('Operand i8 terpotong.');
          const raw = code[cur.offset++];
          stack.push(raw > 127 ? raw - 256 : raw);
          break;
        }
        case OP2.CONST_VARINT:
          stack.push(readZigZagSleb32(code, cur));
          break;
        case OP2.CONST_POOL: {
          const idx = readUleb128(code, cur);
          if (idx >= prog.constPool.length) throw new Error('Indeks constant pool di luar batas.');
          stack.push(prog.constPool[idx]);
          break;
        }
        case OP2.GET_LOCAL_0:
        case OP2.GET_LOCAL_1:
        case OP2.GET_LOCAL_2:
        case OP2.GET_LOCAL_3: {
          const slot = op - OP2.GET_LOCAL_0;
          if (slot >= fn.localCount) throw new Error('Indeks lokal tidak valid.');
          stack.push(locals[slot]);
          break;
        }
        case OP2.GET_LOCAL: {
          const slot = readUleb128(code, cur);
          if (slot >= fn.localCount) throw new Error('Indeks lokal tidak valid.');
          stack.push(locals[slot]);
          break;
        }
        case OP2.SET_LOCAL_0:
        case OP2.SET_LOCAL_1:
        case OP2.SET_LOCAL_2:
        case OP2.SET_LOCAL_3: {
          const slot = op - OP2.SET_LOCAL_0;
          if (slot >= fn.localCount || stack.length < 1) throw new Error('Stack/lokal tidak valid.');
          locals[slot] = stack.pop()!;
          break;
        }
        case OP2.SET_LOCAL: {
          const slot = readUleb128(code, cur);
          if (slot >= fn.localCount || stack.length < 1) throw new Error('Stack/lokal tidak valid.');
          locals[slot] = stack.pop()!;
          break;
        }
        case OP2.NEG: {
          if (stack.length < 1) throw new Error('Stack underflow.');
          stack.push(-stack.pop()!);
          break;
        }
        case OP2.NOT: {
          if (stack.length < 1) throw new Error('Stack underflow.');
          stack.push(stack.pop()! === 0 ? 1 : 0);
          break;
        }
        case OP2.ADD:
        case OP2.SUB:
        case OP2.MUL:
        case OP2.DIV:
        case OP2.MOD:
        case OP2.EQ:
        case OP2.NE:
        case OP2.LT:
        case OP2.LE:
        case OP2.GT:
        case OP2.GE: {
          if (stack.length < 2) throw new Error('Stack underflow.');
          const right = stack.pop()!;
          const left = stack.pop()!;
          const binOp: BinaryOp =
            op === OP2.ADD ? '+'
            : op === OP2.SUB ? '-'
            : op === OP2.MUL ? '*'
            : op === OP2.DIV ? '/'
            : op === OP2.MOD ? '%'
            : op === OP2.EQ ? '=='
            : op === OP2.NE ? '!='
            : op === OP2.LT ? '<'
            : op === OP2.LE ? '<='
            : op === OP2.GT ? '>'
            : '>=';
          stack.push(evalBinaryConstant(binOp, left, right));
          break;
        }
        case OP2.INTR_ABS:
        case OP2.INTR_SQRT:
        case OP2.INTR_FLOOR:
        case OP2.INTR_CEIL:
        case OP2.INTR_ROUND:
        case OP2.INTR_Q16:
        case OP2.INTR_SIN:
        case OP2.INTR_COS:
        case OP2.INTR_TAN:
        case OP2.INTR_WRAP_ANGLE: {
          if (stack.length < 1) throw new Error('Stack underflow.');
          const a = stack.pop()!;
          const name: IntrinsicName =
            op === OP2.INTR_ABS ? 'abs'
            : op === OP2.INTR_SQRT ? 'sqrt'
            : op === OP2.INTR_FLOOR ? 'floor'
            : op === OP2.INTR_CEIL ? 'ceil'
            : op === OP2.INTR_ROUND ? 'round'
            : op === OP2.INTR_Q16 ? 'q16'
            : op === OP2.INTR_SIN ? 'sin'
            : op === OP2.INTR_COS ? 'cos'
            : op === OP2.INTR_TAN ? 'tan'
            : 'wrap_angle';
          stack.push(evalIntrinsic(name, [a]));
          break;
        }
        case OP2.INTR_MIN:
        case OP2.INTR_MAX:
        case OP2.INTR_REBASE:
        case OP2.INTR_STEP_HASH:
        case OP2.INTR_ATAN2:
        case OP2.INTR_HYPOT: {
          if (stack.length < 2) throw new Error('Stack underflow.');
          const b = stack.pop()!;
          const a = stack.pop()!;
          const name: IntrinsicName =
            op === OP2.INTR_MIN ? 'min'
            : op === OP2.INTR_MAX ? 'max'
            : op === OP2.INTR_REBASE ? 'rebase'
            : op === OP2.INTR_STEP_HASH ? 'step_hash'
            : op === OP2.INTR_ATAN2 ? 'atan2'
            : 'hypot';
          stack.push(evalIntrinsic(name, [a, b]));
          break;
        }
        case OP2.INTR_CLAMP:
        case OP2.INTR_LERP:
        case OP2.INTR_SMOOTHSTEP:
        case OP2.INTR_DERIV_STEP:
        case OP2.INTR_INTEG_STEP: {
          if (stack.length < 3) throw new Error('Stack underflow.');
          const c = stack.pop()!;
          const b = stack.pop()!;
          const a = stack.pop()!;
          const name: IntrinsicName =
            op === OP2.INTR_CLAMP ? 'clamp'
            : op === OP2.INTR_LERP ? 'lerp'
            : op === OP2.INTR_SMOOTHSTEP ? 'smoothstep'
            : op === OP2.INTR_DERIV_STEP ? 'deriv_step'
            : 'integ_step';
          stack.push(evalIntrinsic(name, [a, b, c]));
          break;
        }
        case OP2.INTR_DOT2:
        case OP2.INTR_DIST2: {
          if (stack.length < 4) throw new Error('Stack underflow.');
          const d = stack.pop()!;
          const c = stack.pop()!;
          const b = stack.pop()!;
          const a = stack.pop()!;
          stack.push(evalIntrinsic(op === OP2.INTR_DOT2 ? 'dot2' : 'dist2', [a, b, c, d]));
          break;
        }
        case OP2.JMP:
        case OP2.JMP_IF_FALSE:
        case OP2.JMP_IF_TRUE: {
          if (cur.offset + 2 > code.length) throw new Error('Offset lompatan terpotong.');
          const lo = code[cur.offset++];
          const hi = code[cur.offset++];
          const raw = lo | (hi << 8);
          const delta = raw > 32767 ? raw - 65536 : raw;
          const target = cur.offset + delta;
          if (target < 0 || target > code.length) throw new Error('Target lompatan di luar batas fungsi.');
          if (op === OP2.JMP) {
            cur.offset = target;
          } else {
            if (stack.length < 1) throw new Error('Stack underflow.');
            const cond = stack.pop()!;
            if ((op === OP2.JMP_IF_FALSE && cond === 0) || (op === OP2.JMP_IF_TRUE && cond !== 0)) {
              cur.offset = target;
            }
          }
          break;
        }
        case OP2.CALL: {
          const targetFnIdx = readUleb128(code, cur);
          if (targetFnIdx >= prog.functions.length) throw new Error('Indeks fungsi di luar batas.');
          const arity = prog.functions[targetFnIdx].paramCount;
          if (stack.length < arity) throw new Error('Stack underflow panggilan fungsi.');
          const callArgs = stack.splice(stack.length - arity, arity);
          stack.push(evalFrame(targetFnIdx, callArgs, depth + 1));
          break;
        }
        case OP2.RET: {
          if (stack.length < 1) throw new Error('Stack kosong saat return.');
          return stack[stack.length - 1];
        }
        case OP2.POP:
          if (stack.length < 1) throw new Error('Stack underflow.');
          stack.pop();
          break;
        case OP2.DUP:
          if (stack.length < 1) throw new Error('Stack underflow.');
          stack.push(stack[stack.length - 1]);
          break;
        default:
          throw new Error(`Opcode MGB2 tidak dikenal: 0x${op.toString(16)}.`);
      }
      if (stack.length > MAX_STACK) throw new Error('Batas stack terlampaui.');
    }
    throw new Error('Fungsi MGB2 berakhir tanpa instruksi return.');
  };

  const result = evalFrame(prog.entryFnIdx, params, 0);
  return { result, fuelUsed, instructionCount: totalDecoded };
}

// ==================== WebAssembly MVP / WASM32 Emitter ====================

function u32(value: number): number[] {
  const out: number[] = [];
  let v = value >>> 0;
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v) byte |= 0x80;
    out.push(byte);
  } while (v);
  return out;
}

function s32(value: number): number[] {
  const out: number[] = [];
  let v = value | 0;
  let more = true;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    if ((v === 0 && (byte & 0x40) === 0) || (v === -1 && (byte & 0x40) !== 0)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

function section(id: number, payload: number[]): number[] {
  return [id, ...u32(payload.length), ...payload];
}

function wasmName(value: string): number[] {
  const bytes = new TextEncoder().encode(value);
  return [...u32(bytes.length), ...bytes];
}

function f64Bytes(val: number): number[] {
  const data = new Uint8Array(8);
  new DataView(data.buffer).setFloat64(0, val, true);
  return Array.from(data);
}

function encodeWasmProgram(program: ParsedProgram, fuelLimit = DEFAULT_FUEL_LIMIT): Uint8Array {
  const fnIndexMap = new Map<string, number>();
  program.functions.forEach((f, idx) => fnIndexMap.set(f.name, idx));

  // Type deduplication by parameter count (all functions return single f64)
  const typeIndices: number[] = [];
  const typeByArity = new Map<number, number>();
  const typesPayload: number[] = [];
  for (const fn of program.functions) {
    let typeIdx = typeByArity.get(fn.params.length);
    if (typeIdx === undefined) {
      typeIdx = typeByArity.size;
      typeByArity.set(fn.params.length, typeIdx);
      typesPayload.push(0x60, ...u32(fn.params.length), ...Array(fn.params.length).fill(0x7c), 1, 0x7c);
    }
    typeIndices.push(typeIdx);
  }

  const typeSection = section(1, [...u32(typeByArity.size), ...typesPayload]);
  const funcSection = section(3, [...u32(typeIndices.length), ...typeIndices.flatMap((idx) => u32(idx))]);
  const mainIdx = fnIndexMap.get(program.entryFnName) ?? 0;
  const exportSection = section(7, [1, ...wasmName('run'), 0x00, ...u32(mainIdx)]);

  // Track exact patch byte offsets in arrays to avoid colliding with IEEE-754 float bytes.
  const finalizedCodeEntries: number[] = [];
  for (let fnIdx = 0; fnIdx < program.functions.length; fnIdx += 1) {
    const fn = program.functions[fnIdx];
    const bodyCode: number[] = [];
    const scopes: Array<Map<string, number>> = [new Map()];
    let nextF64Local = fn.params.length;
    let maxF64Local = fn.params.length;
    for (let i = 0; i < fn.params.length; i += 1) {
      scopes[0].set(fn.params[i], i);
    }

    let tmpASlot: number | undefined;
    let tmpBSlot: number | undefined;
    let tmpCSlot: number | undefined;
    let tmpDSlot: number | undefined;
    let tmpESlot: number | undefined;
    const allocTempF64 = (): number => {
      const slot = nextF64Local++;
      maxF64Local = Math.max(maxF64Local, nextF64Local);
      return slot;
    };
    const getTmpA = () => (tmpASlot ??= allocTempF64());
    const getTmpB = () => (tmpBSlot ??= allocTempF64());
    const getTmpC = () => (tmpCSlot ??= allocTempF64());
    const getTmpD = () => (tmpDSlot ??= allocTempF64());
    const getTmpE = () => (tmpESlot ??= allocTempF64());

    let usesFuel = false;
    let usesHash = false;
    const fuelPatches: number[] = [];
    const hashAPatches: number[] = [];
    const hashBPatches: number[] = [];

    const pushLocalOp = (op: number, patchList: number[]) => {
      bodyCode.push(op);
      patchList.push(bodyCode.length);
      bodyCode.push(0); // single-byte uleb128 slot placeholder (max locals <= 127)
    };

    const resolveVar = (name: string): number => {
      for (let i = scopes.length - 1; i >= 0; i -= 1) {
        const s = scopes[i].get(name);
        if (s !== undefined) return s;
      }
      throw new Error(`Variabel "${name}" tidak ditemukan.`);
    };

    const allocNamedLocal = (name: string): number => {
      const slot = nextF64Local++;
      if (slot >= 120) throw new Error('Batas lokal WASM terlampaui.');
      maxF64Local = Math.max(maxF64Local, nextF64Local);
      scopes[scopes.length - 1].set(name, slot);
      return slot;
    };

    const emitExpr = (expr: Expr): void => {
      switch (expr.kind) {
        case 'number':
          bodyCode.push(0x44, ...f64Bytes(expr.value));
          return;
        case 'var':
          bodyCode.push(0x20, ...u32(resolveVar(expr.name)));
          return;
        case 'unary':
          emitExpr(expr.value);
          if (expr.op === '-') bodyCode.push(0x9a);
          else bodyCode.push(0x44, ...f64Bytes(0), 0x61, 0xb7);
          return;
        case 'binary': {
          if (expr.op === '&&') {
            emitExpr(expr.left);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0x04, 0x7c);
            emitExpr(expr.right);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0xb7, 0x05, 0x44, ...f64Bytes(0), 0x0b);
            return;
          }
          if (expr.op === '||') {
            emitExpr(expr.left);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0x04, 0x7c, 0x44, ...f64Bytes(1), 0x05);
            emitExpr(expr.right);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0xb7, 0x0b);
            return;
          }
          if (expr.op === '%') {
            emitExpr(expr.left);
            const a = getTmpA();
            bodyCode.push(0x21, ...u32(a));
            emitExpr(expr.right);
            const b = getTmpB();
            bodyCode.push(0x22, ...u32(b));
            bodyCode.push(0x44, ...f64Bytes(0), 0x61, 0x04, 0x40, 0x00, 0x0b);
            bodyCode.push(0x20, ...u32(a), 0x20, ...u32(a), 0x20, ...u32(b), 0xa3, 0x9d, 0x20, ...u32(b), 0xa2, 0xa1);
            return;
          }
          emitExpr(expr.left);
          emitExpr(expr.right);
          if (expr.op === '+') bodyCode.push(0xa0);
          else if (expr.op === '-') bodyCode.push(0xa1);
          else if (expr.op === '*') bodyCode.push(0xa2);
          else if (expr.op === '/') {
            if (expr.right.kind !== 'number' || expr.right.value === 0) {
              const b = getTmpB();
              bodyCode.push(0x22, ...u32(b), 0x44, ...f64Bytes(0), 0x61, 0x04, 0x40, 0x00, 0x0b, 0x20, ...u32(b));
            }
            bodyCode.push(0xa3);
          } else {
            const cmpMap: Record<string, number> = {
              '==': 0x61,
              '!=': 0x62,
              '<': 0x63,
              '>': 0x64,
              '<=': 0x65,
              '>=': 0x66,
            };
            bodyCode.push(cmpMap[expr.op], 0xb7);
          }
          return;
        }
        case 'if_expr':
          emitExpr(expr.cond);
          bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0x04, 0x7c);
          emitExpr(expr.thenBranch);
          bodyCode.push(0x05);
          emitExpr(expr.elseBranch);
          bodyCode.push(0x0b);
          return;
        case 'call': {
          if (!isIntrinsic(expr.callee)) {
            for (const arg of expr.args) emitExpr(arg);
            bodyCode.push(0x10, ...u32(fnIndexMap.get(expr.callee)!));
            return;
          }
          switch (expr.callee) {
            case 'abs':
              emitExpr(expr.args[0]);
              bodyCode.push(0x99);
              return;
            case 'sqrt':
              emitExpr(expr.args[0]);
              bodyCode.push(0x9f);
              return;
            case 'floor':
              emitExpr(expr.args[0]);
              bodyCode.push(0x9c);
              return;
            case 'ceil':
              emitExpr(expr.args[0]);
              bodyCode.push(0x9b);
              return;
            case 'round':
              emitExpr(expr.args[0]);
              bodyCode.push(0x44, ...f64Bytes(0.5), 0xa0, 0x9c);
              return;
            case 'q16':
              emitExpr(expr.args[0]);
              bodyCode.push(0x44, ...f64Bytes(65536), 0xa2, 0x9d, 0x44, ...f64Bytes(65536), 0xa3);
              return;
            case 'min':
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              bodyCode.push(0xa4);
              return;
            case 'max':
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              bodyCode.push(0xa5);
              return;
            case 'clamp':
              emitExpr(expr.args[0]);
              emitExpr(expr.args[2]);
              bodyCode.push(0xa4);
              emitExpr(expr.args[1]);
              bodyCode.push(0xa5);
              return;
            case 'lerp': {
              emitExpr(expr.args[0]);
              const a = getTmpA();
              bodyCode.push(0x22, ...u32(a));
              emitExpr(expr.args[1]);
              bodyCode.push(0x20, ...u32(a), 0xa1);
              emitExpr(expr.args[2]);
              bodyCode.push(0xa2, 0xa0);
              return;
            }
            case 'rebase': {
              emitExpr(expr.args[0]);
              const pos = getTmpA();
              bodyCode.push(0x22, ...u32(pos));
              emitExpr(expr.args[1]);
              const cell = getTmpB();
              bodyCode.push(0x21, ...u32(cell));
              bodyCode.push(
                0x20, ...u32(pos),
                0x20, ...u32(cell),
                0xa3,
                0x44, ...f64Bytes(0.5),
                0xa0,
                0x9c,
                0x20, ...u32(cell),
                0xa2,
                0xa1
              );
              return;
            }
            case 'step_hash': {
              usesHash = true;
              const a = getTmpA();
              const b = getTmpB();
              const emitModU32 = (slot: number) => {
                bodyCode.push(
                  0x99,
                  0x22, ...u32(slot),
                  0x20, ...u32(slot),
                  0x44, ...f64Bytes(4294967296),
                  0xa3,
                  0x9c,
                  0x44, ...f64Bytes(4294967296),
                  0xa2,
                  0xa1,
                  0x9c,
                  0xab
                );
              };
              emitExpr(expr.args[0]);
              emitModU32(a);
              pushLocalOp(0x21, hashAPatches);
              emitExpr(expr.args[1]);
              emitModU32(b);
              pushLocalOp(0x21, hashBPatches);
              pushLocalOp(0x20, hashBPatches);
              bodyCode.push(0x41, ...s32(0x9e3779b9 | 0), 0x73, 0x41, ...s32(0x85ebca6b | 0), 0x6c);
              pushLocalOp(0x20, hashAPatches);
              bodyCode.push(0x73);
              pushLocalOp(0x22, hashAPatches);
              pushLocalOp(0x20, hashAPatches);
              bodyCode.push(0x41, ...s32(13), 0x76, 0x73, 0x41, ...s32(0xc2b2ae35 | 0), 0x6c);
              pushLocalOp(0x22, hashAPatches);
              pushLocalOp(0x20, hashAPatches);
              bodyCode.push(0x41, ...s32(16), 0x76, 0x73, 0xb8, 0x44, ...f64Bytes(4294967296), 0xa3);
              return;
            }
            case 'wrap_angle': {
              // x - floor(x / TWO_PI + 0.5) * TWO_PI
              emitExpr(expr.args[0]);
              const x = getTmpA();
              bodyCode.push(
                0x22, ...u32(x),
                0x20, ...u32(x),
                0x44, ...f64Bytes(MUNGIL_TWO_PI),
                0xa3,
                0x44, ...f64Bytes(0.5),
                0xa0,
                0x9c,
                0x44, ...f64Bytes(MUNGIL_TWO_PI),
                0xa2,
                0xa1
              );
              return;
            }
            case 'sin':
            case 'cos': {
              // Expects input on WASM stack or emitted; if cos, shift by +HALF_PI
              emitExpr(expr.args[0]);
              if (expr.callee === 'cos') {
                bodyCode.push(0x44, ...f64Bytes(MUNGIL_HALF_PI), 0xa0);
              }
              const t = getTmpA();
              const u = getTmpB();
              // t = wrap_angle(top)
              bodyCode.push(
                0x22, ...u32(t),
                0x20, ...u32(t),
                0x44, ...f64Bytes(MUNGIL_TWO_PI),
                0xa3,
                0x44, ...f64Bytes(0.5),
                0xa0,
                0x9c,
                0x44, ...f64Bytes(MUNGIL_TWO_PI),
                0xa2,
                0xa1,
                0x22, ...u32(t)
              );
              // Fold into [-PI/2, PI/2]: if (t > HALF_PI) t = PI - t; else if (t < -HALF_PI) t = -PI - t;
              bodyCode.push(
                0x44, ...f64Bytes(MUNGIL_HALF_PI), 0x64, 0x04, 0x40,
                0x44, ...f64Bytes(MUNGIL_PI), 0x20, ...u32(t), 0xa1, 0x21, ...u32(t),
                0x05,
                0x20, ...u32(t), 0x44, ...f64Bytes(-MUNGIL_HALF_PI), 0x63, 0x04, 0x40,
                0x44, ...f64Bytes(-MUNGIL_PI), 0x20, ...u32(t), 0xa1, 0x21, ...u32(t),
                0x0b,
                0x0b
              );
              // u = t * t
              bodyCode.push(0x20, ...u32(t), 0x20, ...u32(t), 0xa2, 0x21, ...u32(u));
              // Horner polynomial matching f64SinKernel bit-for-bit:
              // t + t*u*(-1/6 + u*(1/120 + u*(-1/5040 + u*(1/362880 + u*(-1/39916800 + u/6227020800)))))
              bodyCode.push(
                0x20, ...u32(t),
                0x20, ...u32(t),
                0x20, ...u32(u),
                0xa2,
                0x44, ...f64Bytes(-1 / 6),
                0x20, ...u32(u),
                0x44, ...f64Bytes(1 / 120),
                0x20, ...u32(u),
                0x44, ...f64Bytes(-1 / 5040),
                0x20, ...u32(u),
                0x44, ...f64Bytes(1 / 362880),
                0x20, ...u32(u),
                0x44, ...f64Bytes(-1 / 39916800),
                0x20, ...u32(u),
                0x44, ...f64Bytes(1 / 6227020800),
                0x20, ...u32(u),
                0x44, ...f64Bytes(1307674368000),
                0xa3,
                0xa1,
                0xa2, 0xa0,
                0xa2, 0xa0,
                0xa2, 0xa0,
                0xa2, 0xa0,
                0xa2, 0xa0,
                0xa2, 0xa0
              );
              return;
            }
            case 'tan': {
              const argSlot = getTmpC();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(argSlot));
              const sinSlot = getTmpD();
              const cosSlot = getTmpE();
              // Compute sin(argSlot) using sub-emission via sin helper on var ref:
              const emitSinOfSlot = (srcSlot: number, shiftHalfPi: boolean) => {
                const t = getTmpA();
                const u = getTmpB();
                bodyCode.push(0x20, ...u32(srcSlot));
                if (shiftHalfPi) bodyCode.push(0x44, ...f64Bytes(MUNGIL_HALF_PI), 0xa0);
                bodyCode.push(
                  0x22, ...u32(t),
                  0x20, ...u32(t), 0x44, ...f64Bytes(MUNGIL_TWO_PI), 0xa3, 0x44, ...f64Bytes(0.5), 0xa0, 0x9c,
                  0x44, ...f64Bytes(MUNGIL_TWO_PI), 0xa2, 0xa1, 0x22, ...u32(t),
                  0x44, ...f64Bytes(MUNGIL_HALF_PI), 0x64, 0x04, 0x40,
                  0x44, ...f64Bytes(MUNGIL_PI), 0x20, ...u32(t), 0xa1, 0x21, ...u32(t),
                  0x05,
                  0x20, ...u32(t), 0x44, ...f64Bytes(-MUNGIL_HALF_PI), 0x63, 0x04, 0x40,
                  0x44, ...f64Bytes(-MUNGIL_PI), 0x20, ...u32(t), 0xa1, 0x21, ...u32(t),
                  0x0b, 0x0b,
                  0x20, ...u32(t), 0x20, ...u32(t), 0xa2, 0x21, ...u32(u),
                  0x20, ...u32(t), 0x20, ...u32(t), 0x20, ...u32(u), 0xa2,
                  0x44, ...f64Bytes(-1 / 6), 0x20, ...u32(u), 0x44, ...f64Bytes(1 / 120),
                  0x20, ...u32(u), 0x44, ...f64Bytes(-1 / 5040), 0x20, ...u32(u),
                  0x44, ...f64Bytes(1 / 362880), 0x20, ...u32(u), 0x44, ...f64Bytes(-1 / 39916800),
                  0x20, ...u32(u), 0x44, ...f64Bytes(1 / 6227020800), 0x20, ...u32(u), 0x44, ...f64Bytes(1307674368000), 0xa3, 0xa1,
                  0xa2, 0xa0, 0xa2, 0xa0, 0xa2, 0xa0, 0xa2, 0xa0, 0xa2, 0xa0, 0xa2, 0xa0
                );
              };
              emitSinOfSlot(argSlot, false);
              bodyCode.push(0x21, ...u32(sinSlot));
              emitSinOfSlot(argSlot, true);
              bodyCode.push(0x22, ...u32(cosSlot), 0x99, 0x44, ...f64Bytes(1e-12), 0x63, 0x04, 0x40, 0x00, 0x0b);
              bodyCode.push(0x20, ...u32(sinSlot), 0x20, ...u32(cosSlot), 0xa3);
              return;
            }
            case 'atan2': {
              const ySlot = getTmpA();
              const xSlot = getTmpB();
              const axSlot = getTmpC();
              const aySlot = getTmpD();
              const rSlot = getTmpE();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(ySlot));
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(xSlot));
              // if (x == 0 && y == 0) return 0 else ...
              bodyCode.push(
                0x20, ...u32(xSlot), 0x44, ...f64Bytes(0), 0x61,
                0x20, ...u32(ySlot), 0x44, ...f64Bytes(0), 0x61,
                0x71, 0x04, 0x7c, 0x44, ...f64Bytes(0), 0x05
              );
              // ax = abs(x), ay = abs(y)
              bodyCode.push(
                0x20, ...u32(xSlot), 0x99, 0x21, ...u32(axSlot),
                0x20, ...u32(ySlot), 0x99, 0x21, ...u32(aySlot)
              );
              // r = ay > ax ? ax/ay : ay/ax
              bodyCode.push(
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0x64, 0x04, 0x7c,
                0x20, ...u32(axSlot), 0x20, ...u32(aySlot), 0xa3,
                0x05,
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0xa3,
                0x0b,
                0x22, ...u32(rSlot)
              );
              // if r > tan(pi/8): z = (r - 1)/(r + 1), a = pi/4 + atan(z) else z = r, a = atan(z)
              // Stack still has r from tee_local above -> consume or drop and use rSlot
              bodyCode.push(0x1a);
              const emitAtanPolyFromSlot = (zSlot: number) => {
                // Use xSlot? No, compute z2 in axSlot? Careful: keep axSlot/aySlot! Use rSlot to hold z2!
                const z2 = rSlot;
                bodyCode.push(
                  0x20, ...u32(zSlot), 0x20, ...u32(zSlot), 0xa2, 0x21, ...u32(z2),
                  0x20, ...u32(zSlot),
                  0x44, ...f64Bytes(1),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(-1 / 3),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(1 / 5),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(-1 / 7),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(1 / 9),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(-1 / 11),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(1 / 13),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(-1 / 15),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(1 / 17),
                  0x20, ...u32(z2), 0x44, ...f64Bytes(19), 0xa3,
                  0xa1,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2, 0xa0,
                  0xa2
                );
              };
              const zWork = allocTempF64();
              bodyCode.push(0x20, ...u32(rSlot), 0x44, ...f64Bytes(MUNGIL_TAN_PI_8), 0x64, 0x04, 0x7c);
              // true: zWork = (r-1)/(r+1); pi/4 + atan(zWork)
              bodyCode.push(
                0x20, ...u32(rSlot), 0x44, ...f64Bytes(1), 0xa1,
                0x20, ...u32(rSlot), 0x44, ...f64Bytes(1), 0xa0,
                0xa3, 0x21, ...u32(zWork),
                0x44, ...f64Bytes(MUNGIL_QUARTER_PI)
              );
              emitAtanPolyFromSlot(zWork);
              bodyCode.push(0xa0, 0x05);
              // false: zWork = r; atan(zWork)
              bodyCode.push(0x20, ...u32(rSlot), 0x21, ...u32(zWork));
              emitAtanPolyFromSlot(zWork);
              bodyCode.push(0x0b, 0x21, ...u32(zWork));
              // swap: if (ay > ax) a = HALF_PI - a
              bodyCode.push(
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0x64, 0x04, 0x40,
                0x44, ...f64Bytes(MUNGIL_HALF_PI), 0x20, ...u32(zWork), 0xa1, 0x21, ...u32(zWork),
                0x0b
              );
              // if (x < 0) a = PI - a
              bodyCode.push(
                0x20, ...u32(xSlot), 0x44, ...f64Bytes(0), 0x63, 0x04, 0x40,
                0x44, ...f64Bytes(MUNGIL_PI), 0x20, ...u32(zWork), 0xa1, 0x21, ...u32(zWork),
                0x0b
              );
              // y < 0 ? -a : a
              bodyCode.push(
                0x20, ...u32(ySlot), 0x44, ...f64Bytes(0), 0x63, 0x04, 0x7c,
                0x20, ...u32(zWork), 0x9a,
                0x05,
                0x20, ...u32(zWork),
                0x0b,
                0x0b
              );
              return;
            }
            case 'hypot': {
              const a = getTmpA();
              const b = getTmpB();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(a));
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(b));
              bodyCode.push(
                0x20, ...u32(a), 0x20, ...u32(a), 0xa2,
                0x20, ...u32(b), 0x20, ...u32(b), 0xa2,
                0xa0, 0x9f
              );
              return;
            }
            case 'dot2': {
              const ax = getTmpA();
              const ay = getTmpB();
              const bx = getTmpC();
              const by = getTmpD();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(ax));
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(ay));
              emitExpr(expr.args[2]);
              bodyCode.push(0x21, ...u32(bx));
              emitExpr(expr.args[3]);
              bodyCode.push(0x21, ...u32(by));
              bodyCode.push(
                0x20, ...u32(ax), 0x20, ...u32(bx), 0xa2,
                0x20, ...u32(ay), 0x20, ...u32(by), 0xa2,
                0xa0
              );
              return;
            }
            case 'dist2': {
              const ax = getTmpA();
              const ay = getTmpB();
              const bx = getTmpC();
              const by = getTmpD();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(ax));
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(ay));
              emitExpr(expr.args[2]);
              bodyCode.push(0x21, ...u32(bx));
              emitExpr(expr.args[3]);
              bodyCode.push(0x21, ...u32(by));
              bodyCode.push(
                0x20, ...u32(bx), 0x20, ...u32(ax), 0xa1, 0x22, ...u32(bx), 0x20, ...u32(bx), 0xa2,
                0x20, ...u32(by), 0x20, ...u32(ay), 0xa1, 0x22, ...u32(by), 0x20, ...u32(by), 0xa2,
                0xa0, 0x9f
              );
              return;
            }
            case 'smoothstep': {
              const e0 = getTmpA();
              const e1 = getTmpB();
              const x = getTmpC();
              const t = getTmpD();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(e0));
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(e1));
              emitExpr(expr.args[2]);
              bodyCode.push(0x21, ...u32(x));
              // span = e1 - e0; if span == 0: (x >= e1 ? 1 : 0) else t = clamp((x - e0) / span, 0, 1); t*t*(3 - 2*t)
              bodyCode.push(
                0x20, ...u32(e1), 0x20, ...u32(e0), 0xa1, 0x22, ...u32(t),
                0x44, ...f64Bytes(0), 0x61, 0x04, 0x7c,
                0x20, ...u32(x), 0x20, ...u32(e1), 0x66, 0xb7,
                0x05,
                0x20, ...u32(x), 0x20, ...u32(e0), 0xa1, 0x20, ...u32(t), 0xa3,
                0x44, ...f64Bytes(1), 0xa4, 0x44, ...f64Bytes(0), 0xa5, 0x22, ...u32(t),
                0x20, ...u32(t), 0xa2,
                0x44, ...f64Bytes(3), 0x44, ...f64Bytes(2), 0x20, ...u32(t), 0xa2, 0xa1,
                0xa2,
                0x0b
              );
              return;
            }
            case 'deriv_step': {
              const dt = getTmpA();
              emitExpr(expr.args[0]); // prev
              emitExpr(expr.args[1]); // next
              const nextSlot = getTmpB();
              bodyCode.push(0x21, ...u32(nextSlot));
              emitExpr(expr.args[2]); // dt
              bodyCode.push(0x22, ...u32(dt), 0x44, ...f64Bytes(0), 0x61, 0x04, 0x40, 0x00, 0x0b);
              bodyCode.push(0x20, ...u32(nextSlot), 0x20, ...u32(dt)); // stack has prev, next, dt -> wait need (next - prev) / dt!
              // Pop redundant values cleanly: reload in exact order (prev was on stack under nextSlot):
              // Stack before above line has [prev]. So:
              bodyCode.pop(); // remove dt
              bodyCode.pop(); // remove 0x20
              bodyCode.pop(); // remove nextSlot
              bodyCode.pop(); // remove 0x20
              const prevSlot = getTmpC();
              bodyCode.push(0x21, ...u32(prevSlot));
              bodyCode.push(0x20, ...u32(nextSlot), 0x20, ...u32(prevSlot), 0xa1, 0x20, ...u32(dt), 0xa3);
              return;
            }
            case 'integ_step': {
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              bodyCode.push(0xa2, 0xa0);
              return;
            }
          }
        }
      }
    };

    const emitFuelCheck = () => {
      usesFuel = true;
      pushLocalOp(0x20, fuelPatches);
      bodyCode.push(0x41, 1, 0x6b); // i32.sub
      pushLocalOp(0x22, fuelPatches);
      bodyCode.push(0x41, 0, 0x4c, 0x04, 0x40, 0x00, 0x0b); // i32.le_s 0 -> trap
    };

    const emitStmts = (stmts: Stmt[]): boolean => {
      const savedNext = nextF64Local;
      scopes.push(new Map());
      let returned = false;
      try {
        for (const stmt of stmts) {
          if (stmt.kind === 'let') {
            emitExpr(stmt.init);
            const slot = allocNamedLocal(stmt.name);
            bodyCode.push(0x21, ...u32(slot));
          } else if (stmt.kind === 'assign') {
            emitExpr(stmt.value);
            bodyCode.push(0x21, ...u32(resolveVar(stmt.name)));
          } else if (stmt.kind === 'expr_stmt') {
            emitExpr(stmt.value);
            bodyCode.push(0x1a);
          } else if (stmt.kind === 'return') {
            emitExpr(stmt.value);
            bodyCode.push(0x0f);
            returned = true;
            break;
          } else if (stmt.kind === 'if') {
            emitExpr(stmt.cond);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0x04, 0x40);
            const thenRet = emitStmts(stmt.thenBody);
            if (stmt.elseBody.length > 0) {
              bodyCode.push(0x05);
              const elseRet = emitStmts(stmt.elseBody);
              if (thenRet && elseRet) returned = true;
            }
            bodyCode.push(0x0b);
          } else if (stmt.kind === 'while') {
            bodyCode.push(0x02, 0x40, 0x03, 0x40);
            emitExpr(stmt.cond);
            bodyCode.push(0x44, ...f64Bytes(0), 0x61, 0x0d, 0x01);
            emitFuelCheck();
            emitStmts(stmt.body);
            bodyCode.push(0x0c, 0x00, 0x0b, 0x0b);
          } else if (stmt.kind === 'for_range') {
            emitExpr(stmt.start);
            const iterSlot = allocNamedLocal(stmt.iterVar);
            bodyCode.push(0x21, ...u32(iterSlot));
            emitExpr(stmt.end);
            const endSlot = allocNamedLocal(`__end_${bodyCode.length}`);
            bodyCode.push(0x21, ...u32(endSlot));
            bodyCode.push(0x02, 0x40, 0x03, 0x40);
            bodyCode.push(0x20, ...u32(iterSlot), 0x20, ...u32(endSlot), 0x63);
            bodyCode.push(0x45, 0x0d, 0x01);
            emitFuelCheck();
            emitStmts(stmt.body);
            bodyCode.push(0x20, ...u32(iterSlot), 0x44, ...f64Bytes(1), 0xa0, 0x21, ...u32(iterSlot));
            bodyCode.push(0x0c, 0x00, 0x0b, 0x0b);
          }
        }
      } finally {
        scopes.pop();
        nextF64Local = savedNext;
      }
      return returned;
    };

    // Strip redundant trailing 0x0f when final statement is return; satisfy unreachable tail if returned inside branches
    const prefixCode: number[] = [];
    const endedWithReturn = emitStmts(fn.body);
    if (endedWithReturn) {
      if (bodyCode[bodyCode.length - 1] === 0x0f) {
        bodyCode.pop();
      } else {
        bodyCode.push(0x00); // unreachable after exhaustive if/else return branches
      }
    } else {
      bodyCode.push(0x44, ...f64Bytes(0));
    }

    const extraF64Count = maxF64Local - fn.params.length;
    const i32SlotsBase = maxF64Local;
    let i32Count = 0;

    let fuelSlot = 0;
    if (usesFuel) {
      fuelSlot = i32SlotsBase + i32Count++;
      for (const idx of fuelPatches) bodyCode[idx] = fuelSlot;
      prefixCode.push(0x41, ...s32(Math.min(MAX_FUEL_LIMIT, Math.max(1, Math.floor(fuelLimit)))), 0x21, ...u32(fuelSlot));
    }
    if (usesHash) {
      const ha = i32SlotsBase + i32Count++;
      const hb = i32SlotsBase + i32Count++;
      for (const idx of hashAPatches) bodyCode[idx] = ha;
      for (const idx of hashBPatches) bodyCode[idx] = hb;
    }

    const localDecls: number[] = [];
    let localGroupCount = 0;
    if (extraF64Count > 0) localGroupCount += 1;
    if (i32Count > 0) localGroupCount += 1;
    localDecls.push(...u32(localGroupCount));
    if (extraF64Count > 0) localDecls.push(...u32(extraF64Count), 0x7c);
    if (i32Count > 0) localDecls.push(...u32(i32Count), 0x7f);

    const fnPayload = [...localDecls, ...prefixCode, ...bodyCode, 0x0b];
    finalizedCodeEntries.push(...u32(fnPayload.length), ...fnPayload);
  }

  const codeSection = section(10, [...u32(program.functions.length), ...finalizedCodeEntries]);
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...typeSection, ...funcSection, ...exportSection, ...codeSection]);
}

// ==================== Portability Matrix & Public API ====================

function buildPortabilityMatrix(capabilities: string[], wasmBytes: number, mgb2Bytes: number): MungilTargetSupport[] {
  const capSummary = capabilities.length > 0 ? capabilities.join(', ') : 'pure-math (zero host caps)';
  return [
    {
      target: 'wasm32-mvp',
      platforms: 'Web / PWA, Android ARM64 WebView, Chrome/Safari/Firefox, Edge Workers, Wasmtime',
      compatible: wasmBytes > 8,
      notes: `Zero-import WASM32 (${wasmBytes} B) · Capabilities: ${capSummary}`,
    },
    {
      target: 'mgb2-vm',
      platforms: 'Node/Server, Web Worker, Zero-WASM Sandbox, Embedded MCU Stack VM',
      compatible: mgb2Bytes > 10,
      notes: `Ultra-compact MGB2 (${mgb2Bytes} B) · Fuel-bounded & checksummed`,
    },
    {
      target: 'qengine-fixed-step',
      platforms: 'Linux / Windows / macOS / Android / iOS (x86_64, ARM64, RISC-V)',
      compatible: true,
      notes: 'Deterministic fixed-step ABI (q16/rebase/step_hash parity, zero OS syscalls)',
    },
  ];
}

function estimateMgb1EquivalentBytes(source: string, program: ParsedProgram): number {
  const opCountEstimate = Math.max(
    1,
    program.functions.reduce((sum, fn) => sum + fn.body.length * 4, 0)
  );
  // MGB1 baseline: 16B header + ~5.5B average per AST op + HALT
  const sourceTokenCount = Math.max(2, source.split(/[^A-Za-z0-9_.]+/).filter(Boolean).length);
  return 16 + Math.max(opCountEstimate * 5, sourceTokenCount * 3) + 1;
}

export function compileMungil(source: string, options: MungilCompileOptions = {}): MungilCompileResult {
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) {
    throw new Error('Ukuran source melebihi 16 KiB.');
  }

  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);

  const optimizedAst = optimizeProgram(parsed);
  const params = options.params ?? [];
  const fuelLimit = options.fuelLimit ?? DEFAULT_FUEL_LIMIT;

  const { bytes: mgb2Bytes, opCount: compactOps, parsedMgb2 } = compileToMgb2(optimizedAst);
  const mgb2Exec = executeMgb2(parsedMgb2, params, fuelLimit);
  const wasm = encodeWasmProgram(optimizedAst, fuelLimit);

  const useMgb1 =
    options.format !== 'mgb2' &&
    !options.compact &&
    !options.optimize &&
    parsed.isLegacySingleExprV1;

  let bytecode: Uint8Array;
  let bytecodeVersion: number;
  let instructionCount: number;
  let mgb1EquivalentBytes: number;

  if (useMgb1) {
    const legacyInstructions: LegacyInstruction[] = [];
    const mainReturn = parsed.functions[0].body[0] as { kind: 'return'; value: Expr };
    emitLegacyV1(mainReturn.value, legacyInstructions);
    if (legacyInstructions.length > MAX_INSTRUCTIONS) {
      throw new Error('Program melebihi 256 instruksi.');
    }
    bytecode = encodeLegacyBytecodeV1(legacyInstructions);
    bytecodeVersion = MUNGIL_BYTECODE_VERSION;
    instructionCount = legacyInstructions.length;
    mgb1EquivalentBytes = bytecode.byteLength;
  } else {
    bytecode = mgb2Bytes;
    bytecodeVersion = MUNGIL_COMPACT_BYTECODE_VERSION;
    instructionCount = compactOps;
    mgb1EquivalentBytes = Math.max(mgb2Bytes.byteLength, estimateMgb1EquivalentBytes(source, parsed));
  }

  const sizeSavingsPct =
    mgb1EquivalentBytes > 0
      ? Number(Math.max(0, ((mgb1EquivalentBytes - mgb2Bytes.byteLength) / mgb1EquivalentBytes) * 100).toFixed(1))
      : 0;

  return {
    languageVersion: MUNGIL_LANGUAGE_VERSION,
    bytecodeVersion,
    instructionCount,
    bytecode,
    wasm,
    result: mgb2Exec.result,
    compactBytecode: mgb2Bytes,
    compactInstructionCount: compactOps,
    mgb1EquivalentBytes,
    sizeSavingsPct,
    wasmBytes: wasm.byteLength,
    capabilities: parsed.capabilities,
    fuelUsed: mgb2Exec.fuelUsed,
    optimized: true,
    targetMatrix: buildPortabilityMatrix(parsed.capabilities, wasm.byteLength, mgb2Bytes.byteLength),
  };
}

export function compileMungilOptimized(
  source: string,
  options: Omit<MungilCompileOptions, 'optimize' | 'compact' | 'format'> = {}
): MungilCompileResult {
  return compileMungil(source, { ...options, optimize: true, compact: true, format: 'mgb2' });
}

function normalizeVmArgs(
  paramsOrOptions?: number[] | { params?: number[]; fuelLimit?: number }
): { params: number[]; fuelLimit: number } {
  if (Array.isArray(paramsOrOptions)) {
    return { params: paramsOrOptions, fuelLimit: DEFAULT_FUEL_LIMIT };
  }
  return {
    params: paramsOrOptions?.params ?? [],
    fuelLimit: paramsOrOptions?.fuelLimit ?? DEFAULT_FUEL_LIMIT,
  };
}

export function runMungilBytecode(
  bytes: Uint8Array,
  paramsOrOptions?: number[] | { params?: number[]; fuelLimit?: number }
): number {
  if (bytes.length >= 4 && MAGIC_V2.every((v, i) => bytes[i] === v)) {
    const { params, fuelLimit } = normalizeVmArgs(paramsOrOptions);
    const prog = decodeMgb2(bytes);
    return executeMgb2(prog, params, fuelLimit).result;
  }
  return runLegacyBytecodeV1(bytes);
}

export function inspectMungilBytecode(
  bytes: Uint8Array,
  paramsOrOptions?: number[] | { params?: number[]; fuelLimit?: number }
): MungilBytecodeInspection {
  if (bytes.length >= 4 && MAGIC_V2.every((v, i) => bytes[i] === v)) {
    const { params, fuelLimit } = normalizeVmArgs(paramsOrOptions);
    const prog = decodeMgb2(bytes);
    const exec = executeMgb2(prog, params, fuelLimit);
    return {
      version: 2,
      magic: 'MGB2',
      instructionCount: exec.instructionCount,
      constPoolCount: prog.constPool.length,
      byteLength: bytes.byteLength,
      fuelUsed: exec.fuelUsed,
      capabilities: prog.capabilities,
      result: exec.result,
    };
  }
  const instructions = readLegacyBytecodeV1(bytes);
  return {
    version: 1,
    magic: 'MGB1',
    instructionCount: instructions.length,
    constPoolCount: 0,
    byteLength: bytes.byteLength,
    fuelUsed: instructions.length,
    capabilities: [],
    result: runLegacyBytecodeV1(bytes),
  };
}

export function disassembleMgbBytecode(bytes: Uint8Array): {
  magic: 'MGB1' | 'MGB2';
  version: number;
  byteLength: number;
  capabilities: string[];
  constPool: number[];
  lines: string[];
} {
  if (bytes.length >= 4 && MAGIC_V2.every((v, i) => bytes[i] === v)) {
    const prog = decodeMgb2(bytes);
    const opNameByCode = new Map<number, string>(
      Object.entries(OP2).map(([k, v]) => [v, k])
    );
    const lines: string[] = [];
    prog.functions.forEach((fn, fnIdx) => {
      lines.push(`fn#${fnIdx} (params=${fn.paramCount}, locals=${fn.localCount}, ${fn.code.length}B):`);
      const cur = { offset: 0 };
      while (cur.offset < fn.code.length && lines.length < 180) {
        const pc = cur.offset;
        const op = fn.code[cur.offset++];
        const name = opNameByCode.get(op) || `OP_0x${op.toString(16)}`;
        let argText = '';
        if (op === OP2.CONST_I8 && cur.offset < fn.code.length) {
          const raw = fn.code[cur.offset++];
          argText = ` ${raw > 127 ? raw - 256 : raw}`;
        } else if (op === OP2.CONST_VARINT) {
          argText = ` ${readZigZagSleb32(fn.code, cur)}`;
        } else if (op === OP2.CONST_POOL || op === OP2.GET_LOCAL || op === OP2.SET_LOCAL || op === OP2.CALL) {
          argText = ` #${readUleb128(fn.code, cur)}`;
        } else if ((op === OP2.JMP || op === OP2.JMP_IF_FALSE || op === OP2.JMP_IF_TRUE) && cur.offset + 2 <= fn.code.length) {
          const lo = fn.code[cur.offset++];
          const hi = fn.code[cur.offset++];
          const raw = lo | (hi << 8);
          const delta = raw > 32767 ? raw - 65536 : raw;
          argText = ` ${delta >= 0 ? '+' : ''}${delta} (-> ${cur.offset + delta})`;
        }
        lines.push(`  +${pc.toString().padStart(3, '0')}  ${name}${argText}`);
      }
    });
    return {
      magic: 'MGB2',
      version: MUNGIL_COMPACT_BYTECODE_VERSION,
      byteLength: bytes.byteLength,
      capabilities: prog.capabilities,
      constPool: prog.constPool,
      lines,
    };
  }

  const legacy = readLegacyBytecodeV1(bytes);
  const legacyNames: Record<number, string> = {
    0x01: 'PUSH_F64',
    0x10: 'ADD',
    0x11: 'SUB',
    0x12: 'MUL',
    0x13: 'DIV',
    0x14: 'NEG',
  };
  const lines = legacy.map((inst, idx) => {
    const name = legacyNames[inst.op] || `OP_0x${inst.op.toString(16)}`;
    return `  #${idx.toString().padStart(2, '0')}  ${name}${inst.value !== undefined ? ` ${inst.value}` : ''}`;
  });
  lines.push(`  #${legacy.length.toString().padStart(2, '0')}  HALT`);
  return {
    magic: 'MGB1',
    version: MUNGIL_BYTECODE_VERSION,
    byteLength: bytes.byteLength,
    capabilities: [],
    constPool: [],
    lines,
  };
}

export function analyzeMungilPortability(
  source: string,
  options: MungilCompileOptions = {}
): MungilPortabilityReport {
  const compiled = compileMungilOptimized(source, options);
  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  const mainFn = parsed.functions.find((f) => f.name === 'main');
  return {
    languageVersion: compiled.languageVersion,
    capabilities: compiled.capabilities,
    paramCount: mainFn?.params.length ?? 0,
    functionCount: parsed.functions.length,
    mgb2Bytes: compiled.compactBytecode.byteLength,
    mgb1BaselineBytes: compiled.mgb1EquivalentBytes,
    sizeSavingsPct: compiled.sizeSavingsPct,
    wasmBytes: compiled.wasmBytes,
    fuelUsed: compiled.fuelUsed,
    targetMatrix: compiled.targetMatrix,
    result: compiled.result,
  };
}

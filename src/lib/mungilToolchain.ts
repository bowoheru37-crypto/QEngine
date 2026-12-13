/**
 * Mungil starter toolchain: a deliberately small, deterministic numeric DSL.
 * This is a safe v1 language slice, not a claim of full game-engine parity.
 * Source -> AST -> MGB1 bytecode / WebAssembly MVP; no eval or dynamic imports.
 */
export const MUNGIL_LANGUAGE_VERSION = '0.1.0';
export const MUNGIL_BYTECODE_VERSION = 1;
const MAGIC = [0x4d, 0x47, 0x42, 0x31]; // MGB1
const MAX_SOURCE_BYTES = 16_384;
const MAX_INSTRUCTIONS = 256;
const MAX_STACK = 64;
const MAX_BYTECODE_BYTES = 16 + MAX_INSTRUCTIONS * 9 + 1;
const MAX_PARSE_DEPTH = 64;

type Token = { kind: 'number' | 'identifier' | 'symbol' | 'eof'; value: string; offset: number };
type Expr =
  | { kind: 'number'; value: number }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/'; left: Expr; right: Expr }
  | { kind: 'unary'; op: '-'; value: Expr };

export interface MungilCompileResult {
  languageVersion: string;
  bytecodeVersion: number;
  instructionCount: number;
  bytecode: Uint8Array;
  wasm: Uint8Array;
  result: number;
}
export interface MungilDiagnostic { code: string; message: string; offset?: number; }

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dots = 0;
      while (i < source.length && /[0-9.]/.test(source[i])) { if (source[i] === '.') dots++; i++; }
      const value = source.slice(start, i);
      if (dots > 1 || value === '.') throw new Error(`Angka tidak valid pada posisi ${start}.`);
      const number = Number(value);
      if (!Number.isFinite(number)) throw new Error(`Angka harus finite pada posisi ${start}.`);
      tokens.push({ kind: 'number', value, offset: start });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i++;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
      tokens.push({ kind: 'identifier', value: source.slice(start, i), offset: start });
      continue;
    }
    if (source.slice(i, i + 2) === '->') {
      tokens.push({ kind: 'symbol', value: '->', offset: i }); i += 2; continue;
    }
    if ('+-*/(){};'.includes(ch)) {
      tokens.push({ kind: 'symbol', value: ch, offset: i++ });
      continue;
    }
    if (ch === '-' && source.slice(i, i + 2) === '->') {
      tokens.push({ kind: 'symbol', value: '->', offset: i }); i += 2; continue;
    }
    throw new Error(`Karakter tidak didukung "${ch}" pada posisi ${i}.`);
  }
  tokens.push({ kind: 'eof', value: '', offset: source.length });
  return tokens;
}

class Parser {
  private index = 0;
  private nodes = 0;
  private nesting = 0;
  constructor(private readonly tokens: Token[]) {}
  private create<T extends Expr>(node: T): T {
    this.nodes++;
    if (this.nodes > MAX_INSTRUCTIONS) throw new Error(`Batas kompleksitas AST (${MAX_INSTRUCTIONS} node) terlampaui.`);
    return node;
  }
  private nested<T>(parse: () => T): T {
    this.nesting++;
    if (this.nesting > MAX_PARSE_DEPTH) {
      this.nesting--;
      throw new Error(`Kedalaman ekspresi melebihi batas ${MAX_PARSE_DEPTH}.`);
    }
    try { return parse(); } finally { this.nesting--; }
  }
  private peek() { return this.tokens[this.index]; }
  private take(value?: string): Token {
    const token = this.peek();
    if (value !== undefined && token.value !== value) throw new Error(`Diharapkan "${value}" pada posisi ${token.offset}.`);
    this.index++;
    return token;
  }
  private expression(): Expr { return this.additive(); }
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
    while (this.peek().value === '*' || this.peek().value === '/') {
      const op = this.take().value as '*' | '/';
      node = this.create({ kind: 'binary', op, left: node, right: this.unary() });
    }
    return node;
  }
  private unary(): Expr {
    if (this.peek().value === '-') { this.take('-'); return this.create({ kind: 'unary', op: '-', value: this.nested(() => this.unary()) }); }
    return this.primary();
  }
  private primary(): Expr {
    const token = this.peek();
    if (token.value === '(') {
      return this.nested(() => { this.take('('); const value = this.expression(); this.take(')'); return value; });
    }
    if (token.kind === 'number') { this.take(); return this.create({ kind: 'number', value: Number(token.value) }); }
    throw new Error(`Ekspresi angka tidak valid pada posisi ${token.offset}.`);
  }
  parse(): Expr {
    // Accepted forms: "return <expr>;" or "fn main() -> f64 { return <expr>; }".
    if (this.peek().value === 'fn') {
      this.take('fn'); this.take('main'); this.take('('); this.take(')'); this.take('->'); this.take('f64'); this.take('{');
      this.take('return'); const result = this.expression(); this.take(';'); this.take('}');
      if (this.peek().kind !== 'eof') throw new Error(`Token tidak terduga pada posisi ${this.peek().offset}.`);
      return result;
    }
    if (this.peek().value === 'return') this.take('return');
    const result = this.expression();
    if (this.peek().value === ';') this.take(';');
    if (this.peek().kind !== 'eof') throw new Error(`Token tidak terduga pada posisi ${this.peek().offset}.`);
    return result;
  }
}

function evaluate(expr: Expr): number {
  if (expr.kind === 'number') return expr.value;
  if (expr.kind === 'unary') return -evaluate(expr.value);
  const left = evaluate(expr.left), right = evaluate(expr.right);
  if (expr.op === '/' && right === 0) throw new Error('Pembagian dengan nol tidak diizinkan.');
  const result = expr.op === '+' ? left + right : expr.op === '-' ? left - right : expr.op === '*' ? left * right : left / right;
  if (!Number.isFinite(result)) throw new Error('Hasil ekspresi bukan angka finite.');
  return result;
}

type Instruction = { op: number; value?: number };
function emit(expr: Expr, out: Instruction[]): void {
  if (expr.kind === 'number') out.push({ op: 0x01, value: expr.value });
  else if (expr.kind === 'unary') { emit(expr.value, out); out.push({ op: 0x14 }); }
  else {
    emit(expr.left, out); emit(expr.right, out);
    out.push({ op: expr.op === '+' ? 0x10 : expr.op === '-' ? 0x11 : expr.op === '*' ? 0x12 : 0x13 });
  }
}
function fnv1a(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (const byte of bytes) { hash ^= byte; hash = Math.imul(hash, 0x01000193) >>> 0; }
  return hash >>> 0;
}
function encodeBytecode(instructions: Instruction[]): Uint8Array {
  const payloadLength = instructions.reduce((n, item) => n + (item.op === 0x01 ? 9 : 1), 1);
  const payload = new Uint8Array(payloadLength);
  const view = new DataView(payload.buffer);
  let offset = 0;
  for (const item of instructions) {
    payload[offset++] = item.op;
    if (item.op === 0x01) { view.setFloat64(offset, item.value!, true); offset += 8; }
  }
  payload[offset] = 0xff;
  const result = new Uint8Array(16 + payload.length);
  result.set(MAGIC, 0);
  const header = new DataView(result.buffer);
  header.setUint16(4, MUNGIL_BYTECODE_VERSION, true);
  header.setUint16(6, 0, true);
  header.setUint32(8, payload.length, true);
  header.setUint32(12, fnv1a(payload), true);
  result.set(payload, 16);
  return result;
}
function readBytecode(bytes: Uint8Array): Instruction[] {
  if (!(bytes instanceof Uint8Array) || bytes.length < 17 || bytes.length > MAX_BYTECODE_BYTES || MAGIC.some((v, i) => bytes[i] !== v)) throw new Error('Magic bytecode MGB1 tidak valid.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(4, true) !== MUNGIL_BYTECODE_VERSION) throw new Error('Versi bytecode tidak didukung.');
  if (view.getUint16(6, true) !== 0) throw new Error('Flag bytecode tidak dikenal.');
  const length = view.getUint32(8, true);
  if (length !== bytes.length - 16 || length > 4096) throw new Error('Panjang bytecode tidak valid.');
  const payload = bytes.subarray(16);
  if (fnv1a(payload) !== view.getUint32(12, true)) throw new Error('Checksum bytecode tidak cocok.');
  const instructions: Instruction[] = [];
  let offset = 0, ended = false, stackDepth = 0;
  while (offset < payload.length) {
    const op = payload[offset++];
    if (op === 0xff) { ended = true; break; }
    if (op === 0x01) {
      if (offset + 8 > payload.length) throw new Error('Operand konstanta terpotong.');
      const value = new DataView(payload.buffer, payload.byteOffset + offset, 8).getFloat64(0, true);
      if (!Number.isFinite(value)) throw new Error('Konstanta bytecode bukan finite.');
      instructions.push({ op, value });
      offset += 8;
      stackDepth++;
    } else if ([0x10, 0x11, 0x12, 0x13, 0x14].includes(op)) {
      if (op === 0x14) {
        if (stackDepth < 1) throw new Error('Stack underflow.');
      } else {
        if (stackDepth < 2) throw new Error('Stack underflow.');
        stackDepth--;
      }
      instructions.push({ op });
    } else {
      throw new Error(`Opcode tidak dikenal: 0x${op.toString(16)}.`);
    }
    if (stackDepth > MAX_STACK) throw new Error('Batas stack terlampaui.');
    if (instructions.length > MAX_INSTRUCTIONS) throw new Error('Batas instruksi terlampaui.');
  }
  if (!ended || offset !== payload.length) throw new Error('Terminator bytecode hilang atau ada data tambahan.');
  if (stackDepth !== 1) throw new Error('Bytecode harus menghasilkan tepat satu nilai.');
  return instructions;
}

export function runMungilBytecode(bytes: Uint8Array): number {
  const instructions = readBytecode(bytes);
  const stack: number[] = [];
  for (const item of instructions) {
    if (item.op === 0x01) stack.push(item.value!);
    else if (item.op === 0x14) {
      if (stack.length < 1) throw new Error('Stack underflow.');
      stack.push(-stack.pop()!);
    } else {
      if (stack.length < 2) throw new Error('Stack underflow.');
      const right = stack.pop()!, left = stack.pop()!;
      if (item.op === 0x13 && right === 0) throw new Error('Pembagian dengan nol tidak diizinkan.');
      const value = item.op === 0x10 ? left + right : item.op === 0x11 ? left - right : item.op === 0x12 ? left * right : left / right;
      if (!Number.isFinite(value)) throw new Error('Hasil VM bukan angka finite.');
      stack.push(value);
    }
    if (stack.length > MAX_STACK) throw new Error('Batas stack terlampaui.');
  }
  if (stack.length !== 1) throw new Error('Bytecode harus menghasilkan tepat satu nilai.');
  return stack[0];
}

function u32(value: number): number[] {
  const out: number[] = [];
  do { let byte = value & 0x7f; value >>>= 7; if (value) byte |= 0x80; out.push(byte); } while (value);
  return out;
}
function section(id: number, payload: number[]): number[] { return [id, ...u32(payload.length), ...payload]; }
function wasmName(value: string): number[] { const bytes = new TextEncoder().encode(value); return [...u32(bytes.length), ...bytes]; }
function emitWasmExpr(expr: Expr): number[] {
  if (expr.kind === 'number') {
    const data = new Uint8Array(8); new DataView(data.buffer).setFloat64(0, expr.value, true);
    return [0x44, ...data];
  }
  if (expr.kind === 'unary') return [...emitWasmExpr(expr.value), 0x9a];
  const op = expr.op === '+' ? 0xa0 : expr.op === '-' ? 0xa1 : expr.op === '*' ? 0xa2 : 0xa3;
  return [...emitWasmExpr(expr.left), ...emitWasmExpr(expr.right), op];
}
function encodeWasm(expr: Expr): Uint8Array {
  const type = section(1, [1, 0x60, 0, 1, 0x7c]);
  const func = section(3, [1, 0]);
  const exp = section(7, [1, ...wasmName('run'), 0, 0]);
  const body = [0, ...emitWasmExpr(expr), 0x0b];
  const code = section(10, [1, ...u32(body.length), ...body]);
  return new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...type, ...func, ...exp, ...code]);
}

export function compileMungil(source: string): MungilCompileResult {
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) throw new Error('Ukuran source melebihi 16 KiB.');
  const ast = new Parser(tokenize(source)).parse();
  const instructions: Instruction[] = [];
  emit(ast, instructions);
  if (instructions.length > MAX_INSTRUCTIONS) throw new Error('Program melebihi 256 instruksi.');
  const bytecode = encodeBytecode(instructions);
  return { languageVersion: MUNGIL_LANGUAGE_VERSION, bytecodeVersion: MUNGIL_BYTECODE_VERSION, instructionCount: instructions.length, bytecode, wasm: encodeWasm(ast), result: evaluate(ast) };
}

/** Human-readable, deterministic disassembly of validated MGB1 instructions. */
export function disassembleMungilBytecode(bytes: Uint8Array): string[] {
  const instructions = readBytecode(bytes);
  const lines = instructions.map((item, index) => {
    if (item.op === 0x01) return `${String(index).padStart(3, '0')}  CONST_F64 ${String(item.value)}`;
    const names: Record<number, string> = {
      0x10: 'ADD_F64', 0x11: 'SUB_F64', 0x12: 'MUL_F64',
      0x13: 'DIV_F64', 0x14: 'NEG_F64',
    };
    return `${String(index).padStart(3, '0')}  ${names[item.op]}`;
  });
  lines.push(`${String(instructions.length).padStart(3, '0')}  HALT`);
  return lines;
}

export function inspectMungilBytecode(bytes: Uint8Array): { instructionCount: number; result: number } {
  const instructions = readBytecode(bytes);
  return { instructionCount: instructions.length, result: runMungilBytecode(bytes) };
}

/**
 * QEngine Portable Binary & Assembly Toolchain (QASM1 -> QEBN v1 / WebAssembly MVP)
 *
 * Designed specifically for mobile & low-entry Android ARM64 WebView runtimes:
 * - Standalone saturating Q16.16 utilities and seed-locked Mulberry32 PRNG (Layer 0.4)
 * - QASM1 is a bounded, straight-line f64 ISA; its semantics are explicitly not Q16.16
 * - Compact 16-register QEBN v1 bytecode with FNV-1a corruption detection (not authentication)
 * - Direct WebAssembly MVP (wasm32) emitter with validated modules and JS/WASM parity checks
 * - Complements (never replaces or duplicates) Mungil MGB1/MGB2 in src/lib/mungilToolchain.ts
 */

export const QASM_LANGUAGE_VERSION = '1.0.0';
export const QEBN_BINARY_VERSION = 1;
const QEBN_MAGIC = [0x51, 0x45, 0x42, 0x4e] as const; // 'QEBN'
const MAX_QASM_BYTES = 24_576;
const MAX_CONSTANTS = 64;
const MAX_INSTRUCTIONS = 512;
const NUM_REGISTERS = 16;
const MAX_PARAMS = 8;

// ==================== Layer 0.4: Deterministic Fixed-Point Q16.16 ====================

export const Q16_SHIFT = 16;
export const Q16_ONE = 1 << Q16_SHIFT; // 65536
export const Q16_MAX = 0x7fff_ffff;
export const Q16_MIN = -0x8000_0000;

/** Round a finite binary64 value to the nearest integer, ties to even (WASM f64.nearest). */
function roundTiesToEven(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Cannot round a non-finite value.');
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction < 0.5) return floor;
  if (fraction > 0.5) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

export function toQ16(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Fixed-point input must be finite.');
  const scaled = Math.round(value * Q16_ONE);
  return Math.max(Q16_MIN, Math.min(Q16_MAX, scaled)) | 0;
}

export function fromQ16(fixed: number): number {
  return (fixed | 0) / Q16_ONE;
}

function saturateQ16BigInt(value: bigint): number {
  const min = BigInt(Q16_MIN);
  const max = BigInt(Q16_MAX);
  return Number(value < min ? min : value > max ? max : value);
}

/** Q16.16 multiply; signed results use arithmetic-shift (floor) semantics. */
export function mulQ16(a: number, b: number): number {
  const product = BigInt(a | 0) * BigInt(b | 0);
  return saturateQ16BigInt(product >> BigInt(Q16_SHIFT));
}

/** Q16.16 division; quotient truncates toward zero, then saturates to int32. */
export function divQ16(a: number, b: number): number {
  const denominator = b | 0;
  if (denominator === 0) throw new Error('Fixed-point division by zero.');
  const numerator = BigInt(a | 0) << BigInt(Q16_SHIFT);
  return saturateQ16BigInt(numerator / BigInt(denominator));
}

export function clampQ16(value: number, min: number, max: number): number {
  const v = value | 0;
  const lo = min | 0;
  const hi = max | 0;
  if (lo > hi) throw new Error('Q16.16 clamp minimum must not exceed maximum.');
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerpQ16(a: number, b: number, tQ16: number): number {
  const start = BigInt(a | 0);
  const delta = BigInt(b | 0) - start;
  const t = BigInt(clampQ16(tQ16, 0, Q16_ONE));
  const interpolated = start + ((delta * t) >> BigInt(Q16_SHIFT));
  return saturateQ16BigInt(interpolated);
}

// ==================== Layer 0.4: Seed-Locked Deterministic PRNG ====================

export class DeterministicPrng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  nextUint32(): number {
    // Keep the state in the uint32 domain after every transition.
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextFloat(): number {
    return this.nextUint32() / 4294967296;
  }

  nextRange(min: number, max: number): number {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
      throw new Error('Invalid PRNG range.');
    }
    const unit = this.nextFloat();
    if (min === max) return min;
    const span = max - min;
    const value = Number.isFinite(span)
      ? min + unit * span
      : min * (1 - unit) + max * unit;
    if (!Number.isFinite(value)) throw new Error('PRNG range result is not finite.');
    return value;
  }

  /** Uniform half-open range [minQ16, maxQ16) in signed Q16.16 storage units. */
  nextRangeQ16(minQ16: number, maxQ16: number): number {
    if (
      !Number.isInteger(minQ16) ||
      !Number.isInteger(maxQ16) ||
      minQ16 < Q16_MIN ||
      maxQ16 > Q16_MAX ||
      maxQ16 < minQ16
    ) {
      throw new Error('Invalid signed Q16.16 PRNG range.');
    }
    const sample = BigInt(this.nextUint32());
    const span = BigInt(maxQ16) - BigInt(minQ16);
    return Number(BigInt(minQ16) + (span * sample) / 0x1_0000_0000n);
  }

  snapshot(): number {
    return this.state >>> 0;
  }

  restore(savedState: number): void {
    if (!Number.isInteger(savedState) || savedState < 0 || savedState > 0xffff_ffff) {
      throw new Error('Invalid PRNG snapshot; expected an unsigned 32-bit integer.');
    }
    this.state = savedState >>> 0;
  }
}

// ==================== QASM1 ISA & QEBN Binary Format ====================

export const enum QasmOpcode {
  LOAD_K = 0x01,
  MOV = 0x02,
  LOAD_PARAM = 0x03,
  ADD = 0x10,
  SUB = 0x11,
  MUL = 0x12,
  DIV = 0x13,
  NEG = 0x14,
  FMA = 0x15,
  CLAMP = 0x16,
  SQRT = 0x17,
  REBASE = 0x18,
  LOD_TIER = 0x19,
  HALT = 0xff,
}

export interface QasmInstruction {
  op: QasmOpcode;
  args: number[];
  line: number;
}

export interface QebnCompileResult {
  languageVersion: string;
  binaryVersion: number;
  instructionCount: number;
  constantCount: number;
  bytecode: Uint8Array;
  wasm: Uint8Array;
  checksumHex: string;
  vmResult: number;
  disassembly: string[];
}

export type QasmPresetId = 'origin_rebase_step' | 'lod_budget_select' | 'ballistic_penetration';

export const QASM_PRESETS: Record<
  QasmPresetId,
  { label: string; description: string; defaultParams: number[]; source: string }
> = {
  origin_rebase_step: {
    label: 'World Origin Rebase (1km Cell)',
    description: 'Layer 0.1: Menggeser koordinat dunia presisi ganda ke offset sel 1000m [-500, +500] bebas jitter.',
    defaultParams: [452310.75],
    source: `; QASM1 - Layer 0.1 World Origin Rebasing (Cell 1km)
const cell_size 1000
load_param r0, 0
load_k r1, cell_size
rebase r2, r0, r1
halt r2`,
  },
  lod_budget_select: {
    label: 'Mobile LOD Tier Selector',
    description: 'Layer 1.4/10.3: Memilih tingkat LOD 0..3 dari jarak kamera (m) dan budget GPU mobile (0.5..2.0).',
    defaultParams: [115, 0.8],
    source: `; QASM1 - Layer 1.4 Nanite/Mobile LOD Budget Selector
load_param r0, 0
load_param r1, 1
lod_tier r2, r0, r1
halt r2`,
  },
  ballistic_penetration: {
    label: 'Ballistic Energy & Wall Penetration',
    description: 'Layer 5.5: Menghitung sisa energi kinetik proyektil menembus material penghalang.',
    defaultParams: [1800, 0.32, 420],
    source: `; QASM1 - Layer 5.5 Physics Ballistic Attenuation
const min_energy 0
const max_energy 2500
const retention 0.65
load_param r0, 0
load_param r1, 1
load_param r2, 2
load_k r3, retention
mul r4, r1, r2
neg r4, r4
fma r5, r0, r3, r4
load_k r6, min_energy
load_k r7, max_energy
clamp r8, r5, r6, r7
halt r8`,
  },
};

function fnv1a(bytes: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function parseRegister(token: string, lineNo: number): number {
  const m = /^r(\d+)$/i.exec(token.trim());
  if (!m) throw new Error(`Baris ${lineNo}: register tidak valid "${token}". Gunakan r0..r15.`);
  const idx = Number.parseInt(m[1], 10);
  if (idx < 0 || idx >= NUM_REGISTERS) {
    throw new Error(`Baris ${lineNo}: indeks register r${idx} di luar batas 0..${NUM_REGISTERS - 1}.`);
  }
  return idx;
}

function parseQasmSource(source: string): {
  constants: number[];
  instructions: QasmInstruction[];
} {
  if (typeof source !== 'string') throw new Error('QASM1 source must be a string.');
  if (new TextEncoder().encode(source).byteLength > MAX_QASM_BYTES) {
    throw new Error(`Ukuran QASM1 melebihi ${MAX_QASM_BYTES} byte.`);
  }

  const constMap = new Map<string, number>();
  const constants: number[] = [];
  const instructions: QasmInstruction[] = [];

  const getOrAddConst = (val: number, name?: string): number => {
    if (!Number.isFinite(val)) throw new Error('Konstanta numerik harus finite.');
    if (name && constMap.has(name)) return constMap.get(name)!;
    const existingIdx = !name ? constants.indexOf(val) : -1;
    if (existingIdx >= 0) return existingIdx;
    if (constants.length >= MAX_CONSTANTS) {
      throw new Error(`Jumlah konstanta melebihi batas ${MAX_CONSTANTS}.`);
    }
    const idx = constants.length;
    constants.push(val);
    if (name) constMap.set(name, idx);
    return idx;
  };

  const lines = source.split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNo = idx + 1;
    const clean = lines[idx].split(';')[0].split('//')[0].trim();
    if (!clean) continue;

    const parts = clean
      .replace(/,/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const mnemonic = parts[0].toLowerCase();

    if (mnemonic === 'const') {
      if (parts.length !== 3) throw new Error(`Baris ${lineNo}: sintaks "const <nama> <nilai>".`);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(parts[1])) {
        throw new Error(`Baris ${lineNo}: nama konstanta "${parts[1]}" tidak valid.`);
      }
      if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(parts[2])) {
        throw new Error(`Baris ${lineNo}: nilai konstanta "${parts[2]}" tidak valid.`);
      }
      const val = Number(parts[2]);
      if (!Number.isFinite(val)) throw new Error(`Baris ${lineNo}: nilai konstanta "${parts[2]}" tidak valid.`);
      if (constMap.has(parts[1])) throw new Error(`Baris ${lineNo}: konstanta "${parts[1]}" sudah dideklarasikan.`);
      getOrAddConst(val, parts[1]);
      continue;
    }

    if (mnemonic === 'param') {
      // Optional metadata annotation line, validated cleanly
      if (parts.length !== 3 || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(parts[1])) {
        throw new Error(`Baris ${lineNo}: sintaks "param <nama> <slot>" tidak valid.`);
      }
      if (!/^\d+$/.test(parts[2])) {
        throw new Error(`Baris ${lineNo}: slot param harus integer desimal.`);
      }
      const slot = Number(parts[2]);
      if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PARAMS) {
        throw new Error(`Baris ${lineNo}: slot param harus 0..${MAX_PARAMS - 1}.`);
      }
      continue;
    }

    if (instructions.length >= MAX_INSTRUCTIONS) {
      throw new Error(`Program QASM1 melebihi ${MAX_INSTRUCTIONS} instruksi.`);
    }

    const expectArgs = (count: number) => {
      if (parts.length - 1 !== count) {
        throw new Error(`Baris ${lineNo}: instruksi "${mnemonic}" membutuhkan ${count} argumen.`);
      }
    };

    switch (mnemonic) {
      case 'load_k': {
        expectArgs(2);
        const rd = parseRegister(parts[1], lineNo);
        const raw = parts[2];
        const constIdx = constMap.has(raw)
          ? constMap.get(raw)!
          : (() => {
              if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) {
                throw new Error(`Baris ${lineNo}: konstanta "${raw}" tidak dikenal.`);
              }
              const num = Number(raw);
              if (!Number.isFinite(num)) {
                throw new Error(`Baris ${lineNo}: konstanta "${raw}" tidak dikenal.`);
              }
              return getOrAddConst(num);
            })();
        instructions.push({ op: QasmOpcode.LOAD_K, args: [rd, constIdx], line: lineNo });
        break;
      }
      case 'mov':
        expectArgs(2);
        instructions.push({
          op: QasmOpcode.MOV,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo)],
          line: lineNo,
        });
        break;
      case 'load_param': {
        expectArgs(2);
        const rd = parseRegister(parts[1], lineNo);
        if (!/^\d+$/.test(parts[2])) {
          throw new Error(`Baris ${lineNo}: slot param harus integer desimal.`);
        }
        if (!/^\d+$/.test(parts[2])) {
          throw new Error(`Baris ${lineNo}: indeks param harus integer desimal.`);
        }
        const slot = Number(parts[2]);
        if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PARAMS) {
          throw new Error(`Baris ${lineNo}: indeks param harus integer 0..${MAX_PARAMS - 1}.`);
        }
        instructions.push({ op: QasmOpcode.LOAD_PARAM, args: [rd, slot], line: lineNo });
        break;
      }
      case 'add':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.ADD,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'sub':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.SUB,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'mul':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.MUL,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'div':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.DIV,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'neg':
        expectArgs(2);
        instructions.push({
          op: QasmOpcode.NEG,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo)],
          line: lineNo,
        });
        break;
      case 'fma':
        expectArgs(4);
        instructions.push({
          op: QasmOpcode.FMA,
          args: [
            parseRegister(parts[1], lineNo),
            parseRegister(parts[2], lineNo),
            parseRegister(parts[3], lineNo),
            parseRegister(parts[4], lineNo),
          ],
          line: lineNo,
        });
        break;
      case 'clamp':
        expectArgs(4);
        instructions.push({
          op: QasmOpcode.CLAMP,
          args: [
            parseRegister(parts[1], lineNo),
            parseRegister(parts[2], lineNo),
            parseRegister(parts[3], lineNo),
            parseRegister(parts[4], lineNo),
          ],
          line: lineNo,
        });
        break;
      case 'sqrt':
        expectArgs(2);
        instructions.push({
          op: QasmOpcode.SQRT,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo)],
          line: lineNo,
        });
        break;
      case 'rebase':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.REBASE,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'lod_tier':
        expectArgs(3);
        instructions.push({
          op: QasmOpcode.LOD_TIER,
          args: [parseRegister(parts[1], lineNo), parseRegister(parts[2], lineNo), parseRegister(parts[3], lineNo)],
          line: lineNo,
        });
        break;
      case 'halt':
        expectArgs(1);
        instructions.push({
          op: QasmOpcode.HALT,
          args: [parseRegister(parts[1], lineNo)],
          line: lineNo,
        });
        break;
      default:
        throw new Error(`Baris ${lineNo}: opcode tidak dikenal "${parts[0]}".`);
    }
  }

  if (instructions.length === 0 || instructions[instructions.length - 1].op !== QasmOpcode.HALT) {
    throw new Error('Program QASM1 harus diakhiri dengan "halt <register>".');
  }

  return { constants, instructions };
}

function instructionArity(op: number): number {
  switch (op) {
    case QasmOpcode.HALT:
      return 1;
    case QasmOpcode.LOAD_K:
    case QasmOpcode.MOV:
    case QasmOpcode.LOAD_PARAM:
    case QasmOpcode.NEG:
    case QasmOpcode.SQRT:
      return 2;
    case QasmOpcode.ADD:
    case QasmOpcode.SUB:
    case QasmOpcode.MUL:
    case QasmOpcode.DIV:
    case QasmOpcode.REBASE:
    case QasmOpcode.LOD_TIER:
      return 3;
    case QasmOpcode.FMA:
    case QasmOpcode.CLAMP:
      return 4;
    default:
      throw new Error(`Opcode QEBN tidak dikenal: 0x${op.toString(16)}.`);
  }
}

function validateInstructionStream(
  constants: number[],
  instructions: QasmInstruction[]
): void {
  if (!Array.isArray(constants) || constants.length > MAX_CONSTANTS) {
    throw new Error(`QEBN: jumlah konstanta harus 0..${MAX_CONSTANTS}.`);
  }
  if (!Array.isArray(instructions) || instructions.length === 0 || instructions.length > MAX_INSTRUCTIONS) {
    throw new Error(`QEBN: jumlah instruksi harus 1..${MAX_INSTRUCTIONS}.`);
  }
  for (let i = 0; i < constants.length; i += 1) {
    if (!Number.isFinite(constants[i])) throw new Error(`QEBN: konstanta k[${i}] bukan finite.`);
  }
  let haltCount = 0;
  for (let pc = 0; pc < instructions.length; pc += 1) {
    const inst = instructions[pc];
    if (!inst || !Number.isInteger(inst.op)) throw new Error(`QEBN: instruksi ${pc} tidak valid.`);
    const arity = instructionArity(inst.op);
    if (!Array.isArray(inst.args) || inst.args.length !== arity) {
      throw new Error(`QEBN: aritas operand opcode 0x${inst.op.toString(16)} tidak valid pada instruksi ${pc}.`);
    }
    for (let a = 0; a < arity; a += 1) {
      const operand = inst.args[a];
      if (!Number.isInteger(operand) || operand < 0 || operand > 0xff) {
        throw new Error(`QEBN: operand ${a} instruksi ${pc} bukan byte valid.`);
      }
      if (inst.op === QasmOpcode.LOAD_K && a === 1) {
        if (operand >= constants.length) throw new Error(`QEBN: indeks konstanta di luar batas pada instruksi ${pc}.`);
      } else if (inst.op === QasmOpcode.LOAD_PARAM && a === 1) {
        if (operand >= MAX_PARAMS) throw new Error(`QEBN: indeks parameter di luar batas pada instruksi ${pc}.`);
      } else if (operand >= NUM_REGISTERS) {
        throw new Error(`QEBN: register di luar batas pada instruksi ${pc}.`);
      }
    }
    if (inst.op === QasmOpcode.HALT) {
      haltCount += 1;
      if (pc !== instructions.length - 1) throw new Error('QEBN: HALT harus menjadi instruksi terakhir.');
    }
  }
  if (haltCount !== 1) throw new Error('QEBN: program harus memiliki tepat satu HALT terminal.');
}

function encodeQebnBinary(constants: number[], instructions: QasmInstruction[]): Uint8Array {
  validateInstructionStream(constants, instructions);
  const instBytesLen = instructions.reduce((sum, item) => sum + 1 + item.args.length, 0);
  const payloadLen = 2 + constants.length * 8 + 2 + instBytesLen;
  const payload = new Uint8Array(payloadLen);
  const view = new DataView(payload.buffer);

  let offset = 0;
  view.setUint16(offset, constants.length, true);
  offset += 2;
  for (const c of constants) {
    view.setFloat64(offset, c, true);
    offset += 8;
  }
  view.setUint16(offset, instructions.length, true);
  offset += 2;
  for (const inst of instructions) {
    payload[offset++] = inst.op;
    for (const arg of inst.args) {
      payload[offset++] = arg & 0xff;
    }
  }

  const out = new Uint8Array(16 + payload.length);
  out.set(QEBN_MAGIC, 0);
  const header = new DataView(out.buffer);
  header.setUint16(4, QEBN_BINARY_VERSION, true);
  header.setUint16(6, 0, true);
  header.setUint32(8, payload.length, true);
  header.setUint32(12, fnv1a(payload), true);
  out.set(payload, 16);
  return out;
}

function decodeQebnBinary(bytes: Uint8Array): {
  constants: number[];
  instructions: QasmInstruction[];
  checksumHex: string;
} {
  if (bytes.length < 20 || QEBN_MAGIC.some((m, i) => bytes[i] !== m)) {
    throw new Error('Header biner QEBN tidak valid.');
  }
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint16(4, true) !== QEBN_BINARY_VERSION) {
    throw new Error('Versi QEBN tidak didukung.');
  }
  if (header.getUint16(6, true) !== 0) {
    throw new Error('Flag QEBN tidak didukung.');
  }
  const payloadLen = header.getUint32(8, true);
  if (payloadLen !== bytes.length - 16 || payloadLen > 32_768) {
    throw new Error('Ukuran payload QEBN tidak valid.');
  }
  const expectedChecksum = header.getUint32(12, true);
  const payload = bytes.subarray(16);
  const actualChecksum = fnv1a(payload);
  if (expectedChecksum !== actualChecksum) {
    throw new Error('Checksum biner QEBN tidak cocok (korup/terubah).');
  }

  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  let offset = 0;
  const constCount = view.getUint16(offset, true);
  offset += 2;
  if (constCount > MAX_CONSTANTS || offset + constCount * 8 + 2 > payload.length) {
    throw new Error('Tabel konstanta QEBN rusak.');
  }
  const constants: number[] = [];
  for (let i = 0; i < constCount; i += 1) {
    const val = view.getFloat64(offset, true);
    if (!Number.isFinite(val)) throw new Error('Konstanta QEBN bukan angka finite.');
    constants.push(val);
    offset += 8;
  }

  const instCount = view.getUint16(offset, true);
  offset += 2;
  if (instCount === 0 || instCount > MAX_INSTRUCTIONS) {
    throw new Error('Jumlah instruksi QEBN di luar batas.');
  }

  const instructions: QasmInstruction[] = [];
  for (let i = 0; i < instCount; i += 1) {
    if (offset >= payload.length) throw new Error('Stream instruksi QEBN terpotong.');
    const op = payload[offset++] as QasmOpcode;
    const arity = instructionArity(op);
    if (offset + arity > payload.length) throw new Error('Operand instruksi QEBN terpotong.');
    const args: number[] = [];
    for (let a = 0; a < arity; a += 1) {
      args.push(payload[offset++]);
    }
    instructions.push({ op, args, line: i + 1 });
  }
  if (offset !== payload.length) {
    throw new Error('Data trailing tidak diharapkan pada biner QEBN.');
  }
  validateInstructionStream(constants, instructions);
  return {
    constants,
    instructions,
    checksumHex: actualChecksum.toString(16).padStart(8, '0'),
  };
}

function executeInstructionStream(
  constants: number[],
  instructions: QasmInstruction[],
  params: number[]
): number {
  validateInstructionStream(constants, instructions);
  if (!Array.isArray(params) || params.length > MAX_PARAMS) {
    throw new Error(`QEBN VM: parameter count must be 0..${MAX_PARAMS}.`);
  }
  for (let i = 0; i < params.length; i += 1) {
    if (!Number.isFinite(params[i])) throw new Error(`QEBN VM: parameter ${i} must be finite.`);
  }
  const regs = new Float64Array(NUM_REGISTERS);
  const regCheck = (idx: number) => {
    if (idx < 0 || idx >= NUM_REGISTERS) throw new Error(`Register index r${idx} invalid.`);
    return idx;
  };
  const finiteCheck = (val: number, opName: string) => {
    if (!Number.isFinite(val)) throw new Error(`Hasil non-finite pada operasi ${opName}.`);
    return val;
  };

  for (const inst of instructions) {
    const a = inst.args;
    switch (inst.op) {
      case QasmOpcode.LOAD_K: {
        const rd = regCheck(a[0]);
        if (a[1] >= constants.length) throw new Error('Indeks konstanta di luar batas.');
        regs[rd] = constants[a[1]];
        break;
      }
      case QasmOpcode.MOV:
        regs[regCheck(a[0])] = regs[regCheck(a[1])];
        break;
      case QasmOpcode.LOAD_PARAM: {
        const rd = regCheck(a[0]);
        const pVal = a[1] < params.length ? params[a[1]] : 0;
        regs[rd] = finiteCheck(pVal, 'LOAD_PARAM');
        break;
      }
      case QasmOpcode.ADD:
        regs[regCheck(a[0])] = finiteCheck(regs[regCheck(a[1])] + regs[regCheck(a[2])], 'ADD');
        break;
      case QasmOpcode.SUB:
        regs[regCheck(a[0])] = finiteCheck(regs[regCheck(a[1])] - regs[regCheck(a[2])], 'SUB');
        break;
      case QasmOpcode.MUL:
        regs[regCheck(a[0])] = finiteCheck(regs[regCheck(a[1])] * regs[regCheck(a[2])], 'MUL');
        break;
      case QasmOpcode.DIV: {
        const denom = regs[regCheck(a[2])];
        if (denom === 0) throw new Error('Pembagian dengan nol pada QEBN VM.');
        regs[regCheck(a[0])] = finiteCheck(regs[regCheck(a[1])] / denom, 'DIV');
        break;
      }
      case QasmOpcode.NEG:
        regs[regCheck(a[0])] = -regs[regCheck(a[1])];
        break;
      case QasmOpcode.FMA:
        regs[regCheck(a[0])] = finiteCheck(
          regs[regCheck(a[1])] * regs[regCheck(a[2])] + regs[regCheck(a[3])],
          'FMA'
        );
        break;
      case QasmOpcode.CLAMP: {
        const v = regs[regCheck(a[1])];
        const lo = regs[regCheck(a[2])];
        const hi = regs[regCheck(a[3])];
        regs[regCheck(a[0])] = Math.min(Math.max(v, lo), hi);
        break;
      }
      case QasmOpcode.SQRT: {
        const v = regs[regCheck(a[1])];
        if (v < 0) throw new Error('Akar kuadrat nilai negatif pada QEBN VM.');
        regs[regCheck(a[0])] = Math.sqrt(v);
        break;
      }
      case QasmOpcode.REBASE: {
        const worldCoord = regs[regCheck(a[1])];
        const cellSize = regs[regCheck(a[2])];
        if (cellSize <= 0) throw new Error('Ukuran cell REBASE harus > 0.');
        const quotient = worldCoord / cellSize;
        if (!Number.isFinite(quotient)) throw new Error('Quotient REBASE bukan finite.');
        const cellIdx = roundTiesToEven(quotient);
        regs[regCheck(a[0])] = finiteCheck(worldCoord - cellIdx * cellSize, 'REBASE');
        break;
      }
      case QasmOpcode.LOD_TIER: {
        const dist = regs[regCheck(a[1])];
        const budgetScale = Math.max(0.25, regs[regCheck(a[2])]);
        const effectiveDist = dist / budgetScale;
        const tier = effectiveDist < 35 ? 0 : effectiveDist < 90 ? 1 : effectiveDist < 220 ? 2 : 3;
        regs[regCheck(a[0])] = tier;
        break;
      }
      case QasmOpcode.HALT:
        return regs[regCheck(a[0])];
    }
  }
  throw new Error('Stream instruksi QEBN berakhir tanpa HALT.');
}

// ==================== Native WebAssembly MVP Codegen ====================

function u32Leb(value: number): number[] {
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

function wasmSection(id: number, payload: number[]): number[] {
  return [id, ...u32Leb(payload.length), ...payload];
}

function wasmString(text: string): number[] {
  const bytes = new TextEncoder().encode(text);
  return [...u32Leb(bytes.length), ...bytes];
}

function f64ConstBytes(val: number): number[] {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, val, true);
  return [0x44, ...new Uint8Array(buf)];
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer as ArrayBuffer;
}

function localGet(idx: number): number[] {
  return [0x20, ...u32Leb(idx)];
}

function localSet(idx: number): number[] {
  return [0x21, ...u32Leb(idx)];
}

function encodeQebnWasm(
  constants: number[],
  instructions: QasmInstruction[],
  params: number[]
): Uint8Array {
  validateInstructionStream(constants, instructions);
  if (!Array.isArray(params) || params.length > MAX_PARAMS || params.some(value => !Number.isFinite(value))) {
    throw new Error(`QEBN WASM: parameters must be finite and limited to ${MAX_PARAMS}.`);
  }
  // Exported function exec() -> f64 using 16 f64 local registers + 1 scratch f64 local (idx 16)
  const bodyOps: number[] = [];

  for (const inst of instructions) {
    const a = inst.args;
    switch (inst.op) {
      case QasmOpcode.LOAD_K:
        bodyOps.push(...f64ConstBytes(constants[a[1]] ?? 0), ...localSet(a[0]));
        break;
      case QasmOpcode.MOV:
        bodyOps.push(...localGet(a[1]), ...localSet(a[0]));
        break;
      case QasmOpcode.LOAD_PARAM:
        bodyOps.push(...f64ConstBytes(params[a[1]] ?? 0), ...localSet(a[0]));
        break;
      case QasmOpcode.ADD:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa0, ...localSet(a[0]));
        break;
      case QasmOpcode.SUB:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa1, ...localSet(a[0]));
        break;
      case QasmOpcode.MUL:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa2, ...localSet(a[0]));
        break;
      case QasmOpcode.DIV:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa3, ...localSet(a[0]));
        break;
      case QasmOpcode.NEG:
        bodyOps.push(...localGet(a[1]), 0x9a, ...localSet(a[0]));
        break;
      case QasmOpcode.FMA:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa2, ...localGet(a[3]), 0xa0, ...localSet(a[0]));
        break;
      case QasmOpcode.CLAMP:
        bodyOps.push(...localGet(a[1]), ...localGet(a[2]), 0xa5, ...localGet(a[3]), 0xa4, ...localSet(a[0]));
        break;
      case QasmOpcode.SQRT:
        bodyOps.push(...localGet(a[1]), 0x9f, ...localSet(a[0]));
        break;
      case QasmOpcode.REBASE:
        // world - nearest(world / cell) * cell
        bodyOps.push(
          ...localGet(a[1]),
          ...localGet(a[1]),
          ...localGet(a[2]),
          0xa3, // f64.div
          0x9e, // f64.nearest (ties-to-even, matching the VM)
          ...localGet(a[2]),
          0xa2, // f64.mul
          0xa1, // f64.sub
          ...localSet(a[0])
        );
        break;
      case QasmOpcode.LOD_TIER:
        // effectiveDist = rDist / max(0.25, rBudget) -> tier in {0,1,2,3}
        bodyOps.push(
          ...localGet(a[1]),
          ...localGet(a[2]),
          ...f64ConstBytes(0.25),
          0xa5, // f64.max
          0xa3, // f64.div -> effective distance
          ...localSet(16),
          // Build tiers from the highest threshold downward. select chooses its first
          // value when the condition is true: <220 ? 2 : 3, then <90 ? 1 : tier,
          // then <35 ? 0 : tier. This mirrors the VM's ternary expression exactly.
          ...f64ConstBytes(2),
          ...f64ConstBytes(3),
          ...localGet(16),
          ...f64ConstBytes(220),
          0x63, // f64.lt
          0x1b, // select: <220 ? 2 : 3
          ...localSet(17),
          ...f64ConstBytes(1),
          ...localGet(17),
          ...localGet(16),
          ...f64ConstBytes(90),
          0x63,
          0x1b, // select: <90 ? 1 : tier
          ...localSet(17),
          ...f64ConstBytes(0),
          ...localGet(17),
          ...localGet(16),
          ...f64ConstBytes(35),
          0x63,
          0x1b, // select: <35 ? 0 : tier
          ...localSet(a[0])
        );
        break;
      case QasmOpcode.HALT:
        bodyOps.push(...localGet(a[0]), 0x0f);
        break;
    }
  }

  // Fallback return if needed
  bodyOps.push(...f64ConstBytes(0), 0x0b);

  const typeSec = wasmSection(1, [1, 0x60, 0, 1, 0x7c]); // () -> f64
  const funcSec = wasmSection(3, [1, 0]);
  const exportSec = wasmSection(7, [1, ...wasmString('exec'), 0, 0]);
  const localsDecl = [1, 18, 0x7c]; // 18 f64 locals (r0..r15 + scratch r16..r17)
  const funcBody = [...localsDecl, ...bodyOps];
  const codeSec = wasmSection(10, [1, ...u32Leb(funcBody.length), ...funcBody]);

  return new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, ...typeSec, ...funcSec, ...exportSec, ...codeSec]);
}

export function disassembleQebn(bytes: Uint8Array): string[] {
  const { constants, instructions } = decodeQebnBinary(bytes);
  const out: string[] = [];
  constants.forEach((c, idx) => {
    out.push(`; k[${idx}] = ${c}`);
  });
  for (const inst of instructions) {
    const a = inst.args;
    switch (inst.op) {
      case QasmOpcode.LOAD_K:
        out.push(`LOAD_K     r${a[0]}, k[${a[1]}] (${constants[a[1]]})`);
        break;
      case QasmOpcode.MOV:
        out.push(`MOV        r${a[0]}, r${a[1]}`);
        break;
      case QasmOpcode.LOAD_PARAM:
        out.push(`LOAD_PARAM r${a[0]}, param[${a[1]}]`);
        break;
      case QasmOpcode.ADD:
        out.push(`ADD        r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.SUB:
        out.push(`SUB        r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.MUL:
        out.push(`MUL        r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.DIV:
        out.push(`DIV        r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.NEG:
        out.push(`NEG        r${a[0]}, r${a[1]}`);
        break;
      case QasmOpcode.FMA:
        out.push(`FMA        r${a[0]}, r${a[1]}, r${a[2]}, r${a[3]}`);
        break;
      case QasmOpcode.CLAMP:
        out.push(`CLAMP      r${a[0]}, r${a[1]}, r${a[2]}, r${a[3]}`);
        break;
      case QasmOpcode.SQRT:
        out.push(`SQRT       r${a[0]}, r${a[1]}`);
        break;
      case QasmOpcode.REBASE:
        out.push(`REBASE     r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.LOD_TIER:
        out.push(`LOD_TIER   r${a[0]}, r${a[1]}, r${a[2]}`);
        break;
      case QasmOpcode.HALT:
        out.push(`HALT       r${a[0]}`);
        break;
    }
  }
  return out;
}

export function runQebnVm(bytes: Uint8Array, params: number[] = []): number {
  if (!(bytes instanceof Uint8Array)) throw new Error('QEBN VM expects Uint8Array bytecode.');
  const decoded = decodeQebnBinary(bytes);
  return executeInstructionStream(decoded.constants, decoded.instructions, params);
}

export function compileQasm(source: string, params: number[] = []): QebnCompileResult {
  const { constants, instructions } = parseQasmSource(source);
  const bytecode = encodeQebnBinary(constants, instructions);
  const { checksumHex } = decodeQebnBinary(bytecode);
  const vmResult = executeInstructionStream(constants, instructions, params);
  const wasm = encodeQebnWasm(constants, instructions, params);
  if (typeof WebAssembly !== 'undefined' && !WebAssembly.validate(copyToArrayBuffer(wasm))) {
    throw new Error('QEBN WASM emitter produced an invalid WebAssembly module.');
  }
  const disassembly = disassembleQebn(bytecode);

  return {
    languageVersion: QASM_LANGUAGE_VERSION,
    binaryVersion: QEBN_BINARY_VERSION,
    instructionCount: instructions.length,
    constantCount: constants.length,
    bytecode,
    wasm,
    checksumHex,
    vmResult,
    disassembly,
  };
}

export async function compileAndVerifyQasmWasm(
  source: string,
  params: number[] = []
): Promise<
  QebnCompileResult & {
    wasmSupported: boolean;
    wasmResult: number | null;
    parityOk: boolean;
  }
> {
  const compiled = compileQasm(source, params);
  let wasmSupported = false;
  let wasmResult: number | null = null;

  if (
    typeof WebAssembly !== 'undefined' &&
    typeof WebAssembly.instantiate === 'function'
  ) {
    wasmSupported = true;
    const wasmBuffer = copyToArrayBuffer(compiled.wasm);
    if (!WebAssembly.validate(wasmBuffer)) {
      throw new Error('QEBN WASM emitter produced an invalid WebAssembly module.');
    }
    const instantiated: WebAssembly.WebAssemblyInstantiatedSource =
      await WebAssembly.instantiate(wasmBuffer, {});
    const execFn = (instantiated.instance.exports as { exec?: () => number }).exec;
    if (typeof execFn === 'function') {
      const result = execFn();
      wasmResult = Number.isFinite(result) ? result : null;
    }
  }

  const parityOk =
    !wasmSupported ||
    (wasmResult !== null && Number.isFinite(compiled.vmResult) && Math.abs(wasmResult - compiled.vmResult) < 1e-9);

  return {
    ...compiled,
    wasmSupported,
    wasmResult,
    parityOk,
  };
}

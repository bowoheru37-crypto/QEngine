/**
 * Mungil Language & Compact Portable Toolchain (v0.4.0)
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

export const MUNGIL_LANGUAGE_VERSION = '0.4.0';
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

export interface MungilUniversalTargetSupport {
  id: string;
  layer: 'browser-edge' | 'native-os' | 'kernel-abi' | 'embedded-mcu' | 'sandbox';
  platforms: string;
  architectures: string;
  compatible: boolean;
  artifactFormat: string;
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
  minifiedSourceBytes: number;
  capabilities: string[];
  capabilityProfile: 'pure-math' | 'deterministic-sim' | 'host-bounded';
  fuelUsed: number;
  optimized: boolean;
  targetMatrix: MungilTargetSupport[];
  universalTargets: MungilUniversalTargetSupport[];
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
  capabilityProfile: 'pure-math' | 'deterministic-sim' | 'host-bounded';
  paramCount: number;
  functionCount: number;
  minifiedSourceBytes: number;
  mgb2Bytes: number;
  mgb1BaselineBytes: number;
  sizeSavingsPct: number;
  wasmBytes: number;
  c99Bytes: number;
  fuelUsed: number;
  targetMatrix: MungilTargetSupport[];
  universalTargets: MungilUniversalTargetSupport[];
  result: number;
}

export interface MungilDiagnostic {
  code: string;
  message: string;
  offset?: number;
}

export interface MungilWebAvOptions {
  title?: string;
  params?: number[];
  processorName?: string;
  sampleRateHint?: number;
  includeFuelCheck?: boolean;
  webglMode?: '2d' | '3d' | 'canvas';
  spatialMode?: 'surround-360' | 'front-stage' | 'dome-ambient';
  videoFps?: number;
}

export interface MungilWebGlShaderOutput {
  mode: '2d' | '3d';
  vertex: string;
  fragment: string;
  usedIntrinsics: string[];
  uniforms: string[];
}

export interface MungilWebAudiovisualBundle {
  title: string;
  files: {
    'index.html': string;
    'styles.css': string;
    'logic.js': string;
    'audio-worklet.js': string;
    'audio-spatial-3d.js': string;
    'media-webp-webm.js': string;
    'visual.svg': string;
    'shader-2d.glsl': string;
    'shader-3d.glsl': string;
    'webgl-runtime.js': string;
    'video-recorder.js': string;
    'video-timeline.vtt': string;
    'media-manifest.json': string;
    'manifest.webmanifest': string;
    'source.min.mgl': string;
  };
  /** Self-contained sandboxed srcDoc preview HTML with 3D HRTF surround audio, Canvas 2D, WebGL 2D/3D, SVG, WebP & muxed WebM recorder inlined. */
  previewHtml: string;
  meta: {
    languageVersion: string;
    paramCount: number;
    params: string[];
    capabilities: string[];
    totalBytes: number;
    jsBytes: number;
    workletBytes: number;
    spatialAudio3dBytes: number;
    mediaHelperBytes: number;
    cssBytes: number;
    svgBytes: number;
    shader2dBytes: number;
    shader3dBytes: number;
    webglRuntimeBytes: number;
    mgb2Bytes: number;
    wasmBytes: number;
    minifiedBytes: number;
  };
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

export const MUNGIL_V4_UNIVERSAL_PRESET = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — Zero-Alloc Match, Pipe & Cross-OS Kernel
cap sim.q16;
cap io.deterministic;

const GRAVITY = 9.75;

fn impulse(vel: f64, tier: f64) -> f64 {
  let bonus = match tier {
    0 => 1.0,
    1 | 2 => 1.5,
    _ => 2.25,
  };
  return (vel + GRAVITY * 0.25) * bonus;
}

fn main(tier: f64, steps: f64) -> f64 {
  let mut vel = 12;
  for i in 0..=4 {
    if i >= steps { break; }
    if i == 1 { continue; }
    vel = vel |> impulse(tier) |> clamp(-180, 180);
  }
  assert(vel >= 0);
  return vel |> q16;
}`;

export const MUNGIL_V4_AV_PRESET = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — Web AudioVisual DSP & Harmonic Visual Kernel
cap audio.dsp;
cap visual.canvas;

const TWO_PI = 6.283185307179586;

fn harmonic_osc(phase: f64, tone: f64) -> f64 {
  let w = wrap_angle(phase);
  let base = sin(w);
  let over = sin(wrap_angle(w * 2.0 + tone * 0.85)) * 0.32;
  let shimmer = cos(wrap_angle(w * 3.0 - tone * 0.45)) * 0.16;
  return base * 0.68 + over + shimmer;
}

fn main(phase: f64, mod: f64) -> f64 {
  let amt = clamp(mod, 0.0, 2.0);
  let raw = harmonic_osc(phase, amt);
  let env = smoothstep(0.0, 0.45, fract(phase / TWO_PI + 1.0));
  let shaped = lerp(raw, sin(wrap_angle(raw * 1.45)), amt * 0.35);
  return clamp(shaped * (0.72 + env * 0.28), -1.0, 1.0) |> q16;
}`;

export const MUNGIL_V4_WEBGL_3D_PRESET = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — Unified WebGL 2D/3D, Audio, Image & Video Kernel
cap audio.dsp;
cap visual.webgl2d;
cap visual.webgl3d;
cap video.timeline;

const TWO_PI = 6.283185307179586;

fn orbit_pulse(theta: f64, warp: f64) -> f64 {
  let a = wrap_angle(theta);
  let r = hypot(cos(a) * 0.72, sin(a * 2.0 + warp) * 0.54);
  let rim = smoothstep(0.15, 0.95, r);
  return sin(wrap_angle(a * 3.0 + warp * 1.25)) * 0.45 + rim * 0.35;
}

fn main(phase: f64, mod: f64) -> f64 {
  let m = clamp(mod, 0.0, 2.0);
  let p = orbit_pulse(phase, m);
  let wave = sin(wrap_angle(phase)) * 0.55 + cos(wrap_angle(phase * 2.0 - m)) * 0.28;
  let cycle = fract(phase / TWO_PI + 1.0);
  let lift = lerp(wave, p, 0.42 + smoothstep(0.0, 1.0, cycle) * 0.18);
  return clamp(lift, -1.0, 1.0) |> q16;
}`;

export const MUNGIL_V4_SURROUND_3D_PRESET = `// Mungil v${MUNGIL_LANGUAGE_VERSION} — 3D HRTF Surround Ambient, WebGL 3D, WebP & Muxed WebM Kernel
cap audio.dsp;
cap audio.spatial3d;
cap visual.webgl3d;
cap media.webp;
cap media.webm;

const TWO_PI = 6.283185307179586;

fn binaural_bed(phase: f64, depth: f64) -> f64 {
  let w = wrap_angle(phase);
  let sub = sin(w) * 0.52;
  let fifth = sin(wrap_angle(w * 1.5 + depth * 0.4)) * 0.24;
  let shimmer = cos(wrap_angle(w * 3.0 - depth * 0.9)) * 0.14;
  let breathe = 0.65 + 0.35 * sin(wrap_angle(w * 0.25 + depth));
  return (sub + fifth + shimmer) * breathe;
}

fn main(phase: f64, mod: f64) -> f64 {
  let d = clamp(mod, 0.0, 2.0);
  let bed = binaural_bed(phase, d);
  let air = sin(wrap_angle(phase * 2.0 + d * 0.65)) * 0.18;
  let env = smoothstep(0.0, 1.0, fract(phase / TWO_PI + 1.0));
  return clamp(lerp(bed, bed + air, 0.35 + env * 0.25), -1.0, 1.0) |> q16;
}`;

// ==================== Lexer ====================

type TokenKind = 'number' | 'identifier' | 'symbol' | 'eof';
type Token = { kind: TokenKind; value: string; offset: number };

const MULTI_SYMBOLS = ['..=', '..', '|>', '=>', '->', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/='];
const SINGLE_SYMBOLS = new Set('+-*/%=<>!(){};:,.|'.split(''));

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
    const three = source.slice(i, i + 3);
    if (three === '..=') {
      tokens.push({ kind: 'symbol', value: three, offset: i });
      i += 3;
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

/** Deterministic token-preserving Mungil source minifier (strips comments & excess whitespace). */
export function minifyMungilSource(source: string): string {
  const tokens = tokenize(source);
  const parts: string[] = [];
  let prevKind: TokenKind | null = null;
  let prevVal = '';
  for (const tok of tokens) {
    if (tok.kind === 'eof') break;
    const isWordPrev = prevKind === 'identifier' || prevKind === 'number';
    const isWordCurr = tok.kind === 'identifier' || tok.kind === 'number';
    const needsSpace =
      (isWordPrev && isWordCurr) ||
      (prevVal === '-' && tok.value === '-') ||
      (prevVal === '/' && tok.value === '*') ||
      (prevVal === '.' && tok.value === '.') ||
      (prevVal === '..' && tok.value === '=');
    if (needsSpace) parts.push(' ');
    parts.push(tok.value);
    prevKind = tok.kind;
    prevVal = tok.value;
  }
  return parts.join('');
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
  | 'integ_step'
  | 'sq'
  | 'sign'
  | 'fract'
  | 'step'
  | 'fma';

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
  sq: 1,
  sign: 1,
  fract: 1,
  step: 2,
  fma: 3,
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

interface MatchArm {
  patterns: Expr[];
  body: Expr;
}

type Expr =
  | { kind: 'number'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '-' | '!'; value: Expr }
  | { kind: 'binary'; op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'if_expr'; cond: Expr; thenBranch: Expr; elseBranch: Expr }
  | { kind: 'match_expr'; scrutinee: Expr; arms: MatchArm[]; fallback: Expr }
  | { kind: 'call'; callee: string; args: Expr[] };

type Stmt =
  | { kind: 'let'; name: string; mutable: boolean; init: Expr }
  | { kind: 'assign'; name: string; value: Expr }
  | { kind: 'if'; cond: Expr; thenBody: Stmt[]; elseBody: Stmt[] }
  | { kind: 'while'; cond: Expr; body: Stmt[] }
  | { kind: 'for_range'; iterVar: string; start: Expr; end: Expr; inclusive?: boolean; body: Stmt[] }
  | { kind: 'break' }
  | { kind: 'continue' }
  | { kind: 'assert'; cond: Expr }
  | { kind: 'return'; value: Expr }
  | { kind: 'expr_stmt'; value: Expr };

interface ConstDecl {
  name: string;
  value: number;
}

interface FunctionDecl {
  name: string;
  params: string[];
  body: Stmt[];
}

interface ParsedProgram {
  capabilities: string[];
  constants: ConstDecl[];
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
    case 'sq':
      out = args[0] * args[0];
      break;
    case 'sign':
      out = args[0] > 0 ? 1 : args[0] < 0 ? -1 : 0;
      break;
    case 'fract':
      out = args[0] - Math.floor(args[0]);
      break;
    case 'step':
      out = args[1] < args[0] ? 0 : 1;
      break;
    case 'fma':
      out = args[0] * args[1] + args[2];
      break;
  }
  if (!Number.isFinite(out)) throw new Error(`Hasil intrinsik ${name} bukan angka finite.`);
  return out;
}

function evalConstExpr(expr: Expr, env: ReadonlyMap<string, number>): number {
  switch (expr.kind) {
    case 'number':
      return expr.value;
    case 'var': {
      const val = env.get(expr.name);
      if (val === undefined) throw new Error(`Konstanta compile-time "${expr.name}" tidak dikenal.`);
      return val;
    }
    case 'unary': {
      const v = evalConstExpr(expr.value, env);
      return expr.op === '-' ? -v : v === 0 ? 1 : 0;
    }
    case 'binary': {
      if (expr.op === '&&') {
        const l = evalConstExpr(expr.left, env);
        return l === 0 ? 0 : evalConstExpr(expr.right, env) !== 0 ? 1 : 0;
      }
      if (expr.op === '||') {
        const l = evalConstExpr(expr.left, env);
        return l !== 0 ? 1 : evalConstExpr(expr.right, env) !== 0 ? 1 : 0;
      }
      return evalBinaryConstant(expr.op, evalConstExpr(expr.left, env), evalConstExpr(expr.right, env));
    }
    case 'if_expr':
      return evalConstExpr(expr.cond, env) !== 0
        ? evalConstExpr(expr.thenBranch, env)
        : evalConstExpr(expr.elseBranch, env);
    case 'match_expr': {
      const target = evalConstExpr(expr.scrutinee, env);
      for (const arm of expr.arms) {
        if (arm.patterns.some((pat) => evalConstExpr(pat, env) === target)) {
          return evalConstExpr(arm.body, env);
        }
      }
      return evalConstExpr(expr.fallback, env);
    }
    case 'call':
      if (!isIntrinsic(expr.callee)) {
        throw new Error(`Deklarasi const hanya mendukung intrinsik/ekspresi murni, bukan fungsi "${expr.callee}".`);
      }
      if (expr.args.length !== INTRINSIC_ARITY[expr.callee]) {
        throw new Error(`Intrinsik "${expr.callee}" membutuhkan ${INTRINSIC_ARITY[expr.callee]} argumen.`);
      }
      return evalIntrinsic(
        expr.callee,
        expr.args.map((a) => evalConstExpr(a, env))
      );
  }
}

class Parser {
  private index = 0;
  private nodes = 0;
  private nesting = 0;
  private constants = new Map<string, number>();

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
    return this.pipeline();
  }

  private pipeline(): Expr {
    let node = this.logicalOr();
    while (this.peek().value === '|>') {
      this.take('|>');
      const calleeTok = this.take();
      if (calleeTok.kind !== 'identifier') {
        throw new Error(`Nama fungsi setelah "|>" tidak valid pada posisi ${calleeTok.offset}.`);
      }
      const args: Expr[] = [node];
      if (this.peek().value === '(') {
        this.nested(() => {
          this.take('(');
          if (this.peek().value !== ')') {
            args.push(this.expression());
            while (this.peek().value === ',') {
              this.take(',');
              args.push(this.expression());
            }
          }
          this.take(')');
        });
      }
      node = this.create({ kind: 'call', callee: calleeTok.value, args });
    }
    return node;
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

  private parseMatchExpr(): Expr {
    this.take('match');
    const scrutinee = this.expression();
    this.take('{');
    const arms: MatchArm[] = [];
    let fallback: Expr | null = null;
    while (this.peek().value !== '}' && this.peek().kind !== 'eof') {
      if (this.peek().kind === 'identifier' && this.peek().value === '_') {
        this.take('_');
        this.take('=>');
        fallback = this.peek().value === '{' ? this.parseExprBlock() : this.expression();
        if (this.peek().value === ',') this.take(',');
        break;
      }
      const patterns: Expr[] = [this.expression()];
      while (this.peek().value === '|') {
        this.take('|');
        patterns.push(this.expression());
      }
      this.take('=>');
      const body = this.peek().value === '{' ? this.parseExprBlock() : this.expression();
      arms.push({ patterns, body });
      if (this.peek().value === ',') this.take(',');
      else if (this.peek().value !== '}') {
        throw new Error(`Diharapkan "," atau "}" pada arm match di posisi ${this.peek().offset}.`);
      }
    }
    this.take('}');
    return this.create({
      kind: 'match_expr',
      scrutinee,
      arms,
      fallback: fallback ?? this.create({ kind: 'number', value: 0 }),
    });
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
    if (token.kind === 'identifier' && token.value === 'match') {
      return this.nested(() => this.parseMatchExpr());
    }
    if (token.kind === 'number') {
      this.take();
      return this.create({ kind: 'number', value: Number(token.value) });
    }
    if (token.kind === 'identifier' && (token.value === 'true' || token.value === 'false')) {
      this.take();
      return this.create({ kind: 'number', value: token.value === 'true' ? 1 : 0 });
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
      if (this.constants.has(name)) {
        return this.create({ kind: 'number', value: this.constants.get(name)! });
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
    if (tok.kind === 'identifier' && (tok.value === 'let' || tok.value === 'const')) {
      const kw = this.take().value;
      let mutable = false;
      if (kw === 'let' && this.peek().kind === 'identifier' && this.peek().value === 'mut') {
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
        let inclusive = false;
        if (this.peek().value === '..=') {
          this.take('..=');
          inclusive = true;
        } else {
          this.take('..');
        }
        const end = this.expression();
        const body = this.parseBlock();
        return { kind: 'for_range', iterVar: iter.value, start, end, inclusive, body };
      });
    }
    if (tok.kind === 'identifier' && tok.value === 'break') {
      this.take('break');
      this.take(';');
      return { kind: 'break' };
    }
    if (tok.kind === 'identifier' && tok.value === 'continue') {
      this.take('continue');
      this.take(';');
      return { kind: 'continue' };
    }
    if (tok.kind === 'identifier' && tok.value === 'assert' && this.peek(1).value === '(') {
      this.take('assert');
      this.take('(');
      const cond = this.expression();
      this.take(')');
      this.take(';');
      return { kind: 'assert', cond };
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
    const constList: ConstDecl[] = [];

    while (this.peek().kind === 'identifier' && (this.peek().value === 'cap' || this.peek().value === 'const')) {
      if (this.peek().value === 'cap') {
        this.take('cap');
        let capName = this.take().value;
        while (this.peek().value === '.') {
          this.take('.');
          capName += `.${this.take().value}`;
        }
        this.take(';');
        if (!capabilities.includes(capName)) capabilities.push(capName);
      } else {
        this.take('const');
        const ident = this.take();
        if (ident.kind !== 'identifier') {
          throw new Error(`Nama konstanta tidak valid pada posisi ${ident.offset}.`);
        }
        if (this.peek().value === ':') {
          this.take(':');
          this.take('f64');
        }
        this.take('=');
        const expr = this.expression();
        this.take(';');
        const val = evalConstExpr(expr, this.constants);
        this.constants.set(ident.value, val);
        constList.push({ name: ident.value, value: val });
      }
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

      const singleMain = functions.length === 1 && mainFn.params.length === 0 && capabilities.length === 0 && constList.length === 0;
      const isSingleReturnV1 =
        singleMain &&
        mainFn.body.length === 1 &&
        mainFn.body[0].kind === 'return' &&
        isPureLegacyExprV1(mainFn.body[0].value);

      return {
        capabilities,
        constants: constList,
        functions,
        entryFnName: 'main',
        isLegacySingleExprV1: isSingleReturnV1,
      };
    }

    // Legacy compact form or statement list
    if (this.peek().value === 'return' || (this.peek().kind !== 'identifier' || !['let', 'if', 'while', 'for', 'assert', 'break', 'continue'].includes(this.peek().value))) {
      const startIndex = this.index;
      const hasReturn = this.peek().value === 'return';
      if (hasReturn) this.take('return');
      const expr = this.expression();
      if (this.peek().value === ';') this.take(';');
      if (this.peek().kind === 'eof') {
        const isV1 = capabilities.length === 0 && constList.length === 0 && isPureLegacyExprV1(expr);
        return {
          capabilities,
          constants: constList,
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
      constants: constList,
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
      case 'match_expr':
        checkExpr(expr.scrutinee, scopes);
        for (const arm of expr.arms) {
          for (const pat of arm.patterns) checkExpr(pat, scopes);
          checkExpr(arm.body, scopes);
        }
        checkExpr(expr.fallback, scopes);
        return;
      case 'call': {
        const target = fnMap.get(expr.callee);
        if (target) {
          if (expr.args.length !== target.params.length) {
            throw new Error(`Fungsi "${expr.callee}" membutuhkan ${target.params.length} argumen.`);
          }
        } else if (isIntrinsic(expr.callee)) {
          const expected = INTRINSIC_ARITY[expr.callee];
          if (expr.args.length !== expected) {
            throw new Error(`Intrinsik "${expr.callee}" membutuhkan ${expected} argumen.`);
          }
        } else {
          throw new Error(`Fungsi "${expr.callee}" tidak ditemukan.`);
        }
        for (const arg of expr.args) checkExpr(arg, scopes);
      }
    }
  };

  let loopDepth = 0;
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
          loopDepth += 1;
          try {
            checkStmts(stmt.body, scopes);
          } finally {
            loopDepth -= 1;
          }
        } else if (stmt.kind === 'for_range') {
          checkExpr(stmt.start, scopes);
          checkExpr(stmt.end, scopes);
          const loopScope = new Map<string, boolean>([[stmt.iterVar, false]]);
          scopes.push(loopScope);
          loopDepth += 1;
          try {
            checkStmts(stmt.body, scopes);
          } finally {
            loopDepth -= 1;
            scopes.pop();
          }
        } else if (stmt.kind === 'break' || stmt.kind === 'continue') {
          if (loopDepth <= 0) {
            throw new Error(`Pernyataan "${stmt.kind}" hanya valid di dalam loop while/for.`);
          }
        } else if (stmt.kind === 'assert') {
          checkExpr(stmt.cond, scopes);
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

function isTrapFreePure(expr: Expr, userFnNames?: ReadonlySet<string>): boolean {
  switch (expr.kind) {
    case 'number':
    case 'var':
      return true;
    case 'unary':
      return isTrapFreePure(expr.value, userFnNames);
    case 'binary':
      return (
        expr.op !== '/' &&
        expr.op !== '%' &&
        isTrapFreePure(expr.left, userFnNames) &&
        isTrapFreePure(expr.right, userFnNames)
      );
    case 'if_expr':
      return (
        isTrapFreePure(expr.cond, userFnNames) &&
        isTrapFreePure(expr.thenBranch, userFnNames) &&
        isTrapFreePure(expr.elseBranch, userFnNames)
      );
    case 'match_expr':
      return (
        isTrapFreePure(expr.scrutinee, userFnNames) &&
        expr.arms.every((a) => a.patterns.every((p) => isTrapFreePure(p, userFnNames)) && isTrapFreePure(a.body, userFnNames)) &&
        isTrapFreePure(expr.fallback, userFnNames)
      );
    case 'call':
      return (
        !userFnNames?.has(expr.callee) &&
        isIntrinsic(expr.callee) &&
        !['sqrt', 'tan', 'rebase', 'deriv_step'].includes(expr.callee) &&
        expr.args.every((a) => isTrapFreePure(a, userFnNames))
      );
  }
}

function countExprNodes(expr: Expr): number {
  switch (expr.kind) {
    case 'number':
    case 'var':
      return 1;
    case 'unary':
      return 1 + countExprNodes(expr.value);
    case 'binary':
      return 1 + countExprNodes(expr.left) + countExprNodes(expr.right);
    case 'if_expr':
      return 1 + countExprNodes(expr.cond) + countExprNodes(expr.thenBranch) + countExprNodes(expr.elseBranch);
    case 'match_expr':
      return (
        1 +
        countExprNodes(expr.scrutinee) +
        countExprNodes(expr.fallback) +
        expr.arms.reduce((s, a) => s + a.patterns.reduce((ps, p) => ps + countExprNodes(p), 0) + countExprNodes(a.body), 0)
      );
    case 'call':
      return 1 + expr.args.reduce((s, a) => s + countExprNodes(a), 0);
  }
}

function substituteExpr(expr: Expr, env: ReadonlyMap<string, Expr>): Expr {
  switch (expr.kind) {
    case 'number':
      return expr;
    case 'var':
      return env.get(expr.name) ?? expr;
    case 'unary':
      return { ...expr, value: substituteExpr(expr.value, env) };
    case 'binary':
      return { ...expr, left: substituteExpr(expr.left, env), right: substituteExpr(expr.right, env) };
    case 'if_expr':
      return {
        kind: 'if_expr',
        cond: substituteExpr(expr.cond, env),
        thenBranch: substituteExpr(expr.thenBranch, env),
        elseBranch: substituteExpr(expr.elseBranch, env),
      };
    case 'match_expr':
      return {
        kind: 'match_expr',
        scrutinee: substituteExpr(expr.scrutinee, env),
        arms: expr.arms.map((a) => ({
          patterns: a.patterns.map((p) => substituteExpr(p, env)),
          body: substituteExpr(a.body, env),
        })),
        fallback: substituteExpr(expr.fallback, env),
      };
    case 'call':
      return { ...expr, args: expr.args.map((a) => substituteExpr(a, env)) };
  }
}

function countVarRefsInExpr(expr: Expr, counts: Map<string, number>): void {
  switch (expr.kind) {
    case 'number':
      return;
    case 'var':
      counts.set(expr.name, (counts.get(expr.name) ?? 0) + 1);
      return;
    case 'unary':
      countVarRefsInExpr(expr.value, counts);
      return;
    case 'binary':
      countVarRefsInExpr(expr.left, counts);
      countVarRefsInExpr(expr.right, counts);
      return;
    case 'if_expr':
      countVarRefsInExpr(expr.cond, counts);
      countVarRefsInExpr(expr.thenBranch, counts);
      countVarRefsInExpr(expr.elseBranch, counts);
      return;
    case 'match_expr':
      countVarRefsInExpr(expr.scrutinee, counts);
      for (const a of expr.arms) {
        for (const p of a.patterns) countVarRefsInExpr(p, counts);
        countVarRefsInExpr(a.body, counts);
      }
      countVarRefsInExpr(expr.fallback, counts);
      return;
    case 'call':
      for (const a of expr.args) countVarRefsInExpr(a, counts);
  }
}

function countVarRefsInStmts(stmts: Stmt[], counts: Map<string, number>): void {
  for (const s of stmts) {
    if (s.kind === 'let') countVarRefsInExpr(s.init, counts);
    else if (s.kind === 'assign') {
      counts.set(s.name, (counts.get(s.name) ?? 0) + 1);
      countVarRefsInExpr(s.value, counts);
    } else if (s.kind === 'if') {
      countVarRefsInExpr(s.cond, counts);
      countVarRefsInStmts(s.thenBody, counts);
      countVarRefsInStmts(s.elseBody, counts);
    } else if (s.kind === 'while') {
      countVarRefsInExpr(s.cond, counts);
      countVarRefsInStmts(s.body, counts);
    } else if (s.kind === 'for_range') {
      countVarRefsInExpr(s.start, counts);
      countVarRefsInExpr(s.end, counts);
      countVarRefsInStmts(s.body, counts);
    } else if (s.kind === 'assert') {
      countVarRefsInExpr(s.cond, counts);
    } else if (s.kind === 'return' || s.kind === 'expr_stmt') {
      countVarRefsInExpr(s.value, counts);
    }
  }
}

function optimizeExpr(
  expr: Expr,
  inlineLeaves?: ReadonlyMap<string, FunctionDecl>,
  userFnNames?: ReadonlySet<string>
): Expr {
  switch (expr.kind) {
    case 'number':
    case 'var':
      return expr;
    case 'unary': {
      const inner = optimizeExpr(expr.value, inlineLeaves, userFnNames);
      if (inner.kind === 'number') {
        return { kind: 'number', value: expr.op === '-' ? -inner.value : inner.value === 0 ? 1 : 0 };
      }
      if (expr.op === '-' && inner.kind === 'unary' && inner.op === '-') return inner.value;
      return { kind: 'unary', op: expr.op, value: inner };
    }
    case 'binary': {
      const left = optimizeExpr(expr.left, inlineLeaves, userFnNames);
      if (expr.op === '&&') {
        if (left.kind === 'number' && left.value === 0) {
          return { kind: 'number', value: 0 };
        }
        const right = optimizeExpr(expr.right, inlineLeaves, userFnNames);
        if (left.kind === 'number' && right.kind === 'number') {
          return { kind: 'number', value: right.value !== 0 ? 1 : 0 };
        }
        return { kind: 'binary', op: '&&', left, right };
      }
      if (expr.op === '||') {
        if (left.kind === 'number' && left.value !== 0) {
          return { kind: 'number', value: 1 };
        }
        const right = optimizeExpr(expr.right, inlineLeaves, userFnNames);
        if (left.kind === 'number' && right.kind === 'number') {
          return { kind: 'number', value: right.value !== 0 ? 1 : 0 };
        }
        return { kind: 'binary', op: '||', left, right };
      }
      const right = optimizeExpr(expr.right, inlineLeaves, userFnNames);
      if (left.kind === 'number' && right.kind === 'number') {
        return { kind: 'number', value: evalBinaryConstant(expr.op, left.value, right.value) };
      }
      if ((expr.op === '/' || expr.op === '%') && right.kind === 'number' && right.value === 0) {
        throw new Error('Pembagian dengan nol tidak diizinkan.');
      }
      if (expr.op === '+' && right.kind === 'number' && right.value === 0) return left;
      if (expr.op === '+' && left.kind === 'number' && left.value === 0) return right;
      if (expr.op === '-' && right.kind === 'number' && right.value === 0) return left;
      if (expr.op === '-' && left.kind === 'var' && right.kind === 'var' && left.name === right.name) {
        return { kind: 'number', value: 0 };
      }
      if (expr.op === '*' && right.kind === 'number' && right.value === 1) return left;
      if (expr.op === '*' && left.kind === 'number' && left.value === 1) return right;
      if (expr.op === '*' && right.kind === 'number' && right.value === 0 && isTrapFreePure(left, userFnNames)) {
        return { kind: 'number', value: 0 };
      }
      if (expr.op === '*' && left.kind === 'number' && left.value === 0 && isTrapFreePure(right, userFnNames)) {
        return { kind: 'number', value: 0 };
      }
      if (expr.op === '/' && right.kind === 'number' && right.value === 1) return left;
      return { kind: 'binary', op: expr.op, left, right };
    }
    case 'if_expr': {
      const cond = optimizeExpr(expr.cond, inlineLeaves, userFnNames);
      if (cond.kind === 'number') {
        return cond.value !== 0
          ? optimizeExpr(expr.thenBranch, inlineLeaves, userFnNames)
          : optimizeExpr(expr.elseBranch, inlineLeaves, userFnNames);
      }
      return {
        kind: 'if_expr',
        cond,
        thenBranch: optimizeExpr(expr.thenBranch, inlineLeaves, userFnNames),
        elseBranch: optimizeExpr(expr.elseBranch, inlineLeaves, userFnNames),
      };
    }
    case 'match_expr': {
      const scrutinee = optimizeExpr(expr.scrutinee, inlineLeaves, userFnNames);
      const arms = expr.arms.map((arm) => ({
        patterns: arm.patterns.map((p) => optimizeExpr(p, inlineLeaves, userFnNames)),
        body: optimizeExpr(arm.body, inlineLeaves, userFnNames),
      }));
      const fallback = optimizeExpr(expr.fallback, inlineLeaves, userFnNames);
      if (scrutinee.kind === 'number') {
        let allConstantSoFar = true;
        for (const arm of arms) {
          for (const pat of arm.patterns) {
            if (pat.kind === 'number') {
              if (allConstantSoFar && pat.value === scrutinee.value) {
                return arm.body;
              }
            } else {
              allConstantSoFar = false;
            }
          }
        }
        if (allConstantSoFar) return fallback;
      }
      return { kind: 'match_expr', scrutinee, arms, fallback };
    }
    case 'call': {
      const args = expr.args.map((a) => optimizeExpr(a, inlineLeaves, userFnNames));
      if (!userFnNames?.has(expr.callee) && isIntrinsic(expr.callee)) {
        if (args.every((a) => a.kind === 'number')) {
          return { kind: 'number', value: evalIntrinsic(expr.callee, args.map((a) => (a as { value: number }).value)) };
        }
        if (expr.callee === 'abs' && args[0].kind === 'unary' && args[0].op === '-') {
          return { kind: 'call', callee: 'abs', args: [args[0].value] };
        }
        if (expr.callee === 'abs' && args[0].kind === 'call' && args[0].callee === 'abs') {
          return args[0];
        }
        if (expr.callee === 'q16' && args[0].kind === 'call' && args[0].callee === 'q16') {
          return args[0];
        }
        if (
          (expr.callee === 'min' || expr.callee === 'max') &&
          args[0].kind === 'var' &&
          args[1].kind === 'var' &&
          args[0].name === args[1].name
        ) {
          return args[0];
        }
        if (
          expr.callee === 'clamp' &&
          args[1].kind === 'number' &&
          args[2].kind === 'number' &&
          args[1].value === args[2].value &&
          isTrapFreePure(args[0], userFnNames)
        ) {
          return args[1];
        }
        if (expr.callee === 'fma' && args[2].kind === 'number' && args[2].value === 0) {
          return optimizeExpr({ kind: 'binary', op: '*', left: args[0], right: args[1] }, inlineLeaves, userFnNames);
        }
        if (expr.callee === 'fma' && args[1].kind === 'number' && args[1].value === 0 && isTrapFreePure(args[0], userFnNames)) {
          return args[2];
        }
        if (
          expr.callee === 'lerp' &&
          args[0].kind === 'var' &&
          args[1].kind === 'var' &&
          args[0].name === args[1].name &&
          isTrapFreePure(args[2], userFnNames)
        ) {
          return args[0];
        }
        return { kind: 'call', callee: expr.callee, args };
      }
      const leaf = inlineLeaves?.get(expr.callee);
      if (leaf && leaf.body.length === 1 && leaf.body[0].kind === 'return') {
        const retExpr = leaf.body[0].value;
        const refCounts = new Map<string, number>();
        countVarRefsInExpr(retExpr, refCounts);
        const canInline = leaf.params.every((p, idx) => {
          const uses = refCounts.get(p) ?? 0;
          if (uses <= 1) return true;
          const arg = args[idx];
          return arg && (arg.kind === 'number' || arg.kind === 'var');
        });
        if (canInline) {
          const map = new Map<string, Expr>();
          leaf.params.forEach((p, idx) => map.set(p, args[idx]));
          return optimizeExpr(substituteExpr(retExpr, map), inlineLeaves, userFnNames);
        }
      }
      return { kind: 'call', callee: expr.callee, args };
    }
  }
}

function optimizeStmts(
  stmts: Stmt[],
  inlineLeaves?: ReadonlyMap<string, FunctionDecl>,
  immutableConsts: ReadonlyMap<string, number> = new Map(),
  userFnNames?: ReadonlySet<string>
): Stmt[] {
  const constEnv = new Map<string, number>(immutableConsts);
  const out: Stmt[] = [];
  for (const stmt of stmts) {
    const subst = (e: Expr) =>
      optimizeExpr(
        substituteExpr(
          e,
          new Map(Array.from(constEnv.entries()).map(([k, v]) => [k, { kind: 'number', value: v } as Expr]))
        ),
        inlineLeaves,
        userFnNames
      );

    if (stmt.kind === 'let') {
      const init = subst(stmt.init);
      if (!stmt.mutable && init.kind === 'number') {
        constEnv.set(stmt.name, init.value);
        continue; // Propagated directly to all readers in scope; eliminates local slot & stack ops
      }
      constEnv.delete(stmt.name);
      out.push({ ...stmt, init });
    } else if (stmt.kind === 'assign') {
      constEnv.delete(stmt.name);
      out.push({ ...stmt, value: subst(stmt.value) });
    } else if (stmt.kind === 'if') {
      const cond = subst(stmt.cond);
      if (cond.kind === 'number') {
        out.push(...optimizeStmts(cond.value !== 0 ? stmt.thenBody : stmt.elseBody, inlineLeaves, constEnv, userFnNames));
      } else {
        out.push({
          kind: 'if',
          cond,
          thenBody: optimizeStmts(stmt.thenBody, inlineLeaves, constEnv, userFnNames),
          elseBody: optimizeStmts(stmt.elseBody, inlineLeaves, constEnv, userFnNames),
        });
      }
    } else if (stmt.kind === 'while') {
      // Do not propagate outer consts across mutated loop bodies except immutable bindings, which cannot be mutated
      const cond = subst(stmt.cond);
      if (cond.kind === 'number' && cond.value === 0) continue;
      out.push({ kind: 'while', cond, body: optimizeStmts(stmt.body, inlineLeaves, constEnv, userFnNames) });
    } else if (stmt.kind === 'for_range') {
      const start = subst(stmt.start);
      const end = subst(stmt.end);
      if (
        start.kind === 'number' &&
        end.kind === 'number' &&
        (stmt.inclusive ? start.value > end.value : start.value >= end.value)
      ) {
        continue;
      }
      const loopConst = new Map(constEnv);
      loopConst.delete(stmt.iterVar);
      out.push({
        ...stmt,
        start,
        end,
        body: optimizeStmts(stmt.body, inlineLeaves, loopConst, userFnNames),
      });
    } else if (stmt.kind === 'break' || stmt.kind === 'continue') {
      out.push(stmt);
      break;
    } else if (stmt.kind === 'assert') {
      const cond = subst(stmt.cond);
      if (cond.kind === 'number') {
        if (cond.value === 0) {
          throw new Error('Asersi compile-time Mungil gagal: assert(0).');
        }
        continue; // Verified true at compile time -> 0 bytes emitted
      }
      out.push({ kind: 'assert', cond });
    } else if (stmt.kind === 'return' || stmt.kind === 'expr_stmt') {
      out.push({ ...stmt, value: subst(stmt.value) });
      if (stmt.kind === 'return') break; // Dead-code elimination after unconditional return
    }
  }

  // Strip unused immutable pure `let` declarations in this block
  const refs = new Map<string, number>();
  countVarRefsInStmts(out, refs);
  return out.filter((s, idx) => {
    if (s.kind !== 'let' || s.mutable || !isTrapFreePure(s.init, userFnNames)) return true;
    const refInRest = new Map<string, number>();
    countVarRefsInStmts(out.slice(idx + 1), refInRest);
    return (refInRest.get(s.name) ?? 0) > 0;
  });
}

function collectUserCallsInExpr(expr: Expr, out: Set<string>, userFnNames?: ReadonlySet<string>): void {
  switch (expr.kind) {
    case 'number':
    case 'var':
      return;
    case 'unary':
      collectUserCallsInExpr(expr.value, out, userFnNames);
      return;
    case 'binary':
      collectUserCallsInExpr(expr.left, out, userFnNames);
      collectUserCallsInExpr(expr.right, out, userFnNames);
      return;
    case 'if_expr':
      collectUserCallsInExpr(expr.cond, out, userFnNames);
      collectUserCallsInExpr(expr.thenBranch, out, userFnNames);
      collectUserCallsInExpr(expr.elseBranch, out, userFnNames);
      return;
    case 'match_expr':
      collectUserCallsInExpr(expr.scrutinee, out, userFnNames);
      for (const a of expr.arms) {
        for (const p of a.patterns) collectUserCallsInExpr(p, out, userFnNames);
        collectUserCallsInExpr(a.body, out, userFnNames);
      }
      collectUserCallsInExpr(expr.fallback, out, userFnNames);
      return;
    case 'call':
      if (userFnNames ? userFnNames.has(expr.callee) : !isIntrinsic(expr.callee)) {
        out.add(expr.callee);
      }
      for (const a of expr.args) collectUserCallsInExpr(a, out, userFnNames);
  }
}

function collectUserCallsInStmts(stmts: Stmt[], out: Set<string>, userFnNames?: ReadonlySet<string>): void {
  for (const s of stmts) {
    if (s.kind === 'let') collectUserCallsInExpr(s.init, out, userFnNames);
    else if (s.kind === 'assign') collectUserCallsInExpr(s.value, out, userFnNames);
    else if (s.kind === 'if') {
      collectUserCallsInExpr(s.cond, out, userFnNames);
      collectUserCallsInStmts(s.thenBody, out, userFnNames);
      collectUserCallsInStmts(s.elseBody, out, userFnNames);
    } else if (s.kind === 'while') {
      collectUserCallsInExpr(s.cond, out, userFnNames);
      collectUserCallsInStmts(s.body, out, userFnNames);
    } else if (s.kind === 'for_range') {
      collectUserCallsInExpr(s.start, out, userFnNames);
      collectUserCallsInExpr(s.end, out, userFnNames);
      collectUserCallsInStmts(s.body, out, userFnNames);
    } else if (s.kind === 'assert') {
      collectUserCallsInExpr(s.cond, out, userFnNames);
    } else if (s.kind === 'return' || s.kind === 'expr_stmt') {
      collectUserCallsInExpr(s.value, out, userFnNames);
    }
  }
}

function optimizeProgram(program: ParsedProgram): ParsedProgram {
  const userFnNames = new Set(program.functions.map((f) => f.name));

  // Pass 1: Local optimization + constant propagation
  const firstPass = program.functions.map((fn) => ({ ...fn, body: optimizeStmts(fn.body, undefined, new Map(), userFnNames) }));

  // Pass 2: Collect tiny non-recursive pure leaf functions eligible for zero-overhead inlining
  const inlineLeaves = new Map<string, FunctionDecl>();
  for (const fn of firstPass) {
    if (fn.name === program.entryFnName) continue;
    if (fn.body.length === 1 && fn.body[0].kind === 'return') {
      const callees = new Set<string>();
      collectUserCallsInExpr(fn.body[0].value, callees, userFnNames);
      if (callees.size === 0 && countExprNodes(fn.body[0].value) <= 14) {
        inlineLeaves.set(fn.name, fn);
      }
    }
  }

  const inlinedFns = firstPass.map((fn) => ({
    ...fn,
    body: optimizeStmts(fn.body, inlineLeaves, new Map(), userFnNames),
  }));

  // Pass 3: Dead-function tree shaking from entryFnName
  const fnByName = new Map(inlinedFns.map((f) => [f.name, f]));
  const reachable = new Set<string>();
  const queue = [program.entryFnName];
  while (queue.length > 0) {
    const curName = queue.shift()!;
    if (reachable.has(curName)) continue;
    reachable.add(curName);
    const fn = fnByName.get(curName);
    if (!fn) continue;
    const called = new Set<string>();
    collectUserCallsInStmts(fn.body, called, userFnNames);
    for (const c of called) {
      if (!reachable.has(c)) queue.push(c);
    }
  }

  return {
    ...program,
    functions: inlinedFns.filter((fn) => reachable.has(fn.name)),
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
  CONST_Q4: 0x06,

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
  TRAP: 0x47,

  INTR_ATAN2: 0x50,
  INTR_HYPOT: 0x51,
  INTR_SMOOTHSTEP: 0x52,
  INTR_DERIV_STEP: 0x53,
  INTR_INTEG_STEP: 0x54,
  INTR_DOT2: 0x55,
  INTR_DIST2: 0x56,
  INTR_SQ: 0x57,
  INTR_SIGN: 0x58,
  INTR_FRACT: 0x59,
  INTR_STEP: 0x5a,
  INTR_FMA: 0x5b,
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
  sq: OP2.INTR_SQ,
  sign: OP2.INTR_SIGN,
  fract: OP2.INTR_FRACT,
  step: OP2.INTR_STEP,
  fma: OP2.INTR_FMA,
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
    const loopStack: Array<{ breakPatches: number[]; continuePatches: number[]; continueTarget?: number }> = [];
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
      const q4 = v * 16;
      if (v === 0) {
        code.push(OP2.CONST_ZERO);
      } else if (v === 1) {
        code.push(OP2.CONST_ONE);
      } else if (v === -1) {
        code.push(OP2.CONST_NEG_ONE);
      } else if (Number.isInteger(v) && v >= -128 && v <= 127) {
        code.push(OP2.CONST_I8, v & 0xff);
      } else if (!Number.isInteger(v) && Number.isInteger(q4) && q4 >= -128 && q4 <= 127) {
        code.push(OP2.CONST_Q4, q4 & 0xff);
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
        case 'match_expr': {
          emitExpr(expr.scrutinee);
          const savedNext = nextSlot;
          const scrutSlot = allocSlot(`__match_${code.length}`);
          emitSetLocal(scrutSlot);
          const endPatches: number[] = [];
          for (const arm of expr.arms) {
            const hitPatches: number[] = [];
            for (const pat of arm.patterns) {
              emitGetLocal(scrutSlot);
              emitExpr(pat);
              totalOps += 1;
              code.push(OP2.EQ);
              hitPatches.push(emitJumpPlaceholder(OP2.JMP_IF_TRUE));
            }
            const missPos = emitJumpPlaceholder(OP2.JMP);
            for (const hit of hitPatches) patchJumpToCurrent(hit);
            emitExpr(arm.body);
            endPatches.push(emitJumpPlaceholder(OP2.JMP));
            patchJumpToCurrent(missPos);
          }
          emitExpr(expr.fallback);
          for (const ep of endPatches) patchJumpToCurrent(ep);
          nextSlot = savedNext;
          return;
        }
        case 'call': {
          for (const arg of expr.args) emitExpr(arg);
          totalOps += 1;
          const fnIdx = fnIndexMap.get(expr.callee);
          if (fnIdx !== undefined) {
            code.push(OP2.CALL);
            writeUleb128(code, fnIdx);
          } else if (isIntrinsic(expr.callee)) {
            code.push(INTRINSIC_TO_OP2[expr.callee]);
          } else {
            throw new Error(`Fungsi "${expr.callee}" tidak dikenal.`);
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
          } else if (stmt.kind === 'assert') {
            emitExpr(stmt.cond);
            const okPos = emitJumpPlaceholder(OP2.JMP_IF_TRUE);
            totalOps += 1;
            code.push(OP2.TRAP);
            patchJumpToCurrent(okPos);
          } else if (stmt.kind === 'break') {
            const top = loopStack[loopStack.length - 1];
            if (!top) throw new Error('Statement break di luar loop.');
            top.breakPatches.push(emitJumpPlaceholder(OP2.JMP));
            break;
          } else if (stmt.kind === 'continue') {
            const top = loopStack[loopStack.length - 1];
            if (!top) throw new Error('Statement continue di luar loop.');
            if (top.continueTarget !== undefined) {
              emitJumpBackTo(OP2.JMP, top.continueTarget);
            } else {
              top.continuePatches.push(emitJumpPlaceholder(OP2.JMP));
            }
            break;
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
            const loopEntry = { breakPatches: [] as number[], continuePatches: [] as number[], continueTarget: loopStart };
            loopStack.push(loopEntry);
            try {
              emitStmts(stmt.body);
            } finally {
              loopStack.pop();
            }
            emitJumpBackTo(OP2.JMP, loopStart);
            patchJumpToCurrent(exitPos);
            for (const bp of loopEntry.breakPatches) patchJumpToCurrent(bp);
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
            code.push(stmt.inclusive ? OP2.LE : OP2.LT);
            const exitPos = emitJumpPlaceholder(OP2.JMP_IF_FALSE);
            const loopEntry = { breakPatches: [] as number[], continuePatches: [] as number[] };
            loopStack.push(loopEntry);
            try {
              emitStmts(stmt.body);
            } finally {
              loopStack.pop();
            }
            for (const cp of loopEntry.continuePatches) patchJumpToCurrent(cp);
            emitGetLocal(iterSlot);
            emitConst(1);
            totalOps += 1;
            code.push(OP2.ADD);
            emitSetLocal(iterSlot);
            emitJumpBackTo(OP2.JMP, loopStart);
            patchJumpToCurrent(exitPos);
            for (const bp of loopEntry.breakPatches) patchJumpToCurrent(bp);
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
        case OP2.CONST_Q4: {
          if (cur.offset >= code.length) throw new Error('Operand Q4 terpotong.');
          const raw = code[cur.offset++];
          stack.push((raw > 127 ? raw - 256 : raw) / 16);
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
        case OP2.INTR_WRAP_ANGLE:
        case OP2.INTR_SQ:
        case OP2.INTR_SIGN:
        case OP2.INTR_FRACT: {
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
            : op === OP2.INTR_SQ ? 'sq'
            : op === OP2.INTR_SIGN ? 'sign'
            : op === OP2.INTR_FRACT ? 'fract'
            : 'wrap_angle';
          stack.push(evalIntrinsic(name, [a]));
          break;
        }
        case OP2.INTR_MIN:
        case OP2.INTR_MAX:
        case OP2.INTR_REBASE:
        case OP2.INTR_STEP_HASH:
        case OP2.INTR_ATAN2:
        case OP2.INTR_HYPOT:
        case OP2.INTR_STEP: {
          if (stack.length < 2) throw new Error('Stack underflow.');
          const b = stack.pop()!;
          const a = stack.pop()!;
          const name: IntrinsicName =
            op === OP2.INTR_MIN ? 'min'
            : op === OP2.INTR_MAX ? 'max'
            : op === OP2.INTR_REBASE ? 'rebase'
            : op === OP2.INTR_STEP_HASH ? 'step_hash'
            : op === OP2.INTR_ATAN2 ? 'atan2'
            : op === OP2.INTR_STEP ? 'step'
            : 'hypot';
          stack.push(evalIntrinsic(name, [a, b]));
          break;
        }
        case OP2.INTR_CLAMP:
        case OP2.INTR_LERP:
        case OP2.INTR_SMOOTHSTEP:
        case OP2.INTR_DERIV_STEP:
        case OP2.INTR_INTEG_STEP:
        case OP2.INTR_FMA: {
          if (stack.length < 3) throw new Error('Stack underflow.');
          const c = stack.pop()!;
          const b = stack.pop()!;
          const a = stack.pop()!;
          const name: IntrinsicName =
            op === OP2.INTR_CLAMP ? 'clamp'
            : op === OP2.INTR_LERP ? 'lerp'
            : op === OP2.INTR_SMOOTHSTEP ? 'smoothstep'
            : op === OP2.INTR_DERIV_STEP ? 'deriv_step'
            : op === OP2.INTR_FMA ? 'fma'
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
        case OP2.TRAP:
          throw new Error('Asersi runtime Mungil gagal (TRAP).');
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
      if (slot >= 120) throw new Error('Batas lokal WASM terlampaui.');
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
      bodyCode.push(0);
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

    const emitWasmSinKernelFromTop = (shiftHalfPi: boolean) => {
      if (shiftHalfPi) {
        bodyCode.push(0x44, ...f64Bytes(MUNGIL_HALF_PI), 0xa0);
      }
      const t = getTmpA();
      const u = getTmpB();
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
        case 'match_expr': {
          const scrutSlot = allocTempF64();
          emitExpr(expr.scrutinee);
          bodyCode.push(0x21, ...u32(scrutSlot));
          if (expr.arms.length === 0) {
            emitExpr(expr.fallback);
            return;
          }
          for (const arm of expr.arms) {
            arm.patterns.forEach((pat, idx) => {
              bodyCode.push(0x20, ...u32(scrutSlot));
              emitExpr(pat);
              bodyCode.push(0x61);
              if (idx > 0) bodyCode.push(0x72);
            });
            bodyCode.push(0x04, 0x7c);
            emitExpr(arm.body);
            bodyCode.push(0x05);
          }
          emitExpr(expr.fallback);
          for (let i = 0; i < expr.arms.length; i += 1) {
            bodyCode.push(0x0b);
          }
          return;
        }
        case 'call': {
          const fnIdx = fnIndexMap.get(expr.callee);
          if (fnIdx !== undefined) {
            for (const arg of expr.args) emitExpr(arg);
            bodyCode.push(0x10, ...u32(fnIdx));
            return;
          }
          if (!isIntrinsic(expr.callee)) {
            throw new Error(`Fungsi "${expr.callee}" tidak dikenal.`);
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
            case 'sq': {
              const s = getTmpA();
              emitExpr(expr.args[0]);
              bodyCode.push(0x22, ...u32(s), 0x20, ...u32(s), 0xa2);
              return;
            }
            case 'sign': {
              const s = getTmpA();
              emitExpr(expr.args[0]);
              bodyCode.push(
                0x22, ...u32(s),
                0x44, ...f64Bytes(0), 0x64, 0x04, 0x7c,
                0x44, ...f64Bytes(1),
                0x05,
                0x20, ...u32(s), 0x44, ...f64Bytes(0), 0x63, 0x04, 0x7c,
                0x44, ...f64Bytes(-1),
                0x05,
                0x44, ...f64Bytes(0),
                0x0b,
                0x0b
              );
              return;
            }
            case 'fract': {
              const s = getTmpA();
              emitExpr(expr.args[0]);
              bodyCode.push(0x22, ...u32(s), 0x20, ...u32(s), 0x9c, 0xa1);
              return;
            }
            case 'step': {
              const edge = getTmpA();
              const x = getTmpB();
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(x), 0x21, ...u32(edge));
              bodyCode.push(0x20, ...u32(x), 0x20, ...u32(edge), 0x66, 0xb7);
              return;
            }
            case 'fma':
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              bodyCode.push(0xa2);
              emitExpr(expr.args[2]);
              bodyCode.push(0xa0);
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
              const a = getTmpA();
              const b = getTmpB();
              const t = getTmpC();
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              bodyCode.push(
                0x21, ...u32(t),
                0x21, ...u32(b),
                0x21, ...u32(a),
                0x20, ...u32(a),
                0x20, ...u32(b),
                0x20, ...u32(a),
                0xa1,
                0x20, ...u32(t),
                0xa2,
                0xa0
              );
              return;
            }
            case 'rebase': {
              const pos = getTmpA();
              const cell = getTmpB();
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(cell), 0x21, ...u32(pos));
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
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(b), 0x21, ...u32(a));
              bodyCode.push(0x20, ...u32(a));
              emitModU32(a);
              pushLocalOp(0x21, hashAPatches);
              bodyCode.push(0x20, ...u32(b));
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
              emitExpr(expr.args[0]);
              emitWasmSinKernelFromTop(false);
              return;
            case 'cos':
              emitExpr(expr.args[0]);
              emitWasmSinKernelFromTop(true);
              return;
            case 'tan': {
              const argSlot = getTmpC();
              emitExpr(expr.args[0]);
              bodyCode.push(0x21, ...u32(argSlot));
              const sinSlot = getTmpD();
              const cosSlot = getTmpE();
              bodyCode.push(0x20, ...u32(argSlot));
              emitWasmSinKernelFromTop(false);
              bodyCode.push(0x21, ...u32(sinSlot));
              bodyCode.push(0x20, ...u32(argSlot));
              emitWasmSinKernelFromTop(true);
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
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(xSlot), 0x21, ...u32(ySlot));
              bodyCode.push(
                0x20, ...u32(xSlot), 0x44, ...f64Bytes(0), 0x61,
                0x20, ...u32(ySlot), 0x44, ...f64Bytes(0), 0x61,
                0x71, 0x04, 0x7c, 0x44, ...f64Bytes(0), 0x05
              );
              bodyCode.push(
                0x20, ...u32(xSlot), 0x99, 0x21, ...u32(axSlot),
                0x20, ...u32(ySlot), 0x99, 0x21, ...u32(aySlot)
              );
              bodyCode.push(
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0x64, 0x04, 0x7c,
                0x20, ...u32(axSlot), 0x20, ...u32(aySlot), 0xa3,
                0x05,
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0xa3,
                0x0b,
                0x21, ...u32(rSlot)
              );
              const emitAtanPolyFromSlot = (zSlot: number) => {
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
              bodyCode.push(
                0x20, ...u32(rSlot), 0x44, ...f64Bytes(1), 0xa1,
                0x20, ...u32(rSlot), 0x44, ...f64Bytes(1), 0xa0,
                0xa3, 0x21, ...u32(zWork),
                0x44, ...f64Bytes(MUNGIL_QUARTER_PI)
              );
              emitAtanPolyFromSlot(zWork);
              bodyCode.push(0xa0, 0x05);
              bodyCode.push(0x20, ...u32(rSlot), 0x21, ...u32(zWork));
              emitAtanPolyFromSlot(zWork);
              bodyCode.push(0x0b, 0x21, ...u32(zWork));
              bodyCode.push(
                0x20, ...u32(aySlot), 0x20, ...u32(axSlot), 0x64, 0x04, 0x40,
                0x44, ...f64Bytes(MUNGIL_HALF_PI), 0x20, ...u32(zWork), 0xa1, 0x21, ...u32(zWork),
                0x0b
              );
              bodyCode.push(
                0x20, ...u32(xSlot), 0x44, ...f64Bytes(0), 0x63, 0x04, 0x40,
                0x44, ...f64Bytes(MUNGIL_PI), 0x20, ...u32(zWork), 0xa1, 0x21, ...u32(zWork),
                0x0b
              );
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
              emitExpr(expr.args[1]);
              bodyCode.push(0x21, ...u32(b), 0x21, ...u32(a));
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
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              emitExpr(expr.args[3]);
              bodyCode.push(
                0x21, ...u32(by),
                0x21, ...u32(bx),
                0x21, ...u32(ay),
                0x21, ...u32(ax)
              );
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
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              emitExpr(expr.args[3]);
              bodyCode.push(
                0x21, ...u32(by),
                0x21, ...u32(bx),
                0x21, ...u32(ay),
                0x21, ...u32(ax)
              );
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
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              bodyCode.push(
                0x21, ...u32(x),
                0x21, ...u32(e1),
                0x21, ...u32(e0)
              );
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
              const prevSlot = getTmpC();
              const nextSlot = getTmpB();
              emitExpr(expr.args[0]);
              emitExpr(expr.args[1]);
              emitExpr(expr.args[2]);
              bodyCode.push(
                0x21, ...u32(dt),
                0x21, ...u32(nextSlot),
                0x21, ...u32(prevSlot)
              );
              bodyCode.push(0x20, ...u32(dt), 0x44, ...f64Bytes(0), 0x61, 0x04, 0x40, 0x00, 0x0b);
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
      bodyCode.push(0x41, 1, 0x6b);
      pushLocalOp(0x22, fuelPatches);
      bodyCode.push(0x41, 0, 0x4c, 0x04, 0x40, 0x00, 0x0b);
    };

    let wasmBlockDepth = 0;
    const wasmLoopStack: Array<{ breakDepth: number; continueDepth: number }> = [];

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
          } else if (stmt.kind === 'assert') {
            emitExpr(stmt.cond);
            bodyCode.push(0x44, ...f64Bytes(0), 0x61, 0x04, 0x40, 0x00, 0x0b);
          } else if (stmt.kind === 'break') {
            const top = wasmLoopStack[wasmLoopStack.length - 1];
            if (!top) throw new Error('Statement break di luar loop.');
            bodyCode.push(0x0c, ...u32(wasmBlockDepth - top.breakDepth));
            break;
          } else if (stmt.kind === 'continue') {
            const top = wasmLoopStack[wasmLoopStack.length - 1];
            if (!top) throw new Error('Statement continue di luar loop.');
            bodyCode.push(0x0c, ...u32(wasmBlockDepth - top.continueDepth));
            break;
          } else if (stmt.kind === 'return') {
            emitExpr(stmt.value);
            bodyCode.push(0x0f);
            returned = true;
            break;
          } else if (stmt.kind === 'if') {
            emitExpr(stmt.cond);
            bodyCode.push(0x44, ...f64Bytes(0), 0x62, 0x04, 0x40);
            wasmBlockDepth += 1;
            const thenRet = emitStmts(stmt.thenBody);
            if (stmt.elseBody.length > 0) {
              bodyCode.push(0x05);
              const elseRet = emitStmts(stmt.elseBody);
              if (thenRet && elseRet) returned = true;
            }
            wasmBlockDepth -= 1;
            bodyCode.push(0x0b);
          } else if (stmt.kind === 'while') {
            const baseDepth = wasmBlockDepth;
            bodyCode.push(0x02, 0x40, 0x03, 0x40);
            wasmBlockDepth += 2;
            emitExpr(stmt.cond);
            bodyCode.push(0x44, ...f64Bytes(0), 0x61, 0x0d, 0x01);
            emitFuelCheck();
            wasmLoopStack.push({ breakDepth: baseDepth + 1, continueDepth: baseDepth + 2 });
            try {
              emitStmts(stmt.body);
            } finally {
              wasmLoopStack.pop();
            }
            wasmBlockDepth = baseDepth;
            bodyCode.push(0x0c, 0x00, 0x0b, 0x0b);
          } else if (stmt.kind === 'for_range') {
            emitExpr(stmt.start);
            const iterSlot = allocNamedLocal(stmt.iterVar);
            bodyCode.push(0x21, ...u32(iterSlot));
            emitExpr(stmt.end);
            const endSlot = allocNamedLocal(`__end_${bodyCode.length}`);
            bodyCode.push(0x21, ...u32(endSlot));
            const baseDepth = wasmBlockDepth;
            bodyCode.push(0x02, 0x40, 0x03, 0x40);
            wasmBlockDepth += 2;
            bodyCode.push(0x20, ...u32(iterSlot), 0x20, ...u32(endSlot), stmt.inclusive ? 0x65 : 0x63);
            bodyCode.push(0x45, 0x0d, 0x01);
            emitFuelCheck();
            // Inner block enables `continue;` inside loop body to jump directly to `iter += 1`
            bodyCode.push(0x02, 0x40);
            wasmBlockDepth += 1;
            wasmLoopStack.push({ breakDepth: baseDepth + 1, continueDepth: baseDepth + 3 });
            try {
              emitStmts(stmt.body);
            } finally {
              wasmLoopStack.pop();
            }
            bodyCode.push(0x0b); // close continue block
            wasmBlockDepth = baseDepth + 2;
            bodyCode.push(0x20, ...u32(iterSlot), 0x44, ...f64Bytes(1), 0xa0, 0x21, ...u32(iterSlot));
            bodyCode.push(0x0c, 0x00, 0x0b, 0x0b);
            wasmBlockDepth = baseDepth;
          }
        }
      } finally {
        scopes.pop();
        nextF64Local = savedNext;
      }
      return returned;
    };

    const prefixCode: number[] = [];
    const endedWithReturn = emitStmts(fn.body);
    if (endedWithReturn) {
      if (bodyCode[bodyCode.length - 1] === 0x0f) {
        bodyCode.pop();
      } else {
        bodyCode.push(0x00);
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

// ==================== Freestanding Portable C99 Backend ====================

function collectProgramIntrinsics(program: ParsedProgram): Set<IntrinsicName> {
  const userFnNames = new Set(program.functions.map((f) => f.name));
  const used = new Set<IntrinsicName>();
  const walkExpr = (expr: Expr) => {
    if (expr.kind === 'unary') walkExpr(expr.value);
    else if (expr.kind === 'binary') {
      walkExpr(expr.left);
      walkExpr(expr.right);
    } else if (expr.kind === 'if_expr') {
      walkExpr(expr.cond);
      walkExpr(expr.thenBranch);
      walkExpr(expr.elseBranch);
    } else if (expr.kind === 'match_expr') {
      walkExpr(expr.scrutinee);
      expr.arms.forEach((a) => {
        a.patterns.forEach(walkExpr);
        walkExpr(a.body);
      });
      walkExpr(expr.fallback);
    } else if (expr.kind === 'call') {
      if (!userFnNames.has(expr.callee) && isIntrinsic(expr.callee)) used.add(expr.callee);
      expr.args.forEach(walkExpr);
    }
  };
  const walkStmts = (stmts: Stmt[]) => {
    for (const s of stmts) {
      if (s.kind === 'let') walkExpr(s.init);
      else if (s.kind === 'assign' || s.kind === 'return' || s.kind === 'expr_stmt') walkExpr(s.value);
      else if (s.kind === 'assert') walkExpr(s.cond);
      else if (s.kind === 'if') {
        walkExpr(s.cond);
        walkStmts(s.thenBody);
        walkStmts(s.elseBody);
      } else if (s.kind === 'while') {
        walkExpr(s.cond);
        walkStmts(s.body);
      } else if (s.kind === 'for_range') {
        walkExpr(s.start);
        walkExpr(s.end);
        walkStmts(s.body);
      }
    }
  };
  program.functions.forEach((fn) => walkStmts(fn.body));

  // Expand transitive intrinsic dependencies so emitted helpers are self-contained
  if (used.has('tan')) {
    used.add('sin');
    used.add('cos');
    used.add('abs');
  }
  if (used.has('cos')) used.add('sin');
  if (used.has('sin')) used.add('wrap_angle');
  if (used.has('wrap_angle') || used.has('rebase') || used.has('round') || used.has('fract')) used.add('floor');
  if (used.has('atan2')) used.add('abs');
  if (used.has('hypot') || used.has('dist2')) used.add('sqrt');
  if (used.has('smoothstep') || used.has('clamp')) {
    used.add('min');
    used.add('max');
    used.add('clamp');
  }
  return used;
}

function formatC99Float(value: number): string {
  if (Object.is(value, -0) || value === 0) return '0.0';
  const s = String(value);
  return /[eE.]/.test(s) ? s : `${s}.0`;
}

/**
 * Emit freestanding zero-OS-header ISO C99 single-header (.h).
 * Compiles cleanly without `<stdio.h>`, `<stdlib.h>`, or `<math.h>` across Linux,
 * macOS, Windows MSVC/MinGW, Android NDK, iOS, BSD, and bare-metal ARM64/RISC-V/x86_64.
 */
export function emitMungilPortableC99(
  source: string,
  options: { fnPrefix?: string; includeFuelCheck?: boolean } = {}
): string {
  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const optimized = optimizeProgram(parsed);
  const prefix = (options.fnPrefix || 'mgl_').replace(/[^A-Za-z0-9_]/g, '') || 'mgl_';
  const used = collectProgramIntrinsics(optimized);
  const includeFuel = Boolean(options.includeFuelCheck);

  const guardMacro = `MUNGIL_${prefix.toUpperCase()}KERNEL_H`;
  const lines: string[] = [
    `/* Mungil v${MUNGIL_LANGUAGE_VERSION} Freestanding C99 Header — Zero OS Headers (<stdint.h> only) */`,
    `#ifndef ${guardMacro}`,
    `#define ${guardMacro}`,
    `#include <stdint.h>`,
    ``,
  ];

  if (used.has('abs')) lines.push(`static inline double ${prefix}abs(double x) { return x < 0.0 ? -x : x; }`);
  if (used.has('min')) lines.push(`static inline double ${prefix}min(double a, double b) { return a < b ? a : b; }`);
  if (used.has('max')) lines.push(`static inline double ${prefix}max(double a, double b) { return a > b ? a : b; }`);
  if (used.has('clamp')) lines.push(`static inline double ${prefix}clamp(double x, double lo, double hi) { return ${prefix}max(lo, ${prefix}min(x, hi)); }`);
  if (used.has('lerp')) lines.push(`static inline double ${prefix}lerp(double a, double b, double t) { return a + (b - a) * t; }`);
  if (used.has('sq')) lines.push(`static inline double ${prefix}sq(double x) { return x * x; }`);
  if (used.has('sign')) lines.push(`static inline double ${prefix}sign(double x) { return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0); }`);
  if (used.has('step')) lines.push(`static inline double ${prefix}step(double e, double x) { return x < e ? 0.0 : 1.0; }`);
  if (used.has('fma')) lines.push(`static inline double ${prefix}fma(double a, double b, double c) { return a * b + c; }`);
  if (used.has('floor')) {
    lines.push(
      `static inline double ${prefix}floor(double x) {`,
      `  if (x >= 4503599627370496.0 || x <= -4503599627370496.0) return x;`,
      `  double i = (double)(int64_t)x;`,
      `  return (x < i) ? (i - 1.0) : i;`,
      `}`
    );
  }
  if (used.has('ceil')) {
    lines.push(
      `static inline double ${prefix}ceil(double x) {`,
      `  if (x >= 4503599627370496.0 || x <= -4503599627370496.0) return x;`,
      `  double i = (double)(int64_t)x;`,
      `  return (x > i) ? (i + 1.0) : i;`,
      `}`
    );
  }
  if (used.has('round')) lines.push(`static inline double ${prefix}round(double x) { return ${prefix}floor(x + 0.5); }`);
  if (used.has('fract')) lines.push(`static inline double ${prefix}fract(double x) { return x - ${prefix}floor(x); }`);
  if (used.has('q16')) lines.push(`static inline double ${prefix}q16(double x) { return ((double)(int64_t)(x * 65536.0)) / 65536.0; }`);
  if (used.has('rebase')) lines.push(`static inline double ${prefix}rebase(double x, double c) { return x - ${prefix}floor(x / c + 0.5) * c; }`);
  if (used.has('sqrt')) {
    lines.push(
      `static inline double ${prefix}sqrt(double x) {`,
      `  if (x <= 0.0) return 0.0;`,
      `  union { double d; uint64_t u; } v; v.d = x;`,
      `  v.u = (v.u >> 1) + 0x1ff7a3bea91d9b1bULL;`,
      `  double y = v.d;`,
      `  for (int i = 0; i < 6; ++i) y = 0.5 * (y + x / y);`,
      `  return y;`,
      `}`
    );
  }
  if (used.has('step_hash')) {
    lines.push(
      `static inline double ${prefix}step_hash(double a, double b) {`,
      `  double ax = a < 0.0 ? -a : a, bx = b < 0.0 ? -b : b;`,
      `  uint32_t seed = (uint32_t)(uint64_t)ax;`,
      `  uint32_t tick = (uint32_t)(uint64_t)bx;`,
      `  uint32_t h = seed ^ (uint32_t)((tick ^ 0x9e3779b9u) * 0x85ebca6bu);`,
      `  h = (uint32_t)((h ^ (h >> 13)) * 0xc2b2ae35u);`,
      `  h = h ^ (h >> 16);`,
      `  return (double)h / 4294967296.0;`,
      `}`
    );
  }
  if (used.has('wrap_angle')) {
    lines.push(`static inline double ${prefix}wrap_angle(double r) { return r - ${prefix}floor(r / 6.283185307179586 + 0.5) * 6.283185307179586; }`);
  }
  if (used.has('sin')) {
    lines.push(
      `static inline double ${prefix}sin(double r) {`,
      `  double t = ${prefix}wrap_angle(r);`,
      `  if (t > 1.5707963267948966) t = 3.141592653589793 - t;`,
      `  else if (t < -1.5707963267948966) t = -3.141592653589793 - t;`,
      `  double u = t * t;`,
      `  return t + t * u * (-1.0/6.0 + u * (1.0/120.0 + u * (-1.0/5040.0 + u * (1.0/362880.0 + u * (-1.0/39916800.0 + u * (1.0/6227020800.0 - u / 1307674368000.0))))));`,
      `}`
    );
  }
  if (used.has('cos')) lines.push(`static inline double ${prefix}cos(double r) { return ${prefix}sin(r + 1.5707963267948966); }`);
  if (used.has('tan')) lines.push(`static inline double ${prefix}tan(double r) { double c = ${prefix}cos(r); return ${prefix}abs(c) < 1e-12 ? 0.0 : ${prefix}sin(r) / c; }`);
  if (used.has('atan2')) {
    lines.push(
      `static inline double ${prefix}atan_red(double z) {`,
      `  double z2 = z * z;`,
      `  return z * (1.0 + z2 * (-1.0/3.0 + z2 * (1.0/5.0 + z2 * (-1.0/7.0 + z2 * (1.0/9.0 + z2 * (-1.0/11.0 + z2 * (1.0/13.0 + z2 * (-1.0/15.0 + z2 * (1.0/17.0 - z2/19.0)))))))));`,
      `}`,
      `static inline double ${prefix}atan2(double y, double x) {`,
      `  if (x == 0.0 && y == 0.0) return 0.0;`,
      `  double ax = ${prefix}abs(x), ay = ${prefix}abs(y);`,
      `  int swap = ay > ax;`,
      `  double r = swap ? (ax / ay) : (ay / ax);`,
      `  double a = r > 0.41421356237309503 ? (0.7853981633974483 + ${prefix}atan_red((r - 1.0) / (r + 1.0))) : ${prefix}atan_red(r);`,
      `  if (swap) a = 1.5707963267948966 - a;`,
      `  if (x < 0.0) a = 3.141592653589793 - a;`,
      `  return y < 0.0 ? -a : a;`,
      `}`
    );
  }
  if (used.has('hypot')) lines.push(`static inline double ${prefix}hypot(double a, double b) { return ${prefix}sqrt(a * a + b * b); }`);
  if (used.has('dot2')) lines.push(`static inline double ${prefix}dot2(double ax, double ay, double bx, double by) { return ax * bx + ay * by; }`);
  if (used.has('dist2')) lines.push(`static inline double ${prefix}dist2(double ax, double ay, double bx, double by) { double dx = bx - ax, dy = by - ay; return ${prefix}sqrt(dx * dx + dy * dy); }`);
  if (used.has('smoothstep')) {
    lines.push(
      `static inline double ${prefix}smoothstep(double e0, double e1, double x) {`,
      `  double span = e1 - e0;`,
      `  if (span == 0.0) return x >= e1 ? 1.0 : 0.0;`,
      `  double t = ${prefix}clamp((x - e0) / span, 0.0, 1.0);`,
      `  return t * t * (3.0 - 2.0 * t);`,
      `}`
    );
  }
  if (used.has('deriv_step')) lines.push(`static inline double ${prefix}deriv_step(double prev, double next, double dt) { return dt == 0.0 ? 0.0 : (next - prev) / dt; }`);
  if (used.has('integ_step')) lines.push(`static inline double ${prefix}integ_step(double s, double r, double dt) { return s + r * dt; }`);

  const hasModulo = JSON.stringify(optimized.functions).includes('"op":"%"');
  if (hasModulo) {
    lines.push(`static inline double ${prefix}fmod(double a, double b) { if (b == 0.0) return 0.0; double q = a / b; double ti = (double)(int64_t)q; return a - ti * b; }`);
  }

  lines.push('');
  for (const fn of optimized.functions) {
    const sigParams = [
      ...fn.params.map((p) => `double ${p}`),
      ...(includeFuel ? ['int32_t *mgl_fuel'] : []),
    ];
    lines.push(`static inline double ${prefix}fn_${fn.name}(${sigParams.length > 0 ? sigParams.join(', ') : 'void'});`);
  }

  const userFnNames = new Set(optimized.functions.map((f) => f.name));
  for (const fn of optimized.functions) {
    lines.push('');
    const sigParams = [
      ...fn.params.map((p) => `double ${p}`),
      ...(includeFuel ? ['int32_t *mgl_fuel'] : []),
    ];
    lines.push(`static inline double ${prefix}fn_${fn.name}(${sigParams.length > 0 ? sigParams.join(', ') : 'void'}) {`);

    let matchCounter = 0;
    const matchDecls: string[] = [];
    const fnBodyLines: string[] = [];

    const emitCExpr = (expr: Expr): string => {
      switch (expr.kind) {
        case 'number':
          return formatC99Float(expr.value);
        case 'var':
          return expr.name;
        case 'unary':
          return expr.op === '-' ? `(-(${emitCExpr(expr.value)}))` : `(((${emitCExpr(expr.value)}) == 0.0) ? 1.0 : 0.0)`;
        case 'binary': {
          if (expr.op === '%') return `${prefix}fmod(${emitCExpr(expr.left)}, ${emitCExpr(expr.right)})`;
          if (expr.op === '&&') return `(((${emitCExpr(expr.left)}) != 0.0 && (${emitCExpr(expr.right)}) != 0.0) ? 1.0 : 0.0)`;
          if (expr.op === '||') return `(((${emitCExpr(expr.left)}) != 0.0 || (${emitCExpr(expr.right)}) != 0.0) ? 1.0 : 0.0)`;
          if (['==', '!=', '<', '<=', '>', '>='].includes(expr.op)) {
            return `(((${emitCExpr(expr.left)}) ${expr.op} (${emitCExpr(expr.right)})) ? 1.0 : 0.0)`;
          }
          return `(${emitCExpr(expr.left)} ${expr.op} ${emitCExpr(expr.right)})`;
        }
        case 'if_expr':
          return `(((${emitCExpr(expr.cond)}) != 0.0) ? (${emitCExpr(expr.thenBranch)}) : (${emitCExpr(expr.elseBranch)}))`;
        case 'match_expr': {
          const tmpName = `_mgl_m${matchCounter++}`;
          matchDecls.push(`  double ${tmpName} = 0.0;`);
          const scrutC = emitCExpr(expr.scrutinee);
          let chain = `(${emitCExpr(expr.fallback)})`;
          for (let i = expr.arms.length - 1; i >= 0; i -= 1) {
            const arm = expr.arms[i];
            const cond = arm.patterns.map((p) => `${tmpName} == (${emitCExpr(p)})`).join(' || ');
            chain = `((${cond}) ? (${emitCExpr(arm.body)}) : ${chain})`;
          }
          return `(${tmpName} = (${scrutC}), ${chain})`;
        }
        case 'call': {
          const args = expr.args.map(emitCExpr);
          if (!userFnNames.has(expr.callee) && isIntrinsic(expr.callee)) {
            return `${prefix}${expr.callee}(${args.join(', ')})`;
          }
          if (includeFuel) args.push('mgl_fuel');
          return `${prefix}fn_${expr.callee}(${args.join(', ')})`;
        }
      }
    };

    const emitCStmts = (stmts: Stmt[], indent: string) => {
      for (const s of stmts) {
        if (s.kind === 'let') {
          fnBodyLines.push(`${indent}double ${s.name} = ${emitCExpr(s.init)};`);
        } else if (s.kind === 'assign') {
          fnBodyLines.push(`${indent}${s.name} = ${emitCExpr(s.value)};`);
        } else if (s.kind === 'expr_stmt') {
          fnBodyLines.push(`${indent}(void)(${emitCExpr(s.value)});`);
        } else if (s.kind === 'assert') {
          fnBodyLines.push(`${indent}if ((${emitCExpr(s.cond)}) == 0.0) return 0.0;`);
        } else if (s.kind === 'break') {
          fnBodyLines.push(`${indent}break;`);
        } else if (s.kind === 'continue') {
          fnBodyLines.push(`${indent}continue;`);
        } else if (s.kind === 'return') {
          fnBodyLines.push(`${indent}return ${emitCExpr(s.value)};`);
        } else if (s.kind === 'if') {
          fnBodyLines.push(`${indent}if ((${emitCExpr(s.cond)}) != 0.0) {`);
          emitCStmts(s.thenBody, `${indent}  `);
          if (s.elseBody.length > 0) {
            fnBodyLines.push(`${indent}} else {`);
            emitCStmts(s.elseBody, `${indent}  `);
          }
          fnBodyLines.push(`${indent}}`);
        } else if (s.kind === 'while') {
          fnBodyLines.push(`${indent}while ((${emitCExpr(s.cond)}) != 0.0) {`);
          if (includeFuel) {
            fnBodyLines.push(`${indent}  if (mgl_fuel && --(*mgl_fuel) <= 0) return 0.0;`);
          }
          emitCStmts(s.body, `${indent}  `);
          fnBodyLines.push(`${indent}}`);
        } else if (s.kind === 'for_range') {
          const endVar = `_mgl_end_${fnBodyLines.length}`;
          const cmpOp = s.inclusive ? '<=' : '<';
          fnBodyLines.push(`${indent}{`);
          fnBodyLines.push(`${indent}  double ${endVar} = ${emitCExpr(s.end)};`);
          fnBodyLines.push(`${indent}  for (double ${s.iterVar} = ${emitCExpr(s.start)}; ${s.iterVar} ${cmpOp} ${endVar}; ${s.iterVar} += 1.0) {`);
          if (includeFuel) {
            fnBodyLines.push(`${indent}    if (mgl_fuel && --(*mgl_fuel) <= 0) return 0.0;`);
          }
          emitCStmts(s.body, `${indent}    `);
          fnBodyLines.push(`${indent}  }`);
          fnBodyLines.push(`${indent}}`);
        }
      }
    };

    emitCStmts(fn.body, '  ');
    for (const decl of matchDecls) lines.push(decl);
    if (includeFuel) lines.push(`  (void)mgl_fuel;`);
    for (const line of fnBodyLines) lines.push(line);
    if (fn.body.length === 0 || fn.body[fn.body.length - 1]?.kind !== 'return') {
      lines.push(`  return 0.0;`);
    }
    lines.push(`}`);
  }

  const entryFn = optimized.functions.find((f) => f.name === optimized.entryFnName) ?? optimized.functions[0];
  const entryArgs = entryFn.params.map((p) => `double ${p}`).join(', ');
  const entryCallArgs = [
    ...entryFn.params,
    ...(includeFuel ? [`&fuel`] : []),
  ].join(', ');
  lines.push('');
  lines.push(`static inline double ${prefix}run(${entryArgs || 'void'}) {`);
  if (includeFuel) {
    lines.push(`  int32_t fuel = ${DEFAULT_FUEL_LIMIT};`);
  }
  lines.push(`  return ${prefix}fn_${entryFn.name}(${entryCallArgs});`);
  lines.push(`}`);
  lines.push(`#endif /* ${guardMacro} */`);

  return lines.join('\n');
}

// ==================== Web Audiovisual Backend (ES Module, AudioWorklet, SVG, Bundle) ====================

const JS_RESERVED_WORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete',
  'do', 'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if',
  'import', 'in', 'instanceof', 'let', 'new', 'null', 'return', 'super', 'switch', 'this',
  'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'await',
  'implements', 'interface', 'package', 'private', 'protected', 'public', 'static',
  'eval', 'arguments', 'Math', 'Number', 'Error', 'Float64Array', 'WebAssembly',
]);

function safeJsIdent(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_]/g, '_') || 'v';
  if (JS_RESERVED_WORDS.has(cleaned) || cleaned.startsWith('_mgl_')) {
    return `_v_${cleaned}`;
  }
  return cleaned;
}

function escapeXmlText(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatJsFloat(value: number): string {
  if (Object.is(value, -0) || value === 0) return '0';
  return String(value);
}

interface CompiledJsKernelParts {
  optimized: ParsedProgram;
  entryFn: FunctionDecl;
  entryParams: string[];
  helperCode: string;
  bodyCode: string;
  includeFuel: boolean;
}

function compileMungilJsKernelParts(
  source: string,
  includeFuelCheck = true
): CompiledJsKernelParts {
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) {
    throw new Error('Ukuran source melebihi 16 KiB.');
  }
  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const optimized = optimizeProgram(parsed);
  const used = collectProgramIntrinsics(optimized);
  const helperLines: string[] = [];

  if (used.has('abs')) helperLines.push('const _mgl_abs = (x) => Math.abs(x);');
  if (used.has('min')) helperLines.push('const _mgl_min = (a, b) => Math.min(a, b);');
  if (used.has('max')) helperLines.push('const _mgl_max = (a, b) => Math.max(a, b);');
  if (used.has('clamp')) helperLines.push('const _mgl_clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));');
  if (used.has('lerp')) helperLines.push('const _mgl_lerp = (a, b, t) => a + (b - a) * t;');
  if (used.has('sq')) helperLines.push('const _mgl_sq = (x) => x * x;');
  if (used.has('sign')) helperLines.push('const _mgl_sign = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);');
  if (used.has('step')) helperLines.push('const _mgl_step = (e, x) => (x < e ? 0 : 1);');
  if (used.has('fma')) helperLines.push('const _mgl_fma = (a, b, c) => a * b + c;');
  if (used.has('floor')) helperLines.push('const _mgl_floor = (x) => Math.floor(x);');
  if (used.has('ceil')) helperLines.push('const _mgl_ceil = (x) => Math.ceil(x);');
  if (used.has('round')) helperLines.push('const _mgl_round = (x) => Math.floor(x + 0.5);');
  if (used.has('fract')) helperLines.push('const _mgl_fract = (x) => x - Math.floor(x);');
  if (used.has('q16')) helperLines.push('const _mgl_q16 = (x) => Math.trunc(x * 65536) / 65536;');
  if (used.has('rebase')) {
    helperLines.push(
      'const _mgl_rebase = (x, c) => { if (c === 0) throw new Error("Ukuran sel rebase tidak boleh nol."); return x - Math.floor(x / c + 0.5) * c; };'
    );
  }
  if (used.has('sqrt')) {
    helperLines.push(
      'const _mgl_sqrt = (x) => { if (x < 0) throw new Error("Akar kuadrat nilai negatif tidak valid."); return Math.sqrt(x); };'
    );
  }
  if (used.has('step_hash')) {
    helperLines.push(
      'const _mgl_step_hash = (a, b) => {',
      '  const seed = (Math.floor(Math.abs(a)) % 4294967296) >>> 0;',
      '  const tick = (Math.floor(Math.abs(b)) % 4294967296) >>> 0;',
      '  let h = (seed ^ Math.imul(tick ^ 0x9e3779b9, 0x85ebca6b)) >>> 0;',
      '  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;',
      '  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;',
      '};'
    );
  }
  if (used.has('wrap_angle')) {
    helperLines.push('const _mgl_wrap_angle = (r) => r - Math.floor(r / 6.283185307179586 + 0.5) * 6.283185307179586;');
  }
  if (used.has('sin')) {
    helperLines.push(
      'const _mgl_sin = (r) => {',
      '  let t = _mgl_wrap_angle(r);',
      '  if (t > 1.5707963267948966) t = 3.141592653589793 - t;',
      '  else if (t < -1.5707963267948966) t = -3.141592653589793 - t;',
      '  const u = t * t;',
      '  return t + t * u * (-1/6 + u * (1/120 + u * (-1/5040 + u * (1/362880 + u * (-1/39916800 + u * (1/6227020800 - u / 1307674368000))))));',
      '};'
    );
  }
  if (used.has('cos')) {
    helperLines.push('const _mgl_cos = (r) => _mgl_sin(r + 1.5707963267948966);');
  }
  if (used.has('tan')) {
    helperLines.push(
      'const _mgl_tan = (r) => { const c = _mgl_cos(r); if (Math.abs(c) < 1e-12) throw new Error("Asimtot tan(x) tidak terdefinisi."); return _mgl_sin(r) / c; };'
    );
  }
  if (used.has('atan2')) {
    helperLines.push(
      'const _mgl_atan_red = (z) => { const z2 = z * z; return z * (1 + z2 * (-1/3 + z2 * (1/5 + z2 * (-1/7 + z2 * (1/9 + z2 * (-1/11 + z2 * (1/13 + z2 * (-1/15 + z2 * (1/17 - z2/19))))))))); };',
      'const _mgl_atan2 = (y, x) => {',
      '  if (x === 0 && y === 0) return 0;',
      '  const ax = Math.abs(x), ay = Math.abs(y), swap = ay > ax;',
      '  const r = swap ? ax / ay : ay / ax;',
      '  let a = r > 0.41421356237309503 ? 0.7853981633974483 + _mgl_atan_red((r - 1) / (r + 1)) : _mgl_atan_red(r);',
      '  if (swap) a = 1.5707963267948966 - a;',
      '  if (x < 0) a = 3.141592653589793 - a;',
      '  return y < 0 ? -a : a;',
      '};'
    );
  }
  if (used.has('hypot')) helperLines.push('const _mgl_hypot = (a, b) => _mgl_sqrt(a * a + b * b);');
  if (used.has('dot2')) helperLines.push('const _mgl_dot2 = (ax, ay, bx, by) => ax * bx + ay * by;');
  if (used.has('dist2')) {
    helperLines.push('const _mgl_dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return _mgl_sqrt(dx * dx + dy * dy); };');
  }
  if (used.has('smoothstep')) {
    helperLines.push(
      'const _mgl_smoothstep = (e0, e1, x) => { const span = e1 - e0; if (span === 0) return x >= e1 ? 1 : 0; const t = _mgl_clamp((x - e0) / span, 0, 1); return t * t * (3 - 2 * t); };'
    );
  }
  if (used.has('deriv_step')) {
    helperLines.push(
      'const _mgl_deriv_step = (prev, next, dt) => { if (dt === 0) throw new Error("Delta waktu dt untuk deriv_step tidak boleh nol."); return (next - prev) / dt; };'
    );
  }
  if (used.has('integ_step')) helperLines.push('const _mgl_integ_step = (s, r, dt) => s + r * dt;');

  const userFnNames = new Set(optimized.functions.map((f) => f.name));
  const fnLines: string[] = [];

  for (const fn of optimized.functions) {
    const safeParams = fn.params.map(safeJsIdent);
    const sig = [...safeParams, ...(includeFuelCheck ? ['_mgl_fuel'] : [])].join(', ');
    fnLines.push(`function _mgl_fn_${fn.name}(${sig}) {`);
    let matchCounter = 0;

    const emitJsExpr = (expr: Expr): string => {
      switch (expr.kind) {
        case 'number':
          return formatJsFloat(expr.value);
        case 'var':
          return safeJsIdent(expr.name);
        case 'unary':
          return expr.op === '-'
            ? `(-(${emitJsExpr(expr.value)}))`
            : `(((${emitJsExpr(expr.value)}) === 0) ? 1 : 0)`;
        case 'binary': {
          const l = emitJsExpr(expr.left);
          const r = emitJsExpr(expr.right);
          if (expr.op === '&&') return `(((${l}) !== 0 && (${r}) !== 0) ? 1 : 0)`;
          if (expr.op === '||') return `(((${l}) !== 0 || (${r}) !== 0) ? 1 : 0)`;
          if (expr.op === '==') return `(((${l}) === (${r})) ? 1 : 0)`;
          if (expr.op === '!=') return `(((${l}) !== (${r})) ? 1 : 0)`;
          if (['<', '<=', '>', '>='].includes(expr.op)) {
            return `(((${l}) ${expr.op} (${r})) ? 1 : 0)`;
          }
          if (expr.op === '/') {
            return `((() => { const _a = ${l}; const _b = ${r}; if (_b === 0) throw new Error("Pembagian dengan nol."); return _a / _b; })())`;
          }
          if (expr.op === '%') {
            return `((() => { const _a = ${l}; const _b = ${r}; if (_b === 0) throw new Error("Modulo dengan nol."); return _a % _b; })())`;
          }
          return `(${l} ${expr.op} ${r})`;
        }
        case 'if_expr':
          return `(((${emitJsExpr(expr.cond)}) !== 0) ? (${emitJsExpr(expr.thenBranch)}) : (${emitJsExpr(expr.elseBranch)}))`;
        case 'match_expr': {
          const tmp = `_mgl_m${matchCounter++}`;
          const scrut = emitJsExpr(expr.scrutinee);
          let chain = `(${emitJsExpr(expr.fallback)})`;
          for (let i = expr.arms.length - 1; i >= 0; i -= 1) {
            const arm = expr.arms[i];
            const cond = arm.patterns.map((p) => `${tmp} === (${emitJsExpr(p)})`).join(' || ');
            chain = `((${cond}) ? (${emitJsExpr(arm.body)}) : ${chain})`;
          }
          return `((() => { const ${tmp} = (${scrut}); return ${chain}; })())`;
        }
        case 'call': {
          const args = expr.args.map(emitJsExpr);
          if (!userFnNames.has(expr.callee) && isIntrinsic(expr.callee)) {
            return `_mgl_${expr.callee}(${args.join(', ')})`;
          }
          if (includeFuelCheck) args.push('_mgl_fuel');
          return `_mgl_fn_${expr.callee}(${args.join(', ')})`;
        }
      }
    };

    const emitJsStmts = (stmts: Stmt[], indent: string) => {
      for (const s of stmts) {
        if (s.kind === 'let') {
          fnLines.push(`${indent}${s.mutable ? 'let' : 'const'} ${safeJsIdent(s.name)} = ${emitJsExpr(s.init)};`);
        } else if (s.kind === 'assign') {
          fnLines.push(`${indent}${safeJsIdent(s.name)} = ${emitJsExpr(s.value)};`);
        } else if (s.kind === 'expr_stmt') {
          fnLines.push(`${indent}${emitJsExpr(s.value)};`);
        } else if (s.kind === 'assert') {
          fnLines.push(`${indent}if ((${emitJsExpr(s.cond)}) === 0) throw new Error("TRAP: assert gagal.");`);
        } else if (s.kind === 'break') {
          fnLines.push(`${indent}break;`);
        } else if (s.kind === 'continue') {
          fnLines.push(`${indent}continue;`);
        } else if (s.kind === 'return') {
          fnLines.push(`${indent}return ${emitJsExpr(s.value)};`);
        } else if (s.kind === 'if') {
          fnLines.push(`${indent}if ((${emitJsExpr(s.cond)}) !== 0) {`);
          emitJsStmts(s.thenBody, `${indent}  `);
          if (s.elseBody.length > 0) {
            fnLines.push(`${indent}} else {`);
            emitJsStmts(s.elseBody, `${indent}  `);
          }
          fnLines.push(`${indent}}`);
        } else if (s.kind === 'while') {
          fnLines.push(`${indent}while ((${emitJsExpr(s.cond)}) !== 0) {`);
          if (includeFuelCheck) {
            fnLines.push(`${indent}  if (--_mgl_fuel[0] <= 0) throw new Error("Batas fuel terlampaui.");`);
          }
          emitJsStmts(s.body, `${indent}  `);
          fnLines.push(`${indent}}`);
        } else if (s.kind === 'for_range') {
          const endVar = `_mgl_end_${fnLines.length}`;
          const cmpOp = s.inclusive ? '<=' : '<';
          const iv = safeJsIdent(s.iterVar);
          fnLines.push(`${indent}{`);
          fnLines.push(`${indent}  const ${endVar} = ${emitJsExpr(s.end)};`);
          fnLines.push(`${indent}  for (let ${iv} = ${emitJsExpr(s.start)}; ${iv} ${cmpOp} ${endVar}; ${iv} += 1) {`);
          if (includeFuelCheck) {
            fnLines.push(`${indent}    if (--_mgl_fuel[0] <= 0) throw new Error("Batas fuel terlampaui.");`);
          }
          emitJsStmts(s.body, `${indent}    `);
          fnLines.push(`${indent}  }`);
          fnLines.push(`${indent}}`);
        }
      }
    };

    emitJsStmts(fn.body, '  ');
    if (fn.body.length === 0 || fn.body[fn.body.length - 1]?.kind !== 'return') {
      fnLines.push('  return 0;');
    }
    fnLines.push('}');
  }

  const entryFn = optimized.functions.find((f) => f.name === optimized.entryFnName) ?? optimized.functions[0];
  return {
    optimized,
    entryFn,
    entryParams: entryFn.params.map(safeJsIdent),
    helperCode: helperLines.join('\n'),
    bodyCode: fnLines.join('\n'),
    includeFuel: includeFuelCheck,
  };
}

/**
 * Emit a zero-dependency ES Module (.js) for modern browsers, Node.js, Deno, and Web Workers.
 * Includes optional WASM32 runtime loader with automatic pure-JS fallback and waveform sampling helper.
 */
export function emitMungilWebJsModule(
  source: string,
  options: { includeFuelCheck?: boolean; fuelLimit?: number; title?: string } = {}
): string {
  const includeFuel = options.includeFuelCheck !== false;
  const fuelLimit = Math.max(100, Math.min(options.fuelLimit ?? DEFAULT_FUEL_LIMIT, MAX_FUEL_LIMIT));
  const kernel = compileMungilJsKernelParts(source, includeFuel);
  const sig = kernel.entryParams.map((p) => `${p} = 0`).join(', ');
  const callArgs = [...kernel.entryParams, ...(includeFuel ? [`[${fuelLimit}]`] : [])].join(', ');
  const metaObj = {
    languageVersion: MUNGIL_LANGUAGE_VERSION,
    title: (options.title || 'Mungil Web Kernel').slice(0, 80),
    entry: kernel.entryFn.name,
    params: kernel.entryFn.params,
    capabilities: kernel.optimized.capabilities,
  };

  return [
    `// Mungil v${MUNGIL_LANGUAGE_VERSION} Zero-Dependency Web ES Module`,
    `export const MUNGIL_META = ${JSON.stringify(metaObj)};`,
    '',
    kernel.helperCode,
    kernel.helperCode ? '' : '',
    kernel.bodyCode,
    '',
    `export function run(${sig}) {`,
    `  const out = _mgl_fn_${kernel.entryFn.name}(${callArgs});`,
    '  if (!Number.isFinite(out)) throw new Error("Hasil Mungil bukan angka finite.");',
    '  return out;',
    '}',
    '',
    'export function sampleWave(sampleCount = 128, mod = 0.5) {',
    '  const count = Math.max(16, Math.min(2048, Math.floor(sampleCount)));',
    '  const out = new Float32Array(count);',
    '  const arity = MUNGIL_META.params.length;',
    '  for (let i = 0; i < count; i += 1) {',
    '    const phase = (i / count) * 6.283185307179586;',
    '    const args = arity === 0 ? [] : arity === 1 ? [phase] : [phase, mod, ...new Array(Math.max(0, arity - 2)).fill(0)];',
    '    let v = 0;',
    '    try { v = run(...args); } catch { v = 0; }',
    '    out[i] = Number.isFinite(v) ? v : 0;',
    '  }',
    '  return out;',
    '}',
    '',
    'export async function createMungilWebModule(wasmBytes) {',
    '  if (wasmBytes && typeof WebAssembly !== "undefined" && typeof WebAssembly.instantiate === "function") {',
    '    try {',
    '      const raw = wasmBytes instanceof Uint8Array ? wasmBytes.slice().buffer : wasmBytes;',
    '      const { instance } = await WebAssembly.instantiate(raw, {});',
    '      if (typeof instance.exports.run === "function") {',
    '        return { backend: "wasm32-mvp", meta: MUNGIL_META, run: instance.exports.run };',
    '      }',
    '    } catch {',
    '      // Fallback cleanly to deterministic JS backend',
    '    }',
    '  }',
    '  return { backend: "js-esm", meta: MUNGIL_META, run };',
    '}',
    '',
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

/**
 * Emit a standards-compliant Web Audio API AudioWorkletProcessor (.js) driven directly
 * by the compiled Mungil kernel for click-free, finite-guarded sample-by-sample synthesis.
 */
export function emitMungilWebAudioWorklet(
  source: string,
  options: { processorName?: string; sampleRateHint?: number } = {}
): string {
  const safeProcessor =
    (options.processorName || 'mungil-av-synth')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || 'mungil-av-synth';
  const kernel = compileMungilJsKernelParts(source, true);
  const arity = kernel.entryFn.params.length;
  const callArgs = [...kernel.entryParams, `[4096]`].join(', ');
  const rateHint = Math.max(8000, Math.min(96000, Math.floor(options.sampleRateHint ?? 48000)));

  return [
    `// Mungil v${MUNGIL_LANGUAGE_VERSION} Web AudioWorkletProcessor (${safeProcessor})`,
    kernel.helperCode,
    kernel.bodyCode,
    '',
    `function _mgl_eval(${kernel.entryParams.map((p) => `${p} = 0`).join(', ')}) {`,
    `  return _mgl_fn_${kernel.entryFn.name}(${callArgs});`,
    '}',
    '',
    'class MungilSynthProcessor extends AudioWorkletProcessor {',
    '  static get parameterDescriptors() {',
    '    return [',
    '      { name: "frequency", defaultValue: 220, minValue: 20, maxValue: 2000, automationRate: "k-rate" },',
    '      { name: "gain", defaultValue: 0.22, minValue: 0, maxValue: 0.85, automationRate: "k-rate" },',
    '      { name: "mod", defaultValue: 0.65, minValue: -4, maxValue: 4, automationRate: "k-rate" },',
    '    ];',
    '  }',
    '  constructor() {',
    '    super();',
    '    this._phase = 0;',
    '    this._env = 0;',
    '    this._playing = true;',
    '    this._extra = [];',
    `    this._arity = ${arity};`,
    '    this.port.onmessage = (event) => {',
    '      const data = event && event.data;',
    '      if (!data || typeof data !== "object") return;',
    '      if (typeof data.playing === "boolean") this._playing = data.playing;',
    '      if (Array.isArray(data.extraParams)) this._extra = data.extraParams.filter((n) => Number.isFinite(n));',
    '    };',
    '  }',
    '  process(_inputs, outputs, parameters) {',
    '    const output = outputs[0];',
    '    if (!output || output.length === 0) return true;',
    '    const ch0 = output[0];',
    `    const sr = typeof sampleRate === "number" && sampleRate > 0 ? sampleRate : ${rateHint};`,
    '    const freq = parameters.frequency[0] || 220;',
    '    const targetGain = this._playing ? (parameters.gain[0] || 0) : 0;',
    '    const mod = parameters.mod[0] || 0;',
    '    const step = (6.283185307179586 * freq) / sr;',
    '    for (let i = 0; i < ch0.length; i += 1) {',
    '      this._env += (targetGain - this._env) * 0.008;',
    '      this._phase = (this._phase + step) % 6.283185307179586;',
    '      let raw = 0;',
    '      try {',
    '        if (this._arity === 0) raw = Math.sin(this._phase) * Math.tanh(_mgl_eval() * 0.02);',
    '        else if (this._arity === 1) raw = _mgl_eval(this._phase);',
    '        else raw = _mgl_eval(this._phase, mod, ...this._extra);',
    '      } catch { raw = 0; }',
    '      const safe = Number.isFinite(raw) ? (Math.abs(raw) > 1 ? Math.tanh(raw) : raw) : 0;',
    '      const sample = safe * this._env;',
    '      for (let c = 0; c < output.length; c += 1) output[c][i] = sample;',
    '    }',
    '    return true;',
    '  }',
    '}',
    '',
    `registerProcessor(${JSON.stringify(safeProcessor)}, MungilSynthProcessor);`,
    '',
  ].join('\n');
}

/**
 * Emit a crisp, zero-script, zero-external-URL procedural SVG waveform layer (.svg)
 * sampled directly from the compiled Mungil MGB2 bytecode.
 */
export function emitMungilWebSvgLayer(
  source: string,
  options: { width?: number; height?: number; title?: string; params?: number[]; samples?: number } = {}
): string {
  const width = Math.max(240, Math.min(1280, Math.floor(options.width ?? 640)));
  const height = Math.max(120, Math.min(640, Math.floor(options.height ?? 220)));
  const samples = Math.max(24, Math.min(256, Math.floor(options.samples ?? 96)));
  const title = escapeXmlText((options.title || `Mungil v${MUNGIL_LANGUAGE_VERSION} Waveform`).slice(0, 64));

  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const entryFn = parsed.functions.find((f) => f.name === parsed.entryFnName) ?? parsed.functions[0];
  const arity = entryFn.params.length;
  const compiled = compileMungilOptimized(source, { params: options.params ?? new Array(arity).fill(0.5) });
  const baseParams = options.params ? [...options.params] : new Array(arity).fill(0.5);

  const values: number[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const phase = t * MUNGIL_TWO_PI;
    const callArgs =
      arity === 0
        ? []
        : arity === 1
        ? [phase]
        : [phase, ...baseParams.slice(1, arity).concat(new Array(Math.max(0, arity - 1 - Math.max(0, baseParams.length - 1))).fill(0.5))];
    let v = 0;
    try {
      v = runMungilBytecode(compiled.compactBytecode, { params: callArgs });
    } catch {
      v = 0;
    }
    values.push(Number.isFinite(v) ? v : 0);
  }

  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (Math.abs(maxV - minV) < 1e-9) {
    minV -= 1;
    maxV += 1;
  }
  const padX = 28;
  const padY = 26;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const mapX = (i: number) => (padX + (i / samples) * plotW).toFixed(2);
  const mapY = (v: number) => (padY + (1 - (v - minV) / (maxV - minV)) * plotH).toFixed(2);

  const points = values.map((v, i) => `${mapX(i)},${mapY(v)}`);
  const linePath = `M ${points.join(' L ')}`;
  const midY = (padY + plotH * 0.5).toFixed(2);
  const bottomY = (padY + plotH).toFixed(2);
  const areaPath = `${linePath} L ${mapX(samples)},${bottomY} L ${mapX(0)},${bottomY} Z`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${title}">`,
    `  <title>${title}</title>`,
    `  <desc>Procedural waveform generated from Mungil v${MUNGIL_LANGUAGE_VERSION} (${compiled.compactBytecode.byteLength}B MGB2 / ${compiled.wasmBytes}B WASM32)</desc>`,
    '  <defs>',
    '    <linearGradient id="mglBg" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#070c16"/>',
    '      <stop offset="100%" stop-color="#0f1b2e"/>',
    '    </linearGradient>',
    '    <linearGradient id="mglStroke" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0%" stop-color="#38bdf8"/>',
    '      <stop offset="55%" stop-color="#a4f36c"/>',
    '      <stop offset="100%" stop-color="#34d399"/>',
    '    </linearGradient>',
    '    <linearGradient id="mglFill" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#a4f36c" stop-opacity="0.28"/>',
    '      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02"/>',
    '    </linearGradient>',
    '  </defs>',
    `  <rect width="${width}" height="${height}" rx="14" fill="url(#mglBg)"/>`,
    `  <line x1="${padX}" y1="${midY}" x2="${width - padX}" y2="${midY}" stroke="#1e293b" stroke-width="1" stroke-dasharray="4 4"/>`,
    `  <line x1="${padX}" y1="${padY}" x2="${width - padX}" y2="${padY}" stroke="#152238" stroke-width="1"/>`,
    `  <line x1="${padX}" y1="${bottomY}" x2="${width - padX}" y2="${bottomY}" stroke="#152238" stroke-width="1"/>`,
    `  <path d="${areaPath}" fill="url(#mglFill)"/>`,
    `  <path d="${linePath}" fill="none" stroke="url(#mglStroke)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`,
    `  <text x="${padX}" y="${padY - 9}" fill="#94a3b8" font-family="ui-monospace,monospace" font-size="11">${title}</text>`,
    `  <text x="${width - padX}" y="${padY - 9}" fill="#a4f36c" text-anchor="end" font-family="ui-monospace,monospace" font-size="10">MGB2 ${compiled.compactBytecode.byteLength}B · WASM ${compiled.wasmBytes}B</text>`,
    `  <text x="${padX}" y="${height - 8}" fill="#64748b" font-family="ui-monospace,monospace" font-size="10">min ${minV.toFixed(3)}</text>`,
    `  <text x="${width - padX}" y="${height - 8}" fill="#64748b" text-anchor="end" font-family="ui-monospace,monospace" font-size="10">max ${maxV.toFixed(3)}</text>`,
    '</svg>',
  ].join('\n');
}

// ==================== Web Audio (WAV), Web Image (PNG), Web Video (VTT/WebM) & WebGL 2D/3D (GLSL) ====================

function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc ^= data[i];
    for (let b = 0; b < 8; b += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32Bytes(data: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i += 1) {
    a = (a + data[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function makePngChunk(typeAscii: string, payload: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + payload.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, payload.length, false);
  for (let i = 0; i < 4; i += 1) chunk[4 + i] = typeAscii.charCodeAt(i);
  chunk.set(payload, 8);
  const crc = crc32Bytes(chunk.subarray(4, 8 + payload.length));
  view.setUint32(8 + payload.length, crc, false);
  return chunk;
}

function encodeRgbaPng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const stride = 1 + width * 4;
  const raw = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowOff = y * stride;
    raw[rowOff] = 0; // filter type None
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowOff + 1);
  }

  // Zlib stream using uncompressed DEFLATE stored blocks (max 65535 B per block)
  const blocks: Uint8Array[] = [];
  let offset = 0;
  while (offset < raw.length) {
    const len = Math.min(65535, raw.length - offset);
    const isFinal = offset + len >= raw.length ? 1 : 0;
    const hdr = new Uint8Array(5);
    hdr[0] = isFinal;
    hdr[1] = len & 0xff;
    hdr[2] = (len >>> 8) & 0xff;
    const nlen = (~len) & 0xffff;
    hdr[3] = nlen & 0xff;
    hdr[4] = (nlen >>> 8) & 0xff;
    blocks.push(hdr);
    blocks.push(raw.subarray(offset, offset + len));
    offset += len;
  }
  const zlibBodyLen = blocks.reduce((sum, part) => sum + part.length, 0);
  const zlibStream = new Uint8Array(2 + zlibBodyLen + 4);
  zlibStream[0] = 0x78;
  zlibStream[1] = 0x01;
  let pos = 2;
  for (const part of blocks) {
    zlibStream.set(part, pos);
    pos += part.length;
  }
  new DataView(zlibStream.buffer).setUint32(pos, adler32Bytes(raw), false);

  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', zlibStream);
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let outPos = 0;
  for (const part of [signature, ihdrChunk, idatChunk, iendChunk]) {
    out.set(part, outPos);
    outPos += part.length;
  }
  return out;
}

/**
 * Synthesize a standards-compliant 16-bit mono PCM RIFF/WAVE (.wav) buffer
 * directly from the compiled Mungil MGB2 bytecode with click-free ADSR fade.
 */
export function emitMungilWebWavBytes(
  source: string,
  options: { sampleRate?: number; durationSec?: number; frequency?: number; mod?: number; gain?: number } = {}
): Uint8Array {
  const sampleRate = Math.max(8000, Math.min(48000, Math.floor(options.sampleRate ?? 22050)));
  const durationSec = Math.max(0.2, Math.min(6, options.durationSec ?? 1.25));
  const frequency = Math.max(40, Math.min(2000, options.frequency ?? 220));
  const mod = Number.isFinite(options.mod) ? (options.mod as number) : 0.75;
  const gain = Math.max(0.05, Math.min(0.9, options.gain ?? 0.45));
  const frameCount = Math.floor(sampleRate * durationSec);

  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const entryFn = parsed.functions.find((f) => f.name === parsed.entryFnName) ?? parsed.functions[0];
  const arity = entryFn.params.length;
  const compiled = compileMungilOptimized(source, { params: new Array(arity).fill(0.5) });

  const dataByteLen = frameCount * 2;
  const wav = new Uint8Array(44 + dataByteLen);
  const view = new DataView(wav.buffer);
  const writeAscii = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) wav[off + i] = str.charCodeAt(i);
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLen, true);

  const phaseStep = (MUNGIL_TWO_PI * frequency) / sampleRate;
  const fadeSamples = Math.min(Math.floor(frameCount * 0.12), Math.floor(sampleRate * 0.04));
  let phase = 0;
  for (let i = 0; i < frameCount; i += 1) {
    phase = (phase + phaseStep) % MUNGIL_TWO_PI;
    const args =
      arity === 0
        ? []
        : arity === 1
        ? [phase]
        : [phase, mod, ...new Array(Math.max(0, arity - 2)).fill(0)];
    let raw = 0;
    try {
      raw = runMungilBytecode(compiled.compactBytecode, { params: args });
    } catch {
      raw = 0;
    }
    const bounded = Number.isFinite(raw)
      ? arity === 0
        ? Math.sin(phase) * Math.tanh(raw * 0.02)
        : Math.abs(raw) > 1
        ? Math.tanh(raw)
        : raw
      : 0;
    let env = 1;
    if (i < fadeSamples) env = i / Math.max(1, fadeSamples);
    else if (i > frameCount - fadeSamples) env = (frameCount - i) / Math.max(1, fadeSamples);
    const pcm = Math.max(-32767, Math.min(32767, Math.round(bounded * env * gain * 32767)));
    view.setInt16(44 + i * 2, pcm, true);
  }
  return wav;
}

/**
 * Synthesize a deterministic, zero-dependency 2-channel stereo binaural 3D surround ambient WAV (.wav)
 * directly from the compiled Mungil MGB2 bytecode (ITD delay + ILD cosine/sine panning + orbiting harmonic beds
 * + filtered atmospheric wind + procedural stereo echo decay).
 */
export function emitMungilWebSurroundWavBytes(
  source: string,
  options: {
    sampleRate?: number;
    durationSec?: number;
    baseFreq?: number;
    mod?: number;
    gain?: number;
    spatialMode?: 'surround-360' | 'front-stage' | 'dome-ambient';
  } = {}
): Uint8Array {
  const sampleRate = Math.max(8000, Math.min(48000, Math.floor(options.sampleRate ?? 22050)));
  const durationSec = Math.max(0.5, Math.min(8, Number.isFinite(options.durationSec) ? (options.durationSec as number) : 3.0));
  const baseFreq = Math.max(55, Math.min(440, Number.isFinite(options.baseFreq) ? (options.baseFreq as number) : 110));
  const mod = Number.isFinite(options.mod) ? (options.mod as number) : 0.75;
  const gain = Math.max(0.05, Math.min(0.95, Number.isFinite(options.gain) ? (options.gain as number) : 0.58));
  const spatialMode = options.spatialMode ?? 'surround-360';
  const frameCount = Math.floor(sampleRate * durationSec);

  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const entryFn = parsed.functions.find((f) => f.name === parsed.entryFnName) ?? parsed.functions[0];
  const arity = entryFn.params.length;
  const compiled = compileMungilOptimized(source, { params: new Array(arity).fill(0.5) });

  // Precompute a compact single-cycle wavetable from MGB2 for fast, deterministic multi-layer ambient DSP
  const tableSize = 512;
  const table = new Float32Array(tableSize);
  for (let k = 0; k < tableSize; k += 1) {
    const phase = (k / tableSize) * MUNGIL_TWO_PI;
    const args =
      arity === 0
        ? []
        : arity === 1
        ? [phase]
        : [phase, mod, ...new Array(Math.max(0, arity - 2)).fill(0)];
    let raw = 0;
    try {
      raw = runMungilBytecode(compiled.compactBytecode, { params: args });
    } catch {
      raw = 0;
    }
    const safe = Number.isFinite(raw) ? raw : 0;
    table[k] = arity === 0 ? Math.sin(phase) * (0.5 + 0.4 * Math.tanh(safe * 0.02)) : Math.abs(safe) > 1 ? Math.tanh(safe) : safe;
  }

  const sampleTable = (phase: number): number => {
    const norm = ((phase % MUNGIL_TWO_PI) + MUNGIL_TWO_PI) % MUNGIL_TWO_PI;
    const fIdx = (norm / MUNGIL_TWO_PI) * tableSize;
    const i0 = Math.floor(fIdx) % tableSize;
    const i1 = (i0 + 1) % tableSize;
    const frac = fIdx - Math.floor(fIdx);
    return table[i0] * (1 - frac) + table[i1] * frac;
  };

  // Stereo interleaved 16-bit PCM RIFF/WAVE header (numChannels = 2, byteRate = sampleRate * 4)
  const dataByteLen = frameCount * 4;
  const wav = new Uint8Array(44 + dataByteLen);
  const view = new DataView(wav.buffer);
  const writeAscii = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) wav[off + i] = str.charCodeAt(i);
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 2, true); // stereo (binaural L/R)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLen, true);

  // Binaural ITD delay buffers (up to ~0.75ms head-shadow delay + ambient stereo echo lines)
  const maxItd = Math.max(18, Math.ceil(sampleRate * 0.00085));
  const echoLenL = Math.max(256, Math.floor(sampleRate * 0.21));
  const echoLenR = Math.max(256, Math.floor(sampleRate * 0.27));
  const echoL = new Float32Array(echoLenL);
  const echoR = new Float32Array(echoLenR);
  const monoDelay = new Float32Array(maxItd * 2);
  let itdIdx = 0;
  let eIdxL = 0;
  let eIdxR = 0;

  // Deterministic PRNG for silky pink-filtered atmospheric air bed
  let seed = 0x5f3759df;
  let pink0 = 0;
  let pink1 = 0;
  const nextNoise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    pink0 = 0.94 * pink0 + white * 0.06;
    pink1 = 0.85 * pink1 + pink0 * 0.15;
    return pink1 * 1.45;
  };

  let pDrone = 0;
  let pFifth = 0;
  let pShimmer = 0;
  const fadeSamples = Math.min(Math.floor(frameCount * 0.12), Math.floor(sampleRate * 0.12));

  for (let i = 0; i < frameCount; i += 1) {
    const t = i / sampleRate;
    const normT = t / durationSec;
    const slowAngle =
      spatialMode === 'front-stage'
        ? Math.sin(normT * MUNGIL_TWO_PI) * 1.05
        : spatialMode === 'dome-ambient'
        ? normT * MUNGIL_TWO_PI * 0.75 + Math.sin(t * 1.3) * 0.55
        : normT * MUNGIL_TWO_PI;
    const oppAngle = -slowAngle * 0.85 + 1.4;
    const airAngle = slowAngle * 1.35 + 2.4;

    pDrone = (pDrone + (MUNGIL_TWO_PI * baseFreq) / sampleRate) % MUNGIL_TWO_PI;
    pFifth = (pFifth + (MUNGIL_TWO_PI * baseFreq * 1.498) / sampleRate) % MUNGIL_TWO_PI;
    pShimmer = (pShimmer + (MUNGIL_TWO_PI * baseFreq * 2.004) / sampleRate) % MUNGIL_TWO_PI;

    const lfo = 0.72 + 0.28 * Math.sin(t * 0.85 * MUNGIL_TWO_PI * 0.35);
    const drone = sampleTable(pDrone) * 0.48 * lfo;
    const fifth = sampleTable(pFifth) * 0.24;
    const shimmer = (Math.sin(pShimmer) * 0.6 + sampleTable(pShimmer * 0.5) * 0.4) * 0.18;
    const air = nextNoise() * (0.14 + 0.06 * Math.sin(t * 0.9));

    // Write current drone into tiny ITD delay ring for realistic binaural ear arrival offset
    const writeHead = itdIdx % monoDelay.length;
    monoDelay[writeHead] = drone + fifth;
    const itdShift = Math.round(Math.sin(slowAngle) * (maxItd * 0.75));
    const leftDelayOff = Math.max(0, Math.min(maxItd, Math.max(0, itdShift)));
    const rightDelayOff = Math.max(0, Math.min(maxItd, Math.max(0, -itdShift)));
    const dL = monoDelay[(writeHead - leftDelayOff + monoDelay.length) % monoDelay.length];
    const dR = monoDelay[(writeHead - rightDelayOff + monoDelay.length) % monoDelay.length];
    itdIdx += 1;

    // Constant-power ILD panning + rear depth attenuation
    const rearFactor = (angle: number) => 0.78 + 0.22 * Math.cos(angle);
    const panGain = (angle: number): [number, number] => {
      const p = (Math.sin(angle) + 1) * 0.25 * Math.PI;
      const depth = rearFactor(angle);
      return [Math.cos(p) * depth, Math.sin(p) * depth];
    };

    const [g1L, g1R] = panGain(slowAngle);
    const [g2L, g2R] = panGain(oppAngle);
    const [g3L, g3R] = panGain(airAngle);

    const dryL = dL * g1L + shimmer * g2L + air * g3L;
    const dryR = dR * g1R + shimmer * g2R + air * g3R;

    // Cross-fed stereo ambient tail (simulates procedural ConvolverNode room decay)
    const tailL = echoL[eIdxL];
    const tailR = echoR[eIdxR];
    echoL[eIdxL] = dryL * 0.52 + tailR * 0.34;
    echoR[eIdxR] = dryR * 0.52 + tailL * 0.34;
    eIdxL = (eIdxL + 1) % echoLenL;
    eIdxR = (eIdxR + 1) % echoLenR;

    let env = 1;
    if (i < fadeSamples) env = i / Math.max(1, fadeSamples);
    else if (i > frameCount - fadeSamples) env = (frameCount - i) / Math.max(1, fadeSamples);

    const outL = Math.tanh((dryL * 0.74 + tailL * 0.38) * 1.15) * env * gain;
    const outR = Math.tanh((dryR * 0.74 + tailR * 0.38) * 1.15) * env * gain;

    const off = 44 + i * 4;
    view.setInt16(off, Math.max(-32767, Math.min(32767, Math.round(outL * 32767))), true);
    view.setInt16(off + 2, Math.max(-32767, Math.min(32767, Math.round(outR * 32767))), true);
  }
  return wav;
}

/**
 * Render a deterministic, zero-dependency RGBA PNG (.png) procedural web image
 * directly from the compiled Mungil MGB2 bytecode.
 */
export function emitMungilWebPngBytes(
  source: string,
  options: { width?: number; height?: number; mod?: number } = {}
): Uint8Array {
  const width = Math.max(64, Math.min(512, Math.floor(options.width ?? 256)));
  const height = Math.max(64, Math.min(320, Math.floor(options.height ?? 144)));
  const mod = Number.isFinite(options.mod) ? (options.mod as number) : 0.8;

  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const entryFn = parsed.functions.find((f) => f.name === parsed.entryFnName) ?? parsed.functions[0];
  const arity = entryFn.params.length;
  const compiled = compileMungilOptimized(source, { params: new Array(arity).fill(0.5) });

  // Sample horizontal wave once per column for fast, deterministic texture synthesis
  const waveCols = new Float32Array(width);
  let minV = Infinity;
  let maxV = -Infinity;
  for (let x = 0; x < width; x += 1) {
    const phase = (x / width) * MUNGIL_TWO_PI;
    const args =
      arity === 0
        ? []
        : arity === 1
        ? [phase]
        : [phase, mod, ...new Array(Math.max(0, arity - 2)).fill(0)];
    let v = 0;
    try {
      v = runMungilBytecode(compiled.compactBytecode, { params: args });
    } catch {
      v = 0;
    }
    const safe = Number.isFinite(v) ? v : 0;
    waveCols[x] = safe;
    if (safe < minV) minV = safe;
    if (safe > maxV) maxV = safe;
  }
  const span = Math.max(maxV - minV, 1e-4);

  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const ny = y / (height - 1);
    const invNy = 1 - ny;
    for (let x = 0; x < width; x += 1) {
      const nx = x / (width - 1);
      const normW = (waveCols[x] - minV) / span;
      const dist = Math.abs(invNy - (0.14 + normW * 0.72));
      const glow = Math.exp(-dist * dist * 58);
      const core = Math.exp(-dist * dist * 720);
      const interference = 0.5 + 0.5 * Math.sin((nx * 6 + ny * 3 + normW * 2.2) * MUNGIL_TWO_PI);
      const grid = (x % 32 === 0 || y % 32 === 0) ? 14 : 0;

      const bgR = 7 + ny * 10 + interference * 12 + grid;
      const bgG = 12 + ny * 18 + interference * 22 + grid;
      const bgB = 24 + (1 - nx) * 26 + interference * 28 + grid;

      const r = bgR + glow * 52 + core * 145;
      const g = bgG + glow * 165 + core * 220;
      const b = bgB + glow * 115 + core * 95;

      const off = (y * width + x) * 4;
      rgba[off] = Math.max(0, Math.min(255, Math.round(r)));
      rgba[off + 1] = Math.max(0, Math.min(255, Math.round(g)));
      rgba[off + 2] = Math.max(0, Math.min(255, Math.round(b)));
      rgba[off + 3] = 255;
    }
  }
  return encodeRgbaPng(width, height, rgba);
}

const GLSL_RESERVED_WORDS = new Set([
  'attribute', 'const', 'uniform', 'varying', 'break', 'continue', 'do', 'for', 'while',
  'if', 'else', 'in', 'out', 'inout', 'float', 'int', 'void', 'bool', 'true', 'false',
  'lowp', 'mediump', 'highp', 'precision', 'invariant', 'discard', 'return', 'mat2', 'mat3',
  'mat4', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'bvec2', 'bvec3', 'bvec4',
  'sampler2D', 'samplerCube', 'struct', 'main', 'uv', 'mod', 'sin', 'cos', 'tan', 'abs',
  'min', 'max', 'clamp', 'mix', 'step', 'smoothstep', 'floor', 'ceil', 'fract', 'sign',
  'sqrt', 'pow', 'exp', 'log', 'dot', 'length', 'distance', 'normalize', 'reflect', 'refract',
  'layout', 'flat', 'centroid', 'switch', 'case', 'default', 'class', 'new', 'delete', 'this',
  'texture', 'sample', 'input', 'output', 'filter', 'union', 'typedef', 'extern', 'static',
]);

function safeGlslIdent(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_]/g, '_') || 'v';
  if (GLSL_RESERVED_WORDS.has(cleaned) || cleaned.startsWith('_mgl_') || cleaned.includes('__')) {
    return `_v_${cleaned.replace(/__/g, '_')}`;
  }
  return cleaned;
}

function formatGlslFloat(value: number): string {
  if (!Number.isFinite(value) || Object.is(value, -0) || value === 0) return '0.0';
  const str = Number(value.toPrecision(9)).toString();
  if (/[eE]/.test(str)) {
    const fixed = value.toFixed(Math.abs(value) < 1e-4 ? 8 : 6).replace(/0+$/, '');
    return fixed.endsWith('.') ? `${fixed}0` : fixed;
  }
  return str.includes('.') ? str : `${str}.0`;
}

function compileMungilGlslKernel(source: string): {
  optimized: ParsedProgram;
  entryFn: FunctionDecl;
  usedIntrinsics: string[];
  glslCode: string;
} {
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) {
    throw new Error('Ukuran source melebihi 16 KiB.');
  }
  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  validateAndLowerProgram(parsed);
  const optimized = optimizeProgram(parsed);
  const used = collectProgramIntrinsics(optimized);
  const lines: string[] = [];

  // Transitive GLSL ES 1.00 helpers mirroring Mungil deterministic math
  if (used.has('abs')) lines.push('float _mgl_abs(float x) { return abs(x); }');
  if (used.has('min')) lines.push('float _mgl_min(float a, float b) { return min(a, b); }');
  if (used.has('max')) lines.push('float _mgl_max(float a, float b) { return max(a, b); }');
  if (used.has('clamp')) lines.push('float _mgl_clamp(float x, float lo, float hi) { return clamp(x, lo, hi); }');
  if (used.has('lerp')) lines.push('float _mgl_lerp(float a, float b, float t) { return a + (b - a) * t; }');
  if (used.has('sq')) lines.push('float _mgl_sq(float x) { return x * x; }');
  if (used.has('sign')) lines.push('float _mgl_sign(float x) { return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0); }');
  if (used.has('step')) lines.push('float _mgl_step(float e, float x) { return x < e ? 0.0 : 1.0; }');
  if (used.has('fma')) lines.push('float _mgl_fma(float a, float b, float c) { return a * b + c; }');
  if (used.has('floor')) lines.push('float _mgl_floor(float x) { return floor(x); }');
  if (used.has('ceil')) lines.push('float _mgl_ceil(float x) { return ceil(x); }');
  if (used.has('round')) lines.push('float _mgl_round(float x) { return floor(x + 0.5); }');
  if (used.has('fract')) lines.push('float _mgl_fract(float x) { return x - floor(x); }');
  if (used.has('q16')) {
    lines.push('float _mgl_q16(float x) { float s = x * 65536.0; return (s < 0.0 ? ceil(s) : floor(s)) / 65536.0; }');
  }
  if (used.has('rebase')) {
    lines.push('float _mgl_rebase(float x, float c) { return c == 0.0 ? 0.0 : x - floor(x / c + 0.5) * c; }');
  }
  if (used.has('sqrt')) lines.push('float _mgl_sqrt(float x) { return sqrt(max(x, 0.0)); }');
  if (used.has('step_hash')) {
    lines.push(
      'float _mgl_step_hash(float a, float b) { return fract(sin(dot(vec2(floor(abs(a)), floor(abs(b))), vec2(12.9898, 78.233))) * 43758.5453123); }'
    );
  }
  if (used.has('wrap_angle')) {
    lines.push('float _mgl_wrap_angle(float r) { return r - floor(r / 6.2831853 + 0.5) * 6.2831853; }');
  }
  if (used.has('sin')) lines.push('float _mgl_sin(float r) { return sin(r); }');
  if (used.has('cos')) lines.push('float _mgl_cos(float r) { return cos(r); }');
  if (used.has('tan')) lines.push('float _mgl_tan(float r) { float c = cos(r); return abs(c) < 0.0001 ? 0.0 : sin(r) / c; }');
  if (used.has('atan2')) lines.push('float _mgl_atan2(float y, float x) { return (x == 0.0 && y == 0.0) ? 0.0 : atan(y, x); }');
  if (used.has('hypot')) lines.push('float _mgl_hypot(float a, float b) { return length(vec2(a, b)); }');
  if (used.has('dot2')) lines.push('float _mgl_dot2(float ax, float ay, float bx, float by) { return dot(vec2(ax, ay), vec2(bx, by)); }');
  if (used.has('dist2')) lines.push('float _mgl_dist2(float ax, float ay, float bx, float by) { return distance(vec2(ax, ay), vec2(bx, by)); }');
  if (used.has('smoothstep')) {
    lines.push(
      'float _mgl_smoothstep(float e0, float e1, float x) { float sp = e1 - e0; if (sp == 0.0) return x >= e1 ? 1.0 : 0.0; float t = clamp((x - e0) / sp, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }'
    );
  }
  if (used.has('deriv_step')) {
    lines.push('float _mgl_deriv_step(float prev, float next, float dt) { return dt == 0.0 ? 0.0 : (next - prev) / dt; }');
  }
  if (used.has('integ_step')) lines.push('float _mgl_integ_step(float s, float r, float dt) { return s + r * dt; }');

  const userFnNames = new Set(optimized.functions.map((f) => f.name));
  // Forward declarations so call order never fails in GLSL
  for (const fn of optimized.functions) {
    const paramsSig = fn.params.map((p) => `float ${safeGlslIdent(p)}`).join(', ');
    lines.push(`float _mgl_fn_${fn.name}(${paramsSig});`);
  }

  for (const fn of optimized.functions) {
    const paramsSig = fn.params.map((p) => `float ${safeGlslIdent(p)}`).join(', ');
    lines.push(`float _mgl_fn_${fn.name}(${paramsSig}) {`);
    let tmpCounter = 0;

    const emitExpr = (expr: Expr, preStmts: string[]): string => {
      switch (expr.kind) {
        case 'number':
          return formatGlslFloat(expr.value);
        case 'var':
          return safeGlslIdent(expr.name);
        case 'unary':
          return expr.op === '-'
            ? `(-(${emitExpr(expr.value, preStmts)}))`
            : `(((${emitExpr(expr.value, preStmts)}) == 0.0) ? 1.0 : 0.0)`;
        case 'binary': {
          const l = emitExpr(expr.left, preStmts);
          const r = emitExpr(expr.right, preStmts);
          if (expr.op === '&&') return `(((${l}) != 0.0 && (${r}) != 0.0) ? 1.0 : 0.0)`;
          if (expr.op === '||') return `(((${l}) != 0.0 || (${r}) != 0.0) ? 1.0 : 0.0)`;
          if (expr.op === '==') return `(((${l}) == (${r})) ? 1.0 : 0.0)`;
          if (expr.op === '!=') return `(((${l}) != (${r})) ? 1.0 : 0.0)`;
          if (['<', '<=', '>', '>='].includes(expr.op)) {
            return `(((${l}) ${expr.op} (${r})) ? 1.0 : 0.0)`;
          }
          if (expr.op === '/') return `((${r}) == 0.0 ? 0.0 : (${l}) / (${r}))`;
          if (expr.op === '%') return `mod(${l}, max(abs(${r}), 0.000001))`;
          return `(${l} ${expr.op} ${r})`;
        }
        case 'if_expr': {
          const c = emitExpr(expr.cond, preStmts);
          const t = emitExpr(expr.thenBranch, preStmts);
          const e = emitExpr(expr.elseBranch, preStmts);
          return `((${c}) != 0.0 ? (${t}) : (${e}))`;
        }
        case 'match_expr': {
          const tmp = `_mgl_m_${tmpCounter++}`;
          const scrut = emitExpr(expr.scrutinee, preStmts);
          preStmts.push(`float ${tmp} = ${scrut};`);
          let chain = `(${emitExpr(expr.fallback, preStmts)})`;
          for (let i = expr.arms.length - 1; i >= 0; i -= 1) {
            const arm = expr.arms[i];
            const cond = arm.patterns.map((p) => `${tmp} == (${emitExpr(p, preStmts)})`).join(' || ');
            chain = `((${cond}) ? (${emitExpr(arm.body, preStmts)}) : ${chain})`;
          }
          return chain;
        }
        case 'call': {
          const args = expr.args.map((a) => emitExpr(a, preStmts));
          if (!userFnNames.has(expr.callee) && isIntrinsic(expr.callee)) {
            return `_mgl_${expr.callee}(${args.join(', ')})`;
          }
          return `_mgl_fn_${expr.callee}(${args.join(', ')})`;
        }
      }
    };

    const emitStmts = (stmts: Stmt[], indent: string) => {
      for (const s of stmts) {
        const pre: string[] = [];
        if (s.kind === 'let') {
          const rhs = emitExpr(s.init, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}float ${safeGlslIdent(s.name)} = ${rhs};`);
        } else if (s.kind === 'assign') {
          const rhs = emitExpr(s.value, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}${safeGlslIdent(s.name)} = ${rhs};`);
        } else if (s.kind === 'expr_stmt') {
          const val = emitExpr(s.value, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}${val};`);
        } else if (s.kind === 'assert') {
          const cond = emitExpr(s.cond, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}if ((${cond}) == 0.0) { return 0.0; }`);
        } else if (s.kind === 'break') {
          lines.push(`${indent}break;`);
        } else if (s.kind === 'continue') {
          lines.push(`${indent}continue;`);
        } else if (s.kind === 'return') {
          const val = emitExpr(s.value, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}return ${val};`);
        } else if (s.kind === 'if') {
          const cond = emitExpr(s.cond, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}if ((${cond}) != 0.0) {`);
          emitStmts(s.thenBody, `${indent}  `);
          if (s.elseBody.length > 0) {
            lines.push(`${indent}} else {`);
            emitStmts(s.elseBody, `${indent}  `);
          }
          lines.push(`${indent}}`);
        } else if (s.kind === 'while') {
          const wVar = `_mgl_w_${tmpCounter++}`;
          lines.push(`${indent}for (int ${wVar} = 0; ${wVar} < 64; ${wVar}++) {`);
          const condPre: string[] = [];
          const cond = emitExpr(s.cond, condPre);
          for (const p of condPre) lines.push(`${indent}  ${p}`);
          lines.push(`${indent}  if ((${cond}) == 0.0) break;`);
          emitStmts(s.body, `${indent}  `);
          lines.push(`${indent}}`);
        } else if (s.kind === 'for_range') {
          const kVar = `_mgl_k_${tmpCounter++}`;
          const endVar = `_mgl_e_${tmpCounter++}`;
          const startVar = `_mgl_s_${tmpCounter++}`;
          const startVal = emitExpr(s.start, pre);
          const endVal = emitExpr(s.end, pre);
          for (const p of pre) lines.push(`${indent}${p}`);
          lines.push(`${indent}float ${startVar} = ${startVal};`);
          lines.push(`${indent}float ${endVar} = ${endVal};`);
          lines.push(`${indent}for (int ${kVar} = 0; ${kVar} < 64; ${kVar}++) {`);
          lines.push(`${indent}  float ${safeGlslIdent(s.iterVar)} = ${startVar} + float(${kVar});`);
          lines.push(`${indent}  if (${safeGlslIdent(s.iterVar)} ${s.inclusive ? '>' : '>='} ${endVar}) break;`);
          emitStmts(s.body, `${indent}  `);
          lines.push(`${indent}}`);
        }
      }
    };

    emitStmts(fn.body, '  ');
    if (fn.body.length === 0 || fn.body[fn.body.length - 1]?.kind !== 'return') {
      lines.push('  return 0.0;');
    }
    lines.push('}');
  }

  const entryFn = optimized.functions.find((f) => f.name === optimized.entryFnName) ?? optimized.functions[0];
  return {
    optimized,
    entryFn,
    usedIntrinsics: Array.from(used),
    glslCode: lines.join('\n'),
  };
}

function buildGlslEvalWrapper(entryFn: FunctionDecl): string {
  const arity = entryFn.params.length;
  if (arity === 0) return `float _mgl_sample(float phase, float m) { float v = _mgl_fn_${entryFn.name}(); return clamp(v * 0.02 + sin(phase) * 0.25, -1.0, 1.0); }`;
  if (arity === 1) return `float _mgl_sample(float phase, float m) { return clamp(_mgl_fn_${entryFn.name}(phase), -1.0, 1.0); }`;
  const extras = new Array(Math.max(0, arity - 2)).fill('0.0').join(', ');
  const args = extras ? `phase, m, ${extras}` : 'phase, m';
  return `float _mgl_sample(float phase, float m) { return clamp(_mgl_fn_${entryFn.name}(${args}), -1.0, 1.0); }`;
}

/**
 * Transpile a Mungil program directly into a WebGL 2D fullscreen fragment & vertex shader (GLSL ES 1.00).
 */
export function emitMungilWebGl2dShader(source: string): MungilWebGlShaderOutput {
  const kernel = compileMungilGlslKernel(source);
  const vertex = [
    'attribute vec2 a_pos;',
    'void main() {',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}',
  ].join('\n');

  const fragment = [
    `// Mungil v${MUNGIL_LANGUAGE_VERSION} WebGL 2D Fragment Shader (GLSL ES 1.00)`,
    'precision mediump float;',
    'uniform vec2 u_resolution;',
    'uniform float u_time;',
    'uniform float u_mod;',
    'uniform float u_audio;',
    'uniform vec2 u_pointer;',
    '',
    kernel.glslCode,
    '',
    buildGlslEvalWrapper(kernel.entryFn),
    '',
    'void main() {',
    '  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));',
    '  float aspect = u_resolution.x / max(u_resolution.y, 1.0);',
    '  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);',
    '  float phase = uv.x * 6.2831853 + u_time * 1.65 + (u_pointer.x - 0.5) * 3.14159;',
    '  float wave = _mgl_sample(phase, u_mod + u_audio * 0.5);',
    '  float wave2 = _mgl_sample(phase * 1.5 - u_time * 0.9, u_mod * 0.75);',
    '  float dist1 = abs((uv.y - 0.5) * 2.0 - wave * 0.58);',
    '  float dist2 = abs((uv.y - 0.5) * 2.0 - wave2 * 0.36);',
    '  float glow1 = exp(-dist1 * 18.0);',
    '  float core1 = smoothstep(0.032, 0.004, dist1);',
    '  float glow2 = exp(-dist2 * 14.0);',
    '  float rings = 0.5 + 0.5 * sin(length(p) * 18.0 - u_time * 2.2 + wave * 2.4);',
    '  float gridX = smoothstep(0.025, 0.0, abs(fract(p.x * 6.0) - 0.5));',
    '  float gridY = smoothstep(0.025, 0.0, abs(fract(p.y * 6.0) - 0.5));',
    '  vec3 bg = vec3(0.028, 0.045, 0.095) + vec3(0.015, 0.04, 0.065) * rings;',
    '  bg += vec3(0.03, 0.06, 0.09) * max(gridX, gridY) * 0.35;',
    '  vec3 col = bg + vec3(0.22, 0.74, 0.97) * glow2 * 0.42;',
    '  col += vec3(0.32, 0.91, 0.55) * glow1 * 0.52 + vec3(0.64, 0.95, 0.42) * core1;',
    '  col += vec3(0.10, 0.20, 0.14) * u_audio;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}',
  ].join('\n');

  return {
    mode: '2d',
    vertex,
    fragment,
    usedIntrinsics: kernel.usedIntrinsics,
    uniforms: ['u_resolution', 'u_time', 'u_mod', 'u_audio', 'u_pointer'],
  };
}

/**
 * Transpile a Mungil program directly into a real-time WebGL 3D raymarched SDF shader
 * (orbit camera, lighting, rim Fresnel, ground grid, exponential fog).
 */
export function emitMungilWebGl3dShader(source: string): MungilWebGlShaderOutput {
  const kernel = compileMungilGlslKernel(source);
  const vertex = [
    'attribute vec2 a_pos;',
    'void main() {',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}',
  ].join('\n');

  const fragment = [
    `// Mungil v${MUNGIL_LANGUAGE_VERSION} WebGL 3D Raymarched SDF Shader (GLSL ES 1.00)`,
    'precision mediump float;',
    'uniform vec2 u_resolution;',
    'uniform float u_time;',
    'uniform float u_mod;',
    'uniform float u_audio;',
    'uniform vec2 u_pointer;',
    '',
    kernel.glslCode,
    '',
    buildGlslEvalWrapper(kernel.entryFn),
    '',
    'float _mgl_smin(float a, float b, float k) {',
    '  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);',
    '  return mix(b, a, h) - k * h * (1.0 - h);',
    '}',
    '',
    'float _mgl_scene(vec3 p) {',
    '  float t = u_time;',
    '  float ang = atan(p.z, p.x) + t * 0.55;',
    '  float disp = _mgl_sample(ang * 2.0 + p.y * 2.4, u_mod + u_audio * 0.35) * 0.16;',
    '  vec3 q = p - vec3(0.0, 0.15 + sin(t * 1.1) * 0.08, 0.0);',
    '  float ct = cos(t * 0.65); float st = sin(t * 0.65);',
    '  vec3 qr = vec3(ct * q.x - st * q.z, q.y, st * q.x + ct * q.z);',
    '  float core = length(qr) - (0.72 + disp);',
    '  vec2 torusP = vec2(length(qr.xz) - 1.28, qr.y + sin(ang * 3.0 - t) * 0.12);',
    '  float ring = length(torusP) - (0.14 + u_audio * 0.05);',
    '  float obj = _mgl_smin(core, ring, 0.24);',
    '  float ground = p.y + 1.05 - _mgl_sample(p.x * 0.65 + p.z * 0.65 + t * 0.5, u_mod * 0.5) * 0.08;',
    '  return min(obj, ground);',
    '}',
    '',
    'vec3 _mgl_normal(vec3 p) {',
    '  vec2 e = vec2(0.0035, -0.0035);',
    '  return normalize(',
    '    e.xyy * _mgl_scene(p + e.xyy) +',
    '    e.yyx * _mgl_scene(p + e.yyx) +',
    '    e.yxy * _mgl_scene(p + e.yxy) +',
    '    e.xxx * _mgl_scene(p + e.xxx)',
    '  );',
    '}',
    '',
    'void main() {',
    '  vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / max(u_resolution.y, 1.0);',
    '  float yaw = u_time * 0.35 + (u_pointer.x - 0.5) * 4.5;',
    '  float pitch = clamp(0.32 + (u_pointer.y - 0.5) * 1.1, 0.08, 1.15);',
    '  float camR = 3.6;',
    '  vec3 ro = vec3(sin(yaw) * cos(pitch) * camR, sin(pitch) * camR, cos(yaw) * cos(pitch) * camR);',
    '  vec3 target = vec3(0.0, 0.05, 0.0);',
    '  vec3 ww = normalize(target - ro);',
    '  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));',
    '  vec3 vv = cross(uu, ww);',
    '  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.45 * ww);',
    '',
    '  float dist = 0.0;',
    '  float hit = 0.0;',
    '  for (int i = 0; i < 48; i++) {',
    '    float d = _mgl_scene(ro + rd * dist);',
    '    if (d < 0.004) { hit = 1.0; break; }',
    '    dist += d;',
    '    if (dist > 14.0) break;',
    '  }',
    '',
    '  vec3 sky = mix(vec3(0.03, 0.05, 0.11), vec3(0.07, 0.14, 0.24), clamp(rd.y * 0.5 + 0.5, 0.0, 1.0));',
    '  vec3 col = sky;',
    '  if (hit > 0.5) {',
    '    vec3 pos = ro + rd * dist;',
    '    vec3 nor = _mgl_normal(pos);',
    '    vec3 lightDir = normalize(vec3(0.65, 0.85, 0.45));',
    '    float diff = max(dot(nor, lightDir), 0.0);',
    '    vec3 halfVec = normalize(lightDir - rd);',
    '    float spec = pow(max(dot(nor, halfVec), 0.0), 28.0);',
    '    float fresnel = pow(1.0 - max(dot(-rd, nor), 0.0), 3.0);',
    '    float isGround = step(pos.y, -0.88);',
    '    float gLine = max(smoothstep(0.06, 0.0, abs(fract(pos.x * 1.2) - 0.5)), smoothstep(0.06, 0.0, abs(fract(pos.z * 1.2) - 0.5)));',
    '    vec3 baseObj = mix(vec3(0.14, 0.58, 0.82), vec3(0.64, 0.95, 0.42), clamp(nor.y * 0.5 + 0.5, 0.0, 1.0));',
    '    vec3 baseGnd = vec3(0.04, 0.07, 0.12) + vec3(0.12, 0.48, 0.56) * gLine * 0.55;',
    '    vec3 albedo = mix(baseObj, baseGnd, isGround);',
    '    col = albedo * (0.22 + diff * 0.92) + vec3(0.75, 0.98, 0.82) * spec * 0.45 + vec3(0.28, 0.88, 0.96) * fresnel * 0.55;',
    '    float fog = 1.0 - exp(-dist * dist * 0.032);',
    '    col = mix(col, sky, clamp(fog, 0.0, 1.0));',
    '  }',
    '  col = col / (col + vec3(1.0));',
    '  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n');

  return {
    mode: '3d',
    vertex,
    fragment,
    usedIntrinsics: kernel.usedIntrinsics,
    uniforms: ['u_resolution', 'u_time', 'u_mod', 'u_audio', 'u_pointer'],
  };
}

/**
 * Generate a WebVTT caption/timeline cue sheet synchronized with procedural Web Video capture.
 */
export function emitMungilWebVideoVtt(
  source: string,
  options: { title?: string; durationSec?: number; fps?: number } = {}
): string {
  const title = (options.title || `Mungil v${MUNGIL_LANGUAGE_VERSION}`).replace(/[\r\n]+/g, ' ').slice(0, 60);
  const fps = Math.max(12, Math.min(60, Math.floor(options.fps ?? 30)));
  const duration = Math.max(3, Math.min(60, Math.floor(options.durationSec ?? 6)));
  const compiled = compileMungilOptimized(source, { params: [0.5, 0.5] });
  const fmtTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `00:${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}.000`;
  };
  const mid = Math.floor(duration / 2);
  return [
    'WEBVTT',
    '',
    '1',
    `${fmtTime(0)} --> ${fmtTime(mid)}`,
    `${title} — Sintesis gelombang & shader Mungil (${compiled.compactBytecode.byteLength} B MGB2 · ${fps} FPS)`,
    '',
    '2',
    `${fmtTime(mid)} --> ${fmtTime(duration)}`,
    `Mode WebGL 2D/3D, AudioWorklet & WASM32 (${compiled.wasmBytes} B) aktif`,
    '',
  ].join('\n');
}

function buildSpatialAudio3dModule(): string {
  return `// Mungil v${MUNGIL_LANGUAGE_VERSION} Browser-Native 3D Surround Sound Ambient Synthesizer (HRTF + Convolver + Stream Mux)
export function createMungilSpatialSurroundEngine(options = {}) {
  let audioCtx = null;
  let masterGain = null;
  let compressor = null;
  let convolver = null;
  let wetGain = null;
  let dryGain = null;
  let analyser = null;
  let mediaDest = null;
  let freqData = null;
  let layers = [];
  let running = false;
  let muted = false;
  let orbitTimer = null;
  let orbitPhase = 0;

  const state = {
    baseFreq: Number(options.baseFreq) || 140,
    mod: Number(options.mod) || 0.75,
    gain: Number(options.gain) || 0.28,
    roomMix: Number(options.roomMix) || 0.42,
    orbitSpeed: Number(options.orbitSpeed) || 0.55,
    spatialMode: options.spatialMode || 'surround-360',
  };

  let positions = [
    { id: 'drone', x: 0, y: 0, z: -2.4, label: 'Sub Orbit' },
    { id: 'shimmer', x: 2.2, y: 0.7, z: 0.4, label: 'Harmonic Air' },
    { id: 'wind', x: -2.2, y: 0.4, z: 0.8, label: 'Atmosfer' },
    { id: 'beacon', x: 0, y: 1.4, z: 2.0, label: 'Chime 3D' },
  ];

  const setPannerPos = (panner, x, y, z, t) => {
    if (!panner) return;
    if (panner.positionX && typeof panner.positionX.setTargetAtTime === 'function') {
      panner.positionX.setTargetAtTime(x, t, 0.08);
      panner.positionY.setTargetAtTime(y, t, 0.08);
      panner.positionZ.setTargetAtTime(z, t, 0.08);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(x, y, z);
    }
  };

  const setListenerPose = (ctx, x = 0, y = 0, z = 0, yaw = 0) => {
    const l = ctx.listener;
    if (!l) return;
    const fx = Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const t = ctx.currentTime;
    if (l.positionX && l.forwardX) {
      l.positionX.setTargetAtTime(x, t, 0.05);
      l.positionY.setTargetAtTime(y, t, 0.05);
      l.positionZ.setTargetAtTime(z, t, 0.05);
      l.forwardX.setTargetAtTime(fx, t, 0.05);
      l.forwardY.setTargetAtTime(0, t, 0.05);
      l.forwardZ.setTargetAtTime(fz, t, 0.05);
      l.upX.setTargetAtTime(0, t, 0.05);
      l.upY.setTargetAtTime(1, t, 0.05);
      l.upZ.setTargetAtTime(0, t, 0.05);
    } else if (typeof l.setPosition === 'function' && typeof l.setOrientation === 'function') {
      l.setPosition(x, y, z);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  };

  const createProceduralImpulse = (ctx, seconds = 2.4, decay = 2.6) => {
    const len = Math.max(512, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      let s = ch === 0 ? 0x2f6e2b1 : 0x5d19a4f;
      for (let i = 0; i < len; i += 1) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const white = (s / 0xffffffff) * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  };

  const createPinkNoiseBuffer = (ctx, seconds = 3) => {
    const len = Math.max(512, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, s = 0x1a2b3c4d;
    for (let i = 0; i < len; i += 1) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const white = (s / 0xffffffff) * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
    }
    return buf;
  };

  const createPanner = (ctx) => {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 1.4;
    p.maxDistance = 18;
    p.rolloffFactor = 0.85;
    p.coneInnerAngle = 360;
    return p;
  };

  const updateOrbit = () => {
    if (!audioCtx || !running) return;
    orbitPhase += 0.045 * (0.25 + state.orbitSpeed * 1.6);
    const t = audioCtx.currentTime;
    const mode = state.spatialMode;
    const radius = mode === 'front-stage' ? 2.4 : 3.2;

    const coords =
      mode === 'front-stage'
        ? [
            [Math.sin(orbitPhase) * radius * 0.7, 0, -2.2],
            [Math.sin(orbitPhase + 1.4) * radius, 0.55, -1.6],
            [-Math.sin(orbitPhase * 0.8) * radius, 0.25, -1.2],
            [Math.cos(orbitPhase * 1.2) * radius * 0.55, 1.1, -2.8],
          ]
        : mode === 'dome-ambient'
        ? [
            [Math.cos(orbitPhase * 0.7) * 2.5, 1.2 + Math.sin(orbitPhase) * 0.8, Math.sin(orbitPhase * 0.7) * 2.5],
            [Math.cos(orbitPhase + 2.1) * 2.9, 1.9 + Math.cos(orbitPhase * 0.6) * 0.6, Math.sin(orbitPhase + 2.1) * 2.9],
            [Math.cos(-orbitPhase * 0.5 + 4.1) * 3.1, 0.8 + Math.sin(orbitPhase * 0.9) * 0.9, Math.sin(-orbitPhase * 0.5 + 4.1) * 3.1],
            [Math.sin(orbitPhase * 1.1) * 1.6, 2.5, Math.cos(orbitPhase * 1.1) * 1.6],
          ]
        : [
            [Math.cos(orbitPhase) * radius, 0.15 * Math.sin(orbitPhase * 1.5), Math.sin(orbitPhase) * radius],
            [Math.cos(orbitPhase * 0.8 + 2.094) * (radius * 0.9), 0.75 * Math.cos(orbitPhase * 0.7), Math.sin(orbitPhase * 0.8 + 2.094) * (radius * 0.9)],
            [Math.cos(-orbitPhase * 0.65 + 4.188) * (radius * 1.05), -0.25 + 0.5 * Math.sin(orbitPhase * 0.9), Math.sin(-orbitPhase * 0.65 + 4.188) * (radius * 1.05)],
            [Math.cos(orbitPhase * 1.35 + 1.0) * (radius * 0.75), 1.35 + 0.4 * Math.sin(orbitPhase * 1.2), Math.sin(orbitPhase * 1.35 + 1.0) * (radius * 0.75)],
          ];

    positions = positions.map((pos, idx) => {
      const [x, y, z] = coords[idx] || [0, 0, -2];
      if (layers[idx]) setPannerPos(layers[idx].panner, x, y, z, t);
      return { ...pos, x, y, z };
    });
  };

  const buildGraph = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('Web Audio API tidak tersedia pada browser ini.');
    audioCtx = new AC();
    setListenerPose(audioCtx, 0, 0, 0, 0);

    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;

    convolver = audioCtx.createConvolver();
    convolver.buffer = createProceduralImpulse(audioCtx, 2.5, 2.5);

    dryGain = audioCtx.createGain();
    wetGain = audioCtx.createGain();
    masterGain = audioCtx.createGain();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    dryGain.connect(compressor);
    convolver.connect(wetGain).connect(compressor);
    compressor.connect(masterGain).connect(analyser);
    analyser.connect(audioCtx.destination);
    if (typeof audioCtx.createMediaStreamDestination === 'function') {
      mediaDest = audioCtx.createMediaStreamDestination();
      masterGain.connect(mediaDest);
    }

    const connectSpatial = (panner) => {
      panner.connect(dryGain);
      panner.connect(convolver);
    };

    // Layer 1: Warm harmonic sub-drone orbiting 360°
    const droneOsc = audioCtx.createOscillator();
    const droneOsc2 = audioCtx.createOscillator();
    const droneFilter = audioCtx.createBiquadFilter();
    const droneGain = audioCtx.createGain();
    const dronePanner = createPanner(audioCtx);
    droneOsc.type = 'sawtooth';
    droneOsc2.type = 'sine';
    droneOsc.frequency.value = state.baseFreq * 0.5;
    droneOsc2.frequency.value = state.baseFreq;
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 420 + state.mod * 480;
    droneGain.gain.value = 0.24;
    droneOsc.connect(droneFilter);
    droneOsc2.connect(droneFilter);
    droneFilter.connect(droneGain).connect(dronePanner);
    connectSpatial(dronePanner);
    droneOsc.start();
    droneOsc2.start();

    // Layer 2: Detuned harmonic shimmer bed
    const shimOsc = audioCtx.createOscillator();
    const shimLfo = audioCtx.createOscillator();
    const shimLfoGain = audioCtx.createGain();
    const shimGain = audioCtx.createGain();
    const shimPanner = createPanner(audioCtx);
    shimOsc.type = 'triangle';
    shimOsc.frequency.value = state.baseFreq * 1.498;
    shimLfo.frequency.value = 0.24;
    shimLfoGain.gain.value = 2.4;
    shimGain.gain.value = 0.14;
    shimLfo.connect(shimLfoGain).connect(shimOsc.frequency);
    shimOsc.connect(shimGain).connect(shimPanner);
    connectSpatial(shimPanner);
    shimOsc.start();
    shimLfo.start();

    // Layer 3: Filtered pink-noise atmospheric air surround
    const noiseSrc = audioCtx.createBufferSource();
    noiseSrc.buffer = createPinkNoiseBuffer(audioCtx, 3);
    noiseSrc.loop = true;
    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 540 + state.mod * 320;
    noiseFilter.Q.value = 0.9;
    const noiseGain = audioCtx.createGain();
    noiseGain.gain.value = 0.2;
    const noisePanner = createPanner(audioCtx);
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(noisePanner);
    connectSpatial(noisePanner);
    noiseSrc.start();

    // Layer 4: Elevated shimmering harmonic beacon
    const beaconOsc = audioCtx.createOscillator();
    const beaconLfo = audioCtx.createOscillator();
    const beaconGain = audioCtx.createGain();
    const beaconLfoDepth = audioCtx.createGain();
    const beaconPanner = createPanner(audioCtx);
    beaconOsc.type = 'sine';
    beaconOsc.frequency.value = state.baseFreq * 2.006;
    beaconLfo.frequency.value = 0.17;
    beaconGain.gain.value = 0.06;
    beaconLfoDepth.gain.value = 0.055;
    beaconLfo.connect(beaconLfoDepth).connect(beaconGain.gain);
    beaconOsc.connect(beaconGain).connect(beaconPanner);
    connectSpatial(beaconPanner);
    beaconOsc.start();
    beaconLfo.start();

    layers = [
      { panner: dronePanner, nodes: [droneOsc, droneOsc2], filter: droneFilter, freqScale: [0.5, 1] },
      { panner: shimPanner, nodes: [shimOsc, shimLfo], freqScale: [1.498] },
      { panner: noisePanner, nodes: [noiseSrc], filter: noiseFilter },
      { panner: beaconPanner, nodes: [beaconOsc, beaconLfo], freqScale: [2.006] },
    ];
    applyParams();
  };

  const applyParams = () => {
    if (!audioCtx || !masterGain || !wetGain || !dryGain) return;
    const t = audioCtx.currentTime;
    masterGain.gain.setTargetAtTime(running && !muted ? state.gain : 0, t, 0.06);
    wetGain.gain.setTargetAtTime(Math.max(0, Math.min(1, state.roomMix)), t, 0.08);
    dryGain.gain.setTargetAtTime(1 - Math.max(0, Math.min(0.85, state.roomMix * 0.55)), t, 0.08);
    if (layers[0]) {
      layers[0].nodes[0].frequency.setTargetAtTime(state.baseFreq * 0.5, t, 0.08);
      layers[0].nodes[1].frequency.setTargetAtTime(state.baseFreq, t, 0.08);
      if (layers[0].filter) layers[0].filter.frequency.setTargetAtTime(360 + state.mod * 560, t, 0.08);
    }
    if (layers[1]) layers[1].nodes[0].frequency.setTargetAtTime(state.baseFreq * 1.498, t, 0.08);
    if (layers[2] && layers[2].filter) layers[2].filter.frequency.setTargetAtTime(480 + state.mod * 420, t, 0.1);
    if (layers[3]) layers[3].nodes[0].frequency.setTargetAtTime(state.baseFreq * 2.006, t, 0.08);
  };

  return {
    get running() { return running; },
    async start() {
      if (!audioCtx) buildGraph();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      running = true;
      muted = false;
      applyParams();
      if (!orbitTimer) {
        updateOrbit();
        orbitTimer = setInterval(updateOrbit, 50);
      }
      return true;
    },
    stop() {
      running = false;
      if (orbitTimer) { clearInterval(orbitTimer); orbitTimer = null; }
      applyParams();
    },
    setMuted(nextMuted) { muted = Boolean(nextMuted); applyParams(); },
    setBaseFreq(freq) { state.baseFreq = Math.max(55, Math.min(880, Number(freq) || 140)); applyParams(); },
    setMod(val) { state.mod = Math.max(0, Math.min(2, Number(val) || 0)); applyParams(); },
    setGain(val) { state.gain = Math.max(0, Math.min(0.85, Number(val) || 0)); applyParams(); },
    setRoomMix(val) { state.roomMix = Math.max(0, Math.min(1, Number(val) || 0)); applyParams(); },
    setOrbitSpeed(val) { state.orbitSpeed = Math.max(0, Math.min(2, Number(val) || 0)); },
    setSpatialMode(mode) { if (mode === 'surround-360' || mode === 'front-stage' || mode === 'dome-ambient') state.spatialMode = mode; },
    setListener(x, y, z, yaw) { if (audioCtx) setListenerPose(audioCtx, x, y, z, yaw); },
    getLevel() {
      if (!analyser || !freqData || !running) return 0;
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 0; i < freqData.length; i += 1) sum += freqData[i];
      return sum / (freqData.length * 255);
    },
    getSpeakerPositions() { return positions.slice(); },
    getAudioStream() { return mediaDest ? mediaDest.stream : null; },
    dispose() {
      running = false;
      if (orbitTimer) { clearInterval(orbitTimer); orbitTimer = null; }
      layers.forEach((l) => l.nodes.forEach((n) => { try { n.stop(); } catch {} }));
      layers = [];
      if (audioCtx && typeof audioCtx.close === 'function') {
        audioCtx.close().catch(() => {});
      }
      audioCtx = null;
      mediaDest = null;
    },
  };
}
`;
}

function buildMediaWebpWebmModule(): string {
  return `// Mungil v${MUNGIL_LANGUAGE_VERSION} Browser-Native WebP Image & Muxed WebM Video Helper
export function detectWebMediaCodecs() {
  let webp = false;
  try {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    webp = c.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webp = false;
  }
  const hasRecorder = typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function';
  const isSup = (t) => (hasRecorder ? MediaRecorder.isTypeSupported(t) : false);
  return {
    webp,
    png: true,
    webmVp9Opus: isSup('video/webm;codecs=vp9,opus'),
    webmVp8Opus: isSup('video/webm;codecs=vp8,opus'),
    webmVp9: isSup('video/webm;codecs=vp9'),
    webmVp8: isSup('video/webm;codecs=vp8'),
    webm: isSup('video/webm'),
    mp4: isSup('video/mp4'),
  };
}

export function encodeCanvasToWebP(canvas, quality = 0.88) {
  const q = Math.max(0.2, Math.min(1, Number(quality) || 0.88));
  return new Promise((resolve, reject) => {
    if (!canvas || typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas tidak mendukung ekspor WebP/PNG.'));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (blob && blob.type === 'image/webp') {
          resolve({ blob, mimeType: 'image/webp', ext: 'webp' });
          return;
        }
        canvas.toBlob(
          (fallback) => {
            if (!fallback) reject(new Error('Gagal membuat snapshot gambar.'));
            else resolve({ blob: fallback, mimeType: fallback.type || 'image/png', ext: 'png' });
          },
          'image/png'
        );
      },
      'image/webp',
      q
    );
  });
}

export async function downloadCanvasWebP(canvas, filename = 'mungil-frame', quality = 0.88) {
  const result = await encodeCanvasToWebP(canvas, quality);
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/\\.(webp|png)$/i, '') + '.' + result.ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return result;
}

export function createMuxedWebMRecorder(canvas, audioStream = null, options = {}) {
  const fps = Math.max(12, Math.min(60, Math.floor(options.fps || 30)));
  const codecs = detectWebMediaCodecs();
  const preferredMime =
    (audioStream && codecs.webmVp9Opus && 'video/webm;codecs=vp9,opus') ||
    (audioStream && codecs.webmVp8Opus && 'video/webm;codecs=vp8,opus') ||
    (codecs.webmVp9 && 'video/webm;codecs=vp9') ||
    (codecs.webmVp8 && 'video/webm;codecs=vp8') ||
    (codecs.webm && 'video/webm') ||
    (codecs.mp4 && 'video/mp4') ||
    '';
  let recorder = null;
  let stream = null;
  let chunks = [];
  let startedAt = 0;

  return {
    supported: typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function',
    preferredMime: preferredMime || 'video/webm',
    hasAudio: Boolean(audioStream && audioStream.getAudioTracks && audioStream.getAudioTracks().length > 0),
    start() {
      if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
        throw new Error('MediaRecorder/captureStream tidak didukung pada browser ini.');
      }
      chunks = [];
      startedAt = performance.now();
      stream = canvas.captureStream(fps);
      if (audioStream && typeof audioStream.getAudioTracks === 'function') {
        audioStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
      recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start(200);
      return recorder.mimeType || preferredMime || 'video/webm';
    },
    getElapsedMs() {
      return startedAt > 0 ? Math.max(0, Math.round(performance.now() - startedAt)) : 0;
    },
    stop() {
      return new Promise((resolve, reject) => {
        if (!recorder) { reject(new Error('Recorder belum berjalan.')); return; }
        const mimeType = recorder.mimeType || preferredMime || 'video/webm';
        const durationMs = startedAt > 0 ? Math.max(0, Math.round(performance.now() - startedAt)) : 0;
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          if (stream) {
            stream.getVideoTracks().forEach((t) => t.stop());
            stream = null;
          }
          recorder = null;
          startedAt = 0;
          resolve({ blob, mimeType, ext: mimeType.includes('mp4') ? 'mp4' : 'webm', durationMs });
        };
        recorder.onerror = (ev) => reject((ev && ev.error) || new Error('Perekaman WebM gagal.'));
        recorder.stop();
      });
    },
  };
}
`;
}

function buildWebGlRuntimeModule(): string {
  return `// Mungil v${MUNGIL_LANGUAGE_VERSION} Zero-Dependency WebGL 2D/3D Runtime (WebGL1/WebGL2 + Fallback)
export function createMungilWebGlRenderer(canvas, shaders) {
  const opts = { mode: shaders.defaultMode || '3d' };
  const attrs = { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: true };
  let gl = null;
  try {
    gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
  } catch {
    gl = null;
  }
  if (!gl) {
    return { supported: false, mode: 'canvas', setMode() {}, render() { return false; }, setPointer() {}, dispose() {} };
  }

  let contextLost = false;
  const programs = { '2d': null, '3d': null };
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const compileProgram = (vSrc, fSrc) => {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(sh) || 'Shader compile failed';
        gl.deleteShader(sh);
        throw new Error(err);
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const err = gl.getProgramInfoLog(prog) || 'Program link failed';
      gl.deleteProgram(prog);
      throw new Error(err);
    }
    return {
      program: prog,
      aPos: gl.getAttribLocation(prog, 'a_pos'),
      uRes: gl.getUniformLocation(prog, 'u_resolution'),
      uTime: gl.getUniformLocation(prog, 'u_time'),
      uMod: gl.getUniformLocation(prog, 'u_mod'),
      uAudio: gl.getUniformLocation(prog, 'u_audio'),
      uPointer: gl.getUniformLocation(prog, 'u_pointer'),
    };
  };

  try {
    if (shaders.vertex2d && shaders.fragment2d) programs['2d'] = compileProgram(shaders.vertex2d, shaders.fragment2d);
    if (shaders.vertex3d && shaders.fragment3d) programs['3d'] = compileProgram(shaders.vertex3d, shaders.fragment3d);
  } catch (err) {
    return { supported: false, error: err && err.message ? err.message : 'WebGL compile error', mode: 'canvas', setMode() {}, render() { return false; }, setPointer() {}, dispose() {} };
  }

  let pointerX = 0.5;
  let pointerY = 0.45;

  const onLost = (e) => { e.preventDefault(); contextLost = true; };
  const onRestored = () => { contextLost = false; };
  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);

  return {
    supported: true,
    get mode() { return opts.mode; },
    setMode(nextMode) { if (nextMode === '2d' || nextMode === '3d') opts.mode = nextMode; },
    setPointer(x, y) { pointerX = Math.max(0, Math.min(1, x)); pointerY = Math.max(0, Math.min(1, y)); },
    render(timeSec, modVal, audioVal) {
      if (contextLost) return false;
      const active = programs[opts.mode] || programs['2d'] || programs['3d'];
      if (!active) return false;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(active.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      if (active.aPos >= 0) {
        gl.enableVertexAttribArray(active.aPos);
        gl.vertexAttribPointer(active.aPos, 2, gl.FLOAT, false, 0, 0);
      }
      if (active.uRes) gl.uniform2f(active.uRes, canvas.width, canvas.height);
      if (active.uTime) gl.uniform1f(active.uTime, timeSec);
      if (active.uMod) gl.uniform1f(active.uMod, modVal);
      if (active.uAudio) gl.uniform1f(active.uAudio, audioVal);
      if (active.uPointer) gl.uniform2f(active.uPointer, pointerX, pointerY);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (quadBuf) gl.deleteBuffer(quadBuf);
      if (programs['2d']) gl.deleteProgram(programs['2d'].program);
      if (programs['3d']) gl.deleteProgram(programs['3d'].program);
    },
  };
}
`;
}

function buildVideoRecorderModule(defaultFps: number): string {
  return `// Mungil v${MUNGIL_LANGUAGE_VERSION} Web Video Capture & Export Helper (captureStream + MediaRecorder + Audio Mux)
export function pickSupportedVideoMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

export function createCanvasVideoRecorder(canvas, options = {}) {
  const fps = Math.max(12, Math.min(60, Math.floor(options.fps || ${defaultFps})));
  const audioStream = options.audioStream || null;
  let recorder = null;
  let chunks = [];
  let stream = null;
  let startedAt = 0;

  return {
    supported: typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function',
    hasAudio: Boolean(audioStream && audioStream.getAudioTracks && audioStream.getAudioTracks().length > 0),
    start() {
      if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
        throw new Error('MediaRecorder/captureStream tidak didukung pada browser ini.');
      }
      chunks = [];
      startedAt = performance.now();
      stream = canvas.captureStream(fps);
      if (audioStream && typeof audioStream.getAudioTracks === 'function') {
        audioStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
      const mimeType = pickSupportedVideoMimeType();
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start(200);
      return mimeType || 'video/webm';
    },
    getElapsedMs() {
      return startedAt > 0 ? Math.max(0, Math.round(performance.now() - startedAt)) : 0;
    },
    stop() {
      return new Promise((resolve, reject) => {
        if (!recorder) { reject(new Error('Recorder belum berjalan.')); return; }
        const mimeType = recorder.mimeType || 'video/webm';
        const durationMs = startedAt > 0 ? Math.max(0, Math.round(performance.now() - startedAt)) : 0;
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          if (stream) {
            stream.getVideoTracks().forEach((t) => t.stop());
            stream = null;
          }
          recorder = null;
          startedAt = 0;
          resolve({ blob, mimeType, ext: mimeType.includes('mp4') ? 'mp4' : 'webm', durationMs });
        };
        recorder.onerror = (ev) => reject((ev && ev.error) || new Error('Perekaman video gagal.'));
        recorder.stop();
      });
    },
  };
}
`;
}

/**
 * Emit a complete 15-file Web Audiovisual studio package (HTML, CSS, JS ES Module,
 * AudioWorklet DSP, 3D HRTF Surround Sound ambient synth, WebP/WebM helper, procedural SVG,
 * WebGL 2D & 3D GLSL shaders, WebGL runtime, Web Video recorder & WebVTT timeline,
 * media manifest, PWA manifest, minified Mungil source) plus an inlined sandboxed srcDoc
 * preview HTML ready for iframe execution with zero external URLs.
 */
export function emitMungilWebAudiovisualBundle(
  source: string,
  options: MungilWebAvOptions = {}
): MungilWebAudiovisualBundle {
  const title = (options.title || `Mungil v${MUNGIL_LANGUAGE_VERSION} AudioVisual Lab`).trim().slice(0, 80);
  const safeTitle = escapeXmlText(title);
  const processorName = options.processorName || 'mungil-av-synth';
  const defaultMode = options.webglMode || '3d';
  const defaultSpatialMode = options.spatialMode || 'surround-360';
  const videoFps = Math.max(12, Math.min(60, Math.floor(options.videoFps ?? 30)));
  const compiled = compileMungilOptimized(source, { params: options.params });
  const tokens = tokenize(source);
  const parsed = new Parser(tokens).parse();
  const entryFn = parsed.functions.find((f) => f.name === parsed.entryFnName) ?? parsed.functions[0];
  const minifiedSource = minifyMungilSource(source);

  const logicJs = emitMungilWebJsModule(source, { title, includeFuelCheck: options.includeFuelCheck !== false });
  const workletJs = emitMungilWebAudioWorklet(source, { processorName, sampleRateHint: options.sampleRateHint });
  const spatialAudio3dJs = buildSpatialAudio3dModule();
  const mediaWebpWebmJs = buildMediaWebpWebmModule();
  const visualSvg = emitMungilWebSvgLayer(source, { title, params: options.params });
  const gl2d = emitMungilWebGl2dShader(source);
  const gl3d = emitMungilWebGl3dShader(source);
  const webglRuntimeJs = buildWebGlRuntimeModule();
  const videoRecorderJs = buildVideoRecorderModule(videoFps);
  const videoVtt = emitMungilWebVideoVtt(source, { title, fps: videoFps, durationSec: 6 });

  const mediaManifest = JSON.stringify(
    {
      schema: 'qengine.mungil.web-media/v2',
      title,
      languageVersion: MUNGIL_LANGUAGE_VERSION,
      audio: {
        worklet: './audio-worklet.js',
        spatial3d: './audio-spatial-3d.js',
        processorName,
        panningModel: 'HRTF',
        convolverReverb: true,
        audioStreamDestination: true,
        spatialMode: defaultSpatialMode,
        wavSample: './sample.wav',
        surroundWavSample: './surround-3d.wav',
        defaultSampleRate: 22050,
      },
      image: {
        svg: './visual.svg',
        png: './visual.png',
        webp: './visual.webp',
        webpHelper: './media-webp-webm.js',
        width: 256,
        height: 144,
        colorSpace: 'srgb',
      },
      video: {
        recorder: './video-recorder.js',
        muxHelper: './media-webp-webm.js',
        captions: './video-timeline.vtt',
        targetFps: videoFps,
        webmMuxed: true,
        preferredCodecs: [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/mp4',
        ],
      },
      webgl: {
        runtime: './webgl-runtime.js',
        shader2d: './shader-2d.glsl',
        shader3d: './shader-3d.glsl',
        defaultMode,
        fallback: 'canvas-2d',
        uniforms: gl3d.uniforms,
      },
    },
    null,
    2
  );

  const stylesCss = `:root {
  --bg: #070b14;
  --panel: #0f172a;
  --border: #1e293b;
  --text: #e2e8f0;
  --muted: #94a3b8;
  --accent: #a4f36c;
  --accent-2: #38bdf8;
}
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--text); font-family: system-ui, -apple-system, sans-serif; }
.shell { max-width: 960px; margin: 0 auto; padding: clamp(12px, 3vw, 24px); display: grid; gap: 14px; }
.hdr { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--border); padding-bottom: 12px; }
.hdr h1 { margin: 0; font-size: clamp(16px, 3.6vw, 22px); letter-spacing: -0.02em; }
.meta { font-family: ui-monospace, monospace; font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
.mode-bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.mode-bar button { min-height: 36px; padding: 0 12px; font-size: 12px; }
.mode-bar button[aria-pressed="true"] { background: var(--accent-2); color: #05111e; border-color: var(--accent-2); }
.stage { position: relative; border: 1px solid var(--border); border-radius: 14px; overflow: hidden; background: var(--panel); touch-action: none; }
canvas { display: block; width: 100%; height: clamp(200px, 42vw, 340px); }
.stage-hint { position: absolute; right: 10px; bottom: 8px; font-family: ui-monospace, monospace; font-size: 10px; color: rgba(226,232,240,0.72); pointer-events: none; }
.controls { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr)); gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--panel); }
.ctrl { display: grid; gap: 6px; font-size: 12px; color: var(--muted); }
.ctrl strong { color: var(--text); font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
input[type="range"], select { width: 100%; min-height: 32px; accent-color: var(--accent); }
select { border-radius: 8px; border: 1px solid var(--border); background: #0b1220; color: var(--text); padding: 4px 8px; font-size: 12px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
button { min-height: 44px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--border); background: #162238; color: var(--text); font-weight: 700; font-size: 12px; cursor: pointer; white-space: nowrap; }
button.primary { background: var(--accent); color: #07101d; border-color: var(--accent); }
button.rec { border-color: #f43f5e; color: #fda4af; }
button:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }
.svg-card { border: 1px solid var(--border); border-radius: 14px; overflow: hidden; background: var(--panel); }
.svg-card img, .svg-card svg { display: block; width: 100%; height: auto; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
@media (max-width: 359px) { .actions button, .mode-bar button { flex: 1 1 100%; } }`;

  const manifestJson = JSON.stringify(
    {
      name: title,
      short_name: title.slice(0, 20),
      description: `Mungil v${MUNGIL_LANGUAGE_VERSION} 3D Surround Audio, WebP/WebM & WebGL 2D/3D Bundle`,
      start_url: './index.html',
      display: 'standalone',
      background_color: '#070b14',
      theme_color: '#a4f36c',
      icons: [
        { src: './visual.svg', sizes: 'any', type: 'image/svg+xml' },
        { src: './visual.png', sizes: '256x144', type: 'image/png' },
      ],
    },
    null,
    2
  );

  const shader2dFile = `// ==== VERTEX SHADER (2D) ====\n${gl2d.vertex}\n\n// ==== FRAGMENT SHADER (2D) ====\n${gl2d.fragment}\n`;
  const shader3dFile = `// ==== VERTEX SHADER (3D) ====\n${gl3d.vertex}\n\n// ==== FRAGMENT SHADER (3D) ====\n${gl3d.fragment}\n`;

  const buildStudioScript = (inlined: boolean) => {
    const importLine = inlined
      ? `${logicJs.replace(/^export\s+/gm, '')}\n${spatialAudio3dJs.replace(/^export\s+/gm, '')}\n${mediaWebpWebmJs.replace(/^export\s+/gm, '')}\n${webglRuntimeJs.replace(/^export\s+/gm, '')}\n${videoRecorderJs.replace(/^export\s+/gm, '')}`
      : `import { MUNGIL_META, run, sampleWave } from './logic.js';\nimport { createMungilSpatialSurroundEngine } from './audio-spatial-3d.js';\nimport { downloadCanvasWebP, createMuxedWebMRecorder } from './media-webp-webm.js';\nimport { createMungilWebGlRenderer } from './webgl-runtime.js';`;
    return `${importLine}
(function () {
  const glCanvas = document.getElementById('mgl-gl-canvas');
  const c2dCanvas = document.getElementById('mgl-canvas');
  const ctx = c2dCanvas.getContext('2d');
  const stageEl = document.getElementById('mgl-stage');
  const hintEl = document.getElementById('mgl-stage-hint');
  const btnAudio = document.getElementById('mgl-audio-btn');
  const btnRec = document.getElementById('mgl-rec-btn');
  const btnWebp = document.getElementById('mgl-webp-btn');
  const btnShot = document.getElementById('mgl-shot-btn');
  const btnReset = document.getElementById('mgl-reset-btn');
  const modeBtns = Array.from(document.querySelectorAll('[data-render-mode]'));
  const sSpatial = document.getElementById('mgl-spatial-mode');
  const rFreq = document.getElementById('mgl-freq');
  const rMod = document.getElementById('mgl-mod');
  const rGain = document.getElementById('mgl-gain');
  const rRoom = document.getElementById('mgl-room');
  const rOrbit = document.getElementById('mgl-orbit');
  const vFreq = document.getElementById('mgl-freq-val');
  const vMod = document.getElementById('mgl-mod-val');
  const vGain = document.getElementById('mgl-gain-val');
  const vRoom = document.getElementById('mgl-room-val');
  const vOrbit = document.getElementById('mgl-orbit-val');
  const statusEl = document.getElementById('mgl-status');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const glRenderer = createMungilWebGlRenderer(glCanvas, {
    defaultMode: ${JSON.stringify(defaultMode === 'canvas' ? '3d' : defaultMode)},
    vertex2d: ${JSON.stringify(gl2d.vertex)},
    fragment2d: ${JSON.stringify(gl2d.fragment)},
    vertex3d: ${JSON.stringify(gl3d.vertex)},
    fragment3d: ${JSON.stringify(gl3d.fragment)},
  });

  const spatialEngine = createMungilSpatialSurroundEngine({
    baseFreq: Number(rFreq.value),
    mod: Number(rMod.value),
    gain: Number(rGain.value),
    roomMix: Number(rRoom.value),
    orbitSpeed: Number(rOrbit.value),
    spatialMode: sSpatial.value,
  });

  let activeMode = ${JSON.stringify(defaultMode)};
  if ((activeMode === '2d' || activeMode === '3d') && !glRenderer.supported) {
    activeMode = 'canvas';
  }

  let audioOn = false;
  let recording = false;
  let recorder = null;
  let animPhase = 0;
  let elapsedSec = 0;
  let lastT = performance.now();
  let dragging = false;

  const updateModeUi = () => {
    const useGl = (activeMode === '2d' || activeMode === '3d') && glRenderer.supported;
    glCanvas.style.display = useGl ? 'block' : 'none';
    c2dCanvas.style.display = useGl ? 'none' : 'block';
    if (useGl) glRenderer.setMode(activeMode);
    modeBtns.forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.renderMode === activeMode ? 'true' : 'false'));
    hintEl.textContent = activeMode === '3d' ? 'WebGL 3D · Geser untuk orbit & HRTF' : activeMode === '2d' ? 'WebGL 2D Shader' : 'Canvas 2D Waveform';
  };

  const activeCanvas = () => ((activeMode === '2d' || activeMode === '3d') && glRenderer.supported ? glCanvas : c2dCanvas);

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width * dpr));
    const h = Math.max(160, Math.floor(rect.height * dpr));
    [glCanvas, c2dCanvas].forEach((c) => {
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    });
  };

  const syncLabels = () => {
    vFreq.textContent = rFreq.value + ' Hz';
    vMod.textContent = Number(rMod.value).toFixed(2);
    vGain.textContent = Math.round(Number(rGain.value) * 100) + '%';
    vRoom.textContent = Math.round(Number(rRoom.value) * 100) + '%';
    vOrbit.textContent = Number(rOrbit.value).toFixed(2) + 'x';
    spatialEngine.setBaseFreq(Number(rFreq.value));
    spatialEngine.setMod(Number(rMod.value));
    spatialEngine.setGain(Number(rGain.value));
    spatialEngine.setRoomMix(Number(rRoom.value));
    spatialEngine.setOrbitSpeed(Number(rOrbit.value));
    spatialEngine.setSpatialMode(sSpatial.value);
  };

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.renderMode || 'canvas';
      if ((next === '2d' || next === '3d') && !glRenderer.supported) {
        statusEl.textContent = 'WebGL tidak tersedia — fallback Canvas 2D';
        activeMode = 'canvas';
      } else {
        activeMode = next;
      }
      updateModeUi();
    });
  });

  stageEl.addEventListener('pointerdown', () => { dragging = true; });
  window.addEventListener('pointerup', () => { dragging = false; });
  stageEl.addEventListener('pointermove', (ev) => {
    if (!dragging && ev.pointerType === 'touch') return;
    const rect = stageEl.getBoundingClientRect();
    const nx = (ev.clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (ev.clientY - rect.top) / Math.max(rect.height, 1);
    glRenderer.setPointer(nx, ny);
    spatialEngine.setListener(0, 0, 0, (nx - 0.5) * 3.14159);
  });

  btnAudio.addEventListener('click', async () => {
    try {
      if (!audioOn) {
        await spatialEngine.start();
        audioOn = true;
        btnAudio.textContent = 'Matikan Audio 3D';
        statusEl.textContent = 'Audio 3D HRTF aktif (' + sSpatial.value + ')';
      } else {
        spatialEngine.stop();
        audioOn = false;
        btnAudio.textContent = 'Putar Audio 3D';
        statusEl.textContent = 'Audio 3D dijeda';
      }
      syncLabels();
    } catch {
      audioOn = false;
      statusEl.textContent = 'Audio 3D gagal diaktifkan di sandbox';
    }
  });

  btnWebp.addEventListener('click', async () => {
    try {
      const out = await downloadCanvasWebP(activeCanvas(), 'mungil-frame', 0.88);
      statusEl.textContent = 'Snapshot ' + out.ext.toUpperCase() + ' diunduh (' + Math.round(out.blob.size / 1024) + ' KB)';
    } catch {
      statusEl.textContent = 'Snapshot WebP gagal pada browser ini';
    }
  });

  btnShot.addEventListener('click', () => {
    try {
      const url = activeCanvas().toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mungil-frame.png';
      a.click();
      statusEl.textContent = 'Snapshot PNG diunduh';
    } catch {
      statusEl.textContent = 'Snapshot PNG gagal pada browser ini';
    }
  });

  btnRec.addEventListener('click', async () => {
    try {
      if (!recording) {
        const audioStream = audioOn ? spatialEngine.getAudioStream() : null;
        recorder = createMuxedWebMRecorder(activeCanvas(), audioStream, { fps: ${videoFps} });
        const mime = recorder.start();
        recording = true;
        btnRec.textContent = 'Stop & Simpan WebM';
        statusEl.textContent = 'Merekam ' + (recorder.hasAudio ? 'Video+Audio 3D' : 'Video') + ' (' + mime + ')';
      } else if (recorder) {
        const out = await recorder.stop();
        recording = false;
        btnRec.textContent = 'Rekam WebM';
        const url = URL.createObjectURL(out.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mungil-surround.' + out.ext;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        statusEl.textContent = out.ext.toUpperCase() + ' disimpan (' + Math.round(out.blob.size / 1024) + ' KB)';
      }
    } catch (err) {
      recording = false;
      btnRec.textContent = 'Rekam WebM';
      statusEl.textContent = err && err.message ? err.message : 'Rekam WebM tidak didukung';
    }
  });

  btnReset.addEventListener('click', () => {
    rFreq.value = '140';
    rMod.value = '0.75';
    rGain.value = '0.28';
    rRoom.value = '0.42';
    rOrbit.value = '0.55';
    sSpatial.value = ${JSON.stringify(defaultSpatialMode)};
    animPhase = 0;
    glRenderer.setPointer(0.5, 0.45);
    spatialEngine.setListener(0, 0, 0, 0);
    syncLabels();
  });

  [rFreq, rMod, rGain, rRoom, rOrbit].forEach((el) => el.addEventListener('input', syncLabels));
  sSpatial.addEventListener('change', syncLabels);
  window.addEventListener('resize', resize);
  window.addEventListener('beforeunload', () => spatialEngine.dispose());
  resize();
  updateModeUi();
  syncLabels();

  const drawCanvas2d = (audioLevel) => {
    const w = c2dCanvas.width;
    const h = c2dCanvas.height;
    ctx.fillStyle = '#070c16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const mod = Number(rMod.value);
    const wave = sampleWave(192, mod);
    let minV = Infinity, maxV = -Infinity;
    for (let i = 0; i < wave.length; i += 1) {
      if (wave[i] < minV) minV = wave[i];
      if (wave[i] > maxV) maxV = wave[i];
    }
    const span = Math.max(maxV - minV, 0.001);
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#a4f36c');
    grad.addColorStop(1, '#34d399');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.5 + audioLevel * 3;
    ctx.beginPath();
    for (let i = 0; i < wave.length; i += 1) {
      const idx = (i + Math.floor((animPhase / 6.283185307179586) * wave.length)) % wave.length;
      const x = (i / (wave.length - 1)) * w;
      const y = h * 0.14 + (1 - (wave[idx] - minV) / span) * (h * 0.72);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Render orbiting 3D HRTF sound sources around the listener radar
    const cx = w - 68;
    const cy = 62;
    ctx.strokeStyle = 'rgba(56,189,248,0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, 6.2831853);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, 6.2831853);
    ctx.fill();
    spatialEngine.getSpeakerPositions().forEach((sp, idx) => {
      const sx = cx + (sp.x / 3.8) * 38;
      const sy = cy + (sp.z / 3.8) * 38;
      ctx.fillStyle = idx % 2 === 0 ? '#a4f36c' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + audioLevel * 3, 0, 6.2831853);
      ctx.fill();
    });
  };

  const draw = (now) => {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    if (!reducedMotion) {
      elapsedSec += dt;
      animPhase = (animPhase + dt * (1.2 + Number(rFreq.value) / 220)) % 6.283185307179586;
    }
    const audioLevel = audioOn ? Math.max(Number(rGain.value) * 0.8, spatialEngine.getLevel() * 1.8) : 0;
    if ((activeMode === '2d' || activeMode === '3d') && glRenderer.supported) {
      const ok = glRenderer.render(elapsedSec, Number(rMod.value), audioLevel);
      if (!ok) {
        activeMode = 'canvas';
        updateModeUi();
        drawCanvas2d(audioLevel);
      }
    } else {
      drawCanvas2d(audioLevel);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();`;
  };

  const makeIndexHtml = (inlined: boolean) => `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>${safeTitle}</title>
  ${inlined ? `<style>\n${stylesCss}\n</style>` : '<link rel="manifest" href="./manifest.webmanifest" />\n  <link rel="stylesheet" href="./styles.css" />'}
</head>
<body>
  <main class="shell">
    <header class="hdr">
      <div>
        <h1>${safeTitle}</h1>
        <div class="meta">Mungil v${MUNGIL_LANGUAGE_VERSION} · MGB2 ${compiled.compactBytecode.byteLength}B · WASM32 ${compiled.wasmBytes}B · ${entryFn.params.length} params · 3D HRTF</div>
      </div>
      <div class="actions">
        <button id="mgl-audio-btn" type="button" class="primary">Putar Audio 3D</button>
        <button id="mgl-webp-btn" type="button">Snapshot WebP</button>
        <button id="mgl-shot-btn" type="button">Snapshot PNG</button>
        <button id="mgl-rec-btn" type="button" class="rec">Rekam WebM</button>
        <button id="mgl-reset-btn" type="button">Reset</button>
      </div>
    </header>
    <div class="mode-bar" role="group" aria-label="Mode Visual Web">
      <button type="button" data-render-mode="3d" aria-pressed="false">WebGL 3D</button>
      <button type="button" data-render-mode="2d" aria-pressed="false">WebGL 2D</button>
      <button type="button" data-render-mode="canvas" aria-pressed="false">Canvas 2D</button>
    </div>
    <section id="mgl-stage" class="stage" aria-label="Visualisasi Real-Time WebGL dan Canvas">
      <canvas id="mgl-gl-canvas" width="640" height="320"></canvas>
      <canvas id="mgl-canvas" width="640" height="320" style="display:none"></canvas>
      <span id="mgl-stage-hint" class="stage-hint">WebGL 3D · Geser untuk orbit &amp; HRTF</span>
    </section>
    <section class="controls" aria-label="Kontrol Audio 3D Surround dan Visual">
      <label class="ctrl"><span>Mode Surround</span><select id="mgl-spatial-mode">
        <option value="surround-360"${defaultSpatialMode === 'surround-360' ? ' selected' : ''}>360° Orbit HRTF</option>
        <option value="front-stage"${defaultSpatialMode === 'front-stage' ? ' selected' : ''}>Front Stage Wide</option>
        <option value="dome-ambient"${defaultSpatialMode === 'dome-ambient' ? ' selected' : ''}>Dome Ambient</option>
      </select></label>
      <label class="ctrl"><span>Frekuensi <strong id="mgl-freq-val">140 Hz</strong></span><input id="mgl-freq" type="range" min="60" max="660" step="1" value="140" /></label>
      <label class="ctrl"><span>Modulasi <strong id="mgl-mod-val">0.75</strong></span><input id="mgl-mod" type="range" min="0" max="2" step="0.01" value="0.75" /></label>
      <label class="ctrl"><span>Gain <strong id="mgl-gain-val">28%</strong></span><input id="mgl-gain" type="range" min="0" max="0.75" step="0.01" value="0.28" /></label>
      <label class="ctrl"><span>Ruang Reverb <strong id="mgl-room-val">42%</strong></span><input id="mgl-room" type="range" min="0" max="1" step="0.01" value="0.42" /></label>
      <label class="ctrl"><span>Orbit Speed <strong id="mgl-orbit-val">0.55x</strong></span><input id="mgl-orbit" type="range" min="0" max="2" step="0.05" value="0.55" /></label>
      <div class="ctrl"><span>Status Media</span><strong id="mgl-status">Siap</strong></div>
    </section>
    <section class="svg-card" aria-label="Kurva Vektor Prosedural SVG">
      ${inlined ? visualSvg : '<img src="./visual.svg" alt="Kurva gelombang Mungil prosedural" />'}
    </section>
  </main>
  <script${inlined ? '' : ' type="module"'}>
${buildStudioScript(inlined)}
  </script>
</body>
</html>`;

  const indexHtml = makeIndexHtml(false);
  const previewHtml = makeIndexHtml(true);

  const enc = new TextEncoder();
  const files = {
    'index.html': indexHtml,
    'styles.css': stylesCss,
    'logic.js': logicJs,
    'audio-worklet.js': workletJs,
    'audio-spatial-3d.js': spatialAudio3dJs,
    'media-webp-webm.js': mediaWebpWebmJs,
    'visual.svg': visualSvg,
    'shader-2d.glsl': shader2dFile,
    'shader-3d.glsl': shader3dFile,
    'webgl-runtime.js': webglRuntimeJs,
    'video-recorder.js': videoRecorderJs,
    'video-timeline.vtt': videoVtt,
    'media-manifest.json': mediaManifest,
    'manifest.webmanifest': manifestJson,
    'source.min.mgl': minifiedSource,
  };
  const jsBytes = enc.encode(logicJs).byteLength;
  const workletBytes = enc.encode(workletJs).byteLength;
  const spatialAudio3dBytes = enc.encode(spatialAudio3dJs).byteLength;
  const mediaHelperBytes = enc.encode(mediaWebpWebmJs).byteLength;
  const cssBytes = enc.encode(stylesCss).byteLength;
  const svgBytes = enc.encode(visualSvg).byteLength;
  const shader2dBytes = enc.encode(shader2dFile).byteLength;
  const shader3dBytes = enc.encode(shader3dFile).byteLength;
  const webglRuntimeBytes = enc.encode(webglRuntimeJs).byteLength;
  const totalBytes = Object.values(files).reduce((sum, content) => sum + enc.encode(content).byteLength, 0);

  return {
    title,
    files,
    previewHtml,
    meta: {
      languageVersion: MUNGIL_LANGUAGE_VERSION,
      paramCount: entryFn.params.length,
      params: entryFn.params,
      capabilities: compiled.capabilities,
      totalBytes,
      jsBytes,
      workletBytes,
      spatialAudio3dBytes,
      mediaHelperBytes,
      cssBytes,
      svgBytes,
      shader2dBytes,
      shader3dBytes,
      webglRuntimeBytes,
      mgb2Bytes: compiled.compactBytecode.byteLength,
      wasmBytes: compiled.wasmBytes,
      minifiedBytes: enc.encode(minifiedSource).byteLength,
    },
  };
}

// ==================== Portability Matrix & Public API ====================

function deriveCapabilityProfile(capabilities: string[]): 'pure-math' | 'deterministic-sim' | 'host-bounded' {
  if (capabilities.length === 0) return 'pure-math';
  const simOnly = capabilities.every((c) => /^(math|sim|time)\./.test(c));
  return simOnly ? 'deterministic-sim' : 'host-bounded';
}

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

function buildUniversalTargetMatrix(
  capabilities: string[],
  wasmBytes: number,
  mgb2Bytes: number,
  c99Bytes: number
): MungilUniversalTargetSupport[] {
  const capSummary = capabilities.length > 0 ? capabilities.join(', ') : 'pure-math (zero ambient caps)';
  return [
    {
      id: 'wasm32-mvp',
      layer: 'browser-edge',
      platforms: 'Chrome / Safari / Firefox / PWA / Cloudflare Workers / Wasmtime',
      architectures: 'wasm32 (x86_64, ARM64, Apple Silicon JIT/AOT)',
      compatible: wasmBytes > 8,
      artifactFormat: '.wasm (zero imports)',
      notes: `${wasmBytes} B standalone WebAssembly MVP · ${capSummary}`,
    },
    {
      id: 'mgb2-vm',
      layer: 'embedded-mcu',
      platforms: 'Node.js / Deno / Bun / Web Worker / RP2040 / ESP32 / Cortex-M',
      architectures: 'ISA-agnostic stack bytecode',
      compatible: mgb2Bytes > 10,
      artifactFormat: '.mgb2 (FNV-1a checksum)',
      notes: `${mgb2Bytes} B varint/CONST_Q4 stack VM dengan fuel meter & call-depth guard`,
    },
    {
      id: 'c99-freestanding',
      layer: 'native-os',
      platforms: 'Linux / macOS / Windows / Android NDK / iOS / FreeBSD / Bare-Metal',
      architectures: 'x86_64, ARM64 / aarch64, RISC-V 64, ARMv7',
      compatible: c99Bytes > 64,
      artifactFormat: '.h (C99 <stdint.h> only)',
      notes: `${c99Bytes} B freestanding C99 header tanpa <stdio.h>, <stdlib.h>, atau <math.h>`,
    },
    {
      id: 'qengine-fixed-step',
      layer: 'kernel-abi',
      platforms: 'QEngine Runtime / Game Loop Tick / Replay Engine',
      architectures: 'Cross-CPU IEEE-754 deterministic parity',
      compatible: true,
      artifactFormat: 'q16 / fixed-step ABI',
      notes: 'Paritas bit-level antar JS VM, MGB2, WASM32, dan C99 (q16, wrap_angle, step_hash)',
    },
    {
      id: 'wasi-capability-sandbox',
      layer: 'sandbox',
      platforms: 'Zero-Trust Plugin Host / Multi-Tenant Server / Embedded Script Sandbox',
      architectures: 'Capability-gated abstract ABI',
      compatible: true,
      artifactFormat: 'cap-manifest + fuel',
      notes: `Zero ambient OS authority · Deklarasi eksplisit: ${capSummary}`,
    },
  ];
}

function estimateMgb1EquivalentBytes(source: string, program: ParsedProgram): number {
  const opCountEstimate = Math.max(
    1,
    program.functions.reduce((sum, fn) => sum + fn.body.length * 4, 0)
  );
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
  const minifiedSourceBytes = new TextEncoder().encode(minifyMungilSource(source)).byteLength;
  const c99Bytes = new TextEncoder().encode(emitMungilPortableC99(source)).byteLength;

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
    minifiedSourceBytes,
    capabilities: parsed.capabilities,
    capabilityProfile: deriveCapabilityProfile(parsed.capabilities),
    fuelUsed: mgb2Exec.fuelUsed,
    optimized: true,
    targetMatrix: buildPortabilityMatrix(parsed.capabilities, wasm.byteLength, mgb2Bytes.byteLength),
    universalTargets: buildUniversalTargetMatrix(parsed.capabilities, wasm.byteLength, mgb2Bytes.byteLength, c99Bytes),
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
        } else if (op === OP2.CONST_Q4 && cur.offset < fn.code.length) {
          const raw = fn.code[cur.offset++];
          argText = ` ${(raw > 127 ? raw - 256 : raw) / 16}`;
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
  const c99Bytes = new TextEncoder().encode(emitMungilPortableC99(source)).byteLength;
  return {
    languageVersion: compiled.languageVersion,
    capabilities: compiled.capabilities,
    capabilityProfile: compiled.capabilityProfile,
    paramCount: mainFn?.params.length ?? 0,
    functionCount: parsed.functions.length,
    minifiedSourceBytes: compiled.minifiedSourceBytes,
    mgb2Bytes: compiled.compactBytecode.byteLength,
    mgb1BaselineBytes: compiled.mgb1EquivalentBytes,
    sizeSavingsPct: compiled.sizeSavingsPct,
    wasmBytes: compiled.wasmBytes,
    c99Bytes,
    fuelUsed: compiled.fuelUsed,
    targetMatrix: compiled.targetMatrix,
    universalTargets: compiled.universalTargets,
    result: compiled.result,
  };
}

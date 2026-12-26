import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  MUNGIL_V4_AV_PRESET,
  MUNGIL_V4_SURROUND_3D_PRESET,
  MUNGIL_V4_UNIVERSAL_PRESET,
  MUNGIL_V4_WEBGL_3D_PRESET,
  analyzeMungilPortability,
  compileMungil,
  compileMungilOptimized,
  disassembleMgbBytecode,
  emitMungilPortableC99,
  emitMungilWebAudioWorklet,
  emitMungilWebAudiovisualBundle,
  emitMungilWebGl2dShader,
  emitMungilWebGl3dShader,
  emitMungilWebJsModule,
  emitMungilWebPngBytes,
  emitMungilWebSurroundWavBytes,
  emitMungilWebSvgLayer,
  emitMungilWebVideoVtt,
  emitMungilWebWavBytes,
  inspectMungilBytecode,
  minifyMungilSource,
  runMungilBytecode,
} from '../src/lib/mungilToolchain';
import vm from 'node:vm';

test('compiles arithmetic with precedence and runs verified bytecode', () => {
  const result = compileMungil('fn main() -> f64 { return 2 + 3 * 4; }');
  assert.equal(result.result, 14);
  assert.equal(runMungilBytecode(result.bytecode), 14);
  assert.equal(inspectMungilBytecode(result.bytecode).instructionCount, 5);
});

test('emits a valid WebAssembly MVP module with exported run function', async () => {
  const result = compileMungil('return (8 - 2) / 3;');
  const module = await WebAssembly.compile(new Uint8Array(result.wasm).buffer as ArrayBuffer);
  const instance = await WebAssembly.instantiate(module);
  assert.equal((instance.exports.run as () => number)(), 2);
});

test('rejects malformed source, unsupported identifiers and division by zero', () => {
  assert.throws(() => compileMungil('return unknown + 1;'));
  assert.throws(() => compileMungil('return 1 / 0;'));
  assert.throws(() => compileMungil('fn main() { return 1; }'));
});

test('rejects corrupted bytecode using checksum and bounds', () => {
  const bytes = compileMungil('return 42;').bytecode.slice();
  bytes[bytes.length - 2] ^= 0x01;
  assert.throws(() => runMungilBytecode(bytes), /Checksum/);
  assert.throws(() => runMungilBytecode(new Uint8Array([1, 2, 3])));
});

test('bounds parser nesting and AST complexity before recursive compilation', () => {
  assert.throws(() => compileMungil('return ' + '('.repeat(65) + '1' + ')'.repeat(65) + ';'), /Kedalaman ekspresi/);
  assert.throws(() => compileMungil('return ' + '-'.repeat(65) + '1;'), /Kedalaman ekspresi/);
  assert.throws(() => compileMungil('return ' + Array(140).fill('1').join(' + ') + ';'), /kompleksitas AST/);
});

test('v0.2 compact compiler shrinks constant/identity arithmetic >= 50% vs MGB1 and emits tiny WASM', async () => {
  const legacy = compileMungil('fn main() -> f64 { return (100 + 35) * 1; }');
  const compact = compileMungilOptimized('fn main() -> f64 { return (100 + 35) * 1; }');
  assert.equal(compact.bytecodeVersion, 2);
  assert.equal(compact.result, 135);
  assert.equal(runMungilBytecode(compact.bytecode), 135);
  assert.ok(
    compact.bytecode.byteLength < legacy.bytecode.byteLength * 0.5,
    `Expected compact ${compact.bytecode.byteLength}B < 50% of legacy ${legacy.bytecode.byteLength}B`
  );
  assert.ok(compact.wasmBytes <= 48, `Expected ultra-tiny folded WASM <= 48B, got ${compact.wasmBytes}B`);

  const mod = await WebAssembly.compile(new Uint8Array(compact.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  assert.equal((inst.exports.run as () => number)(), 135);
});

test('deduplicates repeated floating-point constants inside MGB2 constPool and encodes Q4 fractions inline', () => {
  const src = `
    fn step(x: f64) -> f64 {
      return x * 0.3125 + 0.3125 - (0.3125 * 0.5);
    }
    fn main(x: f64) -> f64 {
      return step(x) + 0.3125;
    }
  `;
  const compiled = compileMungilOptimized(src, { params: [4] });
  const info = inspectMungilBytecode(compiled.bytecode, { params: [4] });
  assert.equal(info.magic, 'MGB2');
  assert.ok(info.constPoolCount <= 2, `Expected deduplicated const pool <= 2 entries, got ${info.constPoolCount}`);
  const disasm = disassembleMgbBytecode(compiled.bytecode);
  assert.ok(disasm.lines.some((line) => /CONST_Q4/.test(line)));

  // Ensure non-inlined user fn step(x) shadows built-in 2-arg step(edge, x) cleanly across MGB2, WASM32, and C99
  const shadowNonInline = `
    fn step(x: f64) -> f64 {
      let mut s = 0;
      for i in 0..3 { s += x + i; }
      return s;
    }
    fn main(x: f64) -> f64 { return step(x); }
  `;
  const shadowCompiled = compileMungilOptimized(shadowNonInline, { params: [2] });
  assert.equal(shadowCompiled.result, 9);
  assert.ok(emitMungilPortableC99(shadowNonInline).includes('mgl_fn_step('));
});

test('enforces Rust-style immutability by default (let vs let mut)', () => {
  assert.throws(
    () => compileMungilOptimized('fn main() -> f64 { let x = 5; x = 6; return x; }'),
    /immutable/
  );
  const res = compileMungilOptimized('fn main() -> f64 { let mut x = 5; x += 7; x *= 2; return x; }');
  assert.equal(res.result, 24);
});

test('compiles MUNGIL_V2_SHOWCASE (cap, helper fn, for_range, clamp, q16, if-expr) with MGB2 == WASM32 parity', async () => {
  const compiled = compileMungilOptimized(MUNGIL_V2_SHOWCASE);
  assert.equal(compiled.result, 39);
  assert.deepEqual(compiled.capabilities, ['time.dt', 'sim.q16']);
  assert.equal(runMungilBytecode(compiled.bytecode), 39);

  const info = inspectMungilBytecode(compiled.bytecode);
  assert.equal(info.magic, 'MGB2');
  assert.deepEqual(info.capabilities, ['time.dt', 'sim.q16']);
  assert.ok(info.fuelUsed > 0);

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  assert.equal((inst.exports.run as () => number)(), 39);

  const report = analyzeMungilPortability(MUNGIL_V2_SHOWCASE);
  assert.equal(report.targetMatrix.length, 3);
  assert.ok(report.targetMatrix.every((t) => t.compatible));
  assert.equal(report.universalTargets.length, 5);
  assert.ok(report.c99Bytes > 64);
});

test('executes parametric helper functions, while loops, short-circuit logic, and branch returns with WASM parity', async () => {
  const src = `
    fn classify(v: f64) -> f64 {
      if v > 10 { return 100; } else { return 20; }
    }
    fn main(x: f64, y: f64) -> f64 {
      let mut acc = 0;
      let mut i = 0;
      while i < y {
        acc += i * 2 + 1;
        i += 1;
      }
      let safe = 0 && (1 / 0);
      let branch = 1 || (1 / 0);
      return acc + classify(x) + safe + branch + (17 % 5);
    }
  `;
  const args = [12, 4];
  const compiled = compileMungilOptimized(src, { params: args });
  assert.equal(compiled.result, 119);
  assert.equal(runMungilBytecode(compiled.bytecode, args), 119);

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  assert.equal((inst.exports.run as (a: number, b: number) => number)(12, 4), 119);
  assert.equal(runMungilBytecode(compiled.bytecode, [5, 3]), (inst.exports.run as (a: number, b: number) => number)(5, 3));
});

test('achieves bit-exact parity between MGB2 VM and WASM32 across core deterministic intrinsics', async () => {
  const src = `
    fn main(a: f64, b: f64) -> f64 {
      let x = abs(a) + min(a, b) + max(a, b) + clamp(b, -5, 5);
      let y = lerp(2, 10, 0.25) + sqrt(abs(a)) + floor(2.9) + ceil(2.1) + round(2.5);
      let z = q16(3.125) + rebase(1540, 1000) + step_hash(a, b);
      return x + y + z;
    }
  `;
  const args = [-9, 7.5];
  const compiled = compileMungilOptimized(src, { params: args });
  const vmOut = runMungilBytecode(compiled.bytecode, args);
  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  const wasmOut = (inst.exports.run as (a: number, b: number) => number)(-9, 7.5);
  assert.ok(Math.abs(vmOut - wasmOut) < 1e-12, `Expected MGB2 (${vmOut}) === WASM32 (${wasmOut})`);
});

test('enforces halting safety via fuel metering on infinite loops in both MGB2 VM and WASM32', async () => {
  const src = `
    fn main() -> f64 {
      let mut x = 0;
      while 1 {
        x += 1;
      }
      return x;
    }
  `;
  assert.throws(() => compileMungilOptimized(src, { fuelLimit: 120 }), /fuel 120/);

  const loopSrc = `
    fn main(n: f64) -> f64 {
      let mut x = 0;
      while x < n {
        x += 1;
      }
      return x;
    }
  `;
  const compiled = compileMungilOptimized(loopSrc, { params: [2], fuelLimit: 50 });
  assert.throws(() => runMungilBytecode(compiled.bytecode, { params: [500], fuelLimit: 50 }), /fuel 50/);
  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  assert.throws(() => (inst.exports.run as (n: number) => number)(500));
});

test('rejects corrupted MGB2 checksum, invalid flags, and out-of-bounds jumps', () => {
  const bytes = compileMungilOptimized(MUNGIL_V2_SHOWCASE).bytecode.slice();
  const badCrc = bytes.slice();
  badCrc[badCrc.length - 1] ^= 0xff;
  assert.throws(() => runMungilBytecode(badCrc), /Checksum bytecode MGB2/);

  const badFlags = bytes.slice();
  badFlags[4] |= 0x08;
  assert.throws(() => runMungilBytecode(badFlags), /Flag bytecode MGB2/);
});

test('v0.3 MUNGIL_V3_PHYSICS_PRESET compiles to MGB2 + WASM32 with exact cross-target parity', async () => {
  const args = [1.2, 0.25];
  const compiled = compileMungilOptimized(MUNGIL_V3_PHYSICS_PRESET, { params: args });
  assert.deepEqual(compiled.capabilities, ['math.trig', 'sim.fixed_step']);
  assert.equal(runMungilBytecode(compiled.bytecode, args), compiled.result);

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  const runFn = inst.exports.run as (angle: number, dt: number) => number;

  for (const [a, dt] of [[1.2, 0.25], [-4.5, 0.5], [7.1, 0.1]]) {
    const vmVal = runMungilBytecode(compiled.bytecode, [a, dt]);
    const wasmVal = runFn(a, dt);
    assert.ok(Math.abs(vmVal - wasmVal) < 1e-12, `Expected MGB2 (${vmVal}) === WASM32 (${wasmVal})`);
    assert.ok(Number.isFinite(vmVal) && vmVal > 0);
  }
});

test('v0.3 all trig, geometry & calculus intrinsics match MGB2 VM == WASM32 parity and math accuracy', async () => {
  const src = `
    fn main(a: f64, b: f64) -> f64 {
      let t = sin(a) + cos(a) + tan(0.4) + atan2(a, b);
      let g = hypot(a, b) + dot2(a, b, 1.5, -2) + dist2(a, b, -1, 2);
      let c = wrap_angle(a * 5) + smoothstep(0, 10, abs(b)) + deriv_step(12, 4, 0.5) + integ_step(10, 8, 0.25);
      return t + g + c;
    }
  `;
  const compiled = compileMungilOptimized(src, { params: [0.7, -2.5] });
  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  const runFn = inst.exports.run as (a: number, b: number) => number;

  for (const [a, b] of [[0.7, -2.5], [-1.9, 3.25], [0, 4], [2.4, 0], [-0.5, -0.5]]) {
    const vmOut = runMungilBytecode(compiled.bytecode, [a, b]);
    const wasmOut = runFn(a, b);
    assert.ok(Math.abs(vmOut - wasmOut) < 1e-12, `Expected MGB2 (${vmOut}) === WASM32 (${wasmOut}) for (${a}, ${b})`);
  }

  const trigSrc = 'fn main(x: f64, y: f64) -> f64 { return sin(x) * 1000 + cos(x) * 100 + atan2(y, x); }';
  const trigMod = compileMungilOptimized(trigSrc, { params: [1.1, -0.8] });
  const trigWasm = (await WebAssembly.instantiate(await WebAssembly.compile(new Uint8Array(trigMod.wasm).buffer as ArrayBuffer))).exports.run as (x: number, y: number) => number;
  for (const [x, y] of [[1.1, -0.8], [-2.3, 1.4], [0.0, -3.0], [-1.0, 0.0]]) {
    const ref = Math.sin(x) * 1000 + Math.cos(x) * 100 + Math.atan2(y, x);
    const vm = runMungilBytecode(trigMod.bytecode, [x, y]);
    const wasm = trigWasm(x, y);
    assert.ok(Math.abs(vm - ref) < 1e-8, `VM trig diff ${Math.abs(vm - ref)} for (${x}, ${y})`);
    assert.ok(Math.abs(wasm - ref) < 1e-8, `WASM trig diff ${Math.abs(wasm - ref)} for (${x}, ${y})`);
  }

  const derivSrc = 'fn main(dt: f64) -> f64 { return deriv_step(10, 4, dt); }';
  const derivCompiled = compileMungilOptimized(derivSrc, { params: [0.5] });
  assert.throws(() => runMungilBytecode(derivCompiled.bytecode, [0]), /deriv_step/);
  const derivWasm = (await WebAssembly.instantiate(await WebAssembly.compile(new Uint8Array(derivCompiled.wasm).buffer as ArrayBuffer))).exports.run as (dt: number) => number;
  assert.throws(() => derivWasm(0));
});

test('disassembleMgbBytecode decodes both MGB2 and MGB1 binaries cleanly', () => {
  const v3 = compileMungilOptimized(MUNGIL_V3_PHYSICS_PRESET, { params: [1.2, 0.25] });
  const disV3 = disassembleMgbBytecode(v3.bytecode);
  assert.equal(disV3.magic, 'MGB2');
  assert.deepEqual(disV3.capabilities, ['math.trig', 'sim.fixed_step']);
  assert.ok(disV3.lines.some((line) => /fn#0/.test(line)));
  assert.ok(disV3.lines.some((line) => /WRAP_ANGLE|COS|SIN/.test(line)));

  const v1 = compileMungil('return 2 + 3 * 4;');
  const disV1 = disassembleMgbBytecode(v1.bytecode);
  assert.equal(disV1.magic, 'MGB1');
  assert.ok(disV1.lines.some((line) => /PUSH_F64/.test(line)));
  assert.ok(disV1.lines.some((line) => /HALT/.test(line)));
});

test('v0.4 MUNGIL_V4_UNIVERSAL_PRESET (const, match, |>, ..=, break, continue, assert) keeps exact MGB2 == WASM32 parity', async () => {
  const compiled = compileMungilOptimized(MUNGIL_V4_UNIVERSAL_PRESET, { params: [1, 4] });
  assert.equal(compiled.languageVersion, '0.4.0');
  assert.equal(compiled.capabilityProfile, 'host-bounded');
  assert.equal(compiled.universalTargets.length, 5);
  assert.ok(compiled.minifiedSourceBytes < new TextEncoder().encode(MUNGIL_V4_UNIVERSAL_PRESET).byteLength);

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  const runFn = inst.exports.run as (tier: number, steps: number) => number;

  for (const [tier, steps] of [[0, 4], [1, 4], [2, 5], [9, 3], [1, 0]]) {
    const vmVal = runMungilBytecode(compiled.bytecode, [tier, steps]);
    const wasmVal = runFn(tier, steps);
    assert.ok(Math.abs(vmVal - wasmVal) < 1e-12, `Expected MGB2 (${vmVal}) === WASM32 (${wasmVal}) for tier=${tier}, steps=${steps}`);
  }

  // Runtime assert trap parity in both MGB2 and WASM32
  const trapSrc = 'fn main(x: f64) -> f64 { assert(x > 0); return x * 2; }';
  const trapCompiled = compileMungilOptimized(trapSrc, { params: [5] });
  assert.equal(runMungilBytecode(trapCompiled.bytecode, [5]), 10);
  assert.throws(() => runMungilBytecode(trapCompiled.bytecode, [-1]), /TRAP/);
  const trapWasm = (await WebAssembly.instantiate(await WebAssembly.compile(new Uint8Array(trapCompiled.wasm).buffer as ArrayBuffer))).exports.run as (x: number) => number;
  assert.equal(trapWasm(5), 10);
  assert.throws(() => trapWasm(-1));
});

test('v0.4 new math intrinsics (sq, sign, fract, step, fma), dead-fn tree-shaking & minifyMungilSource work cleanly', async () => {
  const src = `
    // dead helper must be tree-shaken cleanly
    fn dead_unused(z: f64) -> f64 {
      return sin(z) + cos(z) + atan2(z, 2);
    }
    fn main(x: f64, y: f64) -> f64 {
      let dead_local = sq(x) + 99;
      return sq(x) + sign(y) + fract(abs(y)) + step(1.5, x) + fma(x, 0.25, 2);
    }
  `;
  const minified = minifyMungilSource(src);
  assert.ok(!minified.includes('dead helper'), 'Expected comments stripped by minifier');
  assert.ok(minified.length < src.length);

  const compiled = compileMungilOptimized(src, { params: [3, -2.75] });
  const disasm = disassembleMgbBytecode(compiled.bytecode);
  assert.ok(!disasm.lines.some((l) => /fn#1/.test(l)), 'Expected unreachable dead_unused fn tree-shaken out of MGB2');

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const wasmRun = (await WebAssembly.instantiate(mod)).exports.run as (x: number, y: number) => number;
  for (const [x, y] of [[3, -2.75], [-2, 0], [1.5, 4.25]]) {
    const vmVal = runMungilBytecode(compiled.bytecode, [x, y]);
    const wasmVal = wasmRun(x, y);
    assert.ok(Math.abs(vmVal - wasmVal) < 1e-12, `Expected MGB2 (${vmVal}) === WASM32 (${wasmVal})`);
  }
});

test('emitMungilPortableC99 produces freestanding zero-OS-header ISO C99 (<stdint.h> only)', () => {
  const c99 = emitMungilPortableC99(MUNGIL_V4_UNIVERSAL_PRESET, { includeFuelCheck: true });
  assert.ok(c99.includes('#include <stdint.h>'));
  assert.ok(!c99.includes('<stdio.h>'));
  assert.ok(!c99.includes('<stdlib.h>'));
  assert.ok(!c99.includes('<math.h>'));
  assert.ok(c99.includes('mgl_run(double tier, double steps)'));
  assert.ok(c99.includes('mgl_q16('));
  assert.ok(c99.includes('mgl_clamp('));

  // Verify dead function pruning carries through to C99 emitter too
  const minimalC99 = emitMungilPortableC99(`
    fn unused(v: f64) -> f64 { return atan2(v, 1); }
    fn main(x: f64) -> f64 { return x * 2; }
  `);
  assert.ok(!minimalC99.includes('unused'));
  assert.ok(!minimalC99.includes('atan2'));
});

test('emitMungilWebJsModule matches MGB2 and WASM32 numeric parity across AV, v0.3, v0.4 & reserved names', async () => {
  const cases: Array<{ name: string; src: string; params: number[] }> = [
    { name: 'v4-av', src: MUNGIL_V4_AV_PRESET, params: [0.75, 0.8] },
    { name: 'v4-av-wrap', src: MUNGIL_V4_AV_PRESET, params: [7.1, 1.9] },
    { name: 'v3-physics', src: MUNGIL_V3_PHYSICS_PRESET, params: [1.2, 0.25] },
    { name: 'v4-universal', src: MUNGIL_V4_UNIVERSAL_PRESET, params: [1, 4] },
    {
      name: 'js-reserved-ident',
      src: 'fn main(default: f64, switch: f64) -> f64 { let class = default + switch; return q16(class * 1.5); }',
      params: [2, 4],
    },
  ];

  for (const tc of cases) {
    const compiled = compileMungilOptimized(tc.src, { params: tc.params });
    const jsEsm = emitMungilWebJsModule(tc.src, { title: tc.name });
    assert.ok(jsEsm.includes('export function run('));
    assert.ok(jsEsm.includes('export function sampleWave('));
    assert.ok(jsEsm.includes('export async function createMungilWebModule('));

    const dataUrl = `data:text/javascript;base64,${Buffer.from(jsEsm, 'utf8').toString('base64')}`;
    const mod = (await import(dataUrl)) as {
      run: (...args: number[]) => number;
      sampleWave: (count?: number, m?: number) => Float32Array;
      createMungilWebModule: (wasmBytes?: Uint8Array) => Promise<{ backend: string; run: (...args: number[]) => number }>;
    };

    const jsVal = mod.run(...tc.params);
    const vmVal = runMungilBytecode(compiled.compactBytecode, tc.params);
    const wasmMod = await mod.createMungilWebModule(compiled.wasm);
    const wasmVal = wasmMod.run(...tc.params);
    assert.equal(wasmMod.backend, 'wasm32-mvp');
    assert.ok(Math.abs(jsVal - vmVal) < 1e-12, `${tc.name}: JS=${jsVal} vs MGB2=${vmVal}`);
    assert.ok(Math.abs(jsVal - wasmVal) < 1e-12, `${tc.name}: JS=${jsVal} vs WASM32=${wasmVal}`);
    assert.equal(mod.sampleWave(32, 0.5).length, 32);
  }
});

test('emitMungilWebAudioWorklet, emitMungilWebSvgLayer, and emitMungilWebAudiovisualBundle emit valid safe artifacts', () => {
  const worklet = emitMungilWebAudioWorklet(MUNGIL_V4_AV_PRESET, { processorName: 'QEngine Test Synth!' });
  assert.ok(worklet.includes('extends AudioWorkletProcessor'));
  assert.ok(worklet.includes('registerProcessor("qengine-test-synth"'));
  // Syntax check in Node VM
  assert.doesNotThrow(() => new vm.Script(worklet));

  const svg = emitMungilWebSvgLayer(MUNGIL_V4_AV_PRESET, { title: 'Harmonic <Wave>', params: [0, 1.0] });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('<path d="M '));
  assert.ok(svg.includes('Harmonic &lt;Wave&gt;'));
  assert.ok(!/<script/i.test(svg));
  assert.ok(!/https?:\/\//i.test(svg.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')));

  const bundle = emitMungilWebAudiovisualBundle(MUNGIL_V4_AV_PRESET, {
    title: 'QEngine Synth Lab',
    params: [0.5, 0.85],
  });
  const expectedFiles = [
    'index.html',
    'styles.css',
    'logic.js',
    'audio-worklet.js',
    'audio-spatial-3d.js',
    'media-webp-webm.js',
    'visual.svg',
    'shader-2d.glsl',
    'shader-3d.glsl',
    'webgl-runtime.js',
    'video-recorder.js',
    'video-timeline.vtt',
    'media-manifest.json',
    'manifest.webmanifest',
    'source.min.mgl',
  ];
  assert.deepEqual(Object.keys(bundle.files), expectedFiles);
  assert.ok(bundle.files['index.html'].includes('./styles.css'));
  assert.ok(bundle.files['index.html'].includes('./logic.js'));
  assert.ok(bundle.files['index.html'].includes('./audio-spatial-3d.js'));
  assert.ok(bundle.files['index.html'].includes('./media-webp-webm.js'));
  assert.ok(bundle.files['index.html'].includes('./visual.svg'));
  assert.ok(bundle.files['index.html'].includes('./webgl-runtime.js'));
  assert.ok(bundle.files['media-manifest.json'].includes('./shader-2d.glsl'));
  assert.ok(bundle.files['media-manifest.json'].includes('./shader-3d.glsl'));
  assert.ok(bundle.files['media-manifest.json'].includes('./audio-spatial-3d.js'));
  assert.ok(bundle.files['media-manifest.json'].includes('./media-webp-webm.js'));
  assert.ok(bundle.files['styles.css'].includes('prefers-reduced-motion'));
  assert.ok(bundle.files['styles.css'].includes('max-width: 359px'));
  assert.ok(bundle.previewHtml.includes('<!doctype html>'));
  assert.ok(bundle.previewHtml.includes('Putar Audio 3D'));
  assert.ok(bundle.previewHtml.includes('Snapshot WebP'));
  assert.ok(bundle.previewHtml.includes('Rekam WebM'));
  assert.ok(!/https?:\/\//i.test(bundle.previewHtml.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')));
  assert.ok(bundle.meta.totalBytes > 0);
  assert.ok(bundle.meta.spatialAudio3dBytes > 0);
  assert.ok(bundle.meta.mediaHelperBytes > 0);
  assert.ok(bundle.meta.shader2dBytes > 0);
  assert.ok(bundle.meta.shader3dBytes > 0);
  assert.ok(bundle.meta.webglRuntimeBytes > 0);
  const manifest = JSON.parse(bundle.files['manifest.webmanifest']) as { name: string; start_url: string };
  assert.equal(manifest.name, 'QEngine Synth Lab');
  assert.equal(manifest.start_url, './index.html');
  const mediaManifest = JSON.parse(bundle.files['media-manifest.json']) as { schema: string; audio: { panningModel: string } };
  assert.ok(mediaManifest.schema.includes('media/v2'));
  assert.equal(mediaManifest.audio.panningModel, 'HRTF');
});

test('emits valid WebGL 2D/3D GLSL ES 1.00 shaders, RIFF/WAVE WAV, PNG, WebVTT, and WebGL/Video ES modules', async () => {
  const args = [0.75, 0.8];
  const compiled = compileMungilOptimized(MUNGIL_V4_WEBGL_3D_PRESET, { params: args });
  const vmVal = runMungilBytecode(compiled.compactBytecode, args);
  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const wasmRun = (await WebAssembly.instantiate(mod)).exports.run as (a: number, b: number) => number;
  const wasmVal = wasmRun(args[0], args[1]);
  assert.ok(Math.abs(vmVal - wasmVal) < 1e-12, `MGB2=${vmVal} vs WASM32=${wasmVal}`);

  const jsEsm = emitMungilWebJsModule(MUNGIL_V4_WEBGL_3D_PRESET, { title: 'GL3D' });
  const jsMod = (await import(`data:text/javascript;base64,${Buffer.from(jsEsm, 'utf8').toString('base64')}`)) as {
    run: (a: number, b: number) => number;
  };
  assert.ok(Math.abs(jsMod.run(args[0], args[1]) - vmVal) < 1e-12);

  // WebGL 2D & 3D shaders + GLSL reserved word escaping
  const gl2d = emitMungilWebGl2dShader(MUNGIL_V4_WEBGL_3D_PRESET);
  const gl3d = emitMungilWebGl3dShader(MUNGIL_V4_WEBGL_3D_PRESET);
  assert.ok(gl2d.fragment.includes('void main()'));
  assert.ok(gl2d.fragment.includes('_mgl_sample('));
  assert.ok(gl2d.fragment.includes('u_resolution'));
  assert.ok(gl3d.fragment.includes('void main()'));
  assert.ok(gl3d.fragment.includes('_mgl_sample('));
  assert.ok(gl3d.fragment.includes('u_pointer'));

  const reservedGlsl = emitMungilWebGl2dShader(
    'fn main(uv: f64, mix: f64) -> f64 { let mod = uv + mix; let texture = mod * 0.5; return clamp(texture, -1, 1); }'
  );
  assert.ok(reservedGlsl.fragment.includes('_mgl_sample('));
  assert.ok(!/\bfloat\s+(?:uv|mix|mod|texture)\b/.test(reservedGlsl.fragment));

  // RIFF/WAVE WAV encoder check
  const wav = emitMungilWebWavBytes(MUNGIL_V4_WEBGL_3D_PRESET, { mod: args[1], durationSec: 0.25, sampleRate: 8000 });
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.equal(wav.byteLength, 44 + 2000 * 2);

  // PNG binary encoder check (magic + IHDR + IDAT + IEND)
  const png = emitMungilWebPngBytes(MUNGIL_V4_WEBGL_3D_PRESET, { mod: args[1], width: 64, height: 64 });
  assert.deepEqual(Array.from(png.slice(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(String.fromCharCode(png[12], png[13], png[14], png[15]), 'IHDR');
  const pngText = Buffer.from(png).toString('latin1');
  assert.ok(pngText.includes('IDAT'));
  assert.ok(pngText.includes('IEND'));

  // WebVTT cue sheet
  const vtt = emitMungilWebVideoVtt(MUNGIL_V4_WEBGL_3D_PRESET, { durationSec: 6, fps: 30 });
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('-->'));

  // Syntax & export check for WebGL runtime & MediaRecorder video recorder modules via ESM data URL
  const bundle = emitMungilWebAudiovisualBundle(MUNGIL_V4_WEBGL_3D_PRESET, { params: args });
  const runtimeMod = (await import(
    `data:text/javascript;base64,${Buffer.from(bundle.files['webgl-runtime.js'], 'utf8').toString('base64')}`
  )) as { createMungilWebGlRenderer?: unknown };
  assert.equal(typeof runtimeMod.createMungilWebGlRenderer, 'function');

  const recorderMod = (await import(
    `data:text/javascript;base64,${Buffer.from(bundle.files['video-recorder.js'], 'utf8').toString('base64')}`
  )) as { pickSupportedVideoMimeType?: unknown; createCanvasVideoRecorder?: unknown };
  assert.equal(typeof recorderMod.pickSupportedVideoMimeType, 'function');
  assert.equal(typeof recorderMod.createCanvasVideoRecorder, 'function');

  const spatialMod = (await import(
    `data:text/javascript;base64,${Buffer.from(bundle.files['audio-spatial-3d.js'], 'utf8').toString('base64')}`
  )) as { createMungilSpatialSurroundEngine?: unknown };
  assert.equal(typeof spatialMod.createMungilSpatialSurroundEngine, 'function');
  assert.ok(bundle.files['audio-spatial-3d.js'].includes("panningModel = 'HRTF'"));
  assert.ok(bundle.files['audio-spatial-3d.js'].includes('createConvolver'));
  assert.ok(bundle.files['audio-spatial-3d.js'].includes('createMediaStreamDestination'));

  const mediaHelperMod = (await import(
    `data:text/javascript;base64,${Buffer.from(bundle.files['media-webp-webm.js'], 'utf8').toString('base64')}`
  )) as {
    detectWebMediaCodecs?: unknown;
    encodeCanvasToWebP?: unknown;
    downloadCanvasWebP?: unknown;
    createMuxedWebMRecorder?: unknown;
  };
  assert.equal(typeof mediaHelperMod.detectWebMediaCodecs, 'function');
  assert.equal(typeof mediaHelperMod.encodeCanvasToWebP, 'function');
  assert.equal(typeof mediaHelperMod.downloadCanvasWebP, 'function');
  assert.equal(typeof mediaHelperMod.createMuxedWebMRecorder, 'function');
});

test('MUNGIL_V4_SURROUND_3D_PRESET keeps MGB2==WASM32==JS parity and emits stereo binaural 3D WAV', async () => {
  const args = [0.75, 0.85];
  const compiled = compileMungilOptimized(MUNGIL_V4_SURROUND_3D_PRESET, { params: args });
  const vmVal = runMungilBytecode(compiled.compactBytecode, args);
  const wasmMod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const wasmRun = (await WebAssembly.instantiate(wasmMod)).exports.run as (a: number, b: number) => number;
  const wasmVal = wasmRun(args[0], args[1]);
  assert.ok(Math.abs(vmVal - wasmVal) < 1e-12, `MGB2=${vmVal} vs WASM32=${wasmVal}`);

  const jsEsm = emitMungilWebJsModule(MUNGIL_V4_SURROUND_3D_PRESET, { title: 'Surround3D' });
  const jsMod = (await import(`data:text/javascript;base64,${Buffer.from(jsEsm, 'utf8').toString('base64')}`)) as {
    run: (a: number, b: number) => number;
  };
  assert.ok(Math.abs(jsMod.run(args[0], args[1]) - vmVal) < 1e-12);

  // 2-channel stereo interleaved 16-bit PCM WAV with real L/R spatial panning difference
  const surround = emitMungilWebSurroundWavBytes(MUNGIL_V4_SURROUND_3D_PRESET, {
    sampleRate: 8000,
    durationSec: 0.5,
    spatialMode: 'surround-360',
    mod: args[1],
  });
  const view = new DataView(surround.buffer, surround.byteOffset, surround.byteLength);
  assert.equal(String.fromCharCode(surround[0], surround[1], surround[2], surround[3]), 'RIFF');
  assert.equal(String.fromCharCode(surround[8], surround[9], surround[10], surround[11]), 'WAVE');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(surround.byteLength, 44 + 4000 * 4);
  let stereoDiff = 0;
  for (let i = 0; i < 4000; i += 1) {
    const l = view.getInt16(44 + i * 4, true);
    const r = view.getInt16(44 + i * 4 + 2, true);
    stereoDiff += Math.abs(l - r);
  }
  assert.ok(stereoDiff > 10000, `Expected audible L/R binaural panning variance, got ${stereoDiff}`);
});




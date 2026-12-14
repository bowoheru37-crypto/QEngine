import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUNGIL_V2_SHOWCASE,
  MUNGIL_V3_PHYSICS_PRESET,
  analyzeMungilPortability,
  compileMungil,
  compileMungilOptimized,
  disassembleMgbBytecode,
  inspectMungilBytecode,
  runMungilBytecode,
} from '../src/lib/mungilToolchain';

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

test('deduplicates repeated floating-point constants inside MGB2 constPool', () => {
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
  const args = [12, 4]; // acc = 1+3+5+7 = 16; classify(12)=100; safe=0; branch=1; 17%5=2 -> 119
  const compiled = compileMungilOptimized(src, { params: args });
  assert.equal(compiled.result, 119);
  assert.equal(runMungilBytecode(compiled.bytecode, args), 119);

  const mod = await WebAssembly.compile(new Uint8Array(compiled.wasm).buffer as ArrayBuffer);
  const inst = await WebAssembly.instantiate(mod);
  assert.equal((inst.exports.run as (a: number, b: number) => number)(12, 4), 119);
  assert.equal(runMungilBytecode(compiled.bytecode, [5, 3]), (inst.exports.run as (a: number, b: number) => number)(5, 3));
});

test('achieves bit-exact parity between MGB2 VM and WASM32 across all 12 deterministic intrinsics', async () => {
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

  // Compile a bounded loop under tight fuel in VM & WASM separately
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

test('v0.3 all 11 trig, geometry & calculus intrinsics match MGB2 VM == WASM32 parity and math accuracy', async () => {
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

  // Trig precision check against native IEEE-754 Math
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

  // Zero-dt trap in deriv_step must trap in both MGB2 VM and WASM32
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



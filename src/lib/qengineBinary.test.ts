import assert from 'node:assert/strict';
import test from 'node:test';

import {
  QASM_PRESETS,
  compileAndVerifyQasmWasm,
  compileQasm,
  clampQ16,
  divQ16,
  fromQ16,
  lerpQ16,
  mulQ16,
  runQebnVm,
  toQ16,
  DeterministicPrng,
} from './qengineBinary';

test('all canonical QASM presets compile to valid WASM with VM parity', async () => {
  for (const preset of Object.values(QASM_PRESETS)) {
    const result = await compileAndVerifyQasmWasm(preset.source, preset.defaultParams);
    assert.ok(result.bytecode.byteLength > 20);
    assert.ok(result.wasm.byteLength > 8);
    const wasmCopy = new Uint8Array(result.wasm.byteLength);
    wasmCopy.set(result.wasm);
    assert.equal(WebAssembly.validate(wasmCopy.buffer as ArrayBuffer), true);
    assert.equal(result.wasmSupported, true);
    assert.equal(result.parityOk, true);
    assert.ok(result.wasmResult !== null);
    assert.ok(Math.abs(result.wasmResult! - result.vmResult) < 1e-9);
    assert.equal(runQebnVm(result.bytecode, preset.defaultParams), result.vmResult);
  }
});

test('REBASE uses ties-to-even consistently in JavaScript VM and WebAssembly', async () => {
  const source = `const cell 500
load_param r0, 0
load_k r1, cell
rebase r2, r0, r1
halt r2`;
  const result = await compileAndVerifyQasmWasm(source, [250]);
  assert.equal(result.vmResult, 250);
  assert.equal(result.wasmResult, 250);
  assert.equal(result.parityOk, true);
});

test('LOD_TIER thresholds match between VM and WebAssembly', async () => {
  const source = `load_param r0, 0
load_param r1, 1
lod_tier r2, r0, r1
halt r2`;
  for (const [distance, expected] of [[34.99, 0], [35, 1], [89.99, 1], [90, 2], [219.99, 2], [220, 3]] as const) {
    const result = await compileAndVerifyQasmWasm(source, [distance, 1]);
    assert.equal(result.vmResult, expected);
    assert.equal(result.wasmResult, expected);
    assert.equal(result.parityOk, true);
  }
});

test('Q16.16 arithmetic saturates and handles signed edge cases', () => {
  assert.equal(fromQ16(toQ16(1.5)), 1.5);
  assert.equal(mulQ16(toQ16(-1.5), toQ16(0.5)), toQ16(-0.75));
  assert.equal(divQ16(toQ16(1), toQ16(2)), toQ16(0.5));
  assert.equal(lerpQ16(-0x80000000, 0x7fffffff, 0x8000), -1);
  assert.equal(mulQ16(0x7fffffff, 0x7fffffff), 0x7fffffff);
  assert.throws(() => divQ16(toQ16(1), 0), /division by zero/i);
  assert.throws(() => clampQ16(0, 1, 0), /minimum/i);
});

test('PRNG snapshot and restore reproduce the exact stream', () => {
  const prng = new DeterministicPrng(0x12345678);
  prng.nextUint32();
  const snapshot = prng.snapshot();
  const expected = [prng.nextUint32(), prng.nextUint32(), prng.nextUint32()];
  prng.restore(snapshot);
  assert.deepEqual([prng.nextUint32(), prng.nextUint32(), prng.nextUint32()], expected);
  assert.throws(() => prng.restore(Number.NaN), /snapshot/i);
  const q16Sample = prng.nextRangeQ16(toQ16(-1), toQ16(1));
  assert.ok(q16Sample >= toQ16(-1) && q16Sample < toQ16(1));
});

test('QEBN rejects modified payloads and excessive parameter arrays', () => {
  const compiled = compileQasm(QASM_PRESETS.lod_budget_select.source, QASM_PRESETS.lod_budget_select.defaultParams);
  const corrupted = compiled.bytecode.slice();
  corrupted[corrupted.length - 1] ^= 0x01;
  assert.throws(() => runQebnVm(corrupted, []), /checksum/i);
  assert.throws(() => runQebnVm(compiled.bytecode, new Array(9).fill(0)), /parameter count/i);
});

test('QASM rejects malformed declarations and non-finite runtime parameters', () => {
  assert.throws(
    () => compileQasm('const bad-name 1\nhalt r0'),
    /nama konstanta/i
  );
  assert.throws(
    () => compileQasm('param speed 0x1\\nhalt r0'),
    /integer desimal/i
  );
  assert.throws(
    () => compileQasm('load_param r0, 0\nhalt r0', [Number.POSITIVE_INFINITY]),
    /finite/i
  );
});

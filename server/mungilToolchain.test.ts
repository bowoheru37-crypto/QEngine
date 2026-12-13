import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMungil, disassembleMungilBytecode, inspectMungilBytecode, runMungilBytecode } from '../src/lib/mungilToolchain';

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


function bytecodeWithPayload(payload: number[]): Uint8Array {
  const body = new Uint8Array(payload);
  let checksum = 0x811c9dc5;
  for (const byte of body) checksum = Math.imul(checksum ^ byte, 0x01000193) >>> 0;
  const bytes = new Uint8Array(16 + body.length);
  bytes.set([0x4d, 0x47, 0x42, 0x31], 0);
  const header = new DataView(bytes.buffer);
  header.setUint16(4, 1, true);
  header.setUint16(6, 0, true);
  header.setUint32(8, body.length, true);
  header.setUint32(12, checksum, true);
  bytes.set(body, 16);
  return bytes;
}

function constantInstruction(value: number): number[] {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [0x01, ...bytes];
}

test('rejects hostile but checksum-valid bytecode before unsafe VM execution', () => {
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([0x10, 0xff])), /Stack underflow/);
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([0x01, ...new Array(8).fill(0), 0x01, ...new Array(8).fill(0), 0xff])), /tepat satu nilai/);
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([
    ...constantInstruction(1), ...constantInstruction(0), 0x13, 0xff,
  ])), /Pembagian dengan nol/);
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([
    ...constantInstruction(Number.MAX_VALUE), ...constantInstruction(2), 0x12, 0xff,
  ])), /Hasil VM bukan angka finite/);
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([0x7f, 0xff])), /Opcode tidak dikenal/);
  assert.throws(() => runMungilBytecode(bytecodeWithPayload([0xff, 0x00])), /data tambahan/);
});

test('enforces VM stack limits on checksum-valid bytecode', () => {
  const payload = [...Array.from({ length: 65 }, () => constantInstruction(1)).flat(), 0xff];
  assert.throws(() => runMungilBytecode(bytecodeWithPayload(payload)), /Batas stack terlampaui/);
});


test('disassembles only structurally valid bytecode with deterministic instruction offsets', () => {
  const bytecode = compileMungil('return (2 + 3) * -4;').bytecode;
  assert.deepEqual(disassembleMungilBytecode(bytecode), [
    '000  CONST_F64 2',
    '001  CONST_F64 3',
    '002  ADD_F64',
    '003  CONST_F64 4',
    '004  NEG_F64',
    '005  MUL_F64',
    '006  HALT',
  ]);
  assert.throws(() => disassembleMungilBytecode(bytecodeWithPayload([0x10, 0xff])), /Stack underflow/);
});

test('rejects bytecode whose encoded input exceeds the bounded decoder budget', () => {
  const oversized = new Uint8Array(16 + 256 * 9 + 2);
  oversized.set([0x4d, 0x47, 0x42, 0x31]);
  assert.throws(() => runMungilBytecode(oversized), /Magic bytecode/);
});

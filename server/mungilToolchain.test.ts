import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMungil, inspectMungilBytecode, runMungilBytecode } from '../src/lib/mungilToolchain';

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

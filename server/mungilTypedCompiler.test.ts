import test from "node:test";
import assert from "node:assert/strict";
import {
  compileMungilTypedProgramToNative,
  compileMungilTypedSource,
  runMungilTypedSource,
} from "../src/lib/mungilTypedCompiler";

test("composes source parsing, typed validation and constant optimization", () => {
  const compiled = compileMungilTypedSource("{ let score: f64 = 40; score + (1 + 1) }");
  assert.equal(compiled.ok, true);
  assert.equal(compiled.type, "f64");
  assert.equal(compiled.ir?.kind, "block");
  assert.equal(compiled.optimizedIR?.kind, "block");
});

test("runs typed source end-to-end with numeric and boolean results", () => {
  assert.deepEqual(runMungilTypedSource("{ let score: f64 = 40; score + 2 }"), {
    ok: true, value: 42, type: "f64", steps: 6, diagnostics: [],
  });
  const bool = runMungilTypedSource("{ let ready: bool = true; ready && (2 < 3) }");
  assert.equal(bool.ok, true);
  assert.equal(bool.value, true);
  assert.equal(bool.type, "bool");
});

test("returns structured diagnostics for syntax, type and runtime errors", () => {
  assert.equal(runMungilTypedSource("{ unknown + 1 }").diagnostics[0]?.code, "SOURCE_UNBOUND");
  assert.equal(compileMungilTypedSource("{ true + 1 }").ok, false);
  const division = runMungilTypedSource("{ 1 / 0 }");
  assert.equal(division.ok, false);
  assert.equal(division.diagnostics[0]?.code, "RUNTIME_EXECUTION");
});

test("applies parser and execution budgets without unbounded work", () => {
  assert.equal(compileMungilTypedSource("{ 1 + 2 }", { maxSourceBytes: 2 }).diagnostics[0]?.code, "SOURCE_SIZE_LIMIT");
  const limited = runMungilTypedSource("{ let value: f64 = 1; value + value + value }", {}, { maxSteps: 2 });
  assert.equal(limited.ok, false);
  assert.equal(limited.diagnostics[0]?.code, "RUNTIME_EXECUTION");
});

test("bridges typed multi-function programs to MGB2, WASM32, and C99 with exact parity", async () => {
  const f64Bridge = compileMungilTypedProgramToNative(`{
    fn square(n: f64) -> f64 { n * n }
    fn dist_sq(dx: f64, dy: f64) -> f64 { square(dx) + square(dy) }
    {
      let scale: f64 = 2;
      dist_sq(3, 4) * scale
    }
  }`);
  assert.equal(f64Bridge.ok, true);
  assert.equal(f64Bridge.typedValue, 50);
  assert.equal(f64Bridge.parityVerified, true);
  assert.ok(f64Bridge.nativeCompile && f64Bridge.nativeCompile.compactBytecode.byteLength > 10);
  assert.ok(f64Bridge.c99Header && f64Bridge.c99Header.includes("#include <stdint.h>"));

  const wasmMod = await WebAssembly.compile(new Uint8Array(f64Bridge.nativeCompile!.wasm).buffer as ArrayBuffer);
  const wasmInst = await WebAssembly.instantiate(wasmMod);
  assert.equal((wasmInst.exports.run as () => number)(), 50);

  const boolBridge = compileMungilTypedProgramToNative(`{
    fn in_range(v: f64, max_v: f64) -> bool { v < max_v && true }
    in_range(25, 30)
  }`);
  assert.equal(boolBridge.ok, true);
  assert.equal(boolBridge.typedValue, true);
  assert.equal(boolBridge.nativeCompile?.result, 1);
  assert.equal(boolBridge.parityVerified, true);
});

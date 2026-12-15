import test from "node:test";
import assert from "node:assert/strict";
import { parseMungilTypedProgramSource } from "../src/lib/mungilTypedParser";
import { compileMungilTypedProgramSource, runMungilTypedProgramSource } from "../src/lib/mungilTypedCompiler";

test("parses, compiles and executes typed f64 and bool functions", () => {
  const source = "{ fn sum(a: f64, b: f64) -> f64 { a + b }; fn ready(flag: bool) -> bool { flag }; sum(20, 22) }";
  const parsed = parseMungilTypedProgramSource(source);
  assert.equal(parsed.ok, true, parsed.diagnostics.map(item => item.message).join("; "));
  const compiled = compileMungilTypedProgramSource(source);
  assert.equal(compiled.ok, true, compiled.diagnostics.map(item => item.message).join("; "));
  assert.deepEqual(runMungilTypedProgramSource(source), {
    ok: true, value: 42, type: "f64", steps: 7, diagnostics: [],
  });
  const boolSource = "{ fn ready(flag: bool) -> bool { flag }; ready(true) }";
  assert.equal(runMungilTypedProgramSource(boolSource).value, true);
});

test("allows direct recursion but bounds runtime call depth", () => {
  const source = "{ fn loop(n: f64) -> f64 { loop(n) }; loop(1) }";
  assert.equal(compileMungilTypedProgramSource(source).ok, true);
  const result = runMungilTypedProgramSource(source, {}, { maxCallDepth: 4 });
  assert.equal(result.ok, false);
  assert.equal(result.diagnostics[0]?.code, "PROGRAM_RUNTIME");
  assert.match(result.diagnostics[0]?.message ?? "", /call depth/i);
});

test("rejects forward references, captures, bad arity and incompatible argument types", () => {
  const forward = "{ fn first() -> f64 { later() }; fn later() -> f64 { 1 }; first() }";
  assert.equal(parseMungilTypedProgramSource(forward).diagnostics[0]?.code, "SOURCE_UNKNOWN_FUNCTION");
  const capture = "{ fn read() -> f64 { outer }; { let outer: f64 = 1; read() } }";
  assert.equal(parseMungilTypedProgramSource(capture).ok, false);
  const arity = "{ fn one(x: f64) -> f64 { x }; one() }";
  assert.equal(parseMungilTypedProgramSource(arity).diagnostics[0]?.code, "SOURCE_CALL_ARITY");
  const type = "{ fn one(x: f64) -> f64 { x }; one(true) }";
  assert.equal(parseMungilTypedProgramSource(type).diagnostics[0]?.code, "SOURCE_CALL_ARGUMENT_TYPE");
});

test("enforces declaration placement and function resource limits", () => {
  const nested = "{ { fn hidden() -> f64 { 1 }; hidden() } }";
  assert.equal(parseMungilTypedProgramSource(nested).ok, false);
  const many = "{ " + Array.from({ length: 65 }, (_, index) => "fn func" + index + "() -> f64 { 1 };").join(" ") + " 1 }";
  assert.equal(parseMungilTypedProgramSource(many).diagnostics[0]?.code, "SOURCE_FUNCTION_LIMIT");
  assert.equal(parseMungilTypedProgramSource("{ fn f(a: f64, b: f64) -> f64 { a }; f(1, 2) }", { maxParametersPerFunction: 1 }).ok, false);
});

test("rejects mutual recursion through ordered declaration visibility", () => {
  const mutual = "{ fn first(x: f64) -> f64 { second(x) }; fn second(x: f64) -> f64 { first(x) }; first(1) }";
  assert.equal(parseMungilTypedProgramSource(mutual).diagnostics[0]?.code, "SOURCE_UNKNOWN_FUNCTION");
});

test("rejects reserved function and parameter identifiers at their source spans", () => {
  const reservedFunction = "{ fn true() -> f64 { 1 }; true() }";
  const functionResult = parseMungilTypedProgramSource(reservedFunction);
  assert.equal(functionResult.ok, false);
  assert.equal(functionResult.diagnostics[0]?.code, "SOURCE_FUNCTION_NAME");
  assert.equal(functionResult.diagnostics[0]?.offset, reservedFunction.indexOf("true"));
  assert.equal(functionResult.diagnostics[0]?.endOffset, reservedFunction.indexOf("true") + 4);

  const reservedParameter = "{ fn identity(let: f64) -> f64 { 1 }; identity(1) }";
  const parameterResult = parseMungilTypedProgramSource(reservedParameter);
  assert.equal(parameterResult.ok, false);
  assert.equal(parameterResult.diagnostics[0]?.code, "SOURCE_PARAMETER_NAME");
  assert.equal(parameterResult.diagnostics[0]?.offset, reservedParameter.indexOf("let"));
  assert.equal(parameterResult.diagnostics[0]?.endOffset, reservedParameter.indexOf("let") + 3);

  const overlong = "a".repeat(65);
  const longName = "{ fn " + overlong + "() -> f64 { 1 }; 1 }";
  const longNameResult = parseMungilTypedProgramSource(longName);
  assert.equal(longNameResult.diagnostics[0]?.code, "SOURCE_FUNCTION_NAME");
  assert.equal(longNameResult.diagnostics[0]?.offset, longName.indexOf(overlong));
});

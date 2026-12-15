import test from "node:test";
import assert from "node:assert/strict";
import { parseMungilTypedSource } from "../src/lib/mungilTypedParser";

test("parses typed block, bindings and arithmetic into checked IR", () => {
  const result=parseMungilTypedSource("{ let score: f64 = 40; score + 2 }");
  assert.equal(result.ok,true);
  assert.equal(result.ir?.kind,"block");
  if(result.ir?.kind==="block") assert.equal(result.ir.expressions[1].kind,"binary");
});
test("parses boolean expressions and precedence", () => {
  const result=parseMungilTypedSource("{ let ready: bool = true; ready && (2 < 3) }");
  assert.equal(result.ok,true);
  assert.equal(result.ir?.type,"bool");
});
test("reports unbound names and duplicate bindings with source offsets", () => {
  const unbound=parseMungilTypedSource("{ missing + 1 }");
  assert.equal(unbound.ok,false);
  assert.equal(unbound.diagnostics[0]?.code,"SOURCE_UNBOUND");
  assert.ok(unbound.diagnostics[0].offset>0);
  const duplicate=parseMungilTypedSource("{ let x = 1; let x = 2; x }");
  assert.equal(duplicate.diagnostics[0]?.code,"SOURCE_DUPLICATE_BINDING");
});
test("rejects incompatible operators, empty blocks and trailing input", () => {
  assert.equal(parseMungilTypedSource("{ true + 1 }").ok,false);
  assert.equal(parseMungilTypedSource("{}").diagnostics[0]?.code,"SOURCE_EMPTY_BLOCK");
  assert.equal(parseMungilTypedSource("1 2").diagnostics[0]?.code,"SOURCE_TRAILING");
});
test("enforces source, token, node and nesting limits", () => {
  assert.equal(parseMungilTypedSource("12345",{maxSourceBytes:2}).diagnostics[0]?.code,"SOURCE_SIZE_LIMIT");
  assert.equal(parseMungilTypedSource("{ 1 }",{maxTokens:2}).ok,false);
  assert.equal(parseMungilTypedSource("{ 1 }",{maxNodes:1}).ok,false);
  assert.equal(parseMungilTypedSource("((((1))))",{maxDepth:2}).ok,false);
});


test("parses unary minus and folds negative numeric literals", () => {
  const negative=parseMungilTypedSource("{ let x: f64 = -2; x * -3 }");
  assert.equal(negative.ok,true);
  assert.equal(negative.ir?.kind,"block");
  const invalid=parseMungilTypedSource("-true");
  assert.equal(invalid.ok,false);
});


test("rejects reserved and overlong binding identifiers at their source spans", () => {
  const reserved = "{ let let: f64 = 1; let }";
  const reservedResult = parseMungilTypedSource(reserved);
  assert.equal(reservedResult.ok, false);
  assert.equal(reservedResult.diagnostics[0]?.code, "SOURCE_BINDING_NAME");
  assert.equal(reservedResult.diagnostics[0]?.offset, reserved.indexOf("let", 4));
  assert.equal(reservedResult.diagnostics[0]?.endOffset, reserved.indexOf("let", 4) + 3);

  const overlongName = "v".repeat(65);
  const overlong = "{ let " + overlongName + ": f64 = 1; 1 }";
  const overlongResult = parseMungilTypedSource(overlong);
  assert.equal(overlongResult.ok, false);
  assert.equal(overlongResult.diagnostics[0]?.code, "SOURCE_BINDING_NAME");
  assert.equal(overlongResult.diagnostics[0]?.offset, overlong.indexOf(overlongName));
  assert.equal(overlongResult.diagnostics[0]?.endOffset, overlong.indexOf(overlongName) + overlongName.length);
});

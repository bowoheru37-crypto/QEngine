import { checkTypedIR, type MungilType, type TypedExpr, type TypedIRLimits, type TypedDiagnostic } from "./mungilTypedIR";

export interface MungilSourceSpan { start: number; end: number; }
export interface MungilSourceDiagnostic { code: string; message: string; offset: number; endOffset: number; }
export interface MungilTypedParseResult { ok: boolean; ir?: TypedExpr; diagnostics: MungilSourceDiagnostic[]; }
export interface MungilParserLimits extends TypedIRLimits { maxSourceBytes?: number; maxTokens?: number; }
type TokenKind = "number" | "identifier" | "operator" | "eof";
interface Token { kind: TokenKind; value: string; start: number; end: number; }
const DEFAULTS = { maxSourceBytes: 16_384, maxTokens: 4_096, maxNodes: 512, maxDepth: 64, maxBindings: 128 } as const;
class ParseFailure extends Error {
  constructor(readonly code: string, message: string, readonly token: Token) { super(message); }
}
const utf8Length = (value: string) => new TextEncoder().encode(value).length;

function lex(source: string, maxTokens: number): Token[] {
  const out: Token[] = [];
  let i = 0;
  const push = (token: Token) => {
    if (out.length >= maxTokens) throw new ParseFailure("SOURCE_TOKEN_LIMIT", "Batas token sumber terlampaui.", token);
    out.push(token);
  };
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === "/" && source[i + 1] === "/") { while (i < source.length && source[i] !== "\n") i++; continue; }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source[i + 1] ?? ""))) {
      const start = i++;
      while (i < source.length && /[0-9]/.test(source[i])) i++;
      if (source[i] === ".") { i++; while (i < source.length && /[0-9]/.test(source[i])) i++; }
      const value = source.slice(start, i);
      if (!Number.isFinite(Number(value))) throw new ParseFailure("SOURCE_NUMBER", "Literal angka harus finite.", {kind:"number",value,start,end:i});
      push({ kind: "number", value, start, end: i }); continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i++;
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
      push({ kind: "identifier", value: source.slice(start, i), start, end: i }); continue;
    }
    const pair = source.slice(i, i + 2);
    if (["==", "&&", "||"].includes(pair)) { push({kind:"operator",value:pair,start:i,end:i+2}); i+=2; continue; }
    if ("+-*/<(){};:= ".includes(ch) && ch !== " ") { push({kind:"operator",value:ch,start:i,end:i+1}); i++; continue; }
    throw new ParseFailure("SOURCE_CHARACTER", `Karakter tidak didukung '${ch}'.`, {kind:"operator",value:ch,start:i,end:i+1});
  }
  out.push({kind:"eof",value:"",start:source.length,end:source.length});
  return out;
}

class TypedParser {
  private index = 0;
  private nodes = 0;
  private depth = 0;
  private readonly scopes: Map<string, MungilType>[] = [new Map()];
  constructor(private readonly tokens: Token[], private readonly limits: Required<MungilParserLimits>) {}
  private peek() { return this.tokens[this.index]; }
  private take(value?: string): Token {
    const token = this.peek();
    if (value !== undefined && token.value !== value) throw new ParseFailure("SOURCE_EXPECTED", `Diharapkan '${value}'.`, token);
    this.index++; return token;
  }
  private node<T extends TypedExpr>(value: T): T {
    if (++this.nodes > this.limits.maxNodes) throw new ParseFailure("SOURCE_NODE_LIMIT", "Batas node parser terlampaui.", this.peek());
    return value;
  }
  private nested<T>(fn: () => T): T {
    if (++this.depth > this.limits.maxDepth) { this.depth--; throw new ParseFailure("SOURCE_DEPTH_LIMIT", "Kedalaman sintaks terlampaui.", this.peek()); }
    try { return fn(); } finally { this.depth--; }
  }
  private lookup(name: string): MungilType | undefined {
    for (let i=this.scopes.length-1;i>=0;i--) { const type=this.scopes[i].get(name); if(type) return type; }
    return undefined;
  }
  parse(): TypedExpr {
    const result = this.expression();
    if (this.peek().value === ";") this.take(";");
    if (this.peek().kind !== "eof") throw new ParseFailure("SOURCE_TRAILING", "Token tidak terduga setelah ekspresi.", this.peek());
    return result;
  }
  private expression(): TypedExpr { return this.logicalOr(); }
  private binary(next: () => TypedExpr, operators: string[]): TypedExpr {
    let left = next();
    while (operators.includes(this.peek().value)) {
      const op = this.take().value as "+"|"-"|"*"|"/"|"=="|"<"|"&&"|"||";
      const right = next();
      const type: MungilType = ["==","<","&&","||"].includes(op) ? "bool" : "f64";
      left = this.node({kind:"binary",op,left,right,type});
    }
    return left;
  }
  private logicalOr() { return this.binary(() => this.logicalAnd(), ["||"]); }
  private logicalAnd() { return this.binary(() => this.equality(), ["&&"]); }
  private equality() { return this.binary(() => this.comparison(), ["=="]); }
  private comparison() { return this.binary(() => this.additive(), ["<"]); }
  private additive() { return this.binary(() => this.multiplicative(), ["+","-"]); }
  private multiplicative() { return this.binary(() => this.unary(), ["*","/"]); }
  private unary(): TypedExpr {
    if (this.peek().value === "-") {
      this.take("-");
      const value = this.nested(() => this.unary());
      return this.node({kind:"unary",op:"-",value,type:"f64"});
    }
    return this.primary();
  }
  private primary(): TypedExpr {
    return this.nested(() => {
      const token=this.peek();
      if(token.value === "(") { this.take("("); const value=this.expression(); this.take(")"); return value; }
      if(token.value === "{") return this.block();
      if(token.kind === "number") { this.take(); return this.node({kind:"number",value:Number(token.value),type:"f64"}); }
      if(token.value === "true" || token.value === "false") { this.take(); return this.node({kind:"boolean",value:token.value==="true",type:"bool"}); }
      if(token.kind === "identifier") {
        this.take(); const type=this.lookup(token.value);
        if(!type) throw new ParseFailure("SOURCE_UNBOUND", `Variabel '${token.value}' belum dideklarasikan.`, token);
        return this.node({kind:"variable",name:token.value,type});
      }
      throw new ParseFailure("SOURCE_EXPRESSION", "Ekspresi tidak valid.", token);
    });
  }
  private block(): TypedExpr {
    this.take("{"); this.scopes.push(new Map()); const expressions: TypedExpr[]=[];
    try {
      while(this.peek().value !== "}" && this.peek().kind !== "eof") {
        if(this.peek().value === "let") {
          const start=this.take("let"); const name=this.take();
          if(name.kind !== "identifier") throw new ParseFailure("SOURCE_BINDING_NAME","Nama binding tidak valid.",name);
          let annotation: MungilType | undefined;
          if(this.peek().value === ":") {
            this.take(":"); const type=this.take();
            if(type.value !== "f64" && type.value !== "bool") throw new ParseFailure("SOURCE_TYPE","Tipe harus f64 atau bool.",type);
            annotation=type.value;
          }
          this.take("="); const value=this.expression(); this.take(";");
          if(annotation && annotation !== value.type) throw new ParseFailure("SOURCE_BINDING_TYPE","Tipe deklarasi tidak cocok dengan nilai awal.",start);
          if(this.scopes[this.scopes.length-1].has(name.value)) throw new ParseFailure("SOURCE_DUPLICATE_BINDING",`Binding '${name.value}' sudah ada dalam blok ini.`,name);
          if(this.scopes.reduce((n,s)=>n+s.size,0) >= this.limits.maxBindings) throw new ParseFailure("SOURCE_BINDING_LIMIT","Batas jumlah binding terlampaui.",name);
          this.scopes[this.scopes.length-1].set(name.value,value.type);
          expressions.push(this.node({kind:"let",name:name.value,value,type:value.type})); continue;
        }
        const value=this.expression(); expressions.push(value);
        if(this.peek().value === ";") this.take(";");
        else if(this.peek().value !== "}") throw new ParseFailure("SOURCE_EXPECTED","Diharapkan ';' atau '}'.",this.peek());
      }
      this.take("}");
    } finally { this.scopes.pop(); }
    if(!expressions.length) throw new ParseFailure("SOURCE_EMPTY_BLOCK","Blok tidak boleh kosong.",this.peek());
    return this.node({kind:"block",expressions,type:expressions[expressions.length-1].type});
  }
}

export function parseMungilTypedSource(source: string, overrides: MungilParserLimits = {}): MungilTypedParseResult {
  const positive = (value: number | undefined, fallback: number) => Number.isSafeInteger(value) && value! > 0 ? value! : fallback;
  const limits = {
    maxSourceBytes: positive(overrides.maxSourceBytes, DEFAULTS.maxSourceBytes),
    maxTokens: positive(overrides.maxTokens, DEFAULTS.maxTokens),
    maxNodes: positive(overrides.maxNodes, DEFAULTS.maxNodes),
    maxDepth: positive(overrides.maxDepth, DEFAULTS.maxDepth),
    maxBindings: positive(overrides.maxBindings, DEFAULTS.maxBindings),
  };
  if (typeof source !== "string") return {ok:false,diagnostics:[{code:"SOURCE_INPUT",message:"Sumber harus berupa teks.",offset:0,endOffset:0}]};
  if (utf8Length(source)>limits.maxSourceBytes) return {ok:false,diagnostics:[{code:"SOURCE_SIZE_LIMIT",message:"Ukuran sumber terlampaui.",offset:0,endOffset:source.length}]};
  try {
    const ir=new TypedParser(lex(source,limits.maxTokens),limits).parse();
    const checked=checkTypedIR(ir,limits);
    if(!checked.ok) return {ok:false,diagnostics:checked.diagnostics.map((d:TypedDiagnostic)=>({code:d.code,message:d.message,offset:0,endOffset:0}))};
    return {ok:true,ir,diagnostics:[]};
  } catch(error) {
    if(error instanceof ParseFailure) return {ok:false,diagnostics:[{code:error.code,message:error.message,offset:error.token.start,endOffset:error.token.end}]};
    return {ok:false,diagnostics:[{code:"SOURCE_INTERNAL",message:"Parser gagal memproses sumber.",offset:0,endOffset:0}]};
  }
}

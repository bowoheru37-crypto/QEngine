import source from '../data/visual-lexicon-v2.json' with { type: 'json' };
export type VisualTier = 'potato' | 'balanced' | 'cinematic';
export type VisualMode = 'o' | 'f' | 'b' | 'r' | 'p';
export interface VisualTerm {
 id:string; label:string; category:string; token:string; cost:number; impact:number;
 modes:Record<VisualTier,VisualMode>; tags:string[]; note:string; promptable:boolean;
}
export interface VisualPreset { tags:string[]; mood:string }
export interface VisualLexicon {
 name:string; version:number; totalTerms:number; categories:Record<string,number>;
 conflicts:string[][]; presets:Record<string,VisualPreset>;
 runtimeCostBudget:Record<VisualTier,number>; terms:VisualTerm[];
}
export interface VisualRuntimeBuckets { fake:string[]; baked:string[]; real:string[]; promptOnly:string[] }
export interface VisualSelection {
 terms:VisualTerm[]; prompt:string; implementationModes:VisualRuntimeBuckets; totalCost:number; usedChars:number;
}
export interface VisualRuntimePlan { enabled:VisualTerm[]; totalCost:number; budget:number }

const CATEGORY_COUNTS:Record<string,number> = {
 material:22, lighting:20, shadow:7, reflection:6, water:9, atmosphere:14, post:12,
 weathering:8, nature:9, character:9, vfx:9, camera:15, quality:13, composition:9, noise:8,
};
const TIERS = ['potato','balanced','cinematic'] as const;
const MODES = new Set<VisualMode>(['o','f','b','r','p']);
const norm=(s:string)=>s.normalize('NFC').toLowerCase();
const pairs=(o:Record<string,number>)=>Object.keys(o).sort().map(k=>[k,o[k]]);

export function validateVisualLexicon(value:unknown):VisualLexicon {
 if(!value || typeof value!=='object') throw new TypeError('VISUAL_LEXICON_INVALID_ROOT');
 const lex=value as VisualLexicon;
 if(lex.version!==2 || lex.totalTerms!==170 || !Array.isArray(lex.terms) || lex.terms.length!==170)
  throw new TypeError('VISUAL_LEXICON_VERSION_OR_TERM_COUNT_INVALID');
 const actual=lex.terms.reduce<Record<string,number>>((a,t)=>{a[t.category]=(a[t.category]??0)+1;return a;},{});
 if(JSON.stringify(pairs(actual))!==JSON.stringify(pairs(CATEGORY_COUNTS)) ||
    JSON.stringify(pairs(lex.categories))!==JSON.stringify(pairs(CATEGORY_COUNTS)))
  throw new TypeError('VISUAL_LEXICON_CATEGORY_COUNTS_INVALID');
 const ids=new Set<string>(); let promptable=0;
 for(const t of lex.terms){
  if(!t.id || ids.has(t.id)) throw new TypeError('VISUAL_LEXICON_DUPLICATE_OR_EMPTY_ID');
  ids.add(t.id);
  if(!t.label || !t.token || !t.note || !Array.isArray(t.tags) || !t.tags.length)
   throw new TypeError('VISUAL_LEXICON_TERM_FIELDS_INVALID');
  if(!Number.isFinite(t.cost)||t.cost<0||t.cost>10||!Number.isFinite(t.impact)||t.impact<0||t.impact>10)
   throw new RangeError('VISUAL_LEXICON_TERM_SCORE_OUT_OF_RANGE');
  if(!t.modes || !TIERS.every(k=>MODES.has(t.modes[k]))) throw new TypeError('VISUAL_LEXICON_MODES_INVALID');
  if(t.promptable) promptable++;
 }
 if(promptable!==147 || lex.terms.length-promptable!==23)
  throw new TypeError('VISUAL_LEXICON_PROMPT_RUNTIME_PARTITION_INVALID');
 for(const group of lex.conflicts)
  if(!Array.isArray(group)||group.length<2||group.some(id=>!ids.has(id)))
   throw new TypeError('VISUAL_LEXICON_CONFLICT_REFERENCE_INVALID');
 if(Object.keys(lex.presets).length!==10 ||
    !TIERS.every(k=>Number.isFinite(lex.runtimeCostBudget?.[k])&&lex.runtimeCostBudget[k]>=0))
  throw new TypeError('VISUAL_LEXICON_PRESETS_OR_BUDGET_INVALID');
 return lex;
}
export const VISUAL_LEXICON=validateVisualLexicon(source);
export const RUNTIME_COST_BUDGET=VISUAL_LEXICON.runtimeCostBudget;

function conflicts(term:VisualTerm,chosen:readonly VisualTerm[],groups:string[][]):boolean {
 return groups.some(g=>g.includes(term.id)&&chosen.some(t=>g.includes(t.id)));
}
function score(term:VisualTerm,scene:string,tags:Set<string>):number {
 const s=norm(scene);
 const hit=term.tags.filter(t=>t==='all'||tags.has(t)).length;
 if(s.includes(norm(term.id))||s.includes(norm(term.label))||s.includes(norm(term.token))) return (4+hit)*term.impact/(term.cost+1);
 return (hit?1+hit*.75:(term.tags.includes('all')?.35:.08))*term.impact/(term.cost+1);
}
/** Image-prompt candidates are separate from runtime candidates and bounded by characters. */
export function selectVisualTerms(lex:VisualLexicon,scene:string,tags:string[],tier:VisualTier,budgetChars=900):VisualSelection {
 if(!Number.isSafeInteger(budgetChars)||budgetChars<0||budgetChars>6000) throw new RangeError('VISUAL_PROMPT_BUDGET_INVALID');
 const tagSet=new Set(tags.map(norm));
 const candidates=lex.terms.filter(t=>t.promptable&&t.modes[tier]!=='o')
  .map(term=>({term,value:score(term,scene,tagSet)}))
  .filter(item=>Number.isFinite(item.value)&&item.value>0);

 // Resolve mutually exclusive rendering choices before optimization. This keeps
 // the knapsack state compact and guarantees no conflicting pair can be emitted.
 const excluded=new Set<string>();
 for(const group of lex.conflicts){
  const members=candidates.filter(item=>group.includes(item.term.id)&&!excluded.has(item.term.id));
  if(members.length<2) continue;
  members.sort((a,b)=>
   (b.value/(b.term.token.length+2))-(a.value/(a.term.token.length+2)) ||
   b.value-a.value || a.term.id.localeCompare(b.term.id));
  for(const loser of members.slice(1)) excluded.add(loser.term.id);
 }
 const eligible=candidates.filter(item=>!excluded.has(item.term.id));
 // Adding two characters per token and two to capacity makes the first item
 // free of a separator while all later items pay the exact ", " delimiter cost.
 const capacity=budgetChars+2;
 const width=capacity+1;
 const rows=eligible.length+1;
 const dp=new Float64Array(rows*width);
 dp.fill(Number.NEGATIVE_INFINITY);
 dp[0]=0;
 for(let i=0;i<eligible.length;i++){
  const {term,value}=eligible[i]!;
  const cost=term.token.length+2;
  const previous=i*width;
  const current=(i+1)*width;
  for(let used=0;used<=capacity;used++){
   const without=dp[previous+used]!;
   dp[current+used]=without;
   if(used>=cost){
    const prior=dp[previous+used-cost]!;
    if(Number.isFinite(prior)&&prior+value>dp[current+used]!+1e-12){
     dp[current+used]=prior+value;
    }
   }
  }
 }
 let bestBudget=0;
 const finalRow=eligible.length*width;
 for(let used=1;used<=capacity;used++){
  if(dp[finalRow+used]!>dp[finalRow+bestBudget]!+1e-12) bestBudget=used;
 }
 const chosen:typeof eligible=[];
 let remaining=bestBudget;
 for(let i=eligible.length-1;i>=0;i--){
  const current=(i+1)*width, previous=i*width;
  if(dp[current+remaining]!>dp[previous+remaining]!+1e-12){
   const item=eligible[i]!;
   chosen.push(item);
   remaining-=item.term.token.length+2;
  }
 }
 chosen.sort((a,b)=>b.value-a.value||a.term.id.localeCompare(b.term.id));
 const terms=chosen.map(item=>item.term);
 const prompt=terms.map(term=>term.token).join(', ');
 const implementationModes:VisualRuntimeBuckets={fake:[],baked:[],real:[],promptOnly:[]};
 for(const term of terms){
  const mode=term.modes[tier];
  if(mode==='f') implementationModes.fake.push(term.id);
  else if(mode==='b') implementationModes.baked.push(term.id);
  else if(mode==='r') implementationModes.real.push(term.id);
  else if(mode==='p') implementationModes.promptOnly.push(term.id);
 }
 return {terms,prompt,implementationModes,totalCost:terms.reduce((sum,term)=>sum+term.cost,0),usedChars:prompt.length};
}
/** Runtime features have an independent GPU budget and enforce the same conflict groups. */
export function planRuntime(lex:VisualLexicon,tags:string[],tier:VisualTier):VisualRuntimePlan {
 const tagSet=new Set(tags.map(norm));
 const candidates=lex.terms.filter(t=>['f','b','r'].includes(t.modes[tier]))
  .filter(t=>t.tags.includes('all')||t.tags.some(tag=>tagSet.has(tag)))
  .sort((a,b)=>b.impact/(b.cost+1)-a.impact/(a.cost+1)||a.id.localeCompare(b.id));
 const enabled:VisualTerm[]=[]; let totalCost=0; const budget=lex.runtimeCostBudget[tier];
 for(const term of candidates){
  if(conflicts(term,enabled,lex.conflicts)||totalCost+term.cost>budget) continue;
  enabled.push(term); totalCost+=term.cost;
 }
 return {enabled,totalCost,budget};
}
export function buildNegative(tags:string[]):string {
 const negatives:Record<string,string>={
  all:'flat colors, plastic toy look, untextured surfaces, blown-out highlights, floating objects without contact shadow, color banding',
  character:'plastic skin, waxy face, dead eyes, extra fingers, face changing',
  water:'solid blue water, no foam, mirror-flat surface',
  jungle:'uniform green, repeated leaf pattern, flat canopy',
  night:'crushed blacks, noisy shadows, orange streetlight wash',
  vehicle:'toy car proportions, clean showroom paint in dirt scene',
  portrait:'waxy skin, asymmetrical eyes, distorted facial proportions',
  foliage:'repeated leaf pattern, flat green canopy, cardboard foliage',
  neon:'flat neon colors, clipped highlights, no reflected light',
  rain:'dry surfaces, missing rain streaks, static puddles',
 };
 return [...new Set(['all',...tags.map(norm)])].map(t=>negatives[t]).filter(Boolean).join(', ');
}
export function resolveVisualPreset(prompt:string):{id:string;preset:VisualPreset}|null {
 const s=norm(prompt);
 const exact=Object.entries(VISUAL_LEXICON.presets).find(([id])=>s.includes(norm(id))||s.includes(norm(id.replace(/([A-Z])/g,' $1'))));
 if(exact) return {id:exact[0],preset:exact[1]};
 let best:{id:string;preset:VisualPreset;score:number}|null=null;
 for(const [id,preset] of Object.entries(VISUAL_LEXICON.presets)){
  const n=preset.tags.filter(tag=>s.includes(norm(tag))).length;
  if(n>=2&&(!best||n>best.score)) best={id,preset,score:n};
 }
 return best?{id:best.id,preset:best.preset}:null;
}
export const GODOT_SUPPORT:Record<string,{forwardPlus:boolean;mobile:boolean;compatibility:boolean;fallback:string}>={
 ssao:{forwardPlus:true,mobile:false,compatibility:false,fallback:'baked AO in ORM R channel'},
 ssgi:{forwardPlus:true,mobile:false,compatibility:false,fallback:'baked lightmap + color bleeding tint'},
 volumetricFog:{forwardPlus:true,mobile:false,compatibility:false,fallback:'distance fog + height fog + dust layers'},
 ssr:{forwardPlus:true,mobile:false,compatibility:false,fallback:'reflection probe cubemap 64'},
 emissiveBloom:{forwardPlus:true,mobile:true,compatibility:true,fallback:'limited glow; glow sprite on potato'},
 sdfgi:{forwardPlus:true,mobile:false,compatibility:false,fallback:'baked lightmap + light probes'},
 acesToneMapping:{forwardPlus:true,mobile:true,compatibility:true,fallback:'Environment TONE_MAPPER_ACES'},
 agxToneMapping:{forwardPlus:true,mobile:true,compatibility:true,fallback:'Environment TONE_MAPPER_AGX (4.3+)'},
};

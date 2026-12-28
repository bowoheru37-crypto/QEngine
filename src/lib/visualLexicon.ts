import source from '../data/visual-lexicon-v2.json' with { type: 'json' };
import { hasNegatedPromptMatch, hasPositivePromptMatch } from './promptSemantics';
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

const CATEGORY_COUNTS: Record<string, number> = {
  material: 22, lighting: 20, shadow: 7, reflection: 6, water: 9, atmosphere: 14, post: 12,
  weathering: 8, nature: 9, character: 9, vfx: 9, camera: 15, quality: 13, composition: 9, noise: 8,
};
const TIERS = ['potato', 'balanced', 'cinematic'] as const;
const MODES = new Set<VisualMode>(['o', 'f', 'b', 'r', 'p']);
const EXPECTED_RUNTIME_BUDGETS: Record<VisualTier, number> = { potato: 28, balanced: 55, cinematic: 110 };
const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase('id').trim();
const pairs = (o: Record<string, number>) => Object.keys(o).sort().map((k) => [k, o[k]]);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isBoundedText = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;

export function validateVisualLexicon(value: unknown): VisualLexicon {
  if (!isRecord(value)) throw new TypeError('VISUAL_LEXICON_INVALID_ROOT');
  const lex = value as unknown as VisualLexicon;
  if (lex.name !== 'qengine-visual-lexicon' || lex.version !== 2 || lex.totalTerms !== 170
    || !Array.isArray(lex.terms) || lex.terms.length !== 170) {
    throw new TypeError('VISUAL_LEXICON_VERSION_OR_TERM_COUNT_INVALID');
  }

  if (!isRecord(lex.categories)) throw new TypeError('VISUAL_LEXICON_CATEGORY_COUNTS_INVALID');
  const categoryKeys = Object.keys(CATEGORY_COUNTS).sort();
  if (JSON.stringify(Object.keys(lex.categories).sort()) !== JSON.stringify(categoryKeys)
    || Object.entries(CATEGORY_COUNTS).some(([key, expected]) => lex.categories[key] !== expected)) {
    throw new TypeError('VISUAL_LEXICON_CATEGORY_COUNTS_INVALID');
  }

  const ids = new Set<string>();
  let promptable = 0;
  const actual: Record<string, number> = {};
  for (const candidate of lex.terms as unknown[]) {
    if (!isRecord(candidate)) throw new TypeError('VISUAL_LEXICON_TERM_FIELDS_INVALID');
    const term = candidate as unknown as VisualTerm;
    if (!isBoundedText(term.id, 64) || ids.has(term.id)) {
      throw new TypeError('VISUAL_LEXICON_DUPLICATE_OR_EMPTY_ID');
    }
    ids.add(term.id);
    if (!isBoundedText(term.label, 100) || !isBoundedText(term.token, 500)
      || !isBoundedText(term.note, 500) || !isBoundedText(term.category, 40)
      || typeof term.promptable !== 'boolean') {
      throw new TypeError('VISUAL_LEXICON_TERM_FIELDS_INVALID');
    }
    if (!Object.prototype.hasOwnProperty.call(CATEGORY_COUNTS, term.category)) {
      throw new TypeError('VISUAL_LEXICON_CATEGORY_UNKNOWN');
    }
    if (!Number.isFinite(term.cost) || term.cost < 0 || term.cost > 10
      || !Number.isFinite(term.impact) || term.impact < 0 || term.impact > 10) {
      throw new RangeError('VISUAL_LEXICON_TERM_SCORE_OUT_OF_RANGE');
    }
    if (!Array.isArray(term.tags) || term.tags.length < 1 || term.tags.length > 32
      || term.tags.some((tag) => !isBoundedText(tag, 64))
      || new Set(term.tags.map(norm)).size !== term.tags.length) {
      throw new TypeError('VISUAL_LEXICON_TERM_TAGS_INVALID');
    }
    if (!isRecord(term.modes) || !TIERS.every((tier) => MODES.has(term.modes[tier] as VisualMode))) {
      throw new TypeError('VISUAL_LEXICON_MODES_INVALID');
    }
    actual[term.category] = (actual[term.category] ?? 0) + 1;
    if (term.promptable) promptable += 1;
  }

  if (JSON.stringify(pairs(actual)) !== JSON.stringify(pairs(CATEGORY_COUNTS))) {
    throw new TypeError('VISUAL_LEXICON_CATEGORY_COUNTS_INVALID');
  }
  if (promptable !== 147 || lex.terms.length - promptable !== 23) {
    throw new TypeError('VISUAL_LEXICON_PROMPT_RUNTIME_PARTITION_INVALID');
  }

  if (!Array.isArray(lex.conflicts) || lex.conflicts.length !== 5) {
    throw new TypeError('VISUAL_LEXICON_CONFLICT_GROUP_INVALID');
  }
  const conflictGroups = new Set<string>();
  for (const group of lex.conflicts) {
    if (!Array.isArray(group) || group.length < 2 || group.length > 16
      || group.some((id) => typeof id !== 'string')
      || new Set(group).size !== group.length) {
      throw new TypeError('VISUAL_LEXICON_CONFLICT_GROUP_INVALID');
    }
    if (group.some((id) => !ids.has(id))) {
      throw new TypeError('VISUAL_LEXICON_CONFLICT_REFERENCE_INVALID');
    }
    const signature = [...group].sort().join('|');
    if (conflictGroups.has(signature)) throw new TypeError('VISUAL_LEXICON_CONFLICT_GROUP_INVALID');
    conflictGroups.add(signature);
  }

  if (!isRecord(lex.presets) || Object.keys(lex.presets).length !== 10) {
    throw new TypeError('VISUAL_LEXICON_PRESETS_OR_BUDGET_INVALID');
  }
  for (const preset of Object.values(lex.presets)) {
    if (!isRecord(preset) || !isBoundedText(preset.mood, 500)
      || !Array.isArray(preset.tags) || preset.tags.length < 1 || preset.tags.length > 16
      || preset.tags.some((tag) => !isBoundedText(tag, 64))
      || new Set(preset.tags.map(norm)).size !== preset.tags.length) {
      throw new TypeError('VISUAL_LEXICON_PRESET_FIELDS_INVALID');
    }
  }

  if (!isRecord(lex.runtimeCostBudget)
    || !TIERS.every((tier) => lex.runtimeCostBudget[tier] === EXPECTED_RUNTIME_BUDGETS[tier])) {
    throw new TypeError('VISUAL_LEXICON_PRESETS_OR_BUDGET_INVALID');
  }
  return lex;
}
export const VISUAL_LEXICON=validateVisualLexicon(source);
export const RUNTIME_COST_BUDGET=VISUAL_LEXICON.runtimeCostBudget;

function conflicts(term:VisualTerm,chosen:readonly VisualTerm[],groups:string[][]):boolean {
 return groups.some(g=>g.includes(term.id)&&chosen.some(t=>g.includes(t.id)));
}
function isVisualTermNegated(prompt: string, term: VisualTerm): boolean {
 if (!prompt.trim()) return false;
 const identifier = term.id.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
 const labelWords = term.label.split(/[\s/:-]+/).filter((word) => word.length >= 3);
 const descriptors = [identifier, term.label, ...labelWords, ...term.tags.filter((tag) => tag !== 'all')];
 return descriptors.some((descriptor) => isVisualTokenNegated(prompt, descriptor));
}
function score(term:VisualTerm,scene:string,tags:Set<string>):number {
 const s=norm(scene);
 const hit=term.tags.filter(t=>t==='all'||tags.has(t)).length;
 if(s.includes(norm(term.id))||s.includes(norm(term.label))||s.includes(norm(term.token))) return (4+hit)*term.impact/(term.cost+1);
 return (hit?1+hit*.75:(term.tags.includes('all')?.35:.08))*term.impact/(term.cost+1);
}
/** Image-prompt candidates are separate from runtime candidates and bounded by characters. */
export function selectVisualTerms(lex:VisualLexicon,scene:string,tags:string[],tier:VisualTier,budgetChars=900,constraintPrompt=scene):VisualSelection {
 if(!Number.isSafeInteger(budgetChars)||budgetChars<0||budgetChars>6000) throw new RangeError('VISUAL_PROMPT_BUDGET_INVALID');
 const tagSet=new Set(tags.map(norm));
 const candidates=lex.terms.filter(t=>t.promptable&&t.modes[tier]!=='o'&&!isVisualTermNegated(constraintPrompt,t))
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
export function planRuntime(lex:VisualLexicon,tags:string[],tier:VisualTier,constraintPrompt=''):VisualRuntimePlan {
 const tagSet=new Set(tags.map(norm));
 const candidates=lex.terms.filter(t=>['f','b','r'].includes(t.modes[tier]))
  .filter(t=>(t.tags.includes('all')||t.tags.some(tag=>tagSet.has(tag)))&&!isVisualTermNegated(constraintPrompt,t))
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
const VISUAL_TAG_SYNONYMS: Record<string, readonly string[]> = {
  desert: ['gurun', 'padang pasir'],
  vehicle: ['kendaraan', 'mobil', 'motor'],
  outdoor: ['luar ruang', 'luar ruangan'],
  sunset: ['senja', 'matahari terbenam'],
  openworld: ['dunia terbuka'],
  jungle: ['hutan', 'rimba'],
  village: ['desa', 'kampung'],
  foliage: ['dedaunan', 'pepohonan', 'tanaman'],
  horror: ['horor'],
  night: ['malam'],
  interior: ['dalam ruangan', 'ruangan dalam'],
  character: ['karakter', 'tokoh'],
  closeup: ['close-up', 'close up', 'jarak dekat'],
  portrait: ['potret'],
  underwater: ['bawah air', 'bawah laut'],
  water: ['air', 'perairan'],
  street: ['jalan', 'jalanan', 'kota'],
  wet: ['basah', 'genangan'],
  rain: ['hujan'],
  building: ['bangunan', 'gedung'],
  metal: ['metallic', 'steel', 'iron', 'logam', 'besi'],
  wood: ['wooden', 'timber', 'kayu'],
  stone: ['rock', 'brick', 'batu', 'bata'],
  glass: ['kaca'],
  cloth: ['fabric', 'textile', 'kain'],
};
const VISUAL_ROLE_TAGS: Record<string, readonly string[]> = {
  character: ['character', 'portrait', 'cloth', 'hair', 'eye'],
  prop: ['props'],
  hud: ['poster', 'dialogue'],
  parallax: ['landscape', 'terrain', 'sky', 'foliage'],
  texture: ['texture'],
  sprite: ['poster'],
  spritesheet: ['poster'],
  atlas: ['poster'],
  tile: ['terrain', 'ground', 'texture'],
  vfx: ['particles', 'smoke', 'fire', 'explosion'],
  mesh: ['props', 'terrain'],
  shader: ['texture'],
  video: ['video', 'cinematic', 'action'],
  web: ['poster', 'dialogue'],
};

const VISUAL_PRESET_EXTRA_TAGS: Record<string, readonly string[]> = {
  villageMarket: ['market', 'pasar'],
  horrorGhost: ['ghost', 'hantu'],
  cuteKitten: ['kitten', 'anak kucing', 'kucing'],
  neonNightCity: ['city', 'kota'],
  cozyInterior: ['cozy', 'nyaman', 'hangat'],
  rainJungle: ['rainforest', 'hutan hujan'],
};

function buildVisualTokenPattern(token: string): RegExp {
  const escaped = token.split(/(\s+)/).map((part) => /^\s+$/.test(part) ? '\\s+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'iu');
}

export function matchesPositiveVisualToken(prompt: string, token: string): boolean {
  const pattern = buildVisualTokenPattern(token);
  return hasPositivePromptMatch(prompt, pattern) && !hasNegatedPromptMatch(prompt, pattern);
}

export function isVisualTokenNegated(prompt: string, token: string): boolean {
  return hasNegatedPromptMatch(prompt, buildVisualTokenPattern(token));
}

export function matchesPositiveVisualTag(prompt: string, tag: string): boolean {
  if (!tag || tag === 'all') return false;
  return [tag, ...(VISUAL_TAG_SYNONYMS[tag] ?? [])]
    .some((candidate) => matchesPositiveVisualToken(prompt, candidate));
}

export function isVisualTagNegated(prompt: string, tag: string): boolean {
  if (!tag || tag === 'all') return false;
  return [tag, ...(VISUAL_TAG_SYNONYMS[tag] ?? [])]
    .some((candidate) => isVisualTokenNegated(prompt, candidate));
}

export function getVisualRoleTags(role: string, prompt = ''): string[] {
  const tags = [...(VISUAL_ROLE_TAGS[role] ?? [])];
  if ((role === 'sprite' || role === 'spritesheet' || role === 'atlas')
    && matchesPositiveVisualTag(prompt, 'character')) {
    tags.push('character', 'portrait', 'cloth', 'hair', 'eye');
  }
  return [...new Set(tags)].filter((tag) => !isVisualTagNegated(prompt, tag));
}
export function visualTierForQualityPreset(preset?: string): VisualTier {
  if (preset === 'desktop-ultra') return 'cinematic';
  if (preset === 'mid-mobile') return 'balanced';
  return 'potato';
}

export function resolveVisualPreset(prompt: string): { id: string; preset: VisualPreset } | null {
  if (!prompt.trim()) return null;
  const explicit = Object.entries(VISUAL_LEXICON.presets)
    .filter(([id, preset]) => {
      const presetTokens = [...preset.tags, ...(VISUAL_PRESET_EXTRA_TAGS[id] ?? [])];
      return matchesPositiveVisualToken(prompt, id.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))
        && !presetTokens.some((tag) => isVisualTokenNegated(prompt, tag));
    })
    .sort(([a], [b]) => a.localeCompare(b))[0];
  if (explicit) return { id: explicit[0], preset: explicit[1] };

  const ranked = Object.entries(VISUAL_LEXICON.presets)
    .map(([id, preset]) => {
      const candidates = [
        ...preset.tags.flatMap((tag) => [tag, ...(VISUAL_TAG_SYNONYMS[tag] ?? [])]),
        ...(VISUAL_PRESET_EXTRA_TAGS[id] ?? []),
      ];
      const contradicted = candidates.some((tag) => isVisualTokenNegated(prompt, tag));
      const score = contradicted
        ? -1
        : new Set(candidates.filter((tag) => matchesPositiveVisualToken(prompt, tag)).map(norm)).size;
      return { id, preset, score };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const best = ranked[0];
  return best ? { id: best.id, preset: best.preset } : null;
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

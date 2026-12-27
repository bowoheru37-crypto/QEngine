import { bytesToBase64 } from './gameAssets';
import { hasPositivePromptMatch } from './promptSemantics';
import {
  createProceduralRefinementSchedule,
  createSeededRandom,
  hashString32,
  refineProceduralSignal,
} from './proceduralRefinement';

export type OfflineMusicMode = 'bgm' | 'soundtrack' | 'jingle' | 'ambient';
export type OfflineMusicStyle =
  | 'pixel' | 'retro' | 'cyberpunk' | 'anime' | 'dark'
  | 'clay' | 'watercolor' | 'isometric' | 'realistic' | 'minimal';
export type OfflineMusicMood =
  | 'calm' | 'bright' | 'adventure' | 'intense' | 'dark' | 'triumphant' | 'mysterious';
export type OfflineSoundEffectFormula = 'coin' | 'impact' | 'laser' | 'click' | 'arcade-burst';
export type OfflineMusicTimbre = 'sine' | 'triangle' | 'square' | 'saw' | 'glass' | 'pluck';

export interface OfflineMusicSynthInput {
  prompt: string;
  seed?: number;
  mode?: OfflineMusicMode;
  styleId?: OfflineMusicStyle;
  sampleRate?: number;
  durationSec?: number;
  sourceImage?: Uint8ClampedArray;
}

export interface OfflineMusicPlan {
  prompt: string;
  seed: number;
  mode: OfflineMusicMode;
  styleId: OfflineMusicStyle;
  mood: OfflineMusicMood;
  bpm: number;
  durationSec: number;
  sampleRate: number;
  rootMidi: number;
  rootHz: number;
  keyLabel: string;
  scaleSemitones: readonly number[];
  timbre: OfflineMusicTimbre;
  noteCount: number;
}

export interface OfflineMusicSynthResult extends OfflineMusicPlan {
  wavBytes: Uint8Array;
  wavDataUrl: string;
  channels: 1;
  bitDepth: 16;
}

export interface OfflineSoundEffectInput {
  formula: OfflineSoundEffectFormula;
  seed: number;
  sampleRate?: number;
  durationSec?: number;
}

export interface OfflineSoundEffectResult {
  formula: OfflineSoundEffectFormula;
  seed: number;
  sampleRate: number;
  durationSec: number;
  wavBytes: Uint8Array;
  wavDataUrl: string;
}

const STYLE_SCALES: Record<OfflineMusicStyle, readonly number[]> = {
  pixel: [0, 3, 5, 7, 10],
  retro: [0, 2, 4, 7, 9],
  cyberpunk: [0, 3, 5, 7, 10],
  anime: [0, 2, 4, 7, 9],
  dark: [0, 2, 3, 5, 7, 8, 10],
  clay: [0, 2, 4, 5, 7, 9, 11],
  watercolor: [0, 2, 4, 7, 9],
  isometric: [0, 2, 4, 7, 9],
  realistic: [0, 2, 3, 5, 7, 9, 10],
  minimal: [0, 2, 4, 7, 9],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

function isOfflineMusicMode(value: unknown): value is OfflineMusicMode {
  return value === 'bgm' || value === 'soundtrack' || value === 'jingle' || value === 'ambient';
}

function isOfflineMusicStyle(value: unknown): value is OfflineMusicStyle {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(STYLE_SCALES, value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function inferMode(prompt: string): OfflineMusicMode | null {
  if (hasPositivePromptMatch(prompt, /\b(jingle|menu music|victory|win screen|reward|start screen|success fanfare)\b|musik menu|musik kemenangan|jingle/i)) return 'jingle';
  if (hasPositivePromptMatch(prompt, /\b(ambient|rain|forest ambience|ocean|wind|environmental|hutan|hujan|laut|suasana)\b/i)) return 'ambient';
  if (hasPositivePromptMatch(prompt, /\b(soundtrack|cinematic|boss|battle|combat|epic|pertempuran|pertarungan)\b/i)) return 'soundtrack';
  return null;
}

export function resolveOfflineMusicMode(prompt: string, fallback: OfflineMusicMode = 'bgm'): OfflineMusicMode {
  if (typeof prompt !== 'string') throw new TypeError('OFFLINE_MUSIC_PROMPT_INVALID');
  const normalized = prompt.normalize('NFC').slice(0, 4_000);
  return inferMode(normalized) ?? (isOfflineMusicMode(fallback) ? fallback : 'bgm');
}

function inferStyle(prompt: string): OfflineMusicStyle {
  if (hasPositivePromptMatch(prompt, /\b(pixel|pixel.?art|8.?bit|chiptune)\b/i)) return 'pixel';
  if (hasPositivePromptMatch(prompt, /\b(retro|arcade|16.?bit|synthwave)\b/i)) return 'retro';
  if (hasPositivePromptMatch(prompt, /\b(cyberpunk|neon|futuristic|sci.?fi)\b/i)) return 'cyberpunk';
  if (hasPositivePromptMatch(prompt, /\b(anime|manga|japanese fantasy)\b/i)) return 'anime';
  if (hasPositivePromptMatch(prompt, /\b(horror|dark|noir|gothic|nightmare|gelap|mencekam)\b/i)) return 'dark';
  if (hasPositivePromptMatch(prompt, /\b(clay|toy|stop.?motion|playful)\b/i)) return 'clay';
  if (hasPositivePromptMatch(prompt, /\b(watercolor|watercolour|hand.?drawn|paper craft)\b/i)) return 'watercolor';
  if (hasPositivePromptMatch(prompt, /\b(isometric|low.?poly|voxel)\b/i)) return 'isometric';
  if (hasPositivePromptMatch(prompt, /\b(minimal|minimalist|meditative)\b/i)) return 'minimal';
  return 'realistic';
}

function inferImageMood(sourceImage?: Uint8ClampedArray): OfflineMusicMood | null {
  if (!sourceImage || sourceImage.length < 4 || sourceImage.length % 4 !== 0) return null;
  const pixelCount = sourceImage.length / 4;
  const stride = Math.max(1, Math.floor(pixelCount / 256));
  let brightness = 0;
  let saturation = 0;
  let samples = 0;
  for (let pixel = 0; pixel < pixelCount; pixel += stride) {
    const offset = pixel * 4;
    if ((sourceImage[offset + 3] ?? 0) < 16) continue;
    const red = sourceImage[offset] ?? 0;
    const green = sourceImage[offset + 1] ?? 0;
    const blue = sourceImage[offset + 2] ?? 0;
    brightness += (red * 0.2126) + (green * 0.7152) + (blue * 0.0722);
    saturation += Math.max(red, green, blue) - Math.min(red, green, blue);
    samples += 1;
  }
  if (!samples) return null;
  const averageBrightness = brightness / samples;
  const averageSaturation = saturation / samples;
  if (averageBrightness < 62) return 'dark';
  if (averageBrightness > 188 && averageSaturation > 72) return 'bright';
  if (averageSaturation > 112) return 'intense';
  if (averageBrightness > 155) return 'calm';
  return 'adventure';
}

function inferMood(prompt: string, sourceImage?: Uint8ClampedArray): OfflineMusicMood {
  const imageMood = inferImageMood(sourceImage);
  if (imageMood) return imageMood;
  if (hasPositivePromptMatch(prompt, /\b(peaceful|serene|calm|quiet|gentle|tenang|damai)\b/i)) return 'calm';
  if (hasPositivePromptMatch(prompt, /\b(victory|triumphant|winning|heroic|kemenangan|juara)\b/i)) return 'triumphant';
  if (hasPositivePromptMatch(prompt, /\b(horror|dark|noir|fear|dread|mencekam|gelap)\b/i)) return 'dark';
  if (hasPositivePromptMatch(prompt, /\b(danger|battle|boss|combat|fight|pertempuran|pertarungan)\b/i)) return 'intense';
  if (hasPositivePromptMatch(prompt, /\b(bright|happy|joy|cheerful|ceria|gembira)\b/i)) return 'bright';
  if (hasPositivePromptMatch(prompt, /\b(mystery|mysterious|enigmatic|misteri|rahasia)\b/i)) return 'mysterious';
  return 'adventure';
}

function inferTimbre(style: OfflineMusicStyle): OfflineMusicTimbre {
  switch (style) {
    case 'pixel':
    case 'retro': return 'square';
    case 'cyberpunk': return 'saw';
    case 'anime':
    case 'isometric': return 'triangle';
    case 'clay': return 'pluck';
    case 'watercolor': return 'glass';
    case 'dark':
    case 'realistic':
    case 'minimal':
    default: return 'sine';
  }
}

export function planOfflineMusicComposition(input: OfflineMusicSynthInput): OfflineMusicPlan {
  const prompt = input.prompt.normalize('NFC').slice(0, 4_000);
  const mode = isOfflineMusicMode(input.mode) ? input.mode : resolveOfflineMusicMode(prompt);
  const styleId = isOfflineMusicStyle(input.styleId) ? input.styleId : inferStyle(prompt);
  const mood = inferMood(prompt, input.sourceImage);
  const seed = Number.isSafeInteger(input.seed)
    ? (input.seed as number) >>> 0
    : hashString32(prompt + '|' + styleId + '|' + mode);
  const random = createSeededRandom(seed);
  const baseBpm = mode === 'ambient' ? 78 : mode === 'soundtrack' ? 122 : mode === 'jingle' ? 116 : 104;
  const moodOffset = mood === 'calm' ? -12 : mood === 'intense' ? 9 : mood === 'triumphant' ? 8 : mood === 'dark' ? -4 : mood === 'bright' ? 5 : 0;
  const bpm = Math.round(clamp(baseBpm + moodOffset + random() * 18 - 9, 60, 160));
  const defaultDuration = mode === 'ambient' ? 12 : mode === 'jingle' ? 7 : mode === 'soundtrack' ? 10 : 9;
  const requestedDuration = typeof input.durationSec === 'number' && Number.isFinite(input.durationSec) ? input.durationSec : undefined;
  const requestedSampleRate = typeof input.sampleRate === 'number' && Number.isFinite(input.sampleRate) ? input.sampleRate : 22_050;
  const durationSec = Math.round(clamp(requestedDuration ?? (defaultDuration + random() * 4 - 2), 6, 14));
  const sampleRate = Math.round(clamp(requestedSampleRate, 11_025, 44_100));
  const rootMidi = 36 + Math.floor(random() * 13);
  const rootHz = 440 * Math.pow(2, (rootMidi - 69) / 12);
  const scaleSemitones = STYLE_SCALES[styleId];
  const keyLabel = NOTE_NAMES[rootMidi % 12] + (mood === 'dark' || mood === 'intense' || mood === 'mysterious' ? ' minor' : ' major');
  const noteCount = Math.max(1, Math.ceil(durationSec * bpm / 30));
  return {
    prompt, seed, mode, styleId, mood, bpm, durationSec, sampleRate,
    rootMidi, rootHz, keyLabel, scaleSemitones, timbre: inferTimbre(styleId), noteCount,
  };
}

function oscillator(time: number, frequency: number, timbre: OfflineMusicTimbre): number {
  const phase = 2 * Math.PI * frequency * time;
  const sine = Math.sin(phase);
  if (timbre === 'square') return Math.sign(sine) * 0.72;
  if (timbre === 'saw') {
    const cycle = phase / (2 * Math.PI);
    return (2 * (cycle - Math.floor(cycle + 0.5))) * 0.68;
  }
  if (timbre === 'triangle') return (2 / Math.PI) * Math.asin(sine);
  if (timbre === 'glass') return sine * 0.72 + Math.sin(phase * 2.01) * 0.2 + Math.sin(phase * 3.97) * 0.08;
  if (timbre === 'pluck') return sine * Math.exp(-time * 2.8) + Math.sin(phase * 2) * Math.exp(-time * 5.2) * 0.18;
  return sine;
}

function encodePcm16Wav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const writeAscii = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) bytes[offset + index] = value.charCodeAt(index);
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index += 1) {
    const value = clamp(samples[index] ?? 0, -1, 1);
    view.setInt16(44 + index * 2, Math.round(value * 32_767), true);
  }
  return bytes;
}

export function synthesizeOfflineMusicWav(input: OfflineMusicSynthInput): OfflineMusicSynthResult {
  const plan = planOfflineMusicComposition(input);
  const sampleCount = plan.sampleRate * plan.durationSec;
  const samples = new Float32Array(sampleCount);
  const random = createSeededRandom(plan.seed ^ 0xa5a5a5a5);
  const beatSamples = plan.sampleRate * 60 / plan.bpm;
  const stepSamples = Math.max(1, Math.floor(beatSamples / 2));
  const barSamples = stepSamples * 8;
  const progression = plan.mood === 'dark' || plan.mood === 'intense' || plan.mood === 'mysterious'
    ? [0, 5, 3, 4]
    : plan.mood === 'triumphant' ? [0, 4, 5, 0] : [0, 5, 3, 4];
  const chordThird = plan.mood === 'dark' || plan.mood === 'intense' || plan.mood === 'mysterious' ? 3 : 4;
  const chordSeventh = chordThird === 3 ? 10 : 11;
  const chordIntervals = [0, chordThird, 7, chordSeventh];

  for (let barStart = 0, barIndex = 0; barStart < sampleCount; barStart += barSamples, barIndex += 1) {
    const degree = progression[barIndex % progression.length] ?? 0;
    const rootOffset = plan.scaleSemitones[degree % plan.scaleSemitones.length] ?? 0;
    const barEnd = Math.min(sampleCount, barStart + barSamples);
    for (const interval of chordIntervals) {
      const frequency = plan.rootHz * Math.pow(2, (rootOffset + interval) / 12);
      for (let index = barStart; index < barEnd; index += 1) {
        const localTime = (index - barStart) / plan.sampleRate;
        const swell = 0.72 + 0.28 * Math.sin(Math.PI * localTime / Math.max(0.1, (barEnd - barStart) / plan.sampleRate));
        samples[index] += oscillator(localTime, frequency, plan.timbre) * 0.018 * swell;
      }
    }
  }

  for (let start = 0, step = 0; start < sampleCount; start += stepSamples, step += 1) {
    const degree = Math.floor(random() * plan.scaleSemitones.length);
    const semitone = plan.scaleSemitones[degree] ?? 0;
    const octave = random() < 0.22 ? 2 : 1;
    const frequency = plan.rootHz * Math.pow(2, semitone / 12) * octave;
    const duration = Math.min(sampleCount - start, Math.floor(stepSamples * (0.48 + random() * 0.38)));
    const amplitude = plan.mode === 'ambient' ? 0.055 : 0.075 + random() * 0.035;
    for (let offset = 0; offset < duration; offset += 1) {
      const time = offset / plan.sampleRate;
      const attack = Math.min(1, offset / Math.max(1, plan.sampleRate * 0.012));
      const release = Math.min(1, (duration - offset) / Math.max(1, plan.sampleRate * 0.075));
      const envelope = attack * release * Math.exp(-time * 0.65);
      samples[start + offset] += oscillator(time, frequency, plan.timbre) * amplitude * envelope;
    }

    if (step % 4 === 0) {
      const bassDuration = Math.min(sampleCount - start, Math.floor(stepSamples * 1.8));
      const bassFrequency = plan.rootHz * 0.5;
      for (let offset = 0; offset < bassDuration; offset += 1) {
        const time = offset / plan.sampleRate;
        samples[start + offset] += Math.sin(2 * Math.PI * bassFrequency * time) * 0.11 * Math.exp(-time * 13);
      }
    }

    if (plan.mode !== 'ambient') {
      if (step % 8 === 0 || step % 8 === 4) {
        const drumDuration = Math.min(sampleCount - start, Math.floor(plan.sampleRate * 0.13));
        for (let offset = 0; offset < drumDuration; offset += 1) {
          const time = offset / plan.sampleRate;
          const kickFrequency = 88 - 42 * Math.min(1, time / 0.13);
          samples[start + offset] += Math.sin(2 * Math.PI * kickFrequency * time) * 0.2 * Math.exp(-time * 22);
        }
      } else if (step % 8 === 2 || step % 8 === 6) {
        const snareDuration = Math.min(sampleCount - start, Math.floor(plan.sampleRate * 0.09));
        for (let offset = 0; offset < snareDuration; offset += 1) {
          const time = offset / plan.sampleRate;
          samples[start + offset] += ((random() * 2 - 1) * 0.12 + Math.sin(2 * Math.PI * 180 * time) * 0.05) * Math.exp(-time * 28);
        }
      }
      const hatDuration = Math.min(sampleCount - start, Math.floor(plan.sampleRate * 0.025));
      for (let offset = 0; offset < hatDuration; offset += 1) {
        samples[start + offset] += (random() * 2 - 1) * 0.018 * Math.exp(-offset / 120);
      }
    }
  }

  const refined = refineProceduralSignal(
    samples,
    createProceduralRefinementSchedule({ domain: 'audio', quality: 'balanced', seed: plan.seed }),
  );
  const fadeSamples = Math.min(Math.floor(plan.sampleRate * 0.02), Math.floor(sampleCount / 4));
  for (let index = 0; index < fadeSamples; index += 1) {
    const blend = index / Math.max(1, fadeSamples - 1);
    const headIndex = index;
    const tailIndex = sampleCount - fadeSamples + index;
    const crossfaded = (refined[headIndex] ?? 0) * blend + (refined[tailIndex] ?? 0) * (1 - blend);
    refined[headIndex] = crossfaded;
    refined[tailIndex] = crossfaded;
  }
  let peak = 0.001;
  for (let index = 0; index < refined.length; index += 1) peak = Math.max(peak, Math.abs(refined[index] ?? 0));
  for (let index = 0; index < refined.length; index += 1) refined[index] = clamp((refined[index] ?? 0) / peak * 0.86, -1, 1);

  const wavBytes = encodePcm16Wav(refined, plan.sampleRate);
  if (wavBytes.byteLength > 2 * 1024 * 1024) throw new Error('OFFLINE_MUSIC_OUTPUT_BUDGET_EXCEEDED');
  return {
    ...plan,
    wavBytes,
    wavDataUrl: 'data:audio/wav;base64,' + bytesToBase64(wavBytes),
    channels: 1,
    bitDepth: 16,
  };
}

export function synthesizeBytebeatWav(input: OfflineSoundEffectInput): OfflineSoundEffectResult {
  const sampleRate = Math.round(clamp(typeof input.sampleRate === 'number' && Number.isFinite(input.sampleRate) ? input.sampleRate : 22_050, 11_025, 44_100));
  const durationSec = clamp(typeof input.durationSec === 'number' && Number.isFinite(input.durationSec) ? input.durationSec : 0.42, 0.08, 2);
  const sampleCount = Math.max(1, Math.floor(sampleRate * durationSec));
  const samples = new Float32Array(sampleCount);
  const formula = input.formula === 'coin' || input.formula === 'impact' || input.formula === 'laser' || input.formula === 'click' || input.formula === 'arcade-burst'
    ? input.formula : 'click';
  const seed = Number.isSafeInteger(input.seed) ? input.seed >>> 0 : hashString32(formula);
  const random = createSeededRandom(seed);
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const progress = index / sampleCount;
    const noise = random() * 2 - 1;
    let value = 0;
    switch (formula) {
      case 'coin':
        value = Math.sin(2 * Math.PI * (760 + 680 * progress) * time) * Math.exp(-time * 5.8);
        break;
      case 'impact':
        value = Math.sin(2 * Math.PI * (105 - 52 * progress) * time) * Math.exp(-time * 15) + noise * 0.13 * Math.exp(-time * 24);
        break;
      case 'laser':
        value = Math.sin(2 * Math.PI * (840 - 620 * progress) * time) * Math.exp(-time * 7.2);
        break;
      case 'click':
        value = noise * Math.exp(-time * 88);
        break;
      case 'arcade-burst':
        value = Math.sin(2 * Math.PI * (230 + 1_050 * progress) * time) * Math.exp(-time * 8) + noise * 0.14 * Math.exp(-time * 18);
        break;
    }
    samples[index] = value;
  }
  let peak = 0.001;
  for (let index = 0; index < samples.length; index += 1) peak = Math.max(peak, Math.abs(samples[index] ?? 0));
  for (let index = 0; index < samples.length; index += 1) samples[index] = clamp((samples[index] ?? 0) / peak * 0.84, -1, 1);
  const wavBytes = encodePcm16Wav(samples, sampleRate);
  return {
    formula,
    seed,
    sampleRate,
    durationSec,
    wavBytes,
    wavDataUrl: 'data:audio/wav;base64,' + bytesToBase64(wavBytes),
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  planOfflineMusicComposition,
  synthesizeBytebeatWav,
  synthesizeOfflineMusicWav,
} from './offlineMusicSynth.ts';

test('offline music composition is seeded, bounded and encoded as valid PCM WAV', () => {
  const input = { prompt: 'Retro pixel adventure soundtrack with upbeat chiptune melody', seed: 90210 };
  const first = synthesizeOfflineMusicWav(input);
  const replay = synthesizeOfflineMusicWav(input);
  assert.deepEqual(first.wavBytes, replay.wavBytes);
  assert.equal(first.styleId, 'pixel');
  assert.equal(first.sampleRate, 22_050);
  assert.equal(first.channels, 1);
  assert.equal(first.bitDepth, 16);
  assert.ok(first.durationSec >= 6 && first.durationSec <= 14);
  assert.ok(first.wavBytes.byteLength < 2 * 1024 * 1024);
  assert.equal(first.wavDataUrl.slice(0, 22), 'data:audio/wav;base64,');
  const view = new DataView(first.wavBytes.buffer, first.wavBytes.byteOffset, first.wavBytes.byteLength);
  assert.equal(new TextDecoder().decode(first.wavBytes.slice(0, 4)), 'RIFF');
  assert.equal(new TextDecoder().decode(first.wavBytes.slice(8, 12)), 'WAVE');
  assert.equal(view.getUint32(24, true), first.sampleRate);
  assert.equal(view.getUint32(40, true), first.wavBytes.byteLength - 44);
});

test('different seeds create distinct offline music while prompt exclusions remain respected', () => {
  const prompt = 'Calm fantasy game music, not horror and not cyberpunk';
  const first = synthesizeOfflineMusicWav({ prompt, seed: 101 });
  const second = synthesizeOfflineMusicWav({ prompt, seed: 102 });
  assert.notDeepEqual(first.wavBytes, second.wavBytes);
  const plan = planOfflineMusicComposition({ prompt, seed: 101 });
  assert.equal(plan.mood, 'calm');
  assert.equal(plan.styleId, 'realistic');
});

test('source-image mood and invalid numeric options are handled safely', () => {
  const darkImage = new Uint8ClampedArray(16 * 16 * 4);
  for (let index = 0; index < darkImage.length; index += 4) darkImage[index + 3] = 255;
  const plan = planOfflineMusicComposition({
    prompt: 'Bright and cheerful game music',
    sourceImage: darkImage,
    sampleRate: Number.NaN,
    durationSec: Number.NaN,
  });
  assert.equal(plan.mood, 'dark');
  assert.equal(plan.sampleRate, 22_050);
  assert.ok(plan.durationSec >= 6 && plan.durationSec <= 14);
});

test('bytebeat sound effects are local, deterministic and short', () => {
  const input = { formula: 'coin' as const, seed: 33, sampleRate: 22_050, durationSec: 0.3 };
  const first = synthesizeBytebeatWav(input);
  const replay = synthesizeBytebeatWav(input);
  assert.deepEqual(first.wavBytes, replay.wavBytes);
  assert.equal(first.formula, 'coin');
  assert.equal(first.durationSec, 0.3);
  assert.equal(first.wavDataUrl.slice(0, 22), 'data:audio/wav;base64,');
  assert.equal(new TextDecoder().decode(first.wavBytes.slice(0, 4)), 'RIFF');
  assert.ok(first.wavBytes.byteLength < 20_000);
});

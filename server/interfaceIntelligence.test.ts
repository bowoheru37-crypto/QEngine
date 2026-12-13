import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyUniversalGameDNA } from './universalGameDNA.ts';
import { analyzeInterfaceProfile } from './interfaceIntelligence.ts';

function fixture() {
  const dna = createEmptyUniversalGameDNA('ui-1', 'Accessible web game', 'checksum');
  dna.runtime.platform = 'pwa';
  dna.interface = {
    hud: [
      { id: 'health', purpose: 'health status', priority: 1, adaptive: true },
      { id: 'score', purpose: 'score', priority: 2, adaptive: true },
    ],
    surfaces: [
      { id: 'pause', purpose: 'pause menu', modal: true },
      { id: 'inventory', purpose: 'inventory', modal: false },
    ],
    input: [
      { action: 'move-left', devices: ['keyboard', 'touch'], bindings: ['ArrowLeft', 'A'] },
      { action: 'jump', devices: ['keyboard', 'touch'], bindings: ['Space', 'JumpButton'] },
    ],
    accessibility: {
      reducedMotion: true, highContrast: true, scalableText: true,
      remappableInput: true, captions: true, colorIndependentSignals: true,
      focusNavigation: true, screenReaderLabels: true,
    },
    layout: {
      responsive: true, safeAreaInsets: true, minTapTargetPx: 48,
      breakpoints: [360, 768, 1024, 1440],
    },
  };
  return dna;
}

test('accepts responsive accessible HUD, surfaces and multi-device input', () => {
  const report = analyzeInterfaceProfile(fixture());
  assert.equal(report.valid, true);
  assert.deepEqual(report.metrics, {
    hudCount: 2, surfaceCount: 2, inputActionCount: 2,
    accessibilityCoverage: 1, responsiveReady: true, touchReady: true,
  });
});

test('detects duplicate HUD/surface/action ids and invalid priorities', () => {
  const dna = fixture();
  dna.interface.hud!.push({ id: 'health', purpose: 'duplicate', priority: -1 });
  dna.interface.surfaces!.push({ id: 'pause', purpose: 'duplicate' });
  dna.interface.input!.push({ action: 'jump', devices: ['keyboard'], bindings: ['J'] });
  const report = analyzeInterfaceProfile(dna);
  assert.equal(report.valid, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.hud.id_duplicate'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.hud.priority'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.surface.id_duplicate'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.input.action_duplicate'));
});

test('reports input binding collisions without silently remapping controls', () => {
  const dna = fixture();
  dna.interface.input![1]!.bindings = ['ArrowLeft'];
  const before = JSON.stringify(dna);
  const report = analyzeInterfaceProfile(dna);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.input.binding_collision'));
  assert.equal(JSON.stringify(dna), before);
});

test('enforces mobile tap target and safe-area guidance', () => {
  const dna = fixture();
  dna.interface.layout!.minTapTargetPx = 32;
  dna.interface.layout!.safeAreaInsets = false;
  const report = analyzeInterfaceProfile(dna);
  assert.equal(report.metrics.touchReady, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.touch.target_small'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.safe_area.missing'));
});

test('rejects unordered, duplicate and out-of-range responsive breakpoints', () => {
  const dna = fixture();
  dna.interface.layout!.breakpoints = [768, 360, 768, 5000];
  const report = analyzeInterfaceProfile(dna);
  assert.equal(report.valid, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.breakpoints.invalid'));
});

test('reports accessibility gaps and missing captions for voice content', () => {
  const dna = fixture();
  dna.audioVisual.voice = { enabled: true };
  dna.interface.accessibility!.screenReaderLabels = false;
  dna.interface.accessibility!.captions = false;
  const report = analyzeInterfaceProfile(dna);
  assert.ok(report.metrics.accessibilityCoverage < 1);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.accessibility.screenReaderLabels.missing'));
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.accessibility.captions_missing'));
});

test('reports unspecified UI choices without fabricating layouts or controls', () => {
  const dna = createEmptyUniversalGameDNA('ui-2', 'Unspecified UI', 'checksum');
  const report = analyzeInterfaceProfile(dna);
  assert.equal(report.valid, true);
  assert.equal(report.metrics.hudCount, 0);
  assert.equal(report.metrics.inputActionCount, 0);
  assert.equal(report.metrics.responsiveReady, false);
  assert.ok(report.diagnostics.some((item) => item.code === 'ui.layout.unspecified'));
});

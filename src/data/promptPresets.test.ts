import assert from 'node:assert/strict';
import testRunner from 'node:test';
import {
  PROMPT_PRESETS,
  filterPresets,
  filterPresetsByAgent,
  filterPresetsByDimension,
  filterPresetsByExportTarget,
  getAllArtStyles,
  getAllGenres,
  getPresetById,
  searchPresetsByKeyword,
} from './promptPresets';

testRunner('preset registry has unique stable IDs and required legacy fields', () => {
  const ids = PROMPT_PRESETS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 20);
  for (const item of PROMPT_PRESETS) {
    assert.match(item.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(item.label.trim().length > 0);
    assert.ok(item.prompt.includes(item.label));
    assert.ok(item.prompt.length > 900);
    assert.ok(item.agents.length > 0);
    assert.ok(item.exportTargets.includes('Web'));
    assert.ok(item.qualityGates.length > 0);
    assert.ok(item.performanceNotes.length > 0);
  }
});

testRunner('legacy lookups and filters return the same registry objects', () => {
  const first = PROMPT_PRESETS[0];
  assert.equal(getPresetById(first.id), first);
  assert.ok(filterPresetsByDimension('2D').includes(first));
  assert.ok(filterPresetsByExportTarget('Web').includes(first));
  assert.ok(filterPresetsByAgent('coder').includes(first));
  assert.ok(filterPresetsByAgent('planner').length > 0);
});

testRunner('keyword search is case-insensitive, multi-term and empty-safe', () => {
  assert.ok(searchPresetsByKeyword('SPACE BOSS').some((item) => item.id === 'space-boss-shooter'));
  assert.ok(searchPresetsByKeyword('double jump dash').some((item) => item.id === 'cyber-dash-platformer'));
  assert.equal(searchPresetsByKeyword('no-such-preset-term').length, 0);
  assert.equal(searchPresetsByKeyword('   ').length, PROMPT_PRESETS.length);
});

testRunner('combined metadata filters use AND semantics', () => {
  const results = filterPresets({ genre: 'Puzzle', dimension: '2D', exportTarget: 'Web' });
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.genre === 'Puzzle' && item.dimension === '2D' && item.exportTargets.includes('Web')));
  assert.equal(filterPresets({ genre: 'Puzzle', mobileTier: 'desktop-first' }).length, 0);
});

testRunner('facet helpers are unique and non-empty', () => {
  assert.ok(getAllGenres().length >= 12);
  assert.ok(getAllArtStyles().length >= 8);
  assert.equal(new Set(getAllGenres()).size, getAllGenres().length);
  assert.equal(new Set(getAllArtStyles()).size, getAllArtStyles().length);
});

testRunner('detailed prompt text is composed lazily when selected', () => {
  const item = PROMPT_PRESETS[0];
  const descriptor = Object.getOwnPropertyDescriptor(item, 'prompt');
  assert.equal(typeof descriptor?.get, 'function');
  assert.ok(item.prompt.includes('Performance and low-resource profile'));
  assert.ok(item.prompt.includes('implemented, tested, partially supported'));
});

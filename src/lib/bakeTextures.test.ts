import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bakeProceduralTextures,
  bakePresetMaterialTextures,
  buildGodotPresetMaterialTres,
  type BakedTextureMap,
} from './bakeTextures.ts';

function assertSeamless(map: BakedTextureMap): void {
  const { width, height, data } = map;
  for (let y = 0; y < height; y += 1) {
    const left = (y * width) * 4;
    const right = (y * width + width - 1) * 4;
    for (let channel = 0; channel < 4; channel += 1) {
      assert.equal(data[left + channel], data[right + channel], `${map.semantic}: horizontal seam at row ${y}, channel ${channel}`);
    }
  }
  for (let x = 0; x < width; x += 1) {
    const top = x * 4;
    const bottom = ((height - 1) * width + x) * 4;
    for (let channel = 0; channel < 4; channel += 1) {
      assert.equal(data[top + channel], data[bottom + channel], `${map.semantic}: vertical seam at column ${x}, channel ${channel}`);
    }
  }
}

test('all PBR maps are exactly edge-seamless for every supported material family', () => {
  for (const material of ['stone', 'wood', 'metal', 'soil', 'fabric', 'organic', 'generic'] as const) {
    const baked = bakeProceduralTextures({ seed: 0x1234abcd, width: 48, height: 40, material });
    assert.equal(baked.seamless, true);
    for (const map of Object.values(baked.maps)) assertSeamless(map);
  }
});

test('same seed and options replay byte-identically while a different seed changes maps', () => {
  const options = { seed: 7182, width: 32, height: 32, material: 'stone' as const };
  const first = bakeProceduralTextures(options);
  const replay = bakeProceduralTextures(options);
  const alternate = bakeProceduralTextures({ ...options, seed: 7183 });
  for (const key of Object.keys(first.maps) as Array<keyof typeof first.maps>) {
    assert.deepEqual(first.maps[key].data, replay.maps[key].data);
    assert.notDeepEqual(first.maps[key].data, alternate.maps[key].data);
  }
});

test('preset baking records the preset and retains deterministic weathering defaults', () => {
  const first = bakePresetMaterialTextures({
    seed: 93, presetId: 'duniakuOpenWorld', material: 'metal', tier: 'potato', width: 32,
  });
  const replay = bakePresetMaterialTextures({
    seed: 93, presetId: 'duniakuOpenWorld', material: 'metal', tier: 'potato', width: 32,
  });
  assert.equal(first.presetId, 'duniakuOpenWorld');
  assert.equal(first.tier, 'potato');
  assert.deepEqual(first.maps.weathering.data, replay.maps.weathering.data);
  assertSeamless(first.maps.albedo);
});

test('Godot preset material emits Compatibility-safe ORM channel bindings', () => {
  const material = buildGodotPresetMaterialTres({
    presetId: 'duniakuOpenWorld',
    albedoPath: 'res://assets/textures/albedo.png',
    normalPath: 'res://assets/textures/normal.png',
    ormPath: 'res://assets/textures/orm.png',
  });
  assert.match(material, /type="StandardMaterial3D"/);
  assert.match(material, /metallic_texture_channel = 2/);
  assert.match(material, /roughness_texture_channel = 1/);
  assert.match(material, /ao_texture_channel = 0/);
  assert.doesNotMatch(material, /ssao|ssil|ssr|volumetric_fog/i);
});

test('invalid dimensions, material values, paths and cancellation fail closed', () => {
  assert.throws(() => bakeProceduralTextures({ seed: 1, width: 8 }), /DIMENSIONS/);
  assert.throws(() => bakeProceduralTextures({ seed: 1, width: 32, roughness: 2 }), /PARAMETER/);
  assert.throws(() => bakeProceduralTextures({ seed: 1, width: 32, material: 'unknown' as never }), /MATERIAL/);
  const controller = new AbortController();
  controller.abort();
  assert.throws(() => bakeProceduralTextures({ seed: 1, width: 32, signal: controller.signal }), { name: 'AbortError' });
  assert.throws(() => buildGodotPresetMaterialTres({
    presetId: 'duniakuOpenWorld',
    albedoPath: 'res://assets/../escape.png',
    normalPath: 'res://assets/normal.png',
    ormPath: 'res://assets/orm.png',
  }), /RESOURCE_PATH/);
});

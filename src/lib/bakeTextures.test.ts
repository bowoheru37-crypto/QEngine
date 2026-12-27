import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bakeProceduralTextures,
  bakePresetMaterialTextures,
  buildGodotPresetMaterialTres,
  type BakedTextureMap,
  encodeBakedTextureSet,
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


test('browser encoder emits PNG data maps and permits optional lossy WebP only for albedo', async () => {
  const baked = bakeProceduralTextures({ seed: 42, width: 16, height: 16 });
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let activeCanvasCount = 0;
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => {
        activeCanvasCount += 1;
        const canvas = {
          width: 0,
          height: 0,
          getContext: () => ({
            createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
            putImageData: () => undefined,
          }),
          toBlob: (callback: (blob: Blob | null) => void, type: string) => {
            callback(new Blob([new Uint8Array([1, 2, 3, 4])], { type }));
          },
        };
        return canvas;
      },
    },
  });
  try {
    const encoded = await encodeBakedTextureSet(baked, { albedoFormat: 'webp' });
    assert.equal(encoded.formats.albedo, 'webp');
    for (const key of ['normal', 'orm', 'curvature', 'weathering', 'height'] as const) {
      assert.equal(encoded.formats[key], 'png');
      assert.equal(encoded.blobs[key].type, 'image/png');
    }
    assert.equal(encoded.blobs.albedo.type, 'image/webp');
    assert.equal(activeCanvasCount, 6);
    assert.equal(encoded.totalBytes, 24);
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete (globalThis as { document?: unknown }).document;
  }
});

test('browser encoder fails closed on cancelled jobs and invalid output budgets', async () => {
  const baked = bakeProceduralTextures({ seed: 7, width: 16, height: 16 });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(() => encodeBakedTextureSet(baked, { signal: controller.signal }), /cancelled|AbortError/i);
  await assert.rejects(() => encodeBakedTextureSet(baked, { maxTotalBytes: 0 }), /BUDGET/);
});

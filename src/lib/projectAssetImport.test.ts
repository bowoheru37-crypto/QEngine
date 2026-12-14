import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectProjectAssetFile,
  MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES,
} from './projectAssetImport.ts';

function pngHeader(width = 1, height = 1): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

describe('project library file intake', () => {
  it('accepts a PNG by allowlisted extension and matching binary signature', () => {
    const result = inspectProjectAssetFile('sprite.png', pngHeader(32, 16));
    assert.deepEqual(result, {
      name: 'sprite.png', format: 'png', mimeType: 'image/png', kind: 'image', width: 32, height: 16,
    });
  });

  it('sanitizes the displayed file name without trusting browser MIME metadata', () => {
    const result = inspectProjectAssetFile('../My sprite.png', pngHeader());
    assert.equal(result.name, 'My_sprite.png');
    assert.equal(result.mimeType, 'image/png');
  });

  it('accepts supported audio signatures and maps MIME from the allowlist', () => {
    assert.equal(inspectProjectAssetFile('music.mp3', new Uint8Array([0x49, 0x44, 0x33])).mimeType, 'audio/mpeg');
    assert.equal(inspectProjectAssetFile('music.ogg', new Uint8Array([0x4f, 0x67, 0x67, 0x53])).mimeType, 'audio/ogg');
    assert.equal(inspectProjectAssetFile('music.wav', new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45,
    ])).mimeType, 'audio/wav');
  });

  it('rejects a misleading extension whose bytes belong to another format', () => {
    assert.throws(
      () => inspectProjectAssetFile('sprite.png', new Uint8Array([0x4f, 0x67, 0x67, 0x53])),
      /ASSET_SIGNATURE_MISMATCH/,
    );
  });

  it('rejects unsupported active or complex formats until their security path is accepted', () => {
    assert.throws(() => inspectProjectAssetFile('vector.svg', new TextEncoder().encode('<svg></svg>')), /ASSET_FORMAT_UNSUPPORTED/);
    assert.throws(() => inspectProjectAssetFile('model.glb', new Uint8Array([0x67, 0x6c, 0x54, 0x46])), /ASSET_FORMAT_UNSUPPORTED/);
    assert.throws(() => inspectProjectAssetFile('archive.zip', new Uint8Array([0x50, 0x4b, 0x03, 0x04])), /ASSET_FORMAT_UNSUPPORTED/);
  });

  it('rejects empty files, dot-only names and oversized image dimensions', () => {
    assert.throws(() => inspectProjectAssetFile('empty.png', new Uint8Array()), /ASSET_FILE_LIMIT/);
    assert.throws(() => inspectProjectAssetFile('.png', pngHeader()), /ASSET_NAME_INVALID/);
    assert.throws(() => inspectProjectAssetFile('huge.png', pngHeader(16_385, 1)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
    assert.throws(() => inspectProjectAssetFile('too-many-pixels.png', pngHeader(12_000, 12_000)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
  });

  it('uses a bounded 10 MB UI import ceiling independent from Generator attachment limits', () => {
    assert.equal(MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, 10 * 1024 * 1024);
    assert.throws(
      () => inspectProjectAssetFile('large.png', new Uint8Array(MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES + 1)),
      /ASSET_FILE_LIMIT/,
    );
  });
});

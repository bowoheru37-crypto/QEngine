import { Buffer } from 'node:buffer';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectProjectAssetFile,
  MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES,
  PROJECT_ASSET_LIBRARY_ACCEPT,
  PROJECT_ASSET_LIBRARY_FORMATS,
} from './projectAssetImport.ts';
import { parseMidiSmf, sliceEightDirectionSpriteSheetRgba, sliceSpriteSheetRgba } from './gameAssets.ts';

const PNG_1X1_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const JPEG_1X1_BASE64 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAABAAEDAREAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgq+iPBP/Z';

function jpegFixture(width = 1, height = 1): Uint8Array {
  const bytes = Uint8Array.from(Buffer.from(JPEG_1X1_BASE64, 'base64'));
  let frameOffset = -1;
  for (let index = 0; index + 8 < bytes.byteLength; index += 1) {
    if (bytes[index] === 0xff && bytes[index + 1] === 0xc0) {
      frameOffset = index;
      break;
    }
  }
  if (frameOffset < 0) throw new Error('JPEG fixture has no baseline frame header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint16(frameOffset + 5, height, false);
  view.setUint16(frameOffset + 7, width, false);
  return bytes;
}

function pngFixture(width = 1, height = 1): Uint8Array {
  const bytes = Uint8Array.from(Buffer.from(PNG_1X1_BASE64, 'base64'));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function ascii(target: Uint8Array, offset: number, value: string): void {
  target.set(new TextEncoder().encode(value), offset);
}

function webpLosslessFixture(width = 1, height = 1): Uint8Array {
  const bytes = new Uint8Array(26);
  ascii(bytes, 0, 'RIFF');
  new DataView(bytes.buffer).setUint32(4, bytes.byteLength - 8, true);
  ascii(bytes, 8, 'WEBP');
  ascii(bytes, 12, 'VP8L');
  new DataView(bytes.buffer).setUint32(16, 5, true);
  bytes[20] = 0x2f;
  const dimensions = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  new DataView(bytes.buffer).setUint32(21, dimensions, true);
  bytes[25] = 0x00; // RIFF even-byte padding after the 5-byte VP8L bitstream header.
  return bytes;
}

function mp3FrameFixture(): Uint8Array {
  const bytes = new Uint8Array(417);
  bytes.set([0xff, 0xfb, 0x90, 0x64]);
  return bytes;
}

function oggOpusFixture(): Uint8Array {
  const packet = new Uint8Array(19);
  ascii(packet, 0, 'OpusHead');
  packet[8] = 1;
  packet[9] = 2;
  const bytes = new Uint8Array(27 + 1 + packet.byteLength);
  ascii(bytes, 0, 'OggS');
  bytes[4] = 0;
  bytes[5] = 2;
  bytes[26] = 1;
  bytes[27] = packet.byteLength;
  bytes.set(packet, 28);
  return bytes;
}

function midiSmfFixture(): Uint8Array {
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 13,
    0, 0x90, 60, 100, 0x83, 0x60, 0x80, 60, 0, 0, 0xff, 0x2f, 0,
  ]);
}

function aacAdtsFixture(frameCount = 1): Uint8Array {
  const frame = new Uint8Array([0xff, 0xf1, 0x50, 0x80, 0x00, 0xff, 0xfc]);
  const bytes = new Uint8Array(frame.byteLength * frameCount);
  for (let index = 0; index < frameCount; index += 1) bytes.set(frame, index * frame.byteLength);
  return bytes;
}

function wavPcmFixture(dataBytes = 8_820): Uint8Array {
  const paddedDataBytes = dataBytes + (dataBytes & 1);
  const bytes = new Uint8Array(12 + 24 + 8 + paddedDataBytes);
  ascii(bytes, 0, 'RIFF');
  new DataView(bytes.buffer).setUint32(4, bytes.byteLength - 8, true);
  ascii(bytes, 8, 'WAVE');
  ascii(bytes, 12, 'fmt ');
  new DataView(bytes.buffer).setUint32(16, 16, true);
  const view = new DataView(bytes.buffer);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 44_100, true);
  view.setUint32(28, 88_200, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(bytes, 36, 'data');
  view.setUint32(40, dataBytes, true);
  return bytes;
}

function gifFixture(width = 1, height = 1): Uint8Array {
  const bytes = new Uint8Array([
    // Header: GIF89a
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61,
    // Logical screen descriptor: width, height (LE), flags=0x80 (GCT=2 entries), bg=0, aspect=0
    width & 0xff, (width >> 8) & 0xff,
    height & 0xff, (height >> 8) & 0xff,
    0x80, 0x00, 0x00,
    // Global color table (2 RGB entries = 6 bytes)
    0x00, 0x00, 0x00, 0xff, 0xff, 0xff,
    // Image descriptor (0x2c) + L/T/W/H + flags=0
    0x2c, 0x00, 0x00, 0x00, 0x00,
    width & 0xff, (width >> 8) & 0xff,
    height & 0xff, (height >> 8) & 0xff,
    0x00,
    // LZW minimum code size + sub-block len 2 + data + block terminator + trailer (0x3b)
    0x02, 0x02, 0x44, 0x01, 0x00, 0x3b,
  ]);
  return bytes;
}

describe('project library file intake', () => {
  it('imports structurally validated JPEG/JPG images with bounded dimensions and the shared image contract', () => {
    const inspected = inspectProjectAssetFile('portrait.jpg', jpegFixture());
    assert.equal(inspected.format, 'jpeg');
    assert.equal(inspected.kind, 'image');
    assert.equal(inspected.mimeType, 'image/jpeg');
    assert.equal(inspected.width, 1);
    assert.equal(inspected.height, 1);
    assert.ok(PROJECT_ASSET_LIBRARY_FORMATS.includes('jpeg'));
    assert.ok(PROJECT_ASSET_LIBRARY_ACCEPT.split(',').includes('.jpg'));
    assert.ok(PROJECT_ASSET_LIBRARY_ACCEPT.split(',').includes('.jpeg'));
    assert.equal(inspectProjectAssetFile('portrait.jpeg', jpegFixture()).format, 'jpeg');
  });

  it('rejects truncated, malformed and oversized JPEG structures', () => {
    const valid = jpegFixture();
    assert.throws(() => inspectProjectAssetFile('truncated.jpg', valid.subarray(0, valid.byteLength - 2)), /ASSET_SIGNATURE_MISMATCH/);
    assert.throws(() => inspectProjectAssetFile('missing-frame.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('mismatch.jpg', pngFixture()), /ASSET_SIGNATURE_MISMATCH/);
    assert.throws(() => inspectProjectAssetFile('huge.jpg', jpegFixture(16_385, 1)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
  });

  it('parses validated MIDI event data into a bounded browser preview sequence', () => {
    const inspected = inspectProjectAssetFile('score.mid', midiSmfFixture());
    const parsed = parseMidiSmf(midiSmfFixture());
    assert.equal(inspected.kind, 'midi');
    assert.ok(parsed);
    assert.equal(parsed.events.length, 1);
    assert.deepEqual(parsed.events[0], [0, 60, 0.5, 0.79]);
    assert.equal(parsed.durationSec, 0.5);
  });

  it('slices RGBA sprite sheets in canonical eight-direction row-major order', () => {
    const width = 8;
    const height = 4;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const frameIndex = row * 4 + column;
        const x = column * 2 + 1;
        const y = row * 2 + 1;
        const offset = (y * width + x) * 4;
        rgba[offset] = frameIndex + 1;
        rgba[offset + 3] = 255;
      }
    }
    const original = rgba.slice();
    const result = sliceEightDirectionSpriteSheetRgba(rgba, width, height);
    assert.equal(result.frameCount, 8);
    assert.equal(result.layout, 'row-major');
    assert.deepEqual(result.frames.map((frame) => frame.name),
      ['front', 'front-right', 'right', 'rear-right', 'back', 'rear-left', 'left', 'front-left']);
    assert.deepEqual(result.frames.map((frame) => [frame.x, frame.y]),
      [[0, 0], [2, 0], [4, 0], [6, 0], [0, 2], [2, 2], [4, 2], [6, 2]]);
    assert.deepEqual(result.frames[0]?.alphaBounds, { x: 1, y: 1, width: 1, height: 1 });
    assert.equal(result.frames[0]?.visiblePixelRatio, 0.25);
    assert.equal(result.frames[0]?.width, 1);
    assert.equal(result.frames[0]?.height, 1);
    assert.deepEqual(result.frames[0]?.trimRect, { x: 1, y: 1, width: 1, height: 1 });
    assert.deepEqual(result.frames[0]?.pivot, { x: 0, y: 1 });
    assert.equal(result.frames[0]?.pixels[0], 1);
    assert.deepEqual(rgba, original);
  });

  it('supports explicit untrimmed frames and rejects output-budget overruns', () => {
    const rgba = new Uint8ClampedArray(4 * 2 * 4);
    rgba[3] = 255;
    const full = sliceSpriteSheetRgba(rgba, 4, 2, 2, 1, { trimTransparent: false });
    assert.equal(full.frames[0]?.width, 2);
    assert.equal(full.frames[0]?.height, 2);
    assert.equal(full.frames[0]?.empty, false);
    assert.deepEqual(full.frames[0]?.pivot, { x: 1, y: 2 });
    assert.throws(() => sliceSpriteSheetRgba(rgba, 4, 2, 2, 1, { maxOutputBytes: 1 }), /SPRITE_SHEET_OUTPUT_BUDGET_EXCEEDED/);
  });

  it('rejects invalid sprite-sheet grids, labels, dimensions and oversized sheets', () => {
    const rgba = new Uint8ClampedArray(8 * 4 * 4);
    assert.throws(() => sliceSpriteSheetRgba(rgba, 8, 4, 3, 2), /SPRITE_SHEET_GRID_INVALID/);
    assert.throws(() => sliceSpriteSheetRgba(rgba, 8, 4, 4, 2, { frameLabels: ['only-one'] }), /SPRITE_SHEET_LABELS_INVALID/);
    assert.throws(() => sliceSpriteSheetRgba(new Uint8Array(0), 4096, 4096, 4, 2), /SPRITE_SHEET_PIXEL_LIMIT/);
    assert.throws(() => sliceSpriteSheetRgba(new Uint8Array(3), 1, 1, 1, 1), /SPRITE_SHEET_RGBA_INVALID/);
  });

  it('exposes one canonical allowlist for the file picker and byte inspector', () => {
    assert.deepEqual(PROJECT_ASSET_LIBRARY_FORMATS, ['png', 'jpeg', 'webp', 'gif', 'svg', 'mp3', 'ogg', 'wav', 'aac', 'midi']);
    assert.equal(PROJECT_ASSET_LIBRARY_ACCEPT, '.png,.jpg,.jpeg,.webp,.gif,.svg,.mp3,.ogg,.wav,.aac,.mid,.midi');
  });

  it('accepts a structurally complete PNG and returns bounded dimensions', () => {
    const result = inspectProjectAssetFile('sprite.png', pngFixture(32, 16));
    assert.deepEqual(result, {
      name: 'sprite.png', format: 'png', mimeType: 'image/png', kind: 'image', width: 32, height: 16,
    });
  });

  it('accepts a structurally complete WebP lossless image', () => {
    const result = inspectProjectAssetFile('sprite.webp', webpLosslessFixture(24, 12));
    assert.deepEqual(result, {
      name: 'sprite.webp', format: 'webp', mimeType: 'image/webp', kind: 'image', width: 24, height: 12,
    });
  });

  it('accepts a structurally complete GIF89a image and rejects truncated GIF payloads', () => {
    const result = inspectProjectAssetFile('anim.gif', gifFixture(16, 16));
    assert.deepEqual(result, {
      name: 'anim.gif', format: 'gif', mimeType: 'image/gif', kind: 'image', width: 16, height: 16,
    });
    assert.throws(
      () => inspectProjectAssetFile('broken.gif', gifFixture(16, 16).subarray(0, 12)),
      /ASSET_MEDIA_STRUCTURE_INVALID/
    );
  });

  it('accepts structurally valid MP3, OGG/Opus and PCM WAV headers', () => {
    assert.equal(inspectProjectAssetFile('music.mp3', mp3FrameFixture()).mimeType, 'audio/mpeg');
    assert.equal(inspectProjectAssetFile('music.ogg', oggOpusFixture()).mimeType, 'audio/ogg');
    const wav = inspectProjectAssetFile('music.wav', wavPcmFixture());
    assert.equal(wav.mimeType, 'audio/wav');
    assert.equal(wav.durationMs, 100);
    const aac = inspectProjectAssetFile('music.aac', aacAdtsFixture(2));
    assert.equal(aac.kind, 'audio');
    assert.equal(aac.mimeType, 'audio/aac');
    assert.equal(aac.durationMs, 46);
  });

  it('accepts bounded SMF MIDI as event data without claiming native audio playback', () => {
    const result = inspectProjectAssetFile('score.mid', midiSmfFixture());
    assert.equal(result.kind, 'midi');
    assert.equal(result.format, 'midi');
    assert.equal(result.mimeType, 'audio/midi');
    assert.equal(result.durationMs, 500);
  });

  it('rejects malformed MIDI headers, unsupported timing, truncated tracks and invalid event data', () => {
    const valid = midiSmfFixture();
    assert.throws(() => inspectProjectAssetFile('short.mid', valid.subarray(0, 20)), /ASSET_MEDIA_STRUCTURE_INVALID/);
    const badDivision = valid.slice();
    badDivision[12] = 0x80;
    assert.throws(() => inspectProjectAssetFile('smpte.mid', badDivision), /ASSET_MEDIA_STRUCTURE_INVALID/);
    const truncatedTrack = valid.slice(0, -1);
    assert.throws(() => inspectProjectAssetFile('truncated.mid', truncatedTrack), /ASSET_MEDIA_STRUCTURE_INVALID/);
    const badStatus = valid.slice();
    badStatus[25] = 0xf1;
    assert.throws(() => inspectProjectAssetFile('bad-event.mid', badStatus), /ASSET_MEDIA_STRUCTURE_INVALID/);
    const formatTwo = valid.slice();
    formatTwo[9] = 2;
    assert.throws(() => inspectProjectAssetFile('format-two.mid', formatTwo), /ASSET_MEDIA_STRUCTURE_INVALID/);
  });

  it('sanitizes displayed names without trusting browser MIME metadata', () => {
    const result = inspectProjectAssetFile('../My sprite.png', pngFixture());
    assert.equal(result.name, 'My_sprite.png');
    assert.equal(result.mimeType, 'image/png');
  });

  it('rejects short, truncated or structurally incomplete media', () => {
    assert.throws(() => inspectProjectAssetFile('truncated.png', pngFixture().subarray(0, 32)), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('truncated.webp', webpLosslessFixture().subarray(0, 20)), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('id3-only.mp3', new TextEncoder().encode('ID3')), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('short.mp3', new Uint8Array([0xff, 0xfb, 0x90, 0x64])), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('short.ogg', new TextEncoder().encode('OggS')), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('short.wav', new TextEncoder().encode('RIFF0000WAVE')), /ASSET_MEDIA_STRUCTURE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('truncated.aac', aacAdtsFixture().subarray(0, 6)), /ASSET_MEDIA_STRUCTURE_INVALID/);
    const invalidAac = aacAdtsFixture();
    invalidAac[2] = 0x7c; // reserved sampling-frequency index
    assert.throws(() => inspectProjectAssetFile('invalid.aac', invalidAac), /ASSET_MEDIA_STRUCTURE_INVALID/);
  });

  it('sanitizes SVG before returning bytes for persistent storage', () => {
    const source = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" onload="alert(1)"><script>evil()</script><rect width="16" height="16" fill="#38bdf8"/></svg>');
    const result = inspectProjectAssetFile('vector.svg', source);
    assert.equal(result.format, 'svg');
    assert.equal(result.kind, 'image');
    assert.equal(result.mimeType, 'image/svg+xml');
    assert.ok(result.normalizedBytes);
    const sanitized = new TextDecoder().decode(result.normalizedBytes);
    assert.match(sanitized, /^<svg/i);
    assert.match(sanitized, /<rect/i);
    assert.doesNotMatch(sanitized, /<script|onload|evil\(\)/i);
    assert.notDeepEqual(result.normalizedBytes, source);
  });

  it('rejects invalid SVG and keeps mismatched signatures unsupported', () => {
    assert.throws(() => inspectProjectAssetFile('vector.svg', new TextEncoder().encode(`<svg>${' '.repeat(512 * 1024)}</svg>`)), /ASSET_SVG_SIZE_INVALID/);
    assert.throws(() => inspectProjectAssetFile('sprite.png', oggOpusFixture()), /ASSET_SIGNATURE_MISMATCH/);
    assert.throws(() => inspectProjectAssetFile('model.glb', new Uint8Array([0x67, 0x6c, 0x54, 0x46])), /ASSET_FORMAT_UNSUPPORTED/);
    assert.throws(() => inspectProjectAssetFile('archive.zip', new Uint8Array([0x50, 0x4b, 0x03, 0x04])), /ASSET_FORMAT_UNSUPPORTED/);
  });

  it('rejects invalid dimensions, including high pixel counts', () => {
    assert.throws(() => inspectProjectAssetFile('huge.png', pngFixture(16_385, 1)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
    assert.throws(() => inspectProjectAssetFile('too-many-pixels.png', pngFixture(12_000, 12_000)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
    assert.throws(() => inspectProjectAssetFile('too-many-pixels.webp', webpLosslessFixture(16_384, 16_384)), /ASSET_IMAGE_DIMENSIONS_INVALID/);
  });

  it('rejects empty files, invalid names and oversized inputs', () => {
    assert.throws(() => inspectProjectAssetFile('empty.png', new Uint8Array()), /ASSET_FILE_LIMIT/);
    assert.throws(() => inspectProjectAssetFile('.png', pngFixture()), /ASSET_NAME_INVALID/);
    assert.equal(MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES, 10 * 1024 * 1024);
    assert.throws(() => inspectProjectAssetFile('large.png', new Uint8Array(MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES + 1)), /ASSET_FILE_LIMIT/);
  });
});

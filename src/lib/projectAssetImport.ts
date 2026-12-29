import {
  detectFormatAndRole,
  isGameAssetBytesMatchingFormat,
  sanitizeAssetFileName,
} from './gameAssets';
import type { GameAssetFormat } from '../types/game';
import { getAssetMimeType, type QEngineAssetFormat, type QEngineAssetKind } from '../types/assets';
import { sanitizeSvgBytes } from './svgSanitizer';

export const MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 16_384;
const MAX_IMAGE_PIXELS = 64_000_000;

/** Single source of truth for formats accepted by Project Asset Library intake. */
export const PROJECT_ASSET_LIBRARY_FORMATS = ['png', 'jpeg', 'webp', 'gif', 'svg', 'mp3', 'ogg', 'wav', 'aac', 'midi'] as const satisfies readonly QEngineAssetFormat[];

/** File-picker hint derived from the validated intake allowlist (not a security boundary). */
export const PROJECT_ASSET_LIBRARY_ACCEPT = PROJECT_ASSET_LIBRARY_FORMATS.flatMap((format) =>
  format === 'midi' ? ['.mid', '.midi'] : format === 'jpeg' ? ['.jpg', '.jpeg'] : [`.${format}`],
).join(',');

const SUPPORTED_FORMATS = new Set<GameAssetFormat>(PROJECT_ASSET_LIBRARY_FORMATS);

export interface ProjectAssetImportInfo {
  name: string;
  format: QEngineAssetFormat;
  mimeType: string;
  kind: QEngineAssetKind;
  width?: number;
  height?: number;
  durationMs?: number;
  /** Sanitized canonical bytes for SVG; callers must persist these instead of the source bytes. */
  normalizedBytes?: Uint8Array;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  if (offset < 0 || length < 0 || offset + length > bytes.byteLength) return '';
  let value = '';
  for (let i = offset; i < offset + length; i += 1) value += String.fromCharCode(bytes[i]);
  return value;
}

function uint32be(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 4 > bytes.byteLength) return -1;
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, false);
}

function uint32le(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 4 > bytes.byteLength) return -1;
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);
}


/**
 * Bounded JPEG marker walker. It validates frame dimensions, scan structure,
 * entropy-byte escaping/restart markers and a terminal EOI. Pixel decoding is
 * left to the existing browser image-preview path.
 */
function inspectJpeg(bytes: Uint8Array): { width: number; height: number } | null {
  if (
    bytes.byteLength < 16
    || bytes[0] !== 0xff || bytes[1] !== 0xd8
    || bytes[bytes.byteLength - 2] !== 0xff || bytes[bytes.byteLength - 1] !== 0xd9
  ) return null;

  let offset = 2;
  let markerCount = 0;
  let width = 0;
  let height = 0;
  let sawFrame = false;
  let sawScan = false;
  let inEntropyData = false;

  while (offset < bytes.byteLength && markerCount < 4096) {
    if (inEntropyData) {
      let markerStart = -1;
      while (offset < bytes.byteLength) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const candidate = offset;
        offset += 1;
        while (offset < bytes.byteLength && bytes[offset] === 0xff) offset += 1;
        if (offset >= bytes.byteLength) return null;
        const code = bytes[offset];
        if (code === 0x00 || (code >= 0xd0 && code <= 0xd7)) {
          offset += 1;
          continue;
        }
        markerStart = candidate;
        break;
      }
      if (markerStart < 0) return null;
      offset = markerStart;
      inEntropyData = false;
    }

    if (bytes[offset] !== 0xff) return null;
    while (offset < bytes.byteLength && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.byteLength) return null;
    const marker = bytes[offset++];
    markerCount += 1;

    if (marker === 0xd9) {
      return sawFrame && sawScan && offset === bytes.byteLength ? { width, height } : null;
    }
    if (marker === 0xd8 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) return null;
    if (marker === 0x01) continue;

    if (offset + 2 > bytes.byteLength) return null;
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.byteLength) return null;
    const dataOffset = offset + 2;
    const dataLength = segmentLength - 2;
    const isStartOfFrame = (
      (marker >= 0xc0 && marker <= 0xc3)
      || (marker >= 0xc5 && marker <= 0xc7)
      || (marker >= 0xc9 && marker <= 0xcb)
      || (marker >= 0xcd && marker <= 0xcf)
    );
    if (isStartOfFrame) {
      if (sawFrame || dataLength < 6) return null;
      const precision = bytes[dataOffset];
      height = (bytes[dataOffset + 1] << 8) | bytes[dataOffset + 2];
      width = (bytes[dataOffset + 3] << 8) | bytes[dataOffset + 4];
      const components = bytes[dataOffset + 5];
      if (
        (precision !== 8 && precision !== 12)
        || width <= 0 || height <= 0
        || components < 1 || components > 4
        || dataLength !== 6 + (3 * components)
      ) return null;
      sawFrame = true;
    } else if (marker === 0xda) {
      if (!sawFrame || dataLength < 4) return null;
      const components = bytes[dataOffset];
      if (components < 1 || components > 4 || dataLength !== 4 + (2 * components)) return null;
      sawScan = true;
      inEntropyData = true;
    }
    offset += segmentLength;
  }

  return null;
}

function inspectPng(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.byteLength < 45 || !signature.every((value, index) => bytes[index] === value)) return null;

  let offset = 8;
  let chunkCount = 0;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  let sawImageData = false;
  let sawEnd = false;

  while (offset + 12 <= bytes.byteLength && chunkCount < 4096) {
    chunkCount += 1;
    const chunkLength = uint32be(bytes, offset);
    if (chunkLength < 0 || chunkLength > bytes.byteLength - offset - 12) return null;
    const type = ascii(bytes, offset + 4, 4);
    const dataOffset = offset + 8;

    if (!sawHeader) {
      if (type !== 'IHDR' || chunkLength !== 13) return null;
      width = uint32be(bytes, dataOffset);
      height = uint32be(bytes, dataOffset + 4);
      const bitDepth = bytes[dataOffset + 8];
      const colorType = bytes[dataOffset + 9];
      const compression = bytes[dataOffset + 10];
      const filter = bytes[dataOffset + 11];
      const interlace = bytes[dataOffset + 12];
      const validDepths: Record<number, number[]> = {
        0: [1, 2, 4, 8, 16],
        2: [8, 16],
        3: [1, 2, 4, 8],
        4: [8, 16],
        6: [8, 16],
      };
      if (
        width <= 0 || height <= 0
        || !validDepths[colorType]?.includes(bitDepth)
        || compression !== 0 || filter !== 0 || (interlace !== 0 && interlace !== 1)
      ) return null;
      sawHeader = true;
    } else if (type === 'IHDR') {
      return null;
    }

    if (type === 'IDAT') {
      if (chunkLength <= 0) return null;
      sawImageData = true;
    }

    offset += chunkLength + 12;
    if (type === 'IEND') {
      if (chunkLength !== 0 || !sawImageData) return null;
      sawEnd = true;
      break;
    }
  }

  if (!sawHeader || !sawImageData || !sawEnd || offset !== bytes.byteLength) return null;
  return { width, height };
}

function inspectWebp(bytes: Uint8Array): { width: number; height: number } | null {
  if (
    bytes.byteLength < 26
    || ascii(bytes, 0, 4) !== 'RIFF'
    || ascii(bytes, 8, 4) !== 'WEBP'
    || uint32le(bytes, 4) !== bytes.byteLength - 8
  ) return null;

  let offset = 12;
  let count = 0;
  let dimensions: { width: number; height: number } | null = null;
  let hasEncodedImage = false;

  while (offset < bytes.byteLength && count < 64) {
    count += 1;
    if (offset + 8 > bytes.byteLength) return null;
    const type = ascii(bytes, offset, 4);
    const size = uint32le(bytes, offset + 4);
    if (size < 0 || size > bytes.byteLength - offset - 8) return null;
    const data = offset + 8;
    const end = data + size;
    const paddedEnd = end + (size & 1);
    if (paddedEnd > bytes.byteLength) return null;

    if (type === 'VP8X') {
      if (size < 10) return null;
      dimensions = {
        width: 1 + bytes[data + 4] + (bytes[data + 5] << 8) + (bytes[data + 6] << 16),
        height: 1 + bytes[data + 7] + (bytes[data + 8] << 8) + (bytes[data + 9] << 16),
      };
    } else if (type === 'VP8L') {
      if (size < 5 || bytes[data] !== 0x2f) return null;
      const packed = uint32le(bytes, data + 1);
      dimensions = {
        width: (packed & 0x3fff) + 1,
        height: ((packed >>> 14) & 0x3fff) + 1,
      };
      hasEncodedImage = true;
    } else if (type === 'VP8 ') {
      if (
        size < 11
        || bytes[data + 3] !== 0x9d
        || bytes[data + 4] !== 0x01
        || bytes[data + 5] !== 0x2a
      ) return null;
      const view = new DataView(bytes.buffer, bytes.byteOffset + data + 6, 4);
      dimensions = {
        width: view.getUint16(0, true) & 0x3fff,
        height: view.getUint16(2, true) & 0x3fff,
      };
      hasEncodedImage = true;
    }

    offset = paddedEnd;
  }

  if (offset !== bytes.byteLength || count >= 64 || !hasEncodedImage || !dimensions
    || dimensions.width <= 0 || dimensions.height <= 0) return null;
  return dimensions;
}

function inspectGif(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.byteLength < 20) return null;
  const sig = ascii(bytes, 0, 6);
  if (sig !== 'GIF87a' && sig !== 'GIF89a') return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  if (width <= 0 || height <= 0) return null;

  const packed = bytes[10];
  let offset = 13;
  if (packed & 0x80) {
    offset += 3 * (1 << ((packed & 0x07) + 1));
  }
  if (offset >= bytes.byteLength) return null;

  let frames = 0;
  let blocks = 0;
  let sawTrailer = false;

  const skipSubBlocks = (): boolean => {
    while (offset < bytes.byteLength) {
      const size = bytes[offset++];
      if (size === 0) return true;
      offset += size;
      if (offset > bytes.byteLength) return false;
    }
    return false;
  };

  while (offset < bytes.byteLength && blocks < 8192) {
    blocks += 1;
    const introducer = bytes[offset++];
    if (introducer === 0x3b) {
      sawTrailer = true;
      break;
    }
    if (introducer === 0x21) {
      if (offset >= bytes.byteLength) return null;
      offset += 1;
      if (!skipSubBlocks()) return null;
      continue;
    }
    if (introducer === 0x2c) {
      if (offset + 9 >= bytes.byteLength) return null;
      const imgPacked = bytes[offset + 8];
      offset += 9;
      if (imgPacked & 0x80) {
        offset += 3 * (1 << ((imgPacked & 0x07) + 1));
      }
      if (offset >= bytes.byteLength) return null;
      const minCodeSize = bytes[offset++];
      if (minCodeSize < 2 || minCodeSize > 12) return null;
      if (!skipSubBlocks()) return null;
      frames += 1;
      continue;
    }
    return null;
  }

  if (!sawTrailer || frames < 1 || offset !== bytes.byteLength) return null;
  return { width, height };
}

function inspectWav(bytes: Uint8Array): { durationMs: number } | null {
  if (
    bytes.byteLength < 46
    || ascii(bytes, 0, 4) !== 'RIFF'
    || ascii(bytes, 8, 4) !== 'WAVE'
    || uint32le(bytes, 4) !== bytes.byteLength - 8
  ) return null;

  let offset = 12;
  let format: { channels: number; sampleRate: number; byteRate: number; blockAlign: number; bits: number; encoding: number } | null = null;
  let dataBytes = 0;
  let chunkCount = 0;

  while (offset + 8 <= bytes.byteLength && chunkCount < 128) {
    chunkCount += 1;
    const type = ascii(bytes, offset, 4);
    const size = uint32le(bytes, offset + 4);
    if (size < 0 || size > bytes.byteLength - offset - 8) return null;
    const data = offset + 8;
    const end = data + size;
    const paddedEnd = end + (size & 1);
    if (paddedEnd > bytes.byteLength) return null;

    if (type === 'fmt ') {
      if (size < 16) return null;
      const view = new DataView(bytes.buffer, bytes.byteOffset + data, size);
      format = {
        encoding: view.getUint16(0, true),
        channels: view.getUint16(2, true),
        sampleRate: view.getUint32(4, true),
        byteRate: view.getUint32(8, true),
        blockAlign: view.getUint16(12, true),
        bits: view.getUint16(14, true),
      };
    } else if (type === 'data') {
      dataBytes += size;
      if (!Number.isSafeInteger(dataBytes)) return null;
    }

    offset = paddedEnd;
  }

  if (offset !== bytes.byteLength || chunkCount >= 128 || !format || dataBytes <= 0) return null;
  const { encoding, channels, sampleRate, byteRate, blockAlign, bits } = format;
  if (
    (encoding !== 1 && encoding !== 3)
    || channels < 1 || channels > 8
    || sampleRate < 8_000 || sampleRate > 192_000
    || ![8, 16, 24, 32].includes(bits)
    || (encoding === 3 && bits !== 32)
  ) return null;

  const expectedAlign = channels * (bits / 8);
  if (
    blockAlign !== expectedAlign
    || byteRate !== sampleRate * blockAlign
    || dataBytes % blockAlign !== 0
  ) return null;

  return { durationMs: Math.max(1, Math.round((dataBytes / byteRate) * 1000)) };
}

function hasMp3Frame(bytes: Uint8Array, startOffset: number): boolean {
  const mpeg1Layer1 = [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448];
  const mpeg1Layer2 = [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384];
  const mpeg1Layer3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const mpeg2Layer1 = [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256];
  const mpeg2Layer23 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

  for (let offset = startOffset; offset < Math.min(bytes.byteLength - 3, startOffset + 64); offset += 1) {
    if (bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) continue;
    const version = (bytes[offset + 1] >>> 3) & 0x03;
    const layer = (bytes[offset + 1] >>> 1) & 0x03;
    const bitrateIndex = (bytes[offset + 2] >>> 4) & 0x0f;
    const sampleIndex = (bytes[offset + 2] >>> 2) & 0x03;
    const padding = (bytes[offset + 2] >>> 1) & 0x01;
    if (version === 1 || layer === 0 || bitrateIndex === 0 || bitrateIndex === 15 || sampleIndex === 3) continue;

    const bitrateTable = version === 3
      ? (layer === 3 ? mpeg1Layer1 : layer === 2 ? mpeg1Layer2 : mpeg1Layer3)
      : (layer === 3 ? mpeg2Layer1 : mpeg2Layer23);
    const bitrate = bitrateTable[bitrateIndex] * 1000;
    const baseRates = [44_100, 48_000, 32_000];
    const sampleRate = version === 3 ? baseRates[sampleIndex]
      : version === 2 ? baseRates[sampleIndex] / 2 : baseRates[sampleIndex] / 4;
    const frameLength = layer === 3
      ? Math.floor((12 * bitrate / sampleRate + padding) * 4)
      : Math.floor((version === 3 ? 144 : 72) * bitrate / sampleRate) + padding;
    if (frameLength >= 4 && offset + frameLength <= bytes.byteLength) return true;
  }
  return false;
}

function isMp3Payload(bytes: Uint8Array): boolean {
  if (ascii(bytes, 0, 3) !== 'ID3') return hasMp3Frame(bytes, 0);
  if (bytes.byteLength < 10 || bytes[3] < 2 || bytes[3] > 4) return false;
  if ((bytes[6] | bytes[7] | bytes[8] | bytes[9]) & 0x80) return false;
  const tagSize = (bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9];
  const hasFooter = bytes[3] === 4 && (bytes[5] & 0x10) !== 0;
  const frameOffset = 10 + tagSize + (hasFooter ? 10 : 0);
  return frameOffset < bytes.byteLength && hasMp3Frame(bytes, frameOffset);
}

function isOggAudioPayload(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 28 || ascii(bytes, 0, 4) !== 'OggS' || bytes[4] !== 0) return false;
  const segmentCount = bytes[26];
  if (segmentCount === 0 || 27 + segmentCount > bytes.byteLength) return false;
  let bodySize = 0;
  for (let i = 0; i < segmentCount; i += 1) bodySize += bytes[27 + i];
  const bodyOffset = 27 + segmentCount;
  if (bodySize <= 0 || bodyOffset + bodySize > bytes.byteLength) return false;

  const body = bytes.subarray(bodyOffset, bodyOffset + bodySize);
  const isOpus = ascii(body, 0, 8) === 'OpusHead' && body.byteLength >= 19;
  const isVorbis = body[0] === 0x01 && ascii(body, 1, 6) === 'vorbis' && body.byteLength >= 30;
  const isOggFlac = body[0] === 0x7f && ascii(body, 1, 4) === 'FLAC' && body.byteLength >= 9;
  return isOpus || isVorbis || isOggFlac;
}
 
/** Bounded ADTS frame walk; rejects truncated frames, reserved sample rates and mixed-rate streams. */
function inspectAacAdts(bytes: Uint8Array): { durationMs: number } | null {
  const sampleRates = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000, 12_000, 11_025, 8_000, 7_350];
  let offset = 0;
  let frameCount = 0;
  let totalSamples = 0;
  let streamSampleRate = 0;

  while (offset < bytes.byteLength) {
    if (frameCount >= 100_000 || offset + 7 > bytes.byteLength) return null;
    const b0 = bytes[offset];
    const b1 = bytes[offset + 1];
    const b2 = bytes[offset + 2];
    const b3 = bytes[offset + 3];
    const b4 = bytes[offset + 4];
    const b5 = bytes[offset + 5];
    const b6 = bytes[offset + 6];
    if (b0 !== 0xff || (b1 & 0xf6) !== 0xf0) return null;

    const sampleRateIndex = (b2 >>> 2) & 0x0f;
    const sampleRate = sampleRates[sampleRateIndex];
    const channelConfig = ((b2 & 0x01) << 2) | (b3 >>> 6);
    const headerBytes = (b1 & 0x01) !== 0 ? 7 : 9;
    const frameLength = ((b3 & 0x03) << 11) | (b4 << 3) | (b5 >>> 5);
    const samplesInFrame = 1024 * ((b6 & 0x03) + 1);

    if (!sampleRate || channelConfig > 7 || frameLength < headerBytes || offset + frameLength > bytes.byteLength) return null;
    if (streamSampleRate !== 0 && streamSampleRate !== sampleRate) return null;
    streamSampleRate = sampleRate;
    totalSamples += samplesInFrame;
    if (!Number.isSafeInteger(totalSamples)) return null;

    offset += frameLength;
    frameCount += 1;
  }

  if (frameCount === 0 || offset !== bytes.byteLength || streamSampleRate === 0) return null;
  return { durationMs: Math.max(1, Math.round((totalSamples / streamSampleRate) * 1000)) };
}


/** Strict, bounded Standard MIDI File (SMF) structure inspection; no playback or script execution. */
function inspectMidiSmf(bytes: Uint8Array): { durationMs: number } | null {
  const MAX_TRACKS = 256;
  const MAX_EVENTS = 200_000;
  const MAX_TEMPO_EVENTS = 8_192;
  if (bytes.byteLength < 22 || ascii(bytes, 0, 4) !== 'MThd') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLength = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const trackCount = view.getUint16(10, false);
  const division = view.getUint16(12, false);
  if (headerLength < 6 || headerLength > 1024 || 8 + headerLength > bytes.byteLength
    || format > 1 || trackCount < 1 || trackCount > MAX_TRACKS
    || (format === 0 && trackCount !== 1)
    || division === 0 || (division & 0x8000) !== 0) return null;

  const ticksPerQuarter = division;
  const tempos: Array<{ tick: number; microsPerQuarter: number }> = [{ tick: 0, microsPerQuarter: 500_000 }];
  let offset = 8 + headerLength;
  let totalEvents = 0;
  let maxTick = 0;

  const readVlq = (end: number): number | null => {
    let value = 0;
    for (let count = 0; count < 4; count += 1) {
      if (offset >= end) return null;
      const byte = bytes[offset++];
      value = (value << 7) | (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
    return null;
  };

  for (let track = 0; track < trackCount; track += 1) {
    if (offset + 8 > bytes.byteLength || ascii(bytes, offset, 4) !== 'MTrk') return null;
    const chunkLength = view.getUint32(offset + 4, false);
    const start = offset + 8;
    const end = start + chunkLength;
    if (chunkLength < 1 || !Number.isSafeInteger(end) || end > bytes.byteLength) return null;
    offset = end;
    let cursor = start;
    let tick = 0;
    let runningStatus = 0;
    let sawEndOfTrack = false;

    while (cursor < end) {
      offset = cursor;
      const delta = readVlq(end);
      if (delta === null) return null;
      cursor = offset;
      tick += delta;
      if (!Number.isSafeInteger(tick) || tick > 0x7fffffff) return null;
      if (cursor >= end) return null;

      let status = bytes[cursor];
      if (status >= 0x80) {
        cursor += 1;
        if (status >= 0x80 && status <= 0xef) runningStatus = status;
      } else {
        if (runningStatus === 0) return null;
        status = runningStatus;
      }

      if (status === 0xff) {
        if (cursor >= end) return null;
        const metaType = bytes[cursor++];
        offset = cursor;
        const length = readVlq(end);
        if (length === null) return null;
        cursor = offset;
        if (cursor + length > end) return null;
        if (metaType === 0x51) {
          if (length !== 3 || tempos.length >= MAX_TEMPO_EVENTS) return null;
          const microsPerQuarter = (bytes[cursor] << 16) | (bytes[cursor + 1] << 8) | bytes[cursor + 2];
          if (microsPerQuarter <= 0) return null;
          tempos.push({ tick, microsPerQuarter });
        }
        if (metaType === 0x2f) {
          if (length !== 0 || cursor + length !== end) return null;
          sawEndOfTrack = true;
          cursor = end;
        } else {
          cursor += length;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        offset = cursor;
        const length = readVlq(end);
        if (length === null) return null;
        cursor = offset + length;
        if (cursor > end) return null;
      } else if (status >= 0x80 && status <= 0xef) {
        const messageType = status & 0xf0;
        const dataLength = messageType === 0xc0 || messageType === 0xd0 ? 1 : 2;
        if (cursor + dataLength > end) return null;
        for (let i = 0; i < dataLength; i += 1) if (bytes[cursor + i] >= 0x80) return null;
        cursor += dataLength;
      } else {
        return null;
      }
      totalEvents += 1;
      if (totalEvents > MAX_EVENTS) return null;
    }
    if (!sawEndOfTrack) return null;
    offset = end;
    maxTick = Math.max(maxTick, tick);
  }
  if (offset !== bytes.byteLength) return null;

  tempos.sort((a, b) => a.tick - b.tick);
  let elapsedMicros = 0;
  let lastTick = 0;
  let currentTempo = 500_000;
  for (const tempo of tempos) {
    if (tempo.tick > maxTick) break;
    if (tempo.tick > lastTick) {
      elapsedMicros += ((tempo.tick - lastTick) / ticksPerQuarter) * currentTempo;
      lastTick = tempo.tick;
    }
    currentTempo = tempo.microsPerQuarter;
  }
  elapsedMicros += ((maxTick - lastTick) / ticksPerQuarter) * currentTempo;
  const durationMs = Math.round(elapsedMicros / 1000);
  if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > 7 * 24 * 60 * 60 * 1000) return null;
  return { durationMs };
}

/**
 * Validates project-library files without invoking the Generator's 350 KB
 * Base64/data-URI attachment parser. This checks bounded container/header
 * structure, not full media decoding; browser preview errors remain visible.
 */
export function inspectProjectAssetFile(fileName: string, bytes: Uint8Array): ProjectAssetImportInfo {
  const safeName = sanitizeAssetFileName(fileName);
  if (!safeName || safeName.startsWith('.') || !safeName.includes('.')) {
    throw new Error('ASSET_NAME_INVALID');
  }

  const detected = detectFormatAndRole(safeName);
  if (!detected || !SUPPORTED_FORMATS.has(detected.format)) {
    throw new Error('ASSET_FORMAT_UNSUPPORTED');
  }

  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_PROJECT_LIBRARY_IMPORT_FILE_BYTES) {
    throw new Error('ASSET_FILE_LIMIT');
  }

  if (!isGameAssetBytesMatchingFormat(detected.format, bytes)) {
    throw new Error('ASSET_SIGNATURE_MISMATCH');
  }

  const normalizedBytes = detected.format === 'svg' ? sanitizeSvgBytes(bytes) : undefined;
  const mimeType = getAssetMimeType(detected.format);
  if (!mimeType) throw new Error('ASSET_FORMAT_UNSUPPORTED');
  const kind: QEngineAssetKind = (detected.format === 'png' || detected.format === 'jpeg' || detected.format === 'webp' || detected.format === 'gif' || detected.format === 'svg')
    ? 'image'
    : detected.format === 'midi' ? 'midi' : 'audio';

  if (detected.format === 'png' || detected.format === 'jpeg' || detected.format === 'webp' || detected.format === 'gif') {
    const dimensions = detected.format === 'png'
      ? inspectPng(bytes)
      : detected.format === 'jpeg'
      ? inspectJpeg(bytes)
      : detected.format === 'webp'
      ? inspectWebp(bytes)
      : inspectGif(bytes);
    if (!dimensions) throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');
    if (
      dimensions.width > MAX_IMAGE_DIMENSION
      || dimensions.height > MAX_IMAGE_DIMENSION
      || dimensions.width * dimensions.height > MAX_IMAGE_PIXELS
    ) throw new Error('ASSET_IMAGE_DIMENSIONS_INVALID');

    return {
      name: safeName,
      format: detected.format as QEngineAssetFormat,
      mimeType,
      kind,
      width: dimensions.width,
      height: dimensions.height,
    };
  }

  if (detected.format === 'svg') {
    return {
      name: safeName,
      format: 'svg',
      mimeType,
      kind: 'image',
      normalizedBytes,
    };
  }

  if (detected.format === 'mp3' && !isMp3Payload(bytes)) {
    throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');
  }
  if (detected.format === 'ogg' && !isOggAudioPayload(bytes)) {
    throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');
  }
  const aac = detected.format === 'aac' ? inspectAacAdts(bytes) : null;
  if (detected.format === 'aac' && !aac) throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');
  const wav = detected.format === 'wav' ? inspectWav(bytes) : null;
  if (detected.format === 'wav' && !wav) throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');
  const midi = detected.format === 'midi' ? inspectMidiSmf(bytes) : null;
  if (detected.format === 'midi' && !midi) throw new Error('ASSET_MEDIA_STRUCTURE_INVALID');

  return {
    name: safeName,
    format: detected.format as QEngineAssetFormat,
    mimeType,
    kind,
    ...(wav ? { durationMs: wav.durationMs } : aac ? { durationMs: aac.durationMs } : midi ? { durationMs: midi.durationMs } : {}),
  };
}

import {
  MAX_ATTACHED_ASSETS,
  MAX_SINGLE_ASSET_BYTES,
  dataUrlToBytes,
  parseBundledGameAssetBytes,
  stripBundledAssetsFromHtml,
} from '../src/lib/gameAssets.ts';
export { stripBundledAssetsFromHtml };
import type { BundledGameAsset } from '../src/types/game.ts';

const SAFE_DATA_URL_RE = /^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/;
const MAX_TOTAL_ASSET_BYTES = 1_600_000;

export function sanitizeIncomingAssets(raw: unknown): BundledGameAsset[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const accepted: BundledGameAsset[] = [];
  let totalBytes = 0;

  for (let i = 0; i < raw.length && accepted.length < MAX_ATTACHED_ASSETS; i += 1) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const dataUrl = typeof item.dataUrl === 'string' ? item.dataUrl.trim() : '';
    if (!name || !SAFE_DATA_URL_RE.test(dataUrl)) continue;

    const bytes = dataUrlToBytes(dataUrl);
    if (!bytes || bytes.byteLength === 0 || bytes.byteLength > MAX_SINGLE_ASSET_BYTES) continue;
    if (totalBytes + bytes.byteLength > MAX_TOTAL_ASSET_BYTES) continue;

    try {
      const parsed = parseBundledGameAssetBytes(name, bytes, accepted.length);
      if (
        (parsed.format === 'png' || parsed.format === 'webp' || parsed.format === 'gif' || parsed.format === 'svg') &&
        item.role === 'spritesheet'
      ) {
        parsed.role = 'spritesheet';
        parsed.cols =
          typeof item.cols === 'number' && Number.isInteger(item.cols) && item.cols >= 1 && item.cols <= 32
            ? item.cols
            : parsed.cols ?? 4;
        parsed.rows =
          typeof item.rows === 'number' && Number.isInteger(item.rows) && item.rows >= 1 && item.rows <= 32
            ? item.rows
            : parsed.rows ?? 1;
        parsed.summary = `Spritesheet ${parsed.format.toUpperCase()} ${parsed.width || '?'}×${parsed.height || '?'}px (${parsed.cols}×${parsed.rows})`;
      }
      totalBytes += bytes.byteLength;
      accepted.push(parsed);
    } catch {
      // Skip malformed or unsupported files cleanly
    }
  }

  return accepted;
}

export interface GeminiMultimodalInlinePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

export function buildGeminiAssetPromptContext(assets: BundledGameAsset[]): {
  promptSection: string;
  inlineParts: GeminiMultimodalInlinePart[];
  manifestLabels: string[];
} {
  if (!assets.length) {
    return { promptSection: '', inlineParts: [], manifestLabels: [] };
  }

  const inlineParts: GeminiMultimodalInlinePart[] = [];
  let attachedVisualCount = 0;
  let attachedAudioCount = 0;

  const lines: string[] = [
    'USER-SUPPLIED GAME ASSETS (MANDATORY TO INTEGRATE INTO htmlGame & Godot 4):',
    'At runtime in htmlGame, window.QEngineAssets is preloaded with every asset below:',
    '- window.QEngineAssets.drawSprite(ctx, id, frameIndex, x, y, w, h) renders sprites, sliced spritesheets, and atlas frames.',
    '- window.QEngineAssets.getImage(id) returns an HTMLImageElement for custom Canvas/WebGL textures.',
    '- window.QEngineAssets.playAudio(id, loop) plays attached OGG/WEBM/MP3/AAC/WAV files.',
    '- window.QEngineAssets.playMidi(id) plays attached MIDI melodies using Web Audio API.',
    'Always provide crisp procedural fallback drawing if an image has not finished decoding yet.',
    '',
  ];

  const manifestLabels: string[] = [];

  for (const asset of assets) {
    manifestLabels.push(`${asset.name} [${asset.role}]`);
    const detailParts = [
      `id="${asset.id}"`,
      `name="${asset.name}"`,
      `role=${asset.role}`,
      `format=${asset.format}`,
      `godotPath="res://${asset.godotPath}"`,
      `summary="${asset.summary}"`,
    ];
    if (asset.width && asset.height) {
      detailParts.push(`size=${asset.width}x${asset.height}`);
    }
    if (asset.role === 'spritesheet') {
      detailParts.push(`grid=${asset.cols || 4}x${asset.rows || 1}`);
    }
    if (asset.atlasFrames?.length) {
      detailParts.push(
        `atlasFrames=[${asset.atlasFrames.slice(0, 6).map((f) => `${f.name}(${f.x},${f.y},${f.w},${f.h})`).join(', ')}]`
      );
    }
    if (asset.modelInfo) {
      detailParts.push(
        `3dNodes=[${asset.modelInfo.nodeNames.slice(0, 5).join(', ')}] materials=[${asset.modelInfo.materialNames.slice(0, 5).join(', ')}] anims=${asset.modelInfo.animationCount}`
      );
    }
    if (asset.animationInfo?.animated) {
      detailParts.push(`gifFrames=${asset.animationInfo.frameCount} durationMs=${asset.animationInfo.durationMs}`);
    }
    if (asset.videoInfo?.hasVideoTrack) {
      detailParts.push(`video=${asset.videoInfo.container}${asset.videoInfo.videoCodec ? `:${asset.videoInfo.videoCodec}` : ''}`);
    }
    if (asset.midiInfo) {
      detailParts.push(`midiBpm=${asset.midiInfo.bpm} notes=${asset.midiInfo.noteCount}`);
    }
    lines.push(`- ${detailParts.join(' | ')}`);

    const commaIdx = asset.dataUrl.indexOf(',');
    const base64Data = commaIdx !== -1 ? asset.dataUrl.slice(commaIdx + 1) : '';
    if (!base64Data) continue;

    if (
      (asset.format === 'png' || asset.format === 'webp') &&
      asset.byteLength <= 220_000 &&
      attachedVisualCount < 3
    ) {
      inlineParts.push({
        inlineData: {
          mimeType: asset.mimeType,
          data: base64Data,
        },
      });
      attachedVisualCount += 1;
    } else if (
      (asset.format === 'wav' || asset.format === 'mp3' || asset.format === 'ogg' || asset.format === 'aac') &&
      asset.byteLength <= 180_000 &&
      attachedAudioCount < 1
    ) {
      inlineParts.push({
        inlineData: {
          mimeType: asset.mimeType,
          data: base64Data,
        },
      });
      attachedAudioCount += 1;
    }
  }

  return {
    promptSection: lines.join('\n'),
    inlineParts,
    manifestLabels,
  };
}

export function injectBundledAssetsIntoHtml(html: string, assets: BundledGameAsset[]): string {
  if (!assets.length) return html;
  const cleanedHtml = stripBundledAssetsFromHtml(html);

  const compactPayload = assets.map((asset) => ({
    id: asset.id,
    name: asset.name,
    role: asset.role,
    format: asset.format,
    width: asset.width,
    height: asset.height,
    cols: asset.cols,
    rows: asset.rows,
    atlasFrames: asset.atlasFrames?.slice(0, 64),
    modelInfo: asset.modelInfo,
    midiEvents: asset.midiInfo?.events?.slice(0, 256),
    dataUrl: asset.role === 'model-3d' && asset.byteLength > 200_000 ? '' : asset.dataUrl,
  }));

  const safeJson = JSON.stringify(compactPayload).replace(/</g, '\\u003c');
  const block = `<!-- QENGINE_BUNDLED_ASSETS_START -->
<script>
(function () {
  var rawList = ${safeJson};
  var map = Object.create(null);
  var imgs = Object.create(null);
  var audios = Object.create(null);
  var audioCtx = null;

  for (var i = 0; i < rawList.length; i++) {
    var entry = rawList[i];
    map[entry.id] = entry;
    map[entry.name] = entry;
    if ((entry.format === 'png' || entry.format === 'webp' || entry.format === 'gif' || entry.format === 'svg') && entry.dataUrl) {
      try {
        var img = new Image();
        img.setAttribute('src', entry.dataUrl);
        imgs[entry.id] = img;
        imgs[entry.name] = img;
      } catch (_) {}
    }
  }

  window.__QENGINE_ASSETS__ = map;
  window.QEngineAssets = {
    list: function () { return rawList; },
    get: function (id) { return map[id] || null; },
    getImage: function (id) {
      var img = imgs[id];
      return img && img.complete && img.naturalWidth > 0 ? img : null;
    },
    drawSprite: function (ctx, id, frameIdx, x, y, w, h) {
      var entry = map[id];
      var img = imgs[id];
      if (!ctx || !entry || !img || !img.complete || img.naturalWidth === 0) return false;
      var cols = entry.cols || 1;
      var rows = entry.rows || 1;
      var total = cols * rows;
      if (total > 1) {
        var idx = Math.abs(Math.floor(frameIdx || 0)) % total;
        var sw = img.naturalWidth / cols;
        var sh = img.naturalHeight / rows;
        var sx = (idx % cols) * sw;
        var sy = Math.floor(idx / cols) * sh;
        ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
        return true;
      }
      ctx.drawImage(img, x, y, w, h);
      return true;
    },
    playAudio: function (id, loop) {
      var entry = map[id];
      if (!entry || !entry.dataUrl) return false;
      if (entry.format === 'midi') return this.playMidi(id);
      try {
        var a = audios[id] || new Audio(entry.dataUrl);
        audios[id] = a;
        a.loop = Boolean(loop);
        a.currentTime = 0;
        var p = a.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
        return true;
      } catch (_) { return false; }
    },
    playMidi: function (id) {
      var entry = map[id];
      if (!entry || !entry.midiEvents || !entry.midiEvents.length) return false;
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        audioCtx = audioCtx || new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
        var base = audioCtx.currentTime + 0.03;
        var evs = entry.midiEvents;
        for (var j = 0; j < evs.length && j < 128; j++) {
          var ev = evs[j];
          var osc = audioCtx.createOscillator();
          var gain = audioCtx.createGain();
          osc.type = ev[1] < 52 ? 'triangle' : 'square';
          osc.frequency.setValueAtTime(440 * Math.pow(2, (ev[1] - 69) / 12), base + ev[0]);
          var t0 = base + ev[0];
          var t1 = t0 + Math.max(0.05, ev[2]);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(Math.min(0.16, ev[3] * 0.14), t0 + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, t1);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(t0);
          osc.stop(t1 + 0.02);
        }
        return true;
      } catch (_) { return false; }
    }
  };
})();
</script>
<!-- QENGINE_BUNDLED_ASSETS_END -->`;

  if (/<\/head>/i.test(cleanedHtml)) {
    return cleanedHtml.replace(/<\/head>/i, `${block}\n</head>`);
  }
  if (/<body[^>]*>/i.test(cleanedHtml)) {
    return cleanedHtml.replace(/<body[^>]*>/i, (m) => `${m}\n${block}`);
  }
  return `${block}\n${cleanedHtml}`;
}

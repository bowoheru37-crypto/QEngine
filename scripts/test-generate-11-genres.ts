import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ThinkingLevel } from '@google/genai';
import {
  BROWSER_GAME_GENERATION_SCHEMA,
  getAiClient,
} from '../server/geminiClient.ts';
import { validateGeneratedGamePayload } from '../server/aiSchemaValidator.ts';
import { sanitizeHtmlGame } from '../server/gameArtifact.ts';
import { buildMultiAgentExecutionReport } from '../server/multiAgentContract.ts';
import {
  buildGeminiQualityPresetDirective,
  parseQualityPreset,
} from '../server/engineArchitectureApi.ts';
import { QUALITY_PRESETS } from '../src/lib/engineArchitecture.ts';
import { runStaticDiagnostics } from '../src/lib/workspaceAdapter.ts';
import { extractGameWebBundleFiles } from '../src/lib/exportTargets.ts';
import type { GeneratedGame } from '../src/types/game.ts';

interface TestCase {
  slug: string;
  label: string;
  dimension: '2D' | '3D';
  visualStyle: string;
  targetPlatform: string;
  spatialAudioMode: string;
  prompt: string;
}

const TEST_CASES: TestCase[] = [
  {
    slug: '01-fighting-mugen',
    label: 'Fighting (MUGEN-style)',
    dimension: '2D',
    visualStyle: 'Anime / Bold Arcade Fighter with crisp silhouettes and neon energy arcs',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: 'Front Stage Wide',
    prompt:
      'Buat game 2D fighting arcade ala engine fighter klasik yang bisa memilih karakter dari 4 petarung orisinal (Kaito Flame, Sera Frost, Bima Thunder, Nyx Shadow) dengan statistik kecepatan/power berbeda, 2 stage berbeda, sistem ronde Best of 3, HP bar, Guard/Stamina meter, Super Energy gauge, combo counter, light/heavy attack, block, dash, jump, proyektil spesial, hit-stop, screen shake, AI musuh dengan difficulty, dan audio 3D Web Audio (suara impact, energy whoosh, announcer teks ronde). Kontrol keyboard (WASD/Arrows + J/K/L/U) dan tombol sentuh mobile responsif di bawah 360px.',
  },
  {
    slug: '02-rpg-2d-rpgmaker',
    label: 'RPG 2D (RPG Maker-style)',
    dimension: '2D',
    visualStyle: 'Pixel Art Top-Down Fantasy with warm torch lighting and layered tiles',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game RPG 2D top-down berbasis tilemap ala RPG maker klasik dengan peta desa, padang rumput, hutan, NPC yang bisa diajak bicara menggunakan kotak dialog bertipe, quest sederhana (kumpulkan 3 Kristal Cahaya & kalahkan Guardian Slime), sistem party/hero stats (HP, MP, Level, XP, Gold, Potion), inventory sederhana, shop NPC, dan layar turn-based battle (Attack, Skill Fire, Heal, Run) dengan animasi hit, floating damage numbers, random encounter, save/load aman try/catch, serta ambient 3D surround sound Web Audio (musik latar chiptune lembut + efek suara hutan/pertarungan). Kontrol keyboard WASD/Arrows + Enter/Space dan D-pad sentuh mobile responsif.',
  },
  {
    slug: '03-rpg-3d',
    label: 'RPG 3D',
    dimension: '3D',
    visualStyle: 'Stylized Low Poly Fantasy 3D with exponential horizon fog and glowing runes',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game RPG 3D real-time menggunakan WebGL1/WebGL2 (GLSL ES 1.00 dengan webglcontextlost recovery dan fallback Canvas 2D) atau proyeksi perspektif 3D sejati dengan depth sorting, lighting, dan horizon fog. Pemain menjelajahi pulau kristal 3D dengan kamera third-person orbit, mengalahkan monster golem & drone rune dengan serangan pedang melee & skill bola energi, mengambil orb XP/Gold, sistem level-up (HP, Attack, Mana), 3 quest berurutan hingga boss Altar Guardian, minimap radar, serta sintesis suara latar 3D surround HRTF + reverb ConvolverNode (angin lembah, chime kristal, SFX pedang/magic). Kontrol WASD + Mouse/Space/E dan joystick virtual + tombol skill mobile responsif.',
  },
  {
    slug: '04-battle-action',
    label: 'Battle Action',
    dimension: '3D',
    visualStyle: 'Cyberpunk Arena Action 3D with high-contrast emissive rim lights',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game Battle Action 3D arena cepat (real-time WebGL dengan fallback Canvas 2D) di mana pemain menghadapi gelombang musuh robot petarung dan mini-boss berfase. Fitur utama: combo 3-hit melee, dodge dash dengan i-frames, shockwave ultimate, stamina bar, lock-on indicator, hit-stop, partikel percikan ter-pool, skor & multiplier combo, arena bertiang 3D yang bisa dipakai menghindar, dan audio latar 3D surround HRTF + ConvolverNode reverb dengan SFX tebasan dan ledakan. Dukungan kontrol keyboard/mouse dan touch pad + tombol serang/dash/ult mobile >=44px.',
  },
  {
    slug: '05-fps-tactical',
    label: 'FPS Tactical (PUBG/CS/FreeFire-style)',
    dimension: '3D',
    visualStyle: 'Tactical Low-Poly Desert/Industrial Compound 3D',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game FPS tactical 3D first-person orisinal terinspirasi arena tembak taktis & survival battleground menggunakan WebGL/raycasting/3D perspective real-time (tanpa dependency eksternal, fallback Canvas 2D). Fitur: peta compound dengan dinding/cover/kotak suplai, zona aman (shrinking safe ring) + musuh bot AI yang patroli & menembak balik, 3 pilihan senjata (Pistol, SMG, Rifle) dengan reload/ammo/recoil/spread, crosshair dinamis, hit marker, HP/Armor bar, medkit pickup, kill feed & eliminations counter, radar minimap 3D directional, dan audio 3D HRTF surround (arah tembakan musuh, langkah kaki, angin zona) + ConvolverNode. Kontrol desktop WASD + drag/pointer-lock look + klik/Space tembak + R reload + 1/2/3 ganti senjata, dan kontrol sentuh mobile dual-pad responsif.',
  },
  {
    slug: '06-moba-arena',
    label: 'MOBA Arena (ML/HoK-style)',
    dimension: '2D',
    visualStyle: 'Vibrant Isometric-Feel Top-Down Fantasy Lane Arena',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game MOBA 3v3 orisinal top-down cepat di browser (Canvas 2D berlapis dengan nuansa 2.5D isometric, pencahayaan & bayangan). Fitur: 1 peta 3-jalur mini (Top/Mid/Bot) atau 2-jalur dengan jungle camp, minion waves yang otomatis bergerak & bertarung, tower pertahanan dengan range indicator & target priority, Core Crystal (Nexus) kedua tim, pilih 1 dari 3 hero orisinal (Knight Vanguard, Arcane Mage, Swift Archer), 2 hero AI sekutu & 3 hero AI musuh, 3 skill aktif + cooldown + basic attack, sistem Gold/Level/Recall Heal/Respawn timer, shop item upgrade sederhana, minimap real-time, skor K/D/A, kondisi menang/kalah saat Core hancur, serta Web Audio 3D surround ambient arena. Kontrol WASD/drag joystick + klik/tombol skill 1/2/3 & attack responsif di mobile.',
  },
  {
    slug: '07-circuit-racing',
    label: 'Circuit Racing',
    dimension: '3D',
    visualStyle: 'High-Speed Daylight & Sunset Asphalt Circuit 3D',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game balapan sirkuit 3D real-time (WebGL atau pseudo-3D/perspektif 3D sejati dengan kurva lintasan, elevasi, kerb merah-putih, guardrail, papan jarak, dan langit gradasi horizon fog). Fitur: sirkuit tertutup 3 lap dengan checkpoint & lap timer/best lap, 5 mobil AI kompetitor dengan racing line, fisika gas/rem/belok/drift dengan boost nitro meter, slipstream indicator, efek kecepatan & spark saat menyenggol kerb, posisi balapan (1/6 hingga 6/6), speedometer digital, minimap lintasan sirkuit, dan sintesis audio 3D surround Web Audio (deru mesin dinamis berbasis RPM, decit ban drift, Doppler mobil AI lewat, ambient stadion + reverb). Kontrol keyboard WASD/Arrows + Shift Nitro dan tombol gas/rem/belok/nitro sentuh mobile responsif.',
  },
  {
    slug: '08-open-world-city',
    label: 'Open World City (GTA-style)',
    dimension: '3D',
    visualStyle: 'Sunny Coastal Low-Poly Metropolis 3D with Day/Dusk Lighting',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: '360° Orbit HRTF',
    prompt:
      'Buat game open world kota sandbox 3D orisinal di browser (WebGL1/WebGL2 atau proyeksi 3D perspektif sejati dengan gedung, jalan raya, lampu lalu lintas, taman pantai, dan langit dinamis + fallback Canvas 2D). Fitur: karakter bisa berjalan bebas dan MASUK/KELUAR kendaraan mobil sport yang terparkir di jalan, lalu lintas mobil NPC sederhana, pejalan kaki/target misi, 3 jenis misi opsional (Antar Paket Berwaktu, Kumpulkan Star Token, Hindari Patroli Drone/Bintang Kejaran), sistem Cash, HP, Star/Wanted level (0-3 bintang), minimap GPS kota dengan marker misi, serta audio 3D surround HRTF + ConvolverNode (suara kota ambient, mesin mobil, sirene patroli berarah 3D, pickup SFX). Kontrol keyboard WASD + E masuk/keluar mobil + Space rem/aksi dan kontrol sentuh mobile adaptif jalan kaki/berkendara.',
  },
  {
    slug: '09-idle-tycoon',
    label: 'Idle Tycoon',
    dimension: '2D',
    visualStyle: 'Clean Modern Flat-Vector Isometric Coffee & Tech Empire UI',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: 'Overhead Dome Ambient',
    prompt:
      'Buat game Idle Tycoon 2D interaktif dengan visual kantor/kawasan bisnis hidup (Canvas 2D animasi karakter pekerja, mesin produksi, truk pengiriman, dan koin melayang + SVG ikon tajam). Fitur: tombol klik aktif menghasilkan pendapatan instan + multiplier combo tap, 6 unit bisnis bertingkat (Kios Kopi, Studio Aplikasi, Pabrik Gadget, Cloud Center, Energi Surya, Stasiun Logistik) dengan biaya naik eksponensial, tombol beli x1/x10/Max, manajer otomatis (automation), riset upgrade global, sistem Prestige/Reset berhadiah Crystal multiplier permanen, perhitungan offline earnings aman (try/catch localStorage), event bonus drone emas acak, grafik mini pertumbuhan pendapatan, dan audio 3D Web Audio lembut (chime koin, ambient cafe/kota hangat). Antarmuka responsif bersih hingga layar <360px tanpa overflow.',
  },
  {
    slug: '10-strategy-rts',
    label: 'Strategy (Real-Time / Tactical)',
    dimension: '2D',
    visualStyle: 'Crisp Tactical Military/Sci-Fi Top-Down Command Map',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: 'Overhead Dome Ambient',
    prompt:
      'Buat game Strategi Real-Time (RTS mini) 2D di browser dengan peta taktis grid ber-terrain (rumput, bukit, jembatan, titik sumber daya kristal). Fitur: markas utama (Command Base) pemain & AI musuh, ekonomi sumber daya energi/mineral otomatis dari Harvester & Capture Point, bangun struktur (Barracks, Turret, Refinery), latih 3 tipe unit (Scout Cepat, Tank Berat, Artillery Jarak Jauh) dengan keunggulan rock-paper-scissors, seleksi unit dengan klik/drag box atau tombol grup cepat mobile, perintah move/attack-move, fog-of-war ringan atau line-of-sight, AI musuh yang membangun & melancarkan wave terkoordinasi, minimap taktis interaktif, dan audio 3D ambient medan perang + radio click SFX. Kontrol mouse/keyboard dan sentuh mobile yang jelas & responsif.',
  },
  {
    slug: '11-business-simulation',
    label: 'Business Simulation',
    dimension: '2D',
    visualStyle: 'Warm Executive Dashboard + Live Animated Storefront Canvas',
    targetPlatform: 'Browser (desktop + mobile web)',
    spatialAudioMode: 'Front Stage Wide',
    prompt:
      'Buat game Simulasi Bisnis komprehensif di browser (Canvas 2D visualisasi toko/perusahaan hidup dengan pelanggan masuk-keluar & antrean + panel dashboard SVG/CSS responsif). Fitur: kelola perusahaan ritel & kopi teknologi per hari/kuartal, atur harga jual produk (mempengaruhi margin vs permintaan pelanggan), stok bahan baku & supplier order, rekrut/latihan karyawan (Barista, Kasir, Pemasar, R&D), kampanye marketing berdurasi, riset produk baru, biaya sewa/gaji harian, laporan laba-rugi ringkas & grafik tren kas/reputasi/pangsa pasar (inline SVG chart), event pasar dinamis (lonjakan liburan, resesi, viral tren, kompetitor diskon), sistem target kebangkrutan vs sukses IPO/Ekspansi Cabang, kontrol kecepatan waktu (Pause/1x/2x/4x), dan Web Audio lembut (kasir, notif event, ambient lounge). Responsif di semua ukuran layar termasuk <360px.',
  },
];

function buildDimensionRules(dimension: '2D' | '3D'): string {
  return `BROWSER-FIRST RENDERING & WEB AUDIOVISUAL RULES:
- DETECTED DIMENSION: ${dimension}.
- Deliver only a complete playable HTML5 browser game; do not generate Godot scenes, scripts, shaders, project files, or engine module references.
- For 2D, support layered Canvas 2D and/or raw WebGL 2D GLSL shaders (zero-dependency fullscreen quad or batch) with parallax depth, lighting gradients, crisp silhouettes, inline SVG emblems/icons, pooled particles, and readable HUD.
- For 3D, use genuine zero-dependency WebGL1/WebGL2 (GLSL ES 1.00 vertex/fragment shaders, perspective projection, depth buffer, lighting, Fresnel rim, exponential fog, and webglcontextlost recovery) OR mathematically correct perspective 3D Canvas projection with depth sorting, near-plane clipping, backface culling, and automatic Canvas 2D fallback; never fake 3D with flat UI boxes.
- 3D SURROUND AUDIO & AMBIENT SYNTHESIS: Synthesize immersive ambient beds & SFX directly in browser using Web Audio API (PannerNode with panningModel='HRTF', AudioListener tracking camera/pointer, orbiting ambient harmonic drone + filtered pink-noise wind layers, procedural ConvolverNode reverb IR, DynamicsCompressorNode, and optional MediaStreamAudioDestinationNode for muxing audio into WebM captures) with safe try/catch unlock and >= 44px Mute toggle.
- WEB IMAGE (SVG/WebP/PNG) & VIDEO (WebM/MP4/WebVTT) READINESS: Generate crisp inline SVG graphics and procedural Canvas/offscreen textures exportable via WebP (canvas.toBlob('image/webp', 0.88) with PNG fallback). Keep animation driven by requestAnimationFrame + clamped dt so canvas.captureStream(30) + MediaRecorder (video/webm;codecs=vp9,opus -> vp8,opus -> webm -> mp4) muxes video and 3D surround audio cleanly without flicker or tainting.
- Craft cohesive CSS art direction (:root custom properties, clamp() fluid typography, safe-area-inset padding, crisp single-elevation HUD panels, @media (prefers-reduced-motion: reduce)).
- Support keyboard/mouse and mobile touch, pointer cancellation, accessible menus with focus-visible rings, resize/orientation changes, and graceful WebGL/Audio fallback.`;
}

function buildSystemInstruction(dimension: '2D' | '3D'): string {
  return `You are QEngine Principal Browser Game & Web Media Architect (HTML/CSS/JS, Web Audio, Web Image/SVG, Web Video & WebGL 2D/3D). Build a cohesive, production-minded browser game with zero external dependencies. Do not create Godot project artifacts in browser-only mode.

${buildDimensionRules(dimension)}

STRICT RULES FOR htmlGame (RESPONSIVE BROWSER TARGETS — desktop and mobile, from 280 CSS px upward):
- Output a complete standalone <!doctype html><html>...</html> document with clean semantic HTML5, structured inline <style> (using :root tokens, clamp(), @media (prefers-reduced-motion: reduce), env(safe-area-inset-*)), crisp inline <svg> emblems/UI icons (no <script> inside SVG), and modular inline <script>.
- ZERO external URLs (only standard SVG xmlns="http://www.w3.org/2000/svg" is allowed), zero CDN imports, zero @import, zero fetch/XHR/WebSocket, zero window.alert/confirm/prompt.
- SANDBOX STORAGE SAFETY: The game runs inside a sandboxed iframe. NEVER access localStorage or sessionStorage directly without try/catch (store bestScore in an in-memory JS variable or wrap storage reads/writes in try/catch).
- RELIABLE START & CONTROLS: The Start button (and Play Again / Pause / Mute) must sit inside a crisp overlay (z-index >= 30, pointer-events: auto), bind a clean click handler wrapping initAudio() in try/catch, immediately hide the overlay, and enter PLAYING state. Ensure initial spawns, checkpoints, and hazards have safe clearance with ZERO instant-death or instant-win bugs.
- Clean GameState machine: TITLE_MENU -> PLAYING -> PAUSED -> GAME_OVER, plus lightweight read-only metadata hook window.QEngineAV = { version: '1.1', renderer: 'canvas2d|webgl2d|webgl3d', muted: false, getStats: () => ({ score, state, fps }) }.
- WEBGL SAFETY: If using WebGL1/WebGL2, validate shader/program compile logs, bind webglcontextlost/webglcontextrestored listeners, limit GLSL ES 1.00 loops to constant bounds, and fall back gracefully to Canvas 2D when WebGL is unavailable.
- Cap devicePixelRatio at 1.5 (const dpr = Math.min(window.devicePixelRatio || 1, 1.5)) and scale rendering to the actual viewport and device performance.
- Fixed/clamped delta-time loop (dt = Math.min((now - last) / 1000, 0.05)) and pre-allocated/bounded particle arrays (max 60 particles, zero per-frame DOM churn).
- WEB AUDIO 3D SURROUND ENGINE: Synthesize rich Web Audio API soundscapes directly in browser (master DynamicsCompressorNode/GainNode, ADSR gain envelopes, BiquadFilterNode sweeps, 3D HRTF PannerNode + AudioListener spatial positioning for ambient beds/SFX, procedural ConvolverNode reverb IR, optional inline Blob AudioWorkletProcessor & MediaStreamAudioDestinationNode for WebM muxing, distinct action/hit/combo/game-over SFX) unlocked safely inside try/catch on first user gesture, with a visible Mute toggle (>= 44px touch target).
- WEB IMAGE (WebP/PNG/SVG) & VIDEO (WebM/MP4) COMPATIBILITY: Keep canvas rendering clean (preserveDrawingBuffer optional or render-on-demand snapshot) so WebP snapshots (canvas.toBlob('image/webp', q) with PNG fallback) and optional muxed WebM/MP4 MediaRecorder capture (canvas.captureStream(30) + MediaStreamAudioDestinationNode audio track, codecs=vp9,opus) work without security tainting or external resources.
- Ergonomic Portrait Mobile Controls + Desktop Controls: Support BOTH Desktop (WASD / Arrow keys / Space / Mouse) AND Mobile Touchscreens (responsive drag-to-steer / virtual thumb pad + clamp()-sized action buttons >=44px with touch-action: none and pointerdown/pointerup/pointercancel handlers; use flex-wrap on HUD/touch bars below 360px so there is zero horizontal overflow down to 280px).
- Always post score updates to the parent studio via:
  try { window.parent.postMessage({ type: 'qengine-score', score: Math.floor(score) }, '*'); } catch (e) {}
- Game Over screen must display final score/stats and offer an instant "Play Again" button.`;
}

interface GenerationRecord {
  slug: string;
  label: string;
  requestedDimension: '2D' | '3D';
  status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  attempts: number;
  elapsedMs: number;
  title?: string;
  dimension?: '2D' | '3D';
  genre?: string;
  htmlBytes?: number;
  bundleFileCount?: number;
  diagnosticsOk?: number;
  diagnosticsWarn?: number;
  diagnosticsError?: number;
  capabilities?: Record<string, boolean>;
  error?: string;
  promptUsed: string;
  diagnostics?: Array<{ id: string; severity: string; title: string; detail: string }>;
}

const OUTPUT_ROOT = path.resolve(process.cwd(), 'generated-games');

async function generateOne(tc: TestCase): Promise<GenerationRecord> {
  const ai = getAiClient();
  const activeQualityPreset = parseQualityPreset('low-entry-android');
  const qualityDirective = buildGeminiQualityPresetDirective(
    activeQualityPreset,
    tc.dimension,
    QUALITY_PRESETS[activeQualityPreset].targetFps
  );
  const systemInstruction = buildSystemInstruction(tc.dimension);
  const generationPrompt = [
    `Create a pro-grade ${tc.dimension} browser game as a standalone playable HTML5 document only.`,
    `USER PROMPT: ${tc.prompt}`,
    `TARGET PLATFORM: ${tc.targetPlatform}`,
    `VISUAL DIRECTION: ${tc.visualStyle}`,
    `SPATIAL AUDIO MODE: ${tc.spatialAudioMode}`,
    `DIMENSION: ${tc.dimension}`,
    qualityDirective,
  ].join('\n');

  const maxAttempts = 5;
  let lastErr = '';
  const startedAt = Date.now();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const isValidationError =
        /GENERATED_HTML|AI_OUTPUT_INVALID|AI_OUTPUT_SCHEMA/i.test(lastErr);
      const retryNote =
        attempt > 1 && isValidationError
          ? `\n\nPREVIOUS ATTEMPT FAILED VALIDATION (${lastErr}). Ensure strict standalone <!doctype html> with <meta name="viewport" content="width=device-width, initial-scale=1.0">, valid JS syntax, ZERO external URLs, zero fetch/XHR/WebSocket, and compact clean code.`
          : '';

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: generationPrompt + retryNote,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: BROWSER_GAME_GENERATION_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: AbortSignal.timeout(150_000),
        },
      });

      let rawText = '';
      for await (const chunk of stream) {
        if (chunk.text) rawText += chunk.text;
      }
      rawText = rawText.trim();

      const parsed = validateGeneratedGamePayload(rawText, {
        includeGodot: false,
        defaultDimension: tc.dimension,
      });
      const htmlGame = sanitizeHtmlGame(parsed.htmlGame);
      const htmlBytes = Buffer.byteLength(htmlGame, 'utf8');

      const multiAgentReport = buildMultiAgentExecutionReport({
        dimension: parsed.dimension,
        planningEnabled: false,
        includeGodot: false,
        assetCount: 0,
        hasAnnouncer: Boolean(parsed.announcerLine?.trim()),
        htmlBytes,
        qualityPreset: activeQualityPreset,
        targetFps: QUALITY_PRESETS[activeQualityPreset].targetFps,
      });

      const gameRecord: GeneratedGame = {
        id: `e2e-${tc.slug}`,
        projectId: `e2e-${tc.slug}`,
        title: parsed.title,
        dimension: parsed.dimension,
        genre: parsed.genre,
        summary: parsed.summary,
        controls: parsed.controls,
        announcerLine: parsed.announcerLine,
        assetManifest: parsed.assetManifest,
        bundledAssets: [],
        htmlGame,
        godotProject: '',
        godotMainScene: '',
        godotMainScript: '',
        godotAssetsScript: '',
        godotShader: '',
        godotExportPreset: '',
        engineeringPrompt: parsed.engineeringPrompt,
        godotModules: [],
        promptUsed: tc.prompt,
        createdAt: Date.now(),
        multiAgentReport,
      };

      const diagnostics = runStaticDiagnostics(gameRecord);
      const diagOk = diagnostics.filter((d) => d.severity === 'ok').length;
      const diagWarn = diagnostics.filter((d) => d.severity === 'warn').length;
      const diagErr = diagnostics.filter((d) => d.severity === 'error').length;

      const bundleFiles = extractGameWebBundleFiles(gameRecord);
      const mediaManifestFile = bundleFiles.find((f) => f.path === 'media-manifest.json');
      const capabilities = mediaManifestFile
        ? (JSON.parse(mediaManifestFile.content).capabilities as Record<string, boolean>)
        : {};

      const gameDir = path.join(OUTPUT_ROOT, tc.slug);
      await mkdir(gameDir, { recursive: true });
      await writeFile(path.join(gameDir, 'standalone.html'), htmlGame, 'utf8');
      await writeFile(
        path.join(gameDir, 'game.json'),
        JSON.stringify(
          {
            ...gameRecord,
            diagnostics,
            mediaCapabilities: capabilities,
            generationMeta: {
              slug: tc.slug,
              label: tc.label,
              model: 'gemini-4-hydrogen',
              requestedDimension: tc.dimension,
              spatialAudioMode: tc.spatialAudioMode,
              visualStyle: tc.visualStyle,
              attempt,
              elapsedMs: Date.now() - startedAt,
              htmlBytes,
            },
          },
          null,
          2
        ),
        'utf8'
      );

      for (const file of bundleFiles) {
        const dest = path.join(gameDir, 'bundle', file.path);
        await mkdir(path.dirname(dest), { recursive: true });
        await writeFile(dest, file.content, 'utf8');
      }

      const status: GenerationRecord['status'] =
        diagErr > 0 ? 'FAIL' : diagWarn > 0 ? 'PASS_WITH_WARNINGS' : 'PASS';

      const elapsedMs = Date.now() - startedAt;
      console.log(
        `[${status}] ${tc.slug} | "${parsed.title}" (${parsed.dimension}) | ${(htmlBytes / 1024).toFixed(1)} KB | diag ok:${diagOk} warn:${diagWarn} err:${diagErr} | bundle:${bundleFiles.length} | ${(elapsedMs / 1000).toFixed(1)}s (attempt ${attempt})`
      );

      return {
        slug: tc.slug,
        label: tc.label,
        requestedDimension: tc.dimension,
        status,
        attempts: attempt,
        elapsedMs,
        title: parsed.title,
        dimension: parsed.dimension,
        genre: parsed.genre,
        htmlBytes,
        bundleFileCount: bundleFiles.length,
        diagnosticsOk: diagOk,
        diagnosticsWarn: diagWarn,
        diagnosticsError: diagErr,
        capabilities,
        promptUsed: tc.prompt,
        diagnostics: diagnostics.map(({ id, severity, title, detail }) => ({
          id,
          severity,
          title,
          detail,
        })),
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      console.warn(`[RETRY ${attempt}/${maxAttempts}] ${tc.slug}: ${lastErr.slice(0, 220)}`);
      if (attempt < maxAttempts) {
        const isTransient = /503|429|500|UNAVAILABLE|DEADLINE|timeout|overloaded|abort/i.test(lastErr);
        const waitMs = isTransient ? Math.min(25_000, 5_000 * attempt) : 2_000;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  const elapsedMs = Date.now() - startedAt;
  return {
    slug: tc.slug,
    label: tc.label,
    requestedDimension: tc.dimension,
    status: 'FAIL',
    attempts: maxAttempts,
    elapsedMs,
    error: lastErr,
    promptUsed: tc.prompt,
  };
}

function buildReportMarkdown(records: GenerationRecord[]): string {
  const passCount = records.filter((r) => r.status === 'PASS').length;
  const warnCount = records.filter((r) => r.status === 'PASS_WITH_WARNINGS').length;
  const failCount = records.filter((r) => r.status === 'FAIL').length;

  const rows = records
    .map((r) => {
      if (r.status === 'FAIL' && !r.title) {
        return `| \`${r.slug}\` | ${r.label} | ${r.requestedDimension} | FAIL | - | - | - | ${r.error ?? 'Unknown'} |`;
      }
      const caps = r.capabilities ?? {};
      const capTags = [
        caps.webgl ? 'WebGL' : caps.canvas2d ? 'Canvas2D' : '',
        caps.spatialAudio3d ? 'HRTF3D' : caps.webAudio ? 'Audio' : '',
        caps.convolverReverb ? 'Reverb' : '',
        caps.webImageSvg ? 'SVG' : '',
        caps.webpSupport ? 'WebP' : '',
        caps.webmMuxSupport ? 'WebM-Mux' : caps.webVideoCapture ? 'Video' : '',
      ]
        .filter(Boolean)
        .join(', ');
      const sizeKb = r.htmlBytes ? `${(r.htmlBytes / 1024).toFixed(1)} KB` : '-';
      const secs = `${(r.elapsedMs / 1000).toFixed(1)}s`;
      return `| \`${r.slug}\` | ${r.label} | ${r.dimension ?? r.requestedDimension} | **${r.status}** | ${r.title ?? '-'} | ${sizeKb} | ok:${r.diagnosticsOk}/w:${r.diagnosticsWarn}/e:${r.diagnosticsError} | ${capTags || '-'} (${secs}, try ${r.attempts}) |`;
    })
    .join('\n');

  const details = records
    .map((r) => {
      const warns = (r.diagnostics ?? []).filter((d) => d.severity !== 'ok');
      const warnBlock = warns.length
        ? warns.map((w) => `  - [${w.severity.toUpperCase()}] \`${w.id}\`: ${w.detail}`).join('\n')
        : '  - Semua pemeriksaan diagnostik berstatus OK.';
      return [
        `### ${r.slug} — ${r.label}`,
        `- **Judul**: ${r.title ?? '(gagal)'}`,
        `- **Status**: ${r.status} · **Percobaan**: ${r.attempts} · **Durasi**: ${(r.elapsedMs / 1000).toFixed(1)}s`,
        r.htmlBytes ? `- **Ukuran HTML5**: ${(r.htmlBytes / 1024).toFixed(1)} KB · **Berkas bundle**: ${r.bundleFileCount}` : `- **Error**: ${r.error ?? '-'}`,
        r.htmlBytes ? `- **Berkas**: \`generated-games/${r.slug}/standalone.html\`, \`game.json\`, \`bundle/\`` : '',
        '- **Catatan Diagnostik**:',
        warnBlock,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n\n');

  return [
    '# Laporan Uji End-to-End Prompt Game Generator (11 Genre)',
    '',
    `- **Tanggal**: ${new Date().toISOString()}`,
    '- **Model**: `gemini-4-hydrogen` (schema `BROWSER_GAME_GENERATION_SCHEMA` + `sanitizeHtmlGame` + `runStaticDiagnostics` + `extractGameWebBundleFiles`)',
    `- **Ringkasan**: **${passCount} PASS**, **${warnCount} PASS_WITH_WARNINGS**, **${failCount} FAIL** dari **${records.length}** genre.`,
    '',
    '| Slug | Kategori | Dim | Status | Judul Game | Ukuran | Diagnostik | Kapabilitas AV |',
    '|------|----------|-----|--------|------------|--------|------------|----------------|',
    rows,
    '',
    '## Detail Per Game',
    '',
    details,
    '',
  ].join('\n');
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  const runWorker = async () => {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx]);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker()));
  return results;
}

async function loadExistingManifest(): Promise<Map<string, GenerationRecord>> {
  const map = new Map<string, GenerationRecord>();
  try {
    const raw = await readFile(path.join(OUTPUT_ROOT, 'manifest.json'), 'utf8');
    const parsed = JSON.parse(raw) as { games?: GenerationRecord[] };
    for (const g of parsed.games ?? []) {
      if (g?.slug) map.set(g.slug, g);
    }
  } catch {
    // No existing manifest yet.
  }
  return map;
}

async function saveManifest(map: Map<string, GenerationRecord>): Promise<GenerationRecord[]> {
  const ordered = Array.from(map.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  await writeFile(
    path.join(OUTPUT_ROOT, 'manifest.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        model: 'gemini-4-hydrogen',
        total: ordered.length,
        pass: ordered.filter((r) => r.status === 'PASS').length,
        passWithWarnings: ordered.filter((r) => r.status === 'PASS_WITH_WARNINGS').length,
        fail: ordered.filter((r) => r.status === 'FAIL').length,
        games: ordered,
      },
      null,
      2
    ),
    'utf8'
  );
  await writeFile(path.join(OUTPUT_ROOT, 'REPORT.md'), buildReportMarkdown(ordered), 'utf8');
  return ordered;
}

async function main() {
  await mkdir(OUTPUT_ROOT, { recursive: true });
  const args = process.argv.slice(2);
  const resume = args.includes('--resume');
  const filterSlugs = args.filter((a) => !a.startsWith('--'));
  const existing = await loadExistingManifest();

  const selected = TEST_CASES.filter((tc) => {
    if (filterSlugs.length && !filterSlugs.some((f) => tc.slug.includes(f))) return false;
    if (resume) {
      const prev = existing.get(tc.slug);
      if (prev && prev.status !== 'FAIL') return false;
    }
    return true;
  });

  console.log(`Starting E2E Prompt Game Generator test for ${selected.length} genre(s)...`);
  await runWithConcurrency(selected, 1, async (tc) => {
    const rec = await generateOne(tc);
    existing.set(rec.slug, rec);
    await saveManifest(existing);
    return rec;
  });

  const records = await saveManifest(existing);
  const failCount = records.filter((r) => r.status === 'FAIL').length;
  console.log(
    `Done. PASS=${records.filter((r) => r.status === 'PASS').length}, WARN=${records.filter((r) => r.status === 'PASS_WITH_WARNINGS').length}, FAIL=${failCount} (total saved: ${records.length}).`
  );
  if (failCount > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});

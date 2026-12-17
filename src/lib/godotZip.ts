import JSZip from 'jszip';
import { getApiUrl, isStaticPagesWithoutBackend } from './apiBase';
import { preparePlayableHtml, type PlayableRuntimeBindingOptions } from './playableHtml';
import type { GeneratedGame } from '../types/game';

function validateGodotBundle(game: GeneratedGame): void {
  const missing: string[] = [];
  if (!game.godotProject.trim()) missing.push('project.godot');
  if (!game.godotMainScene.trim()) missing.push('scenes/main.tscn');
  if (!game.godotMainScript.trim()) missing.push('scripts/main.gd');
  if (!game.godotExportPreset.trim()) missing.push('export_presets.cfg');

  if (game.dimension === '3D') {
    if (!/renderer\/rendering_method\s*=\s*"gl_compatibility"/.test(game.godotProject)) {
      missing.push('renderer/rendering_method="gl_compatibility"');
    }
    if (!/anti_aliasing\/quality\/msaa_3d\s*=\s*0/.test(game.godotProject)) {
      missing.push('anti_aliasing/quality/msaa_3d=0');
    }
    for (const nodeType of ['Node3D', 'Camera3D', 'WorldEnvironment', 'DirectionalLight3D']) {
      if (!new RegExp('type="' + nodeType + '"').test(game.godotMainScene)) {
        missing.push('scene node ' + nodeType);
      }
    }
    if (
      !game.godotExportPreset.includes('platform="Web"') ||
      !game.godotExportPreset.includes('[preset.0.options]') ||
      !game.godotExportPreset.includes('include_filter=') ||
      !game.godotExportPreset.includes('exclude_filter=')
    ) {
      missing.push('complete Godot 4 Web export preset');
    }
    if (!game.godotAssetsScript?.trim()) missing.push('scripts/assets.gd');
    if (!game.godotShader?.includes('shader_type spatial')) missing.push('shaders/mobile_fx.gdshader (spatial)');
    const uniqueModules = [...new Set(game.godotModules)];
    if (uniqueModules.length !== 16 || uniqueModules.some((p) => !p.startsWith('engine/godot/') || p.includes('..'))) {
      missing.push('16 unique, safe engine/godot module references');
    }
  }

  if (missing.length) {
    throw new Error('Paket Godot belum lengkap: ' + missing.join(', ') + '. Perbaiki atau generate ulang sebelum mengunduh ZIP.');
  }
}

export async function downloadGodotZip(game: GeneratedGame): Promise<void> {
  validateGodotBundle(game);
  if (isStaticPagesWithoutBackend()) {
    throw new Error(
      'Paket ZIP Godot membutuhkan server backend (VITE_QENGINE_API_BASE_URL) untuk mengambil 16 modul engine/godot/. Anda tetap dapat mengunduh HTML5, PWA, Desktop, dan Android Capacitor ZIP.'
    );
  }
  const moduleResponse = await fetch(getApiUrl('/api/godot/modules'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths: game.godotModules }),
  });
  const modulePayload = await moduleResponse.json().catch(() => ({})) as {
    error?: string;
    files?: { path: string; content: string; size: number }[];
  };
  const requestedPaths = new Set(game.godotModules);
  const sourceFiles = modulePayload.files || [];
  if (
    !moduleResponse.ok ||
    sourceFiles.length !== game.godotModules.length ||
    new Set(sourceFiles.map((file) => file.path)).size !== game.godotModules.length ||
    sourceFiles.some((file) =>
      !requestedPaths.has(file.path) ||
      !file.path.startsWith('engine/godot/') ||
      file.path.includes('..') ||
      typeof file.content !== 'string'
    )
  ) {
    throw new Error(modulePayload.error || 'Tidak dapat mengambil 16 file source Godot lengkap dari server.');
  }

  const zip = new JSZip();
  zip.file('project.godot', game.godotProject);
  zip.file('scenes/main.tscn', game.godotMainScene);
  zip.file('scripts/main.gd', game.godotMainScript);
  if (game.godotAssetsScript) {
    zip.file('scripts/assets.gd', game.godotAssetsScript);
  }
  if (game.godotShader) {
    zip.file('shaders/mobile_fx.gdshader', game.godotShader);
  }
  zip.file('export_presets.cfg', game.godotExportPreset);
  const bundledAssets = game.bundledAssets || [];
  for (const asset of bundledAssets) {
    if (!asset.godotPath || asset.godotPath.includes('..') || !asset.dataUrl.includes(',')) continue;
    const base64 = asset.dataUrl.slice(asset.dataUrl.indexOf(',') + 1);
    zip.file(asset.godotPath, base64, { base64: true });
  }
  for (const file of sourceFiles) {
    zip.file(file.path, file.content);
  }
  zip.file(
    'engine-modules/manifest.json',
    JSON.stringify({
      kind: 'complete-source-files',
      sourceRoot: 'engine/godot/',
      bundledSourceFiles: true,
      modules: sourceFiles.map(({ path, size }) => ({ path, size })),
      bundledAssets: bundledAssets.map((a) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        format: a.format,
        godotPath: a.godotPath,
        bytes: a.byteLength,
      })),
    }, null, 2)
  );
  zip.file(
    'README_QENGINE.txt',
    [
      `QEngine Godot 4 Project Package (${game.dimension || '2D/3D'})`,
      `Title: ${game.title}`,
      `Genre: ${game.genre}`,
      '',
      `Complete engine/godot/ source files included: ${sourceFiles.length}`,
      ...[...new Set(game.godotModules)].map((m) => `- ${m}`),
      ...(bundledAssets.length
        ? ['', `Bundled game assets included: ${bundledAssets.length}`, ...bundledAssets.map((a) => `- res://${a.godotPath} (${a.summary})`)]
        : []),
      '',
      'The engine-modules/manifest.json lists the complete source files included in this archive.',
      'Original source-file copyright and license headers are preserved in the bundled files.',
      'Open this folder in Godot 4.x (Project Manager -> Import -> project.godot).',
    ].join('\n')
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug =
    game.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'qengine-godot-game';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-godot4.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadPlayableHtml(
  game: GeneratedGame,
  bindingOptions?: PlayableRuntimeBindingOptions,
): void {
  const htmlContent = bindingOptions && (bindingOptions.worldDocuments?.length || bindingOptions.dna)
    ? preparePlayableHtml(game.htmlGame, bindingOptions)
    : game.htmlGame;
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const slug =
    game.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'qengine-game';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

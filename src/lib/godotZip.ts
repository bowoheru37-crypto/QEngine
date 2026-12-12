import JSZip from 'jszip';
import type { GeneratedGame } from '../types/game';

export async function downloadGodotZip(game: GeneratedGame): Promise<void> {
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
  zip.file(
    'README_QENGINE.txt',
    [
      `QEngine Godot 4 Project Package (${game.dimension || '2D/3D'})`,
      `Title: ${game.title}`,
      `Genre: ${game.genre}`,
      ``,
      `Matched engine/godot/ modules:`,
      ...game.godotModules.map((m) => `- ${m}`),
      ``,
      `Open this folder in Godot 4.x (Project Manager -> Import -> project.godot).`,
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

export function downloadPlayableHtml(game: GeneratedGame): void {
  const blob = new Blob([game.htmlGame], { type: 'text/html;charset=utf-8' });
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

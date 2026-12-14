import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getGodotEcosystemStats } from '../server/godotIndex.ts';

const stats = getGodotEcosystemStats();
if (!stats.available || stats.totalFiles <= 0) {
  throw new Error('Godot source tree is missing; refusing to publish an empty static index.');
}
const outputDir = path.resolve(process.cwd(), 'public', 'data');
await mkdir(outputDir, { recursive: true });
const outputPath = path.join(outputDir, 'godot-ecosystem.json');
await writeFile(outputPath, JSON.stringify({ ...stats, generatedAt: new Date().toISOString() }) + '\\n', 'utf8');
process.stdout.write(`Generated ${stats.totalFiles} Godot source entries into public/data/godot-ecosystem.json\\n`);

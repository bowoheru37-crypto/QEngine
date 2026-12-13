import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const assetsDir = resolve('dist/assets');
const artifactDir = resolve('artifacts');
const files = await readdir(assetsDir);
const mapFiles = files.filter((file) => file.endsWith('.js.map'));
const bundles = [];

for (const mapFile of mapFiles) {
  const map = JSON.parse(await readFile(resolve(assetsDir, mapFile), 'utf8'));
  const sources = (map.sources || []).map((source, index) => ({
    source: source.replaceAll('\\\\', '/'),
    bytes: Buffer.byteLength(map.sourcesContent?.[index] || ''),
  })).sort((a, b) => b.bytes - a.bytes);
  bundles.push({
    bundle: mapFile.slice(0, -4),
    generatedBytes: Buffer.byteLength(await readFile(resolve(assetsDir, mapFile.slice(0, -4)))),
    sourceCount: sources.length,
    sourceBytes: sources.reduce((sum, item) => sum + item.bytes, 0),
    largestSources: sources.slice(0, 20),
    sources: sources.map((item) => item.source),
  });
}

const entry = bundles.find((bundle) =>
  bundle.sources.some((source) => source.endsWith('/src/App.tsx')) ||
  bundle.sources.some((source) => source.endsWith('/src/main.tsx'))
);
if (!entry) throw new Error('Could not identify the initial React entry bundle from source maps.');

const forbiddenInitialSources = [
  '/src/data/starterGame.ts',
  '/src/components/StudioDrawer.tsx',
  '/src/components/ProofGallery.tsx',
  '/src/components/AssetWorkspace.tsx',
  '/src/lib/assetStore.ts',
  '/src/lib/assetBundle.ts',
  '/src/components/PromptStudioView.tsx',
  '/src/components/ArcadeView.tsx',
  '/src/components/GodotExplorerView.tsx',
  '/src/lib/godotZip.ts',
  '/src/firebase.ts',
  '/src/lib/gameRepository.ts',
];
const included = forbiddenInitialSources.filter((suffix) =>
  entry.sources.some((source) => source.endsWith(suffix))
);
if (included.length) {
  throw new Error('Non-critical modules leaked into the initial entry chunk: ' + included.join(', '));
}

const legacyRuntimeSources = entry.sources.filter((source) =>
  source.includes('/node_modules/react-dom/') ||
  source.includes('/node_modules/react/cjs/react.production.js')
);
if (legacyRuntimeSources.length) {
  throw new Error('React runtime leaked into the initial entry chunk: ' + legacyRuntimeSources.join(', '));
}
if (!entry.sources.some((source) => source.includes('/node_modules/preact/'))) {
  throw new Error('Preact compatibility runtime was not found in the initial entry chunk.');
}

if (entry.generatedBytes > 65_536) {
  throw new Error('Initial JavaScript entry exceeds the 64 KiB budget: ' + entry.generatedBytes + ' bytes.');
}

await mkdir(artifactDir, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  entryBundle: entry.bundle,
  entryGeneratedBytes: entry.generatedBytes,
  entrySourceCount: entry.sourceCount,
  entrySourceBytes: entry.sourceBytes,
  largestEntrySources: entry.largestSources,
  bundles: bundles.map(({ sources, ...bundle }) => bundle),
};
await writeFile(resolve(artifactDir, 'bundle-analysis.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

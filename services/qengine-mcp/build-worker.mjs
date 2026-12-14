import { build } from 'esbuild';
import { mkdir, rm, stat } from 'node:fs/promises';

const outputDirectory = new URL('./dist/', import.meta.url);
const outputFile = new URL('./dist/worker.mjs', import.meta.url);

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

const result = await build({
  entryPoints: ['src/worker.mjs'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  outfile: outputFile.pathname,
  metafile: true,
  external: ['node:*'],
});

const externalImports = Object.values(result.metafile.outputs)
  .flatMap((output) => output.imports)
  .filter((entry) => entry.external && !entry.path.startsWith('node:'));

if (externalImports.length > 0) {
  throw new Error(
    `Worker bundle contains unresolved non-Node imports: ${externalImports.map((entry) => entry.path).join(', ')}`,
  );
}

const { size } = await stat(outputFile);
console.log(`QEngine MCP Worker bundle created: dist/worker.mjs (${size} bytes)`);
console.log('External imports are limited to Node built-ins supported by the Workers compatibility runtime.');

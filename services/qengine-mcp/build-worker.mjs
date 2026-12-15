import { build } from 'esbuild';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const outputDirectory = path.join(root, 'dist');
const outputFile = path.join(outputDirectory, 'worker.mjs');

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

const result = await build({
  entryPoints: [path.join(root, 'src/worker.mjs')],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  outfile: outputFile,
  metafile: true,
  external: ['node:*'],
});

const externalImports = [...new Set(
  Object.values(result.metafile.outputs)
    .flatMap((output) => output.imports)
    .filter((entry) => entry.external)
    .map((entry) => entry.path),
)].sort();

const unresolvedImports = externalImports.filter((specifier) => !specifier.startsWith('node:'));
if (unresolvedImports.length > 0) {
  throw new Error(
    `Worker bundle contains unresolved non-Node imports: ${unresolvedImports.join(', ')}`,
  );
}

const { size } = await stat(outputFile);
console.log(`QEngine MCP Worker bundle created: dist/worker.mjs (${size} bytes)`);
console.log(`External Node built-ins: ${externalImports.join(', ') || 'none'}`);

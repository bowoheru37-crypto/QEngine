import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DeterministicPrng,
  QASM_PRESETS,
  compileAndVerifyQasmWasm,
  compileQasm,
  divQ16,
  fromQ16,
  lerpQ16,
  mulQ16,
  runQebnVm,
  toQ16,
} from '../src/lib/qengineBinary.ts';
import {
  DEFAULT_ENGINE_TASK_GRAPH,
  DeterministicSimClock,
  ENGINE_LAYERS,
  JobTaskGraphScheduler,
  MemoryBudgetAllocator,
  QUALITY_PRESETS,
  TOTAL_ENGINE_SYSTEMS,
  WorldScaleKernel,
  runFrameGraphBenchmark,
  stepWorldSimulationSnapshot,
  validateMobileAssetBudget,
} from '../src/lib/engineArchitecture.ts';
import {
  buildGeminiQualityPresetDirective,
  parseQualityPreset,
} from './engineArchitectureApi.ts';
import {
  getGodotEcosystemStats,
  getGodotEmbeddingDiagnostics,
  matchGodotSubsystems,
} from './godotIndex.ts';

test('Q16.16 fixed-point arithmetic and DeterministicPrng replay identically', () => {
  const a = toQ16(12.5);
  const b = toQ16(3.25);
  assert.equal(fromQ16(mulQ16(a, b)), 40.625);
  assert.equal(fromQ16(divQ16(a, toQ16(2.5))), 5);
  assert.equal(fromQ16(lerpQ16(toQ16(10), toQ16(20), toQ16(0.25))), 12.5);

  const p1 = new DeterministicPrng(987654);
  const p2 = new DeterministicPrng(987654);
  const seq1 = Array.from({ length: 6 }, () => p1.nextUint32());
  const seq2 = Array.from({ length: 6 }, () => p2.nextUint32());
  assert.deepEqual(seq1, seq2);

  const snap = p1.snapshot();
  const nextVal = p1.nextFloat();
  p1.restore(snap);
  assert.equal(p1.nextFloat(), nextVal);
});

test('QASM1 compiles to QEBN v1 + WebAssembly MVP with exact VM/WASM parity and corruption detection', async () => {
  for (const presetId of Object.keys(QASM_PRESETS) as Array<keyof typeof QASM_PRESETS>) {
    const preset = QASM_PRESETS[presetId];
    const res = await compileAndVerifyQasmWasm(preset.source, preset.defaultParams);
    assert.equal(res.wasmSupported, true);
    assert.equal(res.parityOk, true, `Preset ${presetId} failed VM/WASM parity`);
    assert.equal(runQebnVm(res.bytecode, preset.defaultParams), res.vmResult);
    assert.ok(res.disassembly.length > 0);
  }

  const rebase = await compileAndVerifyQasmWasm(
    QASM_PRESETS.origin_rebase_step.source,
    [452310.75]
  );
  assert.ok(Math.abs(rebase.vmResult - 310.75) < 1e-6);

  // Flip a byte in payload and verify checksum catches tampering
  const corrupted = new Uint8Array(rebase.bytecode);
  corrupted[corrupted.length - 1] ^= 0xff;
  assert.throws(() => runQebnVm(corrupted, [452310.75]), /Checksum biner QEBN tidak cocok/);
});

test('Engine architecture covers all 11 layers (0-10) and executes real kernels', () => {
  assert.equal(ENGINE_LAYERS.length, 11);
  assert.equal(TOTAL_ENGINE_SYSTEMS, 51);
  assert.equal(QUALITY_PRESETS['low-entry-android'].totalBudgetMb, 160);
  assert.equal(QUALITY_PRESETS['low-entry-android'].targetFps, 30);
  assert.equal(QUALITY_PRESETS['low-entry-android'].maxDpr, 1.0);
  assert.equal(QUALITY_PRESETS['low-entry-android'].poolBudgetsMb.textures, 80);
  assert.equal(QUALITY_PRESETS['low-entry-android'].poolBudgetsMb.mesh, 28);
  assert.equal(QUALITY_PRESETS['desktop-ultra'].totalBudgetMb, 16384);

  // Layer 0.1 Origin Rebasing across 1000km2 keeps local coords within [-500, 500]
  const scaleKernel = new WorldScaleKernel(1000);
  const rebased = scaleKernel.rebaseOrigin(499499.25, -12.5, -499501.75);
  assert.ok(rebased.maxLocalMagnitude <= 500);
  const restored = scaleKernel.toWorldPosition(rebased);
  assert.equal(restored.x, 499499.25);
  assert.equal(restored.z, -499501.75);

  // Layer 0.2 Job Task Graph schedules all tasks cleanly and rejects dependency cycles
  const schedMobile = JobTaskGraphScheduler.schedule(DEFAULT_ENGINE_TASK_GRAPH, 4);
  const schedDesktop = JobTaskGraphScheduler.schedule(DEFAULT_ENGINE_TASK_GRAPH, 128);
  assert.equal(schedMobile.totalTasks, DEFAULT_ENGINE_TASK_GRAPH.length);
  assert.ok(schedDesktop.parallelSpeedup >= schedMobile.parallelSpeedup);
  assert.throws(
    () =>
      JobTaskGraphScheduler.schedule([
        { id: 'a', domain: 'Physics', costMs: 1, deps: ['b'] },
        { id: 'b', domain: 'AI', costMs: 1, deps: ['a'] },
      ]),
    /siklus/
  );

  // Layer 0.3 Memory Budgeting auto-evicts oldest unpinned asset
  const alloc = new MemoryBudgetAllocator('low-entry-android'); // 28MB mesh budget
  alloc.allocate('m-a', 'mesh', 18 * 1024 * 1024, false);
  const second = alloc.allocate('m-b', 'mesh', 18 * 1024 * 1024, false);
  assert.deepEqual(second.evicted, ['m-a']);
  assert.equal(alloc.snapshot().evictedIds[0], 'm-a');

  // Layer 0.4 Deterministic Sim Clock locks step hash
  const c1 = new DeterministicSimClock(42);
  const c2 = new DeterministicSimClock(42);
  const r1 = c1.advance(0.034);
  const r2 = c2.advance(0.034);
  assert.equal(r1.stepsExecuted, 2);
  assert.equal(r1.stateChecksumHex, r2.stateChecksumHex);

  // Layer 1.5 Asset Validation rejects excessive poly count for mobile
  const goodAsset = validateMobileAssetBudget({
    name: 'HeroShip',
    triangleCount: 4200,
    textureSizePx: 1024,
    worldExtentMeters: 3.5,
    uvMinU: 0.01,
    uvMaxU: 0.99,
    uvMinV: 0.01,
    uvMaxV: 0.99,
    fileSizeBytes: 600_000,
    preset: 'low-entry-android',
  });
  assert.equal(goodAsset.accepted, true);

  const heavyAsset = validateMobileAssetBudget({
    name: 'UnoptimizedScan',
    triangleCount: 950_000,
    textureSizePx: 4096,
    worldExtentMeters: 0.5,
    uvMinU: -0.2,
    uvMaxU: 1.4,
    uvMinV: 0,
    uvMaxV: 1,
    fileSizeBytes: 12_000_000,
    preset: 'low-entry-android',
  });
  assert.equal(heavyAsset.accepted, false);
  assert.ok(heavyAsset.issues.length >= 3);

  // Layer 2 & 9.3 World Sim + Frame Graph Benchmark
  const world = stepWorldSimulationSnapshot({ worldX: 12450, worldY: 5, worldZ: -8320, velocityX: 40 });
  assert.equal(world.activeChunks500m.length, 9);
  assert.ok(world.activeChunks500m.some((c) => c.priority === 'prefetch'));

  const bench = runFrameGraphBenchmark('low-entry-android');
  assert.equal(bench.passes.length, 6);
  assert.ok(bench.estimatedFps >= 30);

  // Keep compileQasm import exercised directly
  const lod = compileQasm(QASM_PRESETS.lod_budget_select.source, [15, 1.0]);
  assert.equal(lod.vmResult, 0);
});

test('Gemini quality preset directive & Godot subsystem matching + coalescing work cleanly', async () => {
  assert.equal(parseQualityPreset('mid-mobile'), 'mid-mobile');
  assert.equal(parseQualityPreset('desktop-ultra'), 'desktop-ultra');
  assert.equal(parseQualityPreset('unknown-tier'), 'low-entry-android');

  const dir3d = buildGeminiQualityPresetDirective('low-entry-android', '3D');
  assert.ok(dir3d.includes('Origin-rebased') || dir3d.includes('origin-rebased'));
  assert.ok(dir3d.includes('160 MiB'));
  assert.ok(dir3d.includes('Target FPS: 30, Max DPR: 1'));
  assert.ok(buildGeminiQualityPresetDirective('low-entry-android', '2D', 60).includes('Target FPS: 60'));
  assert.ok(buildGeminiQualityPresetDirective('mid-mobile', '2D', 30).includes('Target FPS: 30'));


  const dir2d = buildGeminiQualityPresetDirective('desktop-ultra', '2D');
  assert.ok(dir2d.includes('16384 MiB'));
  assert.ok(!dir2d.includes('Layer 0.1 World Scale'));

  const stats = getGodotEcosystemStats();
  assert.equal(stats.available, true);
  assert.ok(stats.subsystems.length >= 9);

  // Offline/lexical fallback when AI client is null
  const lex3d = await matchGodotSubsystems('3D space shooter in Godot 4', null, 6);
  assert.equal(lex3d.method, 'lexical-index');
  assert.equal(lex3d.dimension, '3D');
  assert.ok(lex3d.subsystems.some((s) => s.id === 'scene-3d-rasterizer'));

  const lex2d = await matchGodotSubsystems('2D endless platformer pixel arcade', null, 5);
  assert.equal(lex2d.method, 'lexical-index');
  assert.equal(lex2d.dimension, '2D');
  assert.ok(lex2d.subsystems.some((s) => s.id === 'canvas-2d-input'));

  // Concurrent calls with mock embedContent coalesce doc-batch embedding into a single call
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-unit-key-mock';
  let batchDocCalls = 0;
  const mockAi = {
    models: {
      embedContent: async ({ contents }: { contents: string | string[] }) => {
        if (Array.isArray(contents)) {
          batchDocCalls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return {
            embeddings: contents.map((_, idx) => ({
              values: [1, idx === 0 ? 1 : 0, 0.5],
            })),
          };
        }
        return { embeddings: [{ values: [1, 0.9, 0.5] }] };
      },
    },
  };
  try {
    const [a, b] = await Promise.all([
      matchGodotSubsystems('3D sci-fi racer', mockAi as never, 6),
      matchGodotSubsystems('2D puzzle platformer', mockAi as never, 5),
    ]);
    assert.equal(a.method, 'gemini-embedding-2');
    assert.equal(b.method, 'gemini-embedding-2');
    assert.equal(batchDocCalls, 1);

    const diag = getGodotEmbeddingDiagnostics();
    assert.equal(diag.docVectorsCached, stats.subsystems.length);
    assert.ok(diag.queryVectorsCached >= 2);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

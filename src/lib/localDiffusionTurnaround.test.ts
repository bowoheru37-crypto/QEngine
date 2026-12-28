import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateLocalDiffusionTurnaround,
  LOCAL_DIFFUSION_TURNAROUND_VIEWS,
  measureTurnaroundFrameRgba,
  regenerateLocalDiffusionTurnaroundView,
  validateLocalDiffusionTurnaround,
} from './localDiffusionTurnaround.ts';

const webp = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x08, 0, 0, 0,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
const encoded = Buffer.from(webp).toString('base64');

const imageCapabilities = {
  model: { name: 'turnaround-fixture' },
  supported_modes: ['img_gen'],
  output_formats_by_mode: { img_gen: ['webp'] },
  features_by_mode: { img_gen: { ref_images: true } },
};
const textOnlyCapabilities = {
  ...imageCapabilities,
  features_by_mode: { img_gen: { ref_images: false } },
};


test('turnaround generates all eight fixed yaw views sequentially and deterministically', async () => {
  const requests: Array<{ prompt: string; seed: number }> = [];
  const progress: number[] = [];
  const result = await generateLocalDiffusionTurnaround({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'a bronze forest guardian with a red cloak',
    seed: 77,
    steps: 4,
    fetchImpl: async (input, init) => {
      const url = String(input);
      if (url.endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(imageCapabilities), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as { prompt: string };
      const match = body.prompt.match(/"seed":(\d+)/);
      assert.ok(match);
      requests.push({ prompt: body.prompt, seed: Number(match[1]) });
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
    onProgress: (completed) => progress.push(completed),
  });

  assert.equal(result.seed, 77);
  assert.equal(result.frames.length, 8);
  assert.equal(result.referenceConditioningApplied, true);
  assert.equal(requests.length, 8);
  const nativeArgs = requests.map((request) => {
    const match = request.prompt.match(/<sd_cpp_extra_args>([^<]+)<\/sd_cpp_extra_args>/);
    assert.ok(match);
    return JSON.parse(match[1]!) as Record<string, unknown>;
  });
  assert.equal(nativeArgs[0]?.ref_images, undefined);
  for (const args of nativeArgs.slice(1)) {
    assert.deepEqual(args.ref_images, [`data:image/webp;base64,${encoded}`]);
  }
  assert.equal(new Set(requests.map((request) => request.seed)).size, 8);
  assert.deepEqual(progress, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(result.frames.map((frame) => frame.view), LOCAL_DIFFUSION_TURNAROUND_VIEWS.map((view) => view.value));
  assert.match(requests[0]!.prompt, /same subject identity/);
  assert.match(requests[0]!.prompt, /0 degree yaw/);
  assert.match(requests[7]!.prompt, /315 degree yaw/);
});

test('same turnaround seed replays view seeds; changed seed changes them', async () => {
  const collect = async (seed: number) => {
    const seeds: number[] = [];
    await generateLocalDiffusionTurnaround({
      baseUrl: 'http://127.0.0.1:8368',
      prompt: 'same character',
      seed,
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (url.endsWith('/sdcpp/v1/capabilities')) {
          return new Response(JSON.stringify(imageCapabilities), { status: 200 });
        }
        const body = JSON.parse(String(init?.body)) as { prompt: string };
        const match = body.prompt.match(/"seed":(\d+)/);
        assert.ok(match);
        seeds.push(Number(match[1]));
        return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
      },
    });
    return seeds;
  };
  assert.deepEqual(await collect(123), await collect(123));
  assert.notDeepEqual(await collect(123), await collect(124));
});

test('turnaround aborts before starting another view', async () => {
  const controller = new AbortController();
  let requests = 0;
  await assert.rejects(generateLocalDiffusionTurnaround({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'character',
    seed: 1,
    signal: controller.signal,
    fetchImpl: async (input) => {
      if (String(input).endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(imageCapabilities), { status: 200 });
      }
      requests += 1;
      controller.abort();
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  }), { name: 'AbortError' });
  assert.equal(requests, 1);
});


test('turnaround falls back to text-only views when the model lacks reference-image conditioning', async () => {
  const prompts: string[] = [];
  const result = await generateLocalDiffusionTurnaround({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'a bronze guardian with a red cloak',
    seed: 87,
    fetchImpl: async (input, init) => {
      const url = String(input);
      if (url.endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(textOnlyCapabilities), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as { prompt: string };
      prompts.push(body.prompt);
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });
  assert.equal(result.referenceConditioningApplied, false);
  assert.equal(result.frames.length, 8);
  assert.ok(prompts.every((prompt) => !prompt.includes('"ref_images"')));
});

test('turnaround locks asymmetric identity, held-item grip, style, and strict profile views', async () => {
  const prompts: string[] = [];
  await generateLocalDiffusionTurnaround({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'stylized 2D game art, bronze guardian, red scarf on her left shoulder, staff held in her right hand, cel shading',
    seed: 91,
    fetchImpl: async (input, init) => {
      if (String(input).endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(textOnlyCapabilities), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as { prompt: string };
      prompts.push(body.prompt);
      return new Response(JSON.stringify({ data: [{ b64_json: encoded }] }), { status: 200 });
    },
  });

  assert.equal(prompts.length, 8);
  for (const prompt of prompts) {
    assert.match(prompt, /same subject identity/);
    assert.match(prompt, /asymmetric identity markers/i);
    assert.match(prompt, /same anatomical hand/i);
    assert.match(prompt, /visible grip|grip contact/i);
    assert.match(prompt, /stylized 2D game art/i);
    assert.match(prompt, /cel shading/i);
    assert.match(prompt, /do not mirror|never mirror/i);
  }
  assert.match(prompts[2]!, /strict profile/i);
  assert.match(prompts[6]!, /strict profile/i);
  assert.match(prompts[4]!, /rear view/i);
  assert.match(prompts[0]!, /anatomical left appears on viewer-right/i);
  assert.match(prompts[2]!, /right side faces the camera/i);
  assert.match(prompts[4]!, /anatomical left appears on viewer-left/i);
  assert.match(prompts[6]!, /left side faces the camera/i);
});

test('turnaround handles photorealistic character briefs without overflowing prompt limit or poisoning variation', async () => {
  const prompts: string[] = [];
  const brief = 'photorealistic bronze forest guardian with a red cloak, silver armor, glowing emerald runes, scar on left cheek, holding brass lantern in right hand';
  const result = await generateLocalDiffusionTurnaround({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: brief,
    seed: 77,
    fetchImpl: async (input, init) => {
      if (String(input).endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(imageCapabilities), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as { prompt: string };
      prompts.push(body.prompt);
      const uniqueWebp = new Uint8Array(webp);
      uniqueWebp[15] = 0x20 + prompts.length;
      return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(uniqueWebp).toString('base64') }] }), { status: 200 });
    },
  });
  assert.equal(result.frames.length, 8);
  assert.equal(result.consistency.passed, true);
  assert.equal(result.consistency.uniqueImageHashCount, 8);
  assert.equal(result.consistency.duplicateByteViews, false);
  // Every view must still keep lighting creative exploration active when brief did not specify lighting.
  assert.ok(prompts.every((prompt) => !prompt.includes('retain the lighting and time-of-day specified by the user')));
});

test('turnaround consistency validator detects duplicate payloads, non-uniform dimensions and pixel drift', () => {
  const makeRgba = (heightPx: number, bottomY: number, color: [number, number, number]) => {
    const w = 32, h = 32;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = Math.max(0, bottomY - heightPx); y < bottomY; y += 1) {
      for (let x = 12; x < 20; x += 1) {
        const idx = (y * w + x) * 4;
        rgba[idx] = color[0]; rgba[idx + 1] = color[1]; rgba[idx + 2] = color[2]; rgba[idx + 3] = 255;
      }
    }
    return rgba;
  };
  const frames = LOCAL_DIFFUSION_TURNAROUND_VIEWS.map((view, index) => {
    const bytes = new Uint8Array(webp);
    bytes[15] = 0x20 + index;
    return {
      view: view.value,
      seed: 100 + index,
      image: { bytes, seed: 100 + index, width: 512, height: 512, mimeType: 'image/webp' as const },
    };
  });
  const consistentMetrics = LOCAL_DIFFUSION_TURNAROUND_VIEWS.map((view) =>
    measureTurnaroundFrameRgba(view.value, makeRgba(20, 28, [120, 140, 160]), 32, 32)
  );
  const okReport = validateLocalDiffusionTurnaround(frames, consistentMetrics);
  assert.equal(okReport.passed, true);
  assert.equal(okReport.pixelMetricsStatus, 'measured');
  assert.equal(okReport.scaleDriftRatio, 0);
  assert.equal(okReport.baselineDriftRatio, 0);

  // Duplicate payload should fail consistency
  const dupFrames = frames.map((frame) => ({
    ...frame,
    image: { ...frame.image, bytes: new Uint8Array(webp) },
  }));
  const dupReport = validateLocalDiffusionTurnaround(dupFrames);
  assert.equal(dupReport.passed, false);
  assert.equal(dupReport.duplicateByteViews, true);

  // Severe scale & baseline & palette drift should fail consistency
  const driftedMetrics = consistentMetrics.map((metric, idx) =>
    idx === 4
      ? measureTurnaroundFrameRgba(metric.view, makeRgba(8, 14, [250, 20, 20]), 32, 32)
      : metric
  );
  const driftReport = validateLocalDiffusionTurnaround(frames, driftedMetrics);
  assert.equal(driftReport.passed, false);
  assert.ok(driftReport.issues.some((issue) => /scale.*drift/i.test(issue)));
  assert.ok(driftReport.issues.some((issue) => /baseline drift/i.test(issue)));
  assert.ok(driftReport.issues.some((issue) => /palette drift/i.test(issue)));
  assert.ok(driftReport.verticalCentroidDriftRatio !== null);
  assert.ok(driftReport.topAlignmentDriftRatio !== null);
  assert.ok(driftReport.luminanceDrift !== null);
  assert.ok(driftReport.notanRatioSpread !== null);

  // New structural/lighting metrics reject vertical, opposing-width and Notan inconsistencies.
  const advancedDrift = consistentMetrics.map((metric, idx) => idx === 4
    ? {
        ...metric,
        centroidYRatio: metric.centroidYRatio + 0.2,
        topYRatio: metric.topYRatio + 0.2,
        bboxWidthRatio: metric.bboxWidthRatio * 2,
        meanLuminance: metric.meanLuminance + 90,
        notanLightRatio: 0,
      }
    : metric);
  const advancedReport = validateLocalDiffusionTurnaround(frames, advancedDrift);
  assert.equal(advancedReport.passed, false);
  assert.ok(advancedReport.issues.some((issue) => /vertical subject-centroid drift/i.test(issue)));
  assert.ok(advancedReport.issues.some((issue) => /top\/head alignment drift/i.test(issue)));
  assert.ok(advancedReport.issues.some((issue) => /opposing-view silhouette width mismatch/i.test(issue)));
  assert.ok(advancedReport.issues.some((issue) => /luminance drift/i.test(issue)));
  assert.ok(advancedReport.issues.some((issue) => /Notan light-ratio spread/i.test(issue)));
});

test('regenerateLocalDiffusionTurnaroundView keeps shared set seed, side map and reference anchor', async () => {
  let capturedPrompt = '';
  let capturedHasRef = false;
  const updated = await regenerateLocalDiffusionTurnaroundView({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'armored forest guardian with cloak and brass lantern',
    role: 'character',
    seed: 77,
    view: 'back-180',
    viewSeed: 909,
    anchorReferenceImage: webp,
    fetchImpl: async (input, init) => {
      if (String(input).endsWith('/sdcpp/v1/capabilities')) {
        return new Response(JSON.stringify(imageCapabilities), { status: 200 });
      }
      const body = JSON.parse(String(init?.body)) as { prompt: string };
      capturedPrompt = body.prompt;
      const extraMatch = body.prompt.match(/<sd_cpp_extra_args>([\s\S]*?)<\/sd_cpp_extra_args>/);
      const extraArgs = extraMatch ? JSON.parse(extraMatch[1]!) as { ref_images?: string[] } : {};
      capturedHasRef = Array.isArray(extraArgs.ref_images) && extraArgs.ref_images[0] === `data:image/webp;base64,${encoded}`;
      const out = new Uint8Array(webp);
      out[15] = 0x55;
      return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(out).toString('base64') }] }), { status: 200 });
    },
  });
  assert.equal(updated.view, 'back-180');
  assert.equal(updated.seed, 909);
  assert.equal(capturedHasRef, true);
  assert.match(capturedPrompt, /True rear view/i);
  assert.match(capturedPrompt, /anatomical left appears on viewer-left/i);
  assert.match(capturedPrompt, /deterministic set seed 77/i);
});

test('single-view regeneration derives a reproducible view seed from the shared turnaround seed', async () => {
  const collectSeed = async (setSeed: number): Promise<number> => {
    let capturedSeed: number | null = null;
    const result = await regenerateLocalDiffusionTurnaroundView({
      baseUrl: 'http://127.0.0.1:8368',
      prompt: 'armored forest guardian with a red cloak',
      role: 'character',
      seed: setSeed,
      view: 'back-180',
      fetchImpl: async (input, init) => {
        if (String(input).endsWith('/sdcpp/v1/capabilities')) {
          return new Response(JSON.stringify(imageCapabilities), { status: 200 });
        }
        const body = JSON.parse(String(init?.body)) as { prompt: string };
        const match = body.prompt.match(/<sd_cpp_extra_args>([\\s\\S]*?)<\\/sd_cpp_extra_args>/);
        assert.ok(match);
        const args = JSON.parse(match[1]!) as { seed: number };
        capturedSeed = args.seed;
        const out = new Uint8Array(webp);
        out[15] = 0x66;
        return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(out).toString('base64') }] }), { status: 200 });
      },
    });
    assert.equal(result.seed, capturedSeed);
    return result.seed;
  };

  const expected = (77 + Math.imul(5, 0x9e3779b1)) >>> 0;
  assert.equal(await collectSeed(77), expected);
  assert.equal(await collectSeed(77), expected);
  assert.notEqual(await collectSeed(78), expected);
});

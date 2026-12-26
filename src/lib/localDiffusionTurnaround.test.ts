import assert from 'node:assert/strict';
import test from 'node:test';
import { generateLocalDiffusionTurnaround, LOCAL_DIFFUSION_TURNAROUND_VIEWS } from './localDiffusionTurnaround.ts';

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


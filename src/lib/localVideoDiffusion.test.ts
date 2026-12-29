import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkLocalVideoDiffusionServer,
  generateLocalDiffusionVideo,
} from './localVideoDiffusion.ts';

const capability = {
  model: { name: 'local-wan-test' },
  supported_modes: ['img_gen', 'vid_gen'],
  output_formats_by_mode: { img_gen: ['webp'], vid_gen: ['webm'] },
  features_by_mode: { vid_gen: { init_image: true, end_image: true, high_noise: true } },
};

function videoBytes(): Uint8Array {
  return Uint8Array.from([
    0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x86, 0x81,
    0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81,
    0x04, 0x42, 0xf3, 0x81, 0x08, 0x42, 0x82, 0x84,
    ...Buffer.from('webmV_VP9video-track', 'ascii'),
  ]);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('local video capability check requires a loaded model, vid_gen mode and WebM output', async () => {
  const ok = await checkLocalVideoDiffusionServer('http://127.0.0.1:8368', async () => jsonResponse(capability));
  assert.equal((ok.model as { name: string }).name, 'local-wan-test');
  await assert.rejects(
    checkLocalVideoDiffusionServer('http://127.0.0.1:8368', async () => jsonResponse({
      ...capability,
      supported_modes: ['img_gen'],
    })),
    /VIDEO_GENERATION_UNSUPPORTED/,
  );
  await assert.rejects(
    checkLocalVideoDiffusionServer('http://127.0.0.1:8368', async () => jsonResponse({
      ...capability,
      output_formats_by_mode: { vid_gen: ['avi'] },
    })),
    /WEBM_UNSUPPORTED/,
  );
  await assert.rejects(
    checkLocalVideoDiffusionServer('https://public.example/api', async () => jsonResponse(capability)),
    /LOCAL_HOST_REQUIRED/,
  );
});

test('local video generation submits and polls a native async job, then validates WebM and timing', async () => {
  const encoded = Buffer.from(videoBytes()).toString('base64');
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/sdcpp/v1/capabilities')) return jsonResponse(capability);
    if (url.endsWith('/sdcpp/v1/vid_gen')) return jsonResponse({
      id: 'job_123',
      kind: 'vid_gen',
      status: 'queued',
      poll_url: '/ignored/untrusted/path',
    }, 202);
    if (url.endsWith('/sdcpp/v1/jobs/job_123')) return jsonResponse({
      id: 'job_123',
      kind: 'vid_gen',
      status: 'completed',
      result: {
        output_format: 'webm',
        mime_type: 'video/webm',
        fps: 8,
        frame_count: 9,
        b64_json: encoded,
      },
    });
    throw new Error(`Unexpected local URL: ${url}`);
  };
  const progress: string[] = [];
  const result = await generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A silver ranger walks through a moonlit forest.',
    negativePrompt: 'subtitles, watermark',
    width: 256,
    height: 256,
    videoFrames: 9,
    fps: 8,
    steps: 6,
    preferNativeHighNoise: true,
    seed: 1234,
    visualTier: 'potato',
    fetchImpl: fetchMock,
    onProgress: (status) => progress.push(status),
  });
  assert.equal(result.seed, 1234);
  assert.equal(result.frameCount, 9);
  assert.equal(result.fps, 8);
  assert.equal(result.durationSec, 1.125);
  assert.equal(result.mimeType, 'video/webm');
  assert.equal(result.highNoiseRefinementApplied, true);
  assert.deepEqual(Array.from(result.bytes), Array.from(videoBytes()));
  assert.deepEqual(progress, ['queued']);
  const submit = calls.find((call) => call.url.endsWith('/sdcpp/v1/vid_gen'));
  assert.ok(submit);
  const body = JSON.parse(String(submit.init?.body)) as Record<string, unknown>;
  assert.equal(body.video_frames, 9);
  assert.equal(body.fps, 8);
  assert.equal(body.seed, 1234);
  assert.equal(body.output_format, 'webm');
  assert.match(String(body.prompt), /Visual Lexicon v2/);
  assert.match(String(body.prompt), /potato;/);
  assert.match(String(body.prompt), /silver ranger/i);
  assert.match(String(body.negative_prompt), /subtitles/i);
  assert.match(String(body.negative_prompt), /plastic skin/i);
  assert.equal((body.sample_params as { sample_steps: number }).sample_steps, 6);
  assert.equal((body.high_noise_sample_params as { sample_steps: number }).sample_steps, 6);
  assert.ok(calls.some((call) => call.url.endsWith('/sdcpp/v1/jobs/job_123')));
  assert.ok(!calls.some((call) => call.url.endsWith('/ignored/untrusted/path')));
});

test('local video generation cancels queued/running jobs when the caller aborts', async () => {
  const controller = new AbortController();
  const calls: string[] = [];
  const fetchMock: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith('/sdcpp/v1/capabilities')) return jsonResponse(capability);
    if (url.endsWith('/sdcpp/v1/vid_gen')) return jsonResponse({
      id: 'job_cancel_1',
      kind: 'vid_gen',
      status: 'queued',
    }, 202);
    if (url.endsWith('/sdcpp/v1/jobs/job_cancel_1')) return jsonResponse({
      id: 'job_cancel_1',
      kind: 'vid_gen',
      status: 'generating',
      progress: { detail: 'denoising' },
    });
    if (url.endsWith('/sdcpp/v1/jobs/job_cancel_1/cancel')) return jsonResponse({
      id: 'job_cancel_1',
      kind: 'vid_gen',
      status: 'generating',
      cancel_requested: true,
    });
    throw new Error(`Unexpected local URL: ${url}`);
  };
  const pending = generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A wind-swept desert caravan',
    fetchImpl: fetchMock,
    signal: controller.signal,
    pollIntervalMs: 500,
  });
  setTimeout(() => controller.abort(), 25);
  await assert.rejects(pending, /AbortError/);
  assert.ok(calls.some((url) => url.endsWith('/sdcpp/v1/jobs/job_cancel_1/cancel')));
});

test('local video generation rejects invalid input, malformed media and oversized output', async () => {
  await assert.rejects(generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'video',
    videoFrames: 2,
  }), /FRAME_COUNT_INVALID/);
  await assert.rejects(generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A forest',
    fetchImpl: async (input) => {
      const url = String(input);
      if (url.endsWith('/sdcpp/v1/capabilities')) return jsonResponse(capability);
      if (url.endsWith('/sdcpp/v1/vid_gen')) {
        return jsonResponse({ id: 'job_bad', kind: 'vid_gen', status: 'queued' }, 202);
      }
      if (url.endsWith('/sdcpp/v1/jobs/job_bad')) {
        return jsonResponse({ id: 'job_bad', kind: 'vid_gen', status: 7 });
      }
      throw new Error(`Unexpected local URL: ${url}`);
    },
  }), /LOCAL_VIDEO_JOB_STATUS_INVALID/);

  const tooLarge = Buffer.alloc(350 * 1024 + 1);
  tooLarge.set(videoBytes());
  const fetchMock: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/sdcpp/v1/capabilities')) return jsonResponse(capability);
    if (url.endsWith('/sdcpp/v1/vid_gen')) return jsonResponse({
      id: 'job_big',
      kind: 'vid_gen',
      status: 'queued',
    }, 202);
    if (url.endsWith('/sdcpp/v1/jobs/job_big')) return jsonResponse({
      id: 'job_big',
      kind: 'vid_gen',
      status: 'completed',
      result: {
        output_format: 'webm',
        mime_type: 'video/webm',
        fps: 8,
        frame_count: 9,
        b64_json: tooLarge.toString('base64'),
      },
    });
    throw new Error('Unexpected local URL');
  };
  await assert.rejects(generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A forest',
    fetchImpl: fetchMock,
  }), /BASE64_INVALID_OR_TOO_LARGE|OUTPUT_INVALID_OR_EXCEEDS_MOBILE_LIMIT/);
});


test('local video high-noise pass is omitted when the loaded model does not advertise it', async () => {
  const encoded = Buffer.from(videoBytes()).toString('base64');
  let submittedBody: Record<string, unknown> | undefined;
  const fetchMock: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/sdcpp/v1/capabilities')) {
      return jsonResponse({ ...capability, features_by_mode: { vid_gen: { high_noise: false } } });
    }
    if (url.endsWith('/sdcpp/v1/vid_gen')) {
      submittedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse({ id: 'job_single_stage', kind: 'vid_gen', status: 'queued' }, 202);
    }
    if (url.endsWith('/sdcpp/v1/jobs/job_single_stage')) return jsonResponse({
      id: 'job_single_stage',
      kind: 'vid_gen',
      status: 'completed',
      result: { output_format: 'webm', mime_type: 'video/webm', fps: 8, frame_count: 9, b64_json: encoded },
    });
    throw new Error('Unexpected local URL');
  };
  const result = await generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A silver ship crossing a quiet ocean',
    preferNativeHighNoise: true,
    fetchImpl: fetchMock,
  });
  assert.equal(result.highNoiseRefinementApplied, false);
  assert.equal(submittedBody?.high_noise_sample_params, undefined);
});

test('local video generation supports capability-gated first/last frame conditioning', async () => {
  const encodedVideo = Buffer.from(videoBytes()).toString('base64');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jU7sAAAAASUVORK5CYII=';
  let submittedBody: Record<string, unknown> | undefined;
  const fetchMock: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/sdcpp/v1/capabilities')) return jsonResponse(capability);
    if (url.endsWith('/sdcpp/v1/vid_gen')) {
      submittedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse({ id: 'job_i2v', kind: 'vid_gen', status: 'queued' }, 202);
    }
    if (url.endsWith('/sdcpp/v1/jobs/job_i2v')) return jsonResponse({
      id: 'job_i2v',
      kind: 'vid_gen',
      status: 'completed',
      result: {
        output_format: 'webm',
        mime_type: 'video/webm',
        fps: 8,
        frame_count: 9,
        b64_json: encodedVideo,
      },
    });
    throw new Error(`Unexpected local URL: ${url}`);
  };
  const result = await generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A game character turns toward the camera.',
    initImageDataUrl: png,
    endImageDataUrl: png,
    fetchImpl: fetchMock,
  });
  assert.equal(submittedBody?.init_image, png);
  assert.equal(submittedBody?.end_image, png);
  assert.equal(result.initImageConditioningApplied, true);
  assert.equal(result.endImageConditioningApplied, true);
});

test('local video image conditioning fails closed when unsupported or malformed', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jU7sAAAAASUVORK5CYII=';
  await assert.rejects(generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A character walks.',
    initImageDataUrl: png,
    fetchImpl: async (input) => {
      const url = String(input);
      if (url.endsWith('/sdcpp/v1/capabilities')) {
        return jsonResponse({ ...capability, features_by_mode: { vid_gen: { high_noise: true, init_image: false } } });
      }
      throw new Error('Video submission must not start for unsupported image conditioning.');
    },
  }), /LOCAL_VIDEO_INIT_IMAGE_UNSUPPORTED/);

  await assert.rejects(generateLocalDiffusionVideo({
    baseUrl: 'http://127.0.0.1:8368',
    prompt: 'A character walks.',
    initImageDataUrl: 'data:image/png;base64,not-valid',
    fetchImpl: async () => { throw new Error('Invalid image must be rejected before network access.'); },
  }), /LOCAL_VIDEO_INIT_IMAGE_INVALID/);
});

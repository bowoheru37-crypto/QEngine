import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { bindResponseAbort, throwIfAborted, withAbortSignal, withTransientRetry } from './requestLifecycle.ts';

test('transient failures retry within the configured bounded schedule', async () => {
  let calls = 0;
  const retries: number[] = [];
  const result = await withTransientRetry(async () => {
    calls += 1;
    if (calls < 2) throw new Error('503 UNAVAILABLE');
    return 'ok';
  }, { delaysMs: [0, 0], onRetry: (attempt) => retries.push(attempt) });

  assert.equal(result, 'ok');
  assert.equal(calls, 2);
  assert.deepEqual(retries, [1]);
});

test('non-transient failures are not retried', async () => {
  let calls = 0;
  await assert.rejects(
    withTransientRetry(async () => {
      calls += 1;
      throw new Error('INVALID_ARGUMENT');
    }, { delaysMs: [0, 0] }),
    /INVALID_ARGUMENT/
  );
  assert.equal(calls, 1);
});

test('request cancellation interrupts retry backoff and prevents another attempt', async () => {
  const controller = new AbortController();
  let calls = 0;
  const pending = withTransientRetry(async () => {
    calls += 1;
    throw new Error('503 UNAVAILABLE');
  }, { signal: controller.signal, delaysMs: [1000, 1000] });

  setTimeout(() => controller.abort(new Error('CLIENT_DISCONNECTED')), 10);
  await assert.rejects(pending, /CLIENT_DISCONNECTED/);
  assert.equal(calls, 1);
});

test('aborted operations are surfaced as deadline errors when the signal timed out', () => {
  const controller = new AbortController();
  const timeoutError = new Error('timeout');
  timeoutError.name = 'TimeoutError';
  controller.abort(timeoutError);
  assert.throws(() => throwIfAborted(controller.signal), /DEADLINE_EXCEEDED/);
});

test('an already-aborted signal prevents the operation from starting', async () => {
  const controller = new AbortController();
  controller.abort(new Error('CLIENT_DISCONNECTED'));
  let calls = 0;
  await assert.rejects(
    withTransientRetry(async () => {
      calls += 1;
      return 'unexpected';
    }, { signal: controller.signal }),
    /CLIENT_DISCONNECTED/
  );
  assert.equal(calls, 0);
});


test('an in-flight operation stops being awaited immediately after abort', async () => {
  const controller = new AbortController();
  let settled = false;
  const neverSettlingOperation = new Promise<string>(() => {});
  const pending = withAbortSignal(neverSettlingOperation, controller.signal).finally(() => {
    settled = true;
  });

  controller.abort(new Error('CLIENT_DISCONNECTED'));
  await assert.rejects(pending, /CLIENT_DISCONNECTED/);
  assert.equal(settled, true);
});


test('response close aborts work when the client disconnects before completion', () => {
  class FakeResponse extends EventEmitter {
    writableEnded = false;
  }
  const response = new FakeResponse();
  const binding = bindResponseAbort(response);
  response.emit('close');

  assert.equal(binding.signal.aborted, true);
  assert.equal((binding.signal.reason as Error).message, 'CLIENT_DISCONNECTED');
  binding.dispose();
});

test('a normally ended response does not abort its completed request', () => {
  class FakeResponse extends EventEmitter {
    writableEnded = true;
  }
  const response = new FakeResponse();
  const binding = bindResponseAbort(response);
  response.emit('close');

  assert.equal(binding.signal.aborted, false);
  binding.dispose();
});

test('disposing response binding removes its close listener', () => {
  class FakeResponse extends EventEmitter {
    writableEnded = false;
  }
  const response = new FakeResponse();
  const binding = bindResponseAbort(response);
  binding.dispose();
  response.emit('close');

  assert.equal(binding.signal.aborted, false);
  assert.equal(response.listenerCount('close'), 0);
});

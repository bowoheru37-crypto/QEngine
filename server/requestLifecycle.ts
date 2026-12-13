export function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const reason = signal.reason;
  if (reason instanceof Error && reason.name === 'TimeoutError') {
    throw new Error('DEADLINE_EXCEEDED');
  }
  if (reason instanceof Error) throw reason;
  throw new Error('REQUEST_ABORTED');
}

function delayWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal);
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      try {
        throwIfAborted(signal);
      } catch (err) {
        reject(err);
      }
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withTransientRetry<T>(
  fn: (signal?: AbortSignal) => Promise<T>,
  options: {
    onRetry?: (attempt: number) => void;
    signal?: AbortSignal;
    delaysMs?: readonly number[];
  } = {}
): Promise<T> {
  const delays = options.delaysMs ?? [1500, 3000];
  let lastErr: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    throwIfAborted(options.signal);
    try {
      return await fn(options.signal);
    } catch (err) {
      if (options.signal?.aborted) throwIfAborted(options.signal);
      lastErr = err;
      const message = err instanceof Error ? err.message : String(err);
      const isTransient = /UNAVAILABLE|503|500|INTERNAL|ECONNRESET|ETIMEDOUT/i.test(message);
      if (!isTransient || attempt === delays.length) throw err;
      options.onRetry?.(attempt + 1);
      await delayWithSignal(delays[attempt], options.signal);
    }
  }

  throw lastErr;
}


/**
 * Stops awaiting an operation immediately when its owning request is aborted.
 * The operation should also receive the same signal so its underlying I/O can cancel.
 */
export function withAbortSignal<T>(operation: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return operation;
  if (signal.aborted) {
    try {
      throwIfAborted(signal);
    } catch (err) {
      return Promise.reject(err);
    }
  }

  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      try {
        throwIfAborted(signal);
      } catch (err) {
        reject(err);
      }
    };

    signal.addEventListener('abort', onAbort, { once: true });
    operation.then(
      (value) => { cleanup(); resolve(value); },
      (err) => { cleanup(); reject(err); }
    );
    if (signal.aborted) onAbort();
  });
}


export interface ResponseCloseSource {
  readonly writableEnded: boolean;
  on(event: 'close', listener: () => void): unknown;
  off(event: 'close', listener: () => void): unknown;
}

/** Abort work when the owning HTTP response closes before it has finished. */
export function bindResponseAbort(response: ResponseCloseSource): {
  signal: AbortSignal;
  dispose: () => void;
} {
  const controller = new AbortController();
  const onClose = () => {
    if (!response.writableEnded) controller.abort(new Error('CLIENT_DISCONNECTED'));
  };
  response.on('close', onClose);
  return {
    signal: controller.signal,
    dispose: () => response.off('close', onClose),
  };
}

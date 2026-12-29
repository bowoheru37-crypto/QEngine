import assert from 'node:assert/strict';
import test from 'node:test';

type UserFacingErrorMapper = (error: unknown, fallback?: string) => string;

async function loadMapper(): Promise<UserFacingErrorMapper> {
  const modulePath: string = './userFacingErrors';
  const loaded = await import(modulePath).catch(() => ({})) as {
    getUserFacingErrorMessage?: UserFacingErrorMapper;
  };
  assert.equal(
    typeof loaded.getUserFacingErrorMessage,
    'function',
    'getUserFacingErrorMessage must exist before UI error paths use it',
  );
  return loaded.getUserFacingErrorMessage as UserFacingErrorMapper;
}

test('maps Firestore JSON payloads without exposing account metadata or document paths', async () => {
  const getUserFacingErrorMessage = await loadMapper();
  const payload = new Error(JSON.stringify({
    error: 'FirebaseError: Missing or insufficient permissions.',
    operationType: 'update',
    path: 'games/test-game',
    authInfo: {
      userId: 'test-user-123',
      email: 'test@example.invalid',
      providerInfo: [{ providerId: 'google.com', email: 'test@example.invalid' }],
    },
  }));
  const message = getUserFacingErrorMessage(payload, 'Game belum dapat disimpan ke Cloud.');

  assert.equal(message, 'Anda tidak memiliki izin untuk melakukan tindakan ini.');
  assert.doesNotMatch(message, /test-user-123|test@example\.invalid|games\/test-game|FirebaseError/i);
});

test('maps known Firestore network and authentication codes to concise Indonesian guidance', async () => {
  const getUserFacingErrorMessage = await loadMapper();

  assert.equal(
    getUserFacingErrorMessage({ code: 'unavailable', message: 'Service unavailable' }, 'Gagal menyimpan game.'),
    'Layanan Cloud tidak dapat dijangkau. Periksa koneksi lalu coba lagi.',
  );
  assert.equal(
    getUserFacingErrorMessage({ code: 'unauthenticated', message: 'Missing auth token' }, 'Gagal menyimpan game.'),
    'Sesi Anda perlu diperbarui. Masuk kembali lalu coba lagi.',
  );
});

test('keeps safe, localized validation messages and maps oversized Cloud documents', async () => {
  const getUserFacingErrorMessage = await loadMapper();

  assert.equal(
    getUserFacingErrorMessage(new Error('Silakan login dengan Google terlebih dahulu.'), 'Gagal menyimpan game.'),
    'Silakan login dengan Google terlebih dahulu.',
  );
  assert.equal(
    getUserFacingErrorMessage(new Error('Ukuran htmlGame (181 KB) melebihi batas Cloud Firestore 180 KB.'), 'Gagal menyimpan game.'),
    'Paket game terlalu besar untuk disimpan ke Cloud. Kurangi aset atau ekspor secara lokal.',
  );
});

test('uses the contextual fallback for unknown technical exceptions and stack traces', async () => {
  const getUserFacingErrorMessage = await loadMapper();
  const fallback = 'Game belum dapat diperbarui. Silakan coba lagi.';

  assert.equal(
    getUserFacingErrorMessage(new Error('TypeError: Cannot read properties of undefined at /api/games/refine'), fallback),
    fallback,
  );
  assert.equal(
    getUserFacingErrorMessage(new Error(JSON.stringify({ error: 'INTERNAL_SERVER_ERROR', path: '/users/test-user' })), fallback),
    fallback,
  );
});

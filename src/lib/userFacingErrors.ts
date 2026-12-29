type ErrorRecord = Record<string, unknown>;

const DEFAULT_FALLBACK = 'Permintaan belum dapat diproses. Silakan coba lagi.';

function isRecord(value: unknown): value is ErrorRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function extractErrorParts(error: unknown): { message: string; code: string } {
  let message = '';
  let code = '';

  if (error instanceof Error) {
    message = error.message.trim();
    code = readString((error as Error & { code?: unknown }).code);
  } else if (typeof error === 'string') {
    message = error.trim();
  } else if (isRecord(error)) {
    message = readString(error.message) || readString(error.error);
    code = readString(error.code);
  }

  if (message.startsWith('{')) {
    try {
      const payload: unknown = JSON.parse(message);
      if (isRecord(payload)) {
        const nestedError = readString(payload.error);
        const nestedMessage = readString(payload.message);
        message = nestedError || nestedMessage || message;
        code = readString(payload.code) || code;
      }
    } catch {
      // Keep the original text for classification; never render it directly.
    }
  }

  return { message, code };
}

function mapKnownError(message: string, code: string): string | null {
  const source = `${code} ${message}`;

  if (/permission-denied|missing or insufficient permissions/i.test(source)) {
    return 'Anda tidak memiliki izin untuk melakukan tindakan ini.';
  }
  if (/unauthenticated|auth\/(?:user-token-expired|requires-recent-login|invalid-credential)/i.test(source)) {
    return 'Sesi Anda perlu diperbarui. Masuk kembali lalu coba lagi.';
  }
  if (/auth\/unauthorized-domain/i.test(source)) {
    return 'Domain aplikasi belum diizinkan untuk login Google. Hubungi administrator aplikasi.';
  }
  if (/unavailable|deadline-exceeded|network-request-failed|failed to fetch|network error/i.test(source)) {
    return 'Layanan Cloud tidak dapat dijangkau. Periksa koneksi lalu coba lagi.';
  }
  if (/resource-exhausted|quota exceeded|too many requests/i.test(source)) {
    return 'Batas penggunaan layanan tercapai. Coba lagi nanti.';
  }
  if (/not-found/i.test(source)) {
    return 'Data yang diminta tidak ditemukan. Muat ulang lalu coba lagi.';
  }
  if (/failed-precondition|aborted/i.test(source)) {
    return 'Data berubah atau belum siap diperbarui. Muat ulang lalu coba lagi.';
  }
  if (/invalid-argument/i.test(source)) {
    return 'Data yang dikirim belum valid. Periksa kembali lalu coba lagi.';
  }
  if (/htmlGame.{0,80}melebihi batas|melebihi batas.{0,80}(?:Cloud Firestore|dokumen Cloud)/i.test(source)) {
    return 'Paket game terlalu besar untuk disimpan ke Cloud. Kurangi aset atau ekspor secara lokal.';
  }

  return null;
}

function isSafeLocalizedMessage(message: string): boolean {
  if (!message || message.length > 220 || /[\r\n{}<>]/.test(message)) return false;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(message)) return false;
  if (/https?:\/\/|(?:^|\s)\/(?:api|users|games|assets)\//i.test(message)) return false;
  if (/\b(?:FirebaseError|FirestoreError|TypeError|ReferenceError|SyntaxError|stack trace|permission-denied|unauthenticated|unavailable|deadline-exceeded|resource-exhausted|invalid-argument|failed-precondition|not-found|userId|uid|providerData|VITE_[A-Z0-9_]+|FIREBASE_[A-Z0-9_]+|QENGINE_[A-Z0-9_]+|GEMINI_[A-Z0-9_]+|OPENAI_[A-Z0-9_]+)\b/i.test(message)) return false;
  if (/\b(?:at\s+\w+\s*\(|line\s+\d+|chunk-[a-z0-9]+|\.tsx?:\d+:\d+)\b/i.test(message)) return false;
  if (/^[A-Z0-9_:-]+$/.test(message)) return false;
  return true;
}

/**
 * Converts internal exceptions and API payloads to concise user-facing copy.
 * Structured SDK payloads are classified without exposing their path or auth metadata.
 */
export function getUserFacingErrorMessage(
  error: unknown,
  fallback = DEFAULT_FALLBACK,
): string {
  const safeFallback = isSafeLocalizedMessage(fallback) ? fallback : DEFAULT_FALLBACK;
  const { message, code } = extractErrorParts(error);
  if (!message && !code) return safeFallback;

  const mapped = mapKnownError(message, code);
  if (mapped) return mapped;
  return isSafeLocalizedMessage(message) ? message : safeFallback;
}

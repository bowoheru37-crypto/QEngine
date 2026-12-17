/**
 * Shared formatter for Google / Firebase Authentication sign-in & sign-out errors
 * so UI entry points can display actionable guidance without importing Firebase SDK eagerly.
 */

export function isRunningInEmbeddedFrame(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function buildStandaloneAuthUrl(currentHref?: string): string {
  const fallback = currentHref || (typeof window !== 'undefined' ? window.location.href : '/');
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
    const url = new URL(fallback, base);
    url.searchParams.set('auth_gate', '1');
    return url.toString();
  } catch {
    return '?auth_gate=1';
  }
}

function extractAuthCode(error: unknown): string {
  return error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
}

export function shouldOfferStandaloneTabForAuthError(error: unknown): boolean {
  const code = extractAuthCode(error);
  if (
    [
      'auth/iframe-auth-unavailable',
      'auth/popup-blocked',
      'auth/web-storage-unsupported',
      'auth/network-request-failed',
      'auth/internal-error',
    ].includes(code)
  ) {
    return isRunningInEmbeddedFrame() || code === 'auth/web-storage-unsupported';
  }
  return isRunningInEmbeddedFrame();
}

export function getGoogleAuthErrorMessage(error: unknown): string {
  const code = extractAuthCode(error);
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'domain ini';
  const embedded = isRunningInEmbeddedFrame();

  if (code === 'auth/iframe-auth-unavailable') {
    return 'Browser pratinjau memblokir pop-up atau cookie Google Sign-In di dalam frame. Klik "Buka di Tab Browser Utama" di bawah untuk login dengan aman.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Domain "${hostname}" belum diizinkan di Firebase Console > Authentication > Settings > Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Provider Google belum diaktifkan di Firebase Console > Authentication > Sign-in method.';
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/api-key-not-valid.-please-pass-a-valid-api-key.') {
    return 'Firebase API key tidak valid atau belum tersedia pada build aplikasi ini.';
  }
  if (code === 'auth/popup-blocked') {
    return embedded
      ? 'Pop-up login diblokir oleh frame pratinjau. Klik "Buka di Tab Browser Utama" di bawah atau izinkan pop-up.'
      : 'Pop-up login diblokir oleh browser. Izinkan pop-up lalu klik Masuk dengan Google lagi.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela login Google ditutup sebelum selesai. Klik "Masuk dengan Google" untuk mencoba lagi.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Permintaan login sebelumnya dibatalkan karena ada permintaan baru. Silakan coba lagi.';
  }
  if (code === 'auth/timeout' || code === 'auth/sign-in-timeout') {
    return 'Proses login Google melebihi batas waktu di perangkat ini. Coba ulangi atau buka di tab browser utama.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'Cookie atau penyimpanan browser diblokir. Aktifkan cookie atau klik "Buka di Tab Browser Utama" untuk login.';
  }
  if (code === 'auth/network-request-failed') {
    return embedded
      ? 'Koneksi ke Google/Firebase gagal di dalam frame pratinjau. Periksa jaringan/AdBlocker atau klik "Buka di Tab Browser Utama" untuk login.'
      : 'Koneksi ke Google/Firebase gagal. Periksa jaringan, DNS/VPN, atau pemblokir iklan lalu coba kembali.';
  }
  if (code === 'auth/user-token-expired' || code === 'auth/requires-recent-login' || code === 'auth/invalid-credential') {
    return 'Sesi kredensial Google telah kedaluwarsa. Klik "Masuk dengan Google" untuk menyegarkan sesi.';
  }
  if (code === 'auth/account-exists-with-different-credential' || code === 'auth/credential-already-in-use') {
    return 'Email Google ini sudah terdaftar dengan metode masuk berbeda. Gunakan metode masuk sebelumnya.';
  }
  if (code === 'auth/missing-or-invalid-nonce') {
    return 'Token keamanan OAuth tidak cocok atau kedaluwarsa. Klik "Masuk dengan Google" untuk mencoba ulang.';
  }
  if (code === 'auth/user-disabled') {
    return 'Akun Google ini dinonaktifkan pada proyek Firebase ini.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login gagal. Tunggu sebentar lalu coba lagi.';
  }
  if (code === 'auth/internal-error') {
    return 'Terjadi kesalahan internal pada layanan Google/Firebase Auth. Coba muat ulang atau buka di tab browser utama.';
  }
  if (code) return `Login Google gagal (${code}).`;

  const message = error instanceof Error ? error.message.trim() : '';
  if (message.includes('FIREBASE_PROJECT_NOT_CONFIGURED')) {
    return 'Server backend belum memiliki FIREBASE_PROJECT_ID untuk memverifikasi token Google.';
  }
  if (message.includes('AUTH_CERTS_UNAVAILABLE')) {
    return 'Server sementara tidak dapat mengambil sertifikat verifikasi Google. Coba lagi sebentar.';
  }
  if (message.includes('EMAIL_UNVERIFIED')) {
    return 'Akun Google Anda belum memiliki status email terverifikasi.';
  }
  if (message.includes('Firebase configuration is incomplete')) {
    return 'Konfigurasi VITE_FIREBASE_* belum lengkap pada environment build aplikasi.';
  }
  return message
    ? `Login Google gagal: ${message.slice(0, 160)}`
    : 'Login Google gagal. Periksa konfigurasi Firebase dan koneksi jaringan.';
}

export function getGoogleSignOutErrorMessage(error: unknown): string {
  const code = extractAuthCode(error);
  if (code === 'auth/network-request-failed') {
    return 'Sesi lokal dibersihkan, tetapi sinkronisasi logout jaringan gagal karena koneksi terputus.';
  }
  if (code) {
    return `Sesi lokal dibersihkan, namun layanan autentikasi melaporkan (${code}).`;
  }
  const message = error instanceof Error ? error.message.trim() : '';
  return message
    ? `Sesi lokal dibersihkan dengan peringatan: ${message.slice(0, 140)}`
    : 'Sesi lokal dibersihkan.';
}

/**
 * Shared formatter for Google / Firebase Authentication errors so UI entry points
 * can display actionable guidance without importing the Firebase Auth SDK eagerly.
 */
export function getGoogleAuthErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code === 'auth/unauthorized-domain') {
    return 'Domain GitHub Pages belum diizinkan di Firebase Authentication > Settings > Authorized domains.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Provider Google belum diaktifkan di Firebase Authentication > Sign-in method.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'Firebase API key tidak valid atau belum tersedia pada build produksi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up login diblokir oleh browser. Gunakan pengalihan halaman Google atau izinkan pop-up.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi ke Google/Firebase gagal. Periksa jaringan lalu coba kembali.';
  }
  if (code) return `Login Google gagal (${code}).`;
  return error instanceof Error
    ? `Login Google gagal: ${error.message.slice(0, 140)}`
    : 'Login Google gagal. Periksa konfigurasi Firebase.';
}

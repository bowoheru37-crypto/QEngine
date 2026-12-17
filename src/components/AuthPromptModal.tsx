import React, { useEffect, useMemo } from 'react';
import { AlertCircle, ExternalLink, Globe, KeyRound, Loader2, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { isStaticPagesWithoutBackend } from '../lib/apiBase';
import { buildStandaloneAuthUrl, isRunningInEmbeddedFrame } from '../lib/authErrors';

export interface AuthPromptModalProps {
  open: boolean;
  signingIn: boolean;
  firebaseConfigured: boolean;
  alreadyAuthenticated?: boolean;
  pendingPromptPreview?: string;
  errorMessage?: string | null;
  showStandaloneFallback?: boolean;
  onGoogleSignIn: () => void;
  onCancelSigningIn?: () => void;
  onClose: () => void;
}

/**
 * Responsive Google OAuth 2.0 Sign-In / Sign-Up modal.
 * Adapts to narrow phones (280px–360px+), short landscape viewports, and safe-area insets
 * with zero horizontal or vertical overflow, resilient error recovery, and GitHub Pages support.
 */
export const AuthPromptModal: React.FC<AuthPromptModalProps> = ({
  open,
  signingIn,
  firebaseConfigured,
  alreadyAuthenticated = false,
  pendingPromptPreview,
  errorMessage,
  showStandaloneFallback = false,
  onGoogleSignIn,
  onCancelSigningIn,
  onClose,
}) => {
  const embeddedFrame = useMemo(() => isRunningInEmbeddedFrame(), []);
  const standaloneUrl = useMemo(() => buildStandaloneAuthUrl(), []);
  const staticPagesMode = useMemo(() => isStaticPagesWithoutBackend(), []);
  const canOpenStandalone = embeddedFrame || showStandaloneFallback;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (signingIn) {
          onCancelSigningIn?.();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, signingIn, onCancelSigningIn, onClose]);

  if (!open) return null;

  const handleDismiss = () => {
    if (signingIn) {
      onCancelSigningIn?.();
      return;
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qengine-auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !signingIn) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-start sm:justify-center overflow-y-auto overflow-x-hidden overscroll-contain bg-black/70 backdrop-blur-xs px-2.5 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:p-4"
    >
      <div
        data-testid="auth-prompt-card"
        className="my-auto w-full max-w-[min(100%,26rem)] max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden overscroll-contain rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-3.5 sm:p-6 shadow-2xl space-y-3 sm:space-y-4"
      >
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span className="w-9 h-9 rounded-xl bg-[#a4f36c]/20 text-emerald-700 dark:text-[#a4f36c] grid place-items-center shrink-0 mt-0.5">
              <KeyRound className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id="qengine-auth-modal-title"
                className="text-sm sm:text-base font-extrabold tracking-tight leading-snug break-words [overflow-wrap:anywhere]"
              >
                {alreadyAuthenticated ? 'Siapkan API Key Akun Google' : 'Masuk / Daftar dengan Google'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 break-words leading-snug mt-0.5">
                OAuth 2.0 + Sesi Terpersisten &amp; API Key Pribadi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={signingIn ? 'Batalkan proses login' : 'Tutup dialog login'}
            className="min-h-[40px] min-w-[40px] shrink-0 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pendingPromptPreview && (
          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-2.5 sm:p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-[#a4f36c]" />
              <span className="min-w-0 break-words">Prompt game Anda siap dijalankan setelah login:</span>
            </div>
            <p className="text-xs font-medium line-clamp-2 text-slate-700 dark:text-slate-200 break-words [overflow-wrap:anywhere]">
              {pendingPromptPreview}
            </p>
          </div>
        )}

        <ul className="space-y-1.5 sm:space-y-2 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <li className="flex items-start gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
              Masuk atau daftar otomatis dengan akun Google Anda beserta API key unik terikat ke UID akun.
            </span>
          </li>
          <li className="flex items-start gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
              Sesi terjaga aman di cookie HttpOnly &amp; localStorage agar tidak perlu login ulang saat halaman di-refresh.
            </span>
          </li>
        </ul>

        {staticPagesMode && (
          <div
            role="note"
            className="min-w-0 rounded-xl border border-emerald-300/70 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-start gap-2 leading-relaxed"
          >
            <Globe className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
              Mode GitHub Pages aktif: Login, Signup, Logout, dan Cloud Save Firestore langsung siap digunakan. Hubungkan <code className="break-all font-mono">VITE_QENGINE_API_BASE_URL</code> untuk AI Generator penuh.
            </span>
          </div>
        )}

        {!firebaseConfigured && (
          <div
            role="note"
            className="min-w-0 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-200 break-words [overflow-wrap:anywhere]"
          >
            Konfigurasi <code className="break-all font-mono">VITE_FIREBASE_*</code> belum diisi pada <code className="font-mono">.env</code> atau GitHub Actions Variables/Secrets. Lengkapi variabel Firebase Web App untuk mengaktifkan Google Sign-In live.
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            aria-live="assertive"
            className="min-w-0 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-200 space-y-2"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-300" />
              <p className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] leading-relaxed">{errorMessage}</p>
            </div>
            {canOpenStandalone && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-700 bg-white/80 dark:bg-[#090d18] text-rose-800 dark:text-rose-100 font-semibold inline-flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug hover:border-[#a4f36c]"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Buka di Tab Browser Utama</span>
              </a>
            )}
          </div>
        )}

        <div className="space-y-2 pt-0.5">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn || !firebaseConfigured}
            className="w-full min-h-[46px] px-3 sm:px-4 py-2.5 rounded-xl bg-[#a4f36c] text-[#09121e] font-bold text-sm inline-flex items-center justify-center gap-2 text-center whitespace-normal leading-snug hover:opacity-90 disabled:opacity-45 transition-opacity"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                <span>Menyiapkan sesi Google...</span>
              </>
            ) : errorMessage ? (
              <>
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>Coba Masuk Lagi dengan Google</span>
              </>
            ) : alreadyAuthenticated ? (
              <>
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Siapkan Ulang API Key &amp; Lanjutkan</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>Masuk dengan Google</span>
              </>
            )}
          </button>

          {canOpenStandalone && !errorMessage && firebaseConfigured && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 text-center whitespace-normal leading-snug hover:border-[#a4f36c]"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Buka di Tab Browser Utama untuk Login</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-normal leading-snug"
          >
            {signingIn ? 'Batalkan Proses Login' : 'Batal'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthPromptModal;

import React, { useEffect } from 'react';
import { KeyRound, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';

export interface AuthPromptModalProps {
  open: boolean;
  signingIn: boolean;
  firebaseConfigured: boolean;
  pendingPromptPreview?: string;
  errorMessage?: string | null;
  onGoogleSignIn: () => void;
  onClose: () => void;
}

/**
 * Modal triggered when an unauthenticated user attempts to submit a prompt to generate a game.
 * Handles Google OAuth 2.0 Sign-In before provisioning a personal QEngine API key and resuming generation.
 */
export const AuthPromptModal: React.FC<AuthPromptModalProps> = ({
  open,
  signingIn,
  firebaseConfigured,
  pendingPromptPreview,
  errorMessage,
  onGoogleSignIn,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !signingIn) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, signingIn, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qengine-auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#a4f36c]/20 text-emerald-700 dark:text-[#a4f36c] grid place-items-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </span>
            <div>
              <h2 id="qengine-auth-modal-title" className="text-base font-extrabold tracking-tight">
                Masuk Google untuk Membuat Game
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                OAuth 2.0 + API Key Pribadi Otomatis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={signingIn}
            aria-label="Tutup dialog login"
            className="min-h-[40px] min-w-[40px] grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pendingPromptPreview && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-[#a4f36c]" />
              <span>Prompt game Anda siap dijalankan setelah login:</span>
            </div>
            <p className="text-xs font-medium line-clamp-2 text-slate-700 dark:text-slate-200">
              {pendingPromptPreview}
            </p>
          </div>
        )}

        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0 mt-0.5" />
            <span>
              Login dengan akun Google Anda masing-masing; sistem otomatis membuat API key unik terikat ke UID akun Anda.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0 mt-0.5" />
            <span>
              API key di-hash (HMAC-SHA256) sebelum disimpan di Firestore dan melindungi semua request agen Planner, Coder, Artist, Audio, Tester, dan Optimizer.
            </span>
          </li>
        </ul>

        {!firebaseConfigured && (
          <div
            role="note"
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200"
          >
            Konfigurasi <code>VITE_FIREBASE_*</code> belum diisi pada <code>.env</code>. Lengkapi variabel Firebase Web App di <code>.env</code> untuk mengaktifkan Google Sign-In live.
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={signingIn || !firebaseConfigured}
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#a4f36c] text-[#09121e] font-bold text-sm inline-flex items-center justify-center gap-2.5 hover:opacity-90 disabled:opacity-45 transition-opacity"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyiapkan sesi &amp; API key...</span>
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
          <button
            type="button"
            onClick={onClose}
            disabled={signingIn}
            className="w-full min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthPromptModal;

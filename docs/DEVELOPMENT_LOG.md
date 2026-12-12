

### 2026-12-13 — Audit awal redundansi source React

- Scope: audit struktur website pada `main`; mulai konsolidasi web/PWA pada branch `refactor/unify-web-pwa-src`. Tidak menyentuh source Godot.
- Temuan arsitektur: repository memiliki dua runtime website terpisah. Root `index.html` menjalankan Vite/React dari `src/main.tsx`; GitHub Pages dan E2E lama justru menjalankan `apps/qengine-prompt-studio/` sebagai static HTML/JS. Kedua runtime belum terkonsolidasi dan workflow belum menguji/build aplikasi React root.
- Pemeriksaan dependency: `src/main.tsx` menggunakan `src/App.tsx` dan `src/components/ErrorBoundary.tsx`. `src/App.tsx` tidak mengimpor `PromptStudioView.tsx`, `ArcadeView.tsx`, atau `GodotExplorerView.tsx`; pencarian source tidak menemukan consumer. Ketiga komponen tersebut tidak menjadi bagian dari entry graph aplikasi.
- Files removed on branch: `src/components/PromptStudioView.tsx`, `src/components/ArcadeView.tsx`, `src/components/GodotExplorerView.tsx`. Penghapusan terbatas pada komponen orphan yang tidak diimpor entry app; `ErrorBoundary.tsx` tetap dipertahankan.
- Commits: `7617c9e6ba4ad07983720cb405b095a1937232cf`, `3828a7d4edf26680583d91e73a11da41ca0e463d`, `bdad33ba4aa661e12ad83e0a79e8d0275e522df2`.
- Validation: belum menjalankan build/typecheck/E2E setelah penghapusan. Workflow yang ada saat audit hanya memeriksa static app; belum membuktikan root Vite app.
- Keputusan cleanup: `engine/godot/`, `Compressedfile.zip`, aset proof, konfigurasi Firebase/server, dan static PWA belum dihapus. Masing-masing masih memiliki fungsi, provenance, atau perlu migrasi dan verifikasi sebelum penghapusan.
- Blocker/next: integrasikan fitur Prompt Studio static ke aplikasi React utama; pindahkan manifest, ikon, offline fallback, dan service worker ke public/root Vite build; ubah deployment dan Playwright agar menguji `dist/`; verifikasi build, typecheck, E2E desktop/mobile, Lighthouse, lalu baru hapus runtime static lama jika seluruh fungsi telah ter-cover.

import React from 'react';
import { X } from 'lucide-react';

export function ProofGallery({ onClose }: { onClose: () => void }) {
  const shots = [
    { title: '1. Layar Prompt Minimalis', src: `${import.meta.env.BASE_URL}proof/screen_1b_prompt_filled.png` },
    { title: '2. Loading Progress 3 Tahap', src: `${import.meta.env.BASE_URL}proof/screen_2_loading.png` },
    { title: '3. Layar Mulai Nebula Vanguard 3D', src: `${import.meta.env.BASE_URL}proof/screen_3_start_3d.png` },
    { title: '4. Gameplay 3D Aktif & Skor Naik', src: `${import.meta.env.BASE_URL}proof/screen_4_gameplay_3d.png` },
    { title: '5. Menu Ekspor Godot 4 (.zip) & HTML5', src: `${import.meta.env.BASE_URL}proof/screen_5_godot_menu.png` },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-[#090d18] text-[#edf3ff] flex flex-col">
      <header className="h-12 shrink-0 px-3 border-b border-slate-800 flex items-center justify-between">
        <span className="text-sm font-bold text-[#a4f36c] truncate">Bukti Uji 3D (Portret 360×740)</span>
        <button type="button" onClick={onClose} aria-label="Tutup bukti" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-5 max-w-2xl mx-auto w-full pb-safe">
        <section className="rounded-2xl border border-slate-800 bg-[#0e1625] p-3.5 space-y-2">
          <h2 className="text-sm font-bold">Video Proses Workflow (00:00 – 02:29)</h2>
          <p className="text-xs text-slate-400">Rekaman utuh dari 1 prompt, loading 3 tahap, Nebula Vanguard 3D aktif (skor 0 → 646+, 0 error), hingga menu ekspor Godot 4.</p>
          <video controls playsInline preload="metadata" src={`${import.meta.env.BASE_URL}proof/workflow_3d_portrait.webm`} onError={(event) => { event.currentTarget.hidden = true; const fallback = event.currentTarget.nextElementSibling; if (fallback) fallback.removeAttribute("hidden"); }} className="w-full max-h-[65dvh] rounded-xl bg-black border border-slate-700" /><p hidden role="status" className="text-xs text-amber-300">Video bukti belum dapat diputar pada browser ini.</p>
        </section>
        {shots.map((shot) => <section key={shot.src} className="rounded-2xl border border-slate-800 bg-[#0e1625] p-3.5 space-y-2"><h3 className="text-sm font-semibold">{shot.title}</h3><img src={shot.src} alt={shot.title} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; const fallback = event.currentTarget.nextElementSibling; if (fallback) fallback.removeAttribute("hidden"); }} className="w-full h-auto rounded-xl border border-slate-700" /><p hidden role="status" className="text-xs text-amber-300">Gambar bukti tidak tersedia: {shot.src}</p></section>)}
      </div>
    </div>
  );
}
export default ProofGallery;

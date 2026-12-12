import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Play, RotateCcw } from 'lucide-react';

interface PromptStudioViewProps {
  onSendToGenerator: (promptText: string) => void;
}

const DEVICES = [
  'Android smartphone',
  'iPhone / iOS',
  'Android tablet',
  'iPad',
  'Progressive Web App',
  'Foldable device',
];

const QUALITY_OPTIONS = [
  'Performance & battery',
  'Security & privacy',
  'Accessibility',
  'Offline-first & resilience',
  'Testing & CI/CD',
  'Localization',
];

const DEFAULT_FORM = {
  project: 'Aurora Mobile',
  goal: 'Game web & mobile yang cepat, responsif, dan siap dimainkan di layar sentuh maupun desktop.',
  stack: 'Godot Engine 4.8 (GDScript) + Web HTML5',
  appType: 'Game 2D / 3D',
  audience: 'Pemain kasual & mobile gamer',
  features:
    'Menu utama dan kontrol sentuh responsif\nLoop gameplay 60fps dengan partikel dan audio\nSistem skor dan penyimpanan rekor lokal\nMode pause dan restart instan',
  design: 'Kontras tinggi, HUD ringkas, animasi cepat <= 200ms, dukungan light/dark.',
  minOs: 'Android 10 / iOS 15+',
  tier: 'Low-end hingga flagship',
  constraints: '',
  repositoryUrl: '',
  repoContext: '',
  detail: 'Lengkap dan implementable: arsitektur, struktur folder, kode inti, pengujian, dan deployment.',
  devices: ['Android smartphone', 'Progressive Web App'],
  quality: ['Performance & battery', 'Security & privacy', 'Accessibility', 'Testing & CI/CD'],
};

export const PromptStudioView: React.FC<PromptStudioViewProps> = ({ onSendToGenerator }) => {
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem('qengine-prompt-studio-v2');
      if (saved) return { ...DEFAULT_FORM, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FORM;
  });
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('qengine-prompt-studio-v2', JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
  }, [form]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const toggleItem = (field: 'devices' | 'quality', val: string) => {
    setForm((prev: typeof DEFAULT_FORM) => {
      const exists = prev[field].includes(val);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x: string) => x !== val) : [...prev[field], val],
      };
    });
  };

  const generatedPrompt = useMemo(() => {
    const bullets = (items: string[]) =>
      items.length ? items.map((x) => `- ${x}`).join('\n') : '- Belum ditentukan.';
    const features = form.features
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);

    return `# ${form.project || 'Mobile Game Project'} — Engineering Prompt

## 0. Repository & Engine Context
- Repository: ${form.repositoryUrl || 'Gunakan workspace aktif (engine/godot/ & web studio).'}
- Konteks: ${form.repoContext || 'Inspeksi modul Godot (core/input, core/math, drivers/gles3, editor/export) sebelum implementasi.'}

## 1. Ringkasan Produk
- Nama: ${form.project}
- Tujuan: ${form.goal}
- Jenis: ${form.appType}
- Pengguna: ${form.audience || 'Umum'}
- Teknologi: ${form.stack}
- Platform Target:
${bullets(form.devices)}

## 2. Fitur Wajib
${bullets(features)}

## 3. Desain, Perangkat & Kualitas
- Arah visual: ${form.design}
- OS Minimum: ${form.minOs} · Kelas Perangkat: ${form.tier}
- Prioritas kualitas:
${bullets(form.quality)}
- Batasan tambahan: ${form.constraints || 'Tidak ada.'}

## 4. Deliverables
${form.detail}`;
  }, [form]);

  const wordCount = generatedPrompt.trim().split(/\s+/).length;

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      showToast('Prompt berhasil disalin.');
    } catch {
      showToast('Gagal menyalin otomatis. Silakan salin manual.');
    }
  };

  const downloadPrompt = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(form.project || 'qengine').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-prompt.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Prompt berhasil diunduh.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold">Engineering Prompt Builder</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Susun brief teknis terstruktur atau kirim langsung ke One-Prompt Game Generator.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setForm(DEFAULT_FORM);
              showToast('Form dikembalikan ke pengaturan awal.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Nama Proyek</label>
            <input
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Teknologi Utama</label>
            <select
              value={form.stack}
              onChange={(e) => setForm({ ...form, stack: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            >
              <option>Godot Engine 4.8 (GDScript) + Web HTML5</option>
              <option>Web PWA (HTML5 Canvas / WebGL + TypeScript)</option>
              <option>Flutter (Dart)</option>
              <option>React Native (TypeScript)</option>
              <option>Native Android (Kotlin + Jetpack Compose)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Tujuan Aplikasi / Game</label>
          <textarea
            rows={2}
            value={form.goal}
            onChange={(e) => setForm({ ...form, goal: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Target Perangkat</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DEVICES.map((d) => (
              <label
                key={d}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.devices.includes(d)}
                  onChange={() => toggleItem('devices', d)}
                  className="accent-[#a4f36c]"
                />
                <span className="truncate">{d}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Fitur Inti (satu per baris)</label>
          <textarea
            rows={4}
            value={form.features}
            onChange={(e) => setForm({ ...form, features: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">URL Repository (Opsional)</label>
            <input
              type="url"
              value={form.repositoryUrl}
              onChange={(e) => setForm({ ...form, repositoryUrl: e.target.value })}
              placeholder="https://github.com/owner/repo"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Arah Visual & Kontrol</label>
            <input
              value={form.design}
              onChange={(e) => setForm({ ...form, design: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a4f36c]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Fokus Kualitas</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {QUALITY_OPTIONS.map((q) => (
              <label
                key={q}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] px-3 py-2 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.quality.includes(q)}
                  onChange={() => toggleItem('quality', q)}
                  className="accent-[#a4f36c]"
                />
                <span className="truncate">{q}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <aside className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-6 space-y-4 lg:sticky lg:top-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-base">Prompt Preview</h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {wordCount} words · {generatedPrompt.length} chars
          </span>
        </div>

        <pre className="h-80 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words">
          {generatedPrompt}
        </pre>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={copyPrompt}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Prompt
          </button>
          <button
            type="button"
            onClick={downloadPrompt}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Download .txt
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSendToGenerator(`${form.project}: ${form.goal}\nFitur: ${form.features}`)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#a4f36c] text-[#09121e] px-4 py-2.5 text-sm font-bold hover:opacity-90 transition-opacity"
        >
          <Play className="w-4 h-4" />
          Generate Playable Game dari Brief Ini
        </button>

        {toast && <p className="text-xs font-medium text-emerald-600 dark:text-[#a4f36c]">{toast}</p>}
      </aside>
    </div>
  );
};

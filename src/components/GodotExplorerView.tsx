import React, { useState } from 'react';
import { Code2, Cpu, FileCode2, FolderTree } from 'lucide-react';
import type { GodotEcosystemStats } from '../types/game';

interface GodotExplorerViewProps {
  ecosystem: GodotEcosystemStats | null;
  loading: boolean;
  onUseSubsystemPrompt: (subsystemPrompt: string) => void;
}

export const GodotExplorerView: React.FC<GodotExplorerViewProps> = ({
  ecosystem,
  loading,
  onUseSubsystemPrompt,
}) => {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [sourceContent, setSourceContent] = useState<string>('');
  const [loadingSource, setLoadingSource] = useState(false);

  const inspectFile = async (filePath: string) => {
    setSelectedFile(filePath);
    setLoadingSource(true);
    try {
      const rawUrl = `https://raw.githubusercontent.com/bowoheru37-crypto/QEngine/main/${filePath.split('/').map(encodeURIComponent).join('/')}`;
      const res = await fetch(rawUrl, { headers: { Accept: 'text/plain' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSourceContent((await res.text()).slice(0, 12000));
    } catch {
      setSourceContent('Sumber tidak dapat dimuat. Periksa koneksi atau buka file sumber langsung di GitHub.');
    } finally {
      setLoadingSource(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Memindai pohon sumber engine/godot/...
      </div>
    );
  }

  if (!ecosystem) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Data ekosistem engine/godot/ belum tersedia.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total File Godot', value: ecosystem.totalFiles },
          { label: 'C++ Headers (.h)', value: ecosystem.headerFiles },
          { label: 'C++ Sources (.cpp)', value: ecosystem.cppFiles },
          { label: 'GLES3 Shaders (.glsl)', value: ecosystem.glslShaders },
          { label: 'Editor Icons (.svg)', value: ecosystem.editorIcons },
        ].map((stat) => (
          <div
            key={stat.label}
            data-testid={stat.label === "Total File Godot" ? "godot-stat-total-files" : undefined}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums">
              {stat.value.toLocaleString('id-ID')}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Cpu className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c]" />
            <span>Subsistem Terindeks di engine/godot/</span>
          </div>

          <div className="space-y-3">
            {ecosystem.subsystems.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{sub.category}</div>
                    <h3 className="text-base font-bold mt-0.5">{sub.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUseSubsystemPrompt(
                        `Buat game web + Godot 4 yang mengoptimalkan ${sub.name}: ${sub.godotApiHints[0]}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#a4f36c] text-[#09121e] text-xs font-bold hover:opacity-90 whitespace-nowrap shrink-0"
                  >
                    Pakai di Generator
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300">{sub.summary}</p>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">Godot API Patterns:</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {sub.godotApiHints.map((hint) => (
                      <li key={hint}>{hint}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-2">
                  {sub.files.map((filePath) => (
                    <button
                      key={filePath}
                      type="button"
                      onClick={() => inspectFile(filePath)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono transition-colors ${
                        selectedFile === filePath
                          ? 'border-[#a4f36c] bg-[#a4f36c]/15 text-emerald-700 dark:text-[#a4f36c]'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FileCode2 className="w-3 h-3 shrink-0" />
                      <span className="truncate max-w-[230px]">{filePath.replace('engine/godot/', '')}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1625] p-5 space-y-3 lg:sticky lg:top-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Code2 className="w-4 h-4 text-emerald-600 dark:text-[#a4f36c] shrink-0" />
              <span className="text-sm font-bold truncate">
                {selectedFile ? selectedFile : 'Inspektor Source Godot'}
              </span>
            </div>
            <FolderTree className="w-4 h-4 text-slate-400 shrink-0" />
          </div>

          {!selectedFile ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">
              Klik salah satu file <span className="font-mono">.h</span> atau{' '}
              <span className="font-mono">.glsl</span> di sebelah kiri untuk membaca kode sumber asli dari{' '}
              <span className="font-mono">engine/godot/</span>.
            </p>
          ) : loadingSource ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">
              Membaca file sumber...
            </p>
          ) : (
            <pre className="h-[520px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090d18] p-3 text-xs font-mono leading-relaxed whitespace-pre">
              {sourceContent}
            </pre>
          )}
        </aside>
      </div>
    </div>
  );
};

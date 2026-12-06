import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { KOTLIN_PROJECT_FILES, downloadKotlinProjectZip } from '../data/kotlinProjectFiles';

export const AndroidKotlinView: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState(KOTLIN_PROJECT_FILES[1].path);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const activeFile =
    KOTLIN_PROJECT_FILES.find((f) => f.path === selectedPath) ?? KOTLIN_PROJECT_FILES[0];

  const categories = Array.from(new Set(KOTLIN_PROJECT_FILES.map((f) => f.category)));

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      await downloadKotlinProjectZip();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Proyek Android Native (Kotlin · Jetpack Compose · SQLite)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kode sumber Android Studio lengkap menggunakan Kotlin, Jetpack Compose Material 3, Room SQLite lokal, Gemini AI, dan ekspor PDF/Excel — siap diunduh sebagai arsip ZIP.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>{downloading ? 'Menyiapkan ZIP...' : 'Unduh Proyek Android (.zip)'}</span>
        </button>
      </div>

      {/* Ringkasan Arsitektur Android */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-teal-800">Bahasa & UI</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            Kotlin + Jetpack Compose Material 3
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Navigasi bawah responsif, ViewModel + StateFlow reaktif, dan tema bersih untuk guru.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-teal-800">Basis Data Offline</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            SQLite Lokal via AndroidX Room
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Skema relasional identik dengan aplikasi web ini (Siswa, Mapel, Nilai, Deep Learning, AI Cache).
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-teal-800">AI & Ekspor Dokumen</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            Gemini API + PdfDocument & Apache POI
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Analisis otomatis saat online dengan cache SQLite, serta cetak PDF & Excel sepenuhnya offline.
          </p>
        </div>
      </div>

      {/* Explorer & Viewer */}
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12">
        {/* Daftar Berkas */}
        <aside className="border-b border-slate-200 bg-slate-50/70 p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-4">
            {categories.map((cat) => (
              <div key={cat}>
                <div className="px-2 text-xs font-semibold text-slate-500">{cat}</div>
                <div className="mt-1.5 space-y-1">
                  {KOTLIN_PROJECT_FILES.filter((f) => f.category === cat).map((file) => {
                    const isActive = file.path === activeFile.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-mono text-xs transition-colors ${
                          isActive
                            ? 'bg-teal-700 font-semibold text-white'
                            : 'text-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{file.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Pratinjau Kode */}
        <div className="flex flex-col lg:col-span-8">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <span className="truncate font-mono text-xs font-medium text-slate-600">
              {activeFile.path}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin Kode'}</span>
            </button>
          </div>
          <pre className="max-h-[560px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};

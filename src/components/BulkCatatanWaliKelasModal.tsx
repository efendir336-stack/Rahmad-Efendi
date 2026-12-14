import React, { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, RefreshCw, Save, Sparkles, X } from 'lucide-react';
import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  getSemesterLabel,
} from '../types/raport';
import { CatatanBatchItem } from '../db/sqliteService';
import {
  CatatanNameMode,
  CatatanToneStyle,
  extractStudentDisplayName,
  generateBulkCatatanWaliKelas,
} from '../utils/catatanWaliKelasService';
import { useOnlineStatus } from '../hooks/usePWA';
import { postAiJson } from '../utils/aiClient';

interface BulkCatatanWaliKelasModalProps {
  open: boolean;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  onClose: () => void;
  onSaveBatch: (items: CatatanBatchItem[]) => Promise<number>;
  onSaved?: (count: number) => void;
}

export const BulkCatatanWaliKelasModal: React.FC<BulkCatatanWaliKelasModalProps> = ({
  open,
  activeSemester,
  siswaList,
  mapelList,
  nilaiList,
  allNilaiList,
  deepLearningList,
  ekskulSiswaList,
  onClose,
  onSaveBatch,
  onSaved,
}) => {
  const isOnline = useOnlineStatus();
  const [targetMode, setTargetMode] = useState<'all' | 'only_empty'>('all');
  const [tone, setTone] = useState<CatatanToneStyle>('hangat_lengkap');
  const [nameMode, setNameMode] = useState<CatatanNameMode>('panggilan');
  const [variationSeed, setVariationSeed] = useState(0);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const emptyCount = useMemo(
    () => siswaList.filter((s) => !s.catatanWaliKelas?.trim()).length,
    [siswaList]
  );

  const regenerateLocalDrafts = (
    nextTarget = targetMode,
    nextTone = tone,
    nextNameMode = nameMode,
    nextSeed = variationSeed
  ) => {
    const generated = generateBulkCatatanWaliKelas({
      siswaList,
      activeSemester,
      mapelList,
      nilaiList,
      allNilaiList,
      deepLearningList,
      ekskulSiswaList,
      options: {
        tone: nextTone,
        nameMode: nextNameMode,
        variationSeed: nextSeed,
      },
    });
    const nextMap: Record<number, string> = {};
    for (const s of siswaList) {
      if (nextTarget === 'only_empty' && s.catatanWaliKelas?.trim()) {
        nextMap[s.id] = s.catatanWaliKelas;
      } else {
        const match = generated.find((g) => g.siswaId === s.id);
        nextMap[s.id] = match?.catatanWaliKelas ?? '';
      }
    }
    setDrafts(nextMap);
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    regenerateLocalDrafts(targetMode, tone, nameMode, variationSeed);
  }, [open, siswaList]);

  const studentStatsMap = useMemo(() => {
    const map = new Map<number, { avg: number; count: number }>();
    for (const s of siswaList) {
      const scores = nilaiList.filter((n) => n.siswaId === s.id);
      const avg =
        scores.length > 0
          ? scores.reduce((acc, r) => acc + r.nilaiAkhir, 0) / scores.length
          : 0;
      map.set(s.id, { avg, count: scores.length });
    }
    return map;
  }, [siswaList, nilaiList]);

  if (!open) return null;

  const handleGenerateAiBatch = async () => {
    if (!isOnline) {
      setErrorMsg(
        'Perangkat sedang offline. Gunakan variasi otomatis lokal atau sambungkan internet untuk Gemini AI.'
      );
      return;
    }
    const targetStudents =
      targetMode === 'only_empty'
        ? siswaList.filter((s) => !s.catatanWaliKelas?.trim())
        : siswaList;
    if (targetStudents.length === 0) {
      setErrorMsg('Semua siswa sudah memiliki catatan wali kelas.');
      return;
    }

    setAiLoading(true);
    setAiProgress({ done: 0, total: targetStudents.length });
    setErrorMsg(null);
    try {
      const payload = targetStudents.map((s) => {
        const scList = mapelList
          .map((m) => {
            const rec = nilaiList.find((n) => n.siswaId === s.id && n.mapelId === m.id);
            return rec ? { nama: m.nama, nilai: rec.nilaiAkhir, kktp: m.kktp } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        const sorted = [...scList].sort((a, b) => b.nilai - a.nilai);
        const avg =
          scList.length > 0
            ? Number((scList.reduce((acc, x) => acc + x.nilai, 0) / scList.length).toFixed(1))
            : 0;
        const dl = deepLearningList.find((d) => d.siswaId === s.id);
        const ekskulNames = ekskulSiswaList
          .filter((e) => e.siswaId === s.id)
          .map((e) => e.namaKegiatan);
        return {
          siswaId: s.id,
          namaSiswa: extractStudentDisplayName(s.namaLengkap, nameMode),
          rataNilai: avg,
          mapelUnggul: sorted.slice(0, 2).map((x) => x.nama),
          mapelPenguatan: sorted.filter((x) => x.nilai < x.kktp).map((x) => x.nama),
          sakit: s.sakit,
          izin: s.izin,
          alpha: s.alpha,
          ekstrakurikuler: ekskulNames.join(', ') || s.ekstrakurikuler,
          dimensiUnggul: dl?.catatanObservasi || '',
        };
      });

      const CHUNK_SIZE = 8;
      for (let i = 0; i < payload.length; i += CHUNK_SIZE) {
        const chunk = payload.slice(i, i + CHUNK_SIZE);
        const data = await postAiJson<{
          items?: Array<{ siswaId?: number; catatanWaliKelas?: string }>;
        }>('/api/ai/generate-catatan-batch', {
          students: chunk,
          semesterLabel: getSemesterLabel(activeSemester),
          tone,
        });

        if (Array.isArray(data.items)) {
          setDrafts((prev) => {
            const next = { ...prev };
            for (const item of data.items!) {
              if (typeof item.siswaId === 'number' && typeof item.catatanWaliKelas === 'string') {
                next[item.siswaId] = item.catatanWaliKelas.trim();
              }
            }
            return next;
          });
        }

        setAiProgress({
          done: Math.min(i + chunk.length, payload.length),
          total: payload.length,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyusun catatan dengan AI.'
      );
    } finally {
      setAiLoading(false);
      setAiProgress(null);
    }
  };

  const handleSaveAll = async () => {
    if (siswaList.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const items: CatatanBatchItem[] = siswaList.map((s) => ({
        siswaId: s.id,
        catatanWaliKelas: (drafts[s.id] ?? s.catatanWaliKelas ?? '').trim(),
      }));
      const count = await onSaveBatch(items);
      onSaved?.(count);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan catatan wali kelas ke SQLite.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sistem Catatan Wali Kelas Otomatis (Menyebut Nama Siswa)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Menyusun catatan raport personal berdasarkan nilai mapel, Profil Lulusan, ekstrakurikuler, dan ketidakhadiran masing-masing siswa secara otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Panel Pengaturan Gaya & Target */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Target Siswa
              </label>
              <select
                value={targetMode}
                onChange={(e) => {
                  const next = e.target.value as 'all' | 'only_empty';
                  setTargetMode(next);
                  regenerateLocalDrafts(next, tone, nameMode, variationSeed);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">Seluruh Siswa ({siswaList.length})</option>
                <option value="only_empty">
                  Hanya Catatan Kosong ({emptyCount} siswa)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Gaya Bahasa Catatan
              </label>
              <select
                value={tone}
                onChange={(e) => {
                  const next = e.target.value as CatatanToneStyle;
                  setTone(next);
                  regenerateLocalDrafts(targetMode, next, nameMode, variationSeed);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="hangat_lengkap">Hangat, Apresiatif &amp; Lengkap (3 Kalimat)</option>
                <option value="ringkas_padat">Ringkas &amp; Padat Siap Raport (2 Kalimat)</option>
                <option value="motivasi_mendalam">Fokus Karakter &amp; Pembelajaran Mendalam</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700">
                Penyebutan Nama di Catatan
              </label>
              <select
                value={nameMode}
                onChange={(e) => {
                  const next = e.target.value as CatatanNameMode;
                  setNameMode(next);
                  regenerateLocalDrafts(targetMode, tone, next, variationSeed);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="panggilan">Nama Panggilan (Contoh: Aisyah, Bagas)</option>
                <option value="lengkap">Nama Lengkap Siswa</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span className="text-xs text-slate-600">
              Setiap catatan otomatis menyebut nama peserta didik serta merangkum nilai, absensi, dan dimensi Profil Lulusan.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => {
                  const nextSeed = variationSeed + 1;
                  setVariationSeed(nextSeed);
                  regenerateLocalDrafts(targetMode, tone, nameMode, nextSeed);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Variasi Kalimat Baru (Offline)</span>
              </button>

              <button
                type="button"
                disabled={aiLoading || !isOnline}
                onClick={handleGenerateAiBatch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-800 disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                )}
                <span>
                  {aiLoading
                    ? aiProgress
                      ? `Menyusun AI (${aiProgress.done}/${aiProgress.total})...`
                      : 'Menyusun dengan AI...'
                    : 'Sempurnakan dengan Gemini AI'}
                </span>
              </button>
            </div>
          </div>

          {/* Daftar Pratinjau & Edit */}
          <div className="space-y-3">
            {siswaList.map((s, idx) => {
              const stat = studentStatsMap.get(s.id);
              const val = drafts[s.id] ?? '';
              return (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 font-mono text-[11px] font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="text-xs font-bold text-slate-900">{s.namaLengkap}</span>
                        <span className="ml-2 font-mono text-[11px] text-slate-500">
                          NIS {s.nis}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600 tabular-nums">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                        Rata-rata: {stat && stat.count > 0 ? stat.avg.toFixed(1) : '-'}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5">
                        S:{s.sakit} I:{s.izin} A:{s.alpha}
                      </span>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={val}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [s.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-50/40 px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            <span>Catatan otomatis masuk ke Bagian D pada Cetak Raport dan Ekspor PDF/Excel.</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving || siswaList.length === 0}
              onClick={handleSaveAll}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : `Terapkan & Simpan ${siswaList.length} Catatan ke SQLite`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

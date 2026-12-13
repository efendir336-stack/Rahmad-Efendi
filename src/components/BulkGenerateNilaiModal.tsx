import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, RefreshCw, Save, Shuffle, Sparkles, X } from 'lucide-react';
import {
  CapaianKompetensiTemplate,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  formatDeskripsiCapaian,
  getSemesterLabel,
  hitungNilaiAkhir,
  resolveCapaianTemplate,
} from '../types/raport';

export type GenerateNilaiMode = 'random_range' | 'convert_sem1';

export interface GenerateNilaiItem {
  siswaId: number;
  mapelId: number;
  semester: SemesterNumber;
  sumatifAkhir: number;
  deskripsiCapaian: string;
}

interface BulkGenerateNilaiModalProps {
  open: boolean;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  currentSiswa: Siswa;
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  capaianTemplates: CapaianKompetensiTemplate[];
  onClose: () => void;
  onSaveBatch: (items: GenerateNilaiItem[]) => Promise<{ saved: number }>;
  onSaved?: (savedCount: number, modeLabel: string) => void;
}

interface DraftCell {
  score: number;
  sem1Score: number | null;
  preservedExisting: boolean;
}

function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

function clampDelta(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-50, Math.min(50, Math.round(val)));
}

function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function cellKey(siswaId: number, mapelId: number): string {
  return `${siswaId}-${mapelId}`;
}

function buildGeneratedDeskripsi(
  capaianTemplates: CapaianKompetensiTemplate[],
  mapel: MataPelajaran,
  semester: SemesterNumber,
  siswaAgama: string,
  finalScore: number
): string {
  const tpl = resolveCapaianTemplate(capaianTemplates, mapel, semester, siswaAgama);
  if (tpl) {
    return formatDeskripsiCapaian(tpl, finalScore, mapel.kktp, mapel.nama);
  }
  const tp1 = mapel.tujuanPembelajaran[0] || `materi inti ${mapel.nama}`;
  const tp2 = mapel.tujuanPembelajaran[1] || `penerapan konsep ${mapel.nama}`;
  if (semester === 2) {
    if (finalScore >= 88) {
      return `Menunjukkan penguasaan sangat baik pada materi lanjutan ${tp2.toLowerCase()} di semester genap serta mampu mengaplikasikan konsep ${mapel.nama} secara mandiri dan reflektif.`;
    }
    if (finalScore >= mapel.kktp) {
      return `Mencapai ketuntasan belajar pada ${tp2.toLowerCase()}, serta perlu penguatan berkelanjutan dalam menalar soal terapan ${mapel.nama}.`;
    }
    return `Memerlukan pendampingan terarah untuk menuntaskan ${tp2.toLowerCase()} pada pembelajaran ${mapel.nama} semester genap.`;
  }
  if (finalScore >= 88) {
    return `Menunjukkan penguasaan sangat baik pada ${tp1.toLowerCase()} serta konsisten menyelesaikan tugas ${mapel.nama}.`;
  }
  if (finalScore >= mapel.kktp) {
    return `Mencapai ketuntasan belajar pada ${tp1.toLowerCase()}, serta perlu penguatan lanjutan dalam memahami ${tp2.toLowerCase()}.`;
  }
  return `Memerlukan bimbingan terarah pada ${tp1.toLowerCase()} agar mencapai ketuntasan belajar ${mapel.nama}.`;
}

export function buildQuickGenerateNilaiBatch(params: {
  mode: GenerateNilaiMode;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  allNilaiList?: NilaiRecord[];
  capaianTemplates: CapaianKompetensiTemplate[];
  minScore?: number;
  maxScore?: number;
  deltaMin?: number;
  deltaMax?: number;
}): GenerateNilaiItem[] {
  const minScore = clampScore(params.minScore ?? 75);
  const maxScore = clampScore(params.maxScore ?? 94);
  const loLimit = Math.min(minScore, maxScore);
  const hiLimit = Math.max(minScore, maxScore);
  const deltaMin = clampDelta(params.deltaMin ?? 2);
  const deltaMax = clampDelta(params.deltaMax ?? 2);

  const sem1Map = new Map<string, number>();
  (params.allNilaiList ?? [])
    .filter((n) => n.semester === 1)
    .forEach((n) => sem1Map.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir));

  const items: GenerateNilaiItem[] = [];
  for (const s of params.siswaList) {
    for (const m of params.mapelList) {
      let score: number;
      if (params.mode === 'convert_sem1') {
        const sem1 = sem1Map.get(cellKey(s.id, m.id));
        if (sem1 !== undefined) {
          const delta = randomInt(deltaMin, deltaMax);
          score = Math.max(loLimit, Math.min(hiLimit, clampScore(sem1 + delta)));
        } else {
          score = randomInt(loLimit, hiLimit);
        }
      } else {
        score = randomInt(loLimit, hiLimit);
      }

      const finalScore = hitungNilaiAkhir(score);
      items.push({
        siswaId: s.id,
        mapelId: m.id,
        semester: params.activeSemester,
        sumatifAkhir: finalScore,
        deskripsiCapaian: buildGeneratedDeskripsi(
          params.capaianTemplates,
          m,
          params.activeSemester,
          s.agama,
          finalScore
        ),
      });
    }
  }
  return items;
}

export const BulkGenerateNilaiModal: React.FC<BulkGenerateNilaiModalProps> = ({
  open,
  activeSemester,
  siswaList,
  currentSiswa,
  mapelList,
  nilaiList,
  allNilaiList,
  capaianTemplates,
  onClose,
  onSaveBatch,
  onSaved,
}) => {
  const sem1ScoreMap = useMemo(() => {
    const map = new Map<string, number>();
    (allNilaiList ?? [])
      .filter((n) => n.semester === 1)
      .forEach((n) => map.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir));
    return map;
  }, [allNilaiList]);

  const hasSem1Data = sem1ScoreMap.size > 0;

  const [mode, setMode] = useState<GenerateNilaiMode>(
    activeSemester === 2 && hasSem1Data ? 'convert_sem1' : 'random_range'
  );
  const [targetScope, setTargetScope] = useState<'all' | 'single'>('all');
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [autoCapaian, setAutoCapaian] = useState(true);

  // Mode 1: Acak Rentang Min–Max
  const [randomMin, setRandomMin] = useState(75);
  const [randomMax, setRandomMax] = useState(94);
  const [floorAtKktp, setFloorAtKktp] = useState(false);

  // Mode 2: Konversi Nilai Semester 1 + Tambah Poin & Batas
  const [deltaMin, setDeltaMin] = useState(2);
  const [deltaMax, setDeltaMax] = useState(2);
  const [convMinLimit, setConvMinLimit] = useState(70);
  const [convMaxLimit, setConvMaxLimit] = useState(98);

  const [draftCells, setDraftCells] = useState<Record<string, DraftCell>>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const existingActiveMap = useMemo(() => {
    const map = new Map<string, number>();
    nilaiList.forEach((n) => map.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir));
    return map;
  }, [nilaiList]);

  const targetStudents = useMemo(
    () => (targetScope === 'single' ? [currentSiswa] : siswaList),
    [targetScope, currentSiswa, siswaList]
  );

  const recomputeCells = (opts?: {
    nextMode?: GenerateNilaiMode;
    nextScope?: 'all' | 'single';
    nextOnlyEmpty?: boolean;
    nextRandomMin?: number;
    nextRandomMax?: number;
    nextFloorAtKktp?: boolean;
    nextDeltaMin?: number;
    nextDeltaMax?: number;
    nextConvMinLimit?: number;
    nextConvMaxLimit?: number;
  }) => {
    const mMode = opts?.nextMode ?? mode;
    const scope = opts?.nextScope ?? targetScope;
    const skipFilled = opts?.nextOnlyEmpty ?? onlyEmpty;
    const rMin = clampScore(opts?.nextRandomMin ?? randomMin);
    const rMax = clampScore(opts?.nextRandomMax ?? randomMax);
    const useKktpFloor = opts?.nextFloorAtKktp ?? floorAtKktp;
    const dMin = clampDelta(opts?.nextDeltaMin ?? deltaMin);
    const dMax = clampDelta(opts?.nextDeltaMax ?? deltaMax);
    const cMin = clampScore(opts?.nextConvMinLimit ?? convMinLimit);
    const cMax = clampScore(opts?.nextConvMaxLimit ?? convMaxLimit);

    const students = scope === 'single' ? [currentSiswa] : siswaList;
    const next: Record<string, DraftCell> = {};

    for (const s of students) {
      for (const m of mapelList) {
        const key = cellKey(s.id, m.id);
        const existingVal = existingActiveMap.get(key);
        const sem1Val = sem1ScoreMap.get(key) ?? null;

        if (skipFilled && existingVal !== undefined) {
          next[key] = {
            score: existingVal,
            sem1Score: sem1Val,
            preservedExisting: true,
          };
          continue;
        }

        let score: number;
        if (mMode === 'convert_sem1') {
          const loConv = Math.min(cMin, cMax);
          const hiConv = Math.max(cMin, cMax);
          if (sem1Val !== null) {
            const delta = randomInt(dMin, dMax);
            score = Math.max(loConv, Math.min(hiConv, clampScore(sem1Val + delta)));
          } else {
            const fallbackLo = Math.min(hiConv, Math.max(loConv, 75));
            const fallbackHi = Math.max(fallbackLo, Math.min(hiConv, 92));
            score = randomInt(fallbackLo, fallbackHi);
          }
        } else {
          const baseLo = Math.min(rMin, rMax);
          const baseHi = Math.max(rMin, rMax);
          const effectiveLo = useKktpFloor ? Math.min(baseHi, Math.max(baseLo, m.kktp)) : baseLo;
          score = randomInt(effectiveLo, baseHi);
        }

        next[key] = {
          score,
          sem1Score: sem1Val,
          preservedExisting: false,
        };
      }
    }

    setDraftCells(next);
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const initialMode: GenerateNilaiMode =
      activeSemester === 2 && hasSem1Data ? 'convert_sem1' : 'random_range';
    setMode(initialMode);
    recomputeCells({ nextMode: initialMode });
  }, [open, activeSemester, hasSem1Data, siswaList.length, mapelList.length]);

  const summary = useMemo(() => {
    let countToSave = 0;
    let totalScore = 0;
    let minVal = 100;
    let maxVal = 0;
    let convertedFromSem1 = 0;

    for (const s of targetStudents) {
      for (const m of mapelList) {
        const key = cellKey(s.id, m.id);
        const cell = draftCells[key];
        if (!cell) continue;
        if (!cell.preservedExisting) {
          countToSave += 1;
          if (mode === 'convert_sem1' && cell.sem1Score !== null) {
            convertedFromSem1 += 1;
          }
        }
        totalScore += cell.score;
        if (cell.score < minVal) minVal = cell.score;
        if (cell.score > maxVal) maxVal = cell.score;
      }
    }

    const totalShown = targetStudents.length * mapelList.length;
    return {
      countToSave,
      totalShown,
      avgScore: totalShown > 0 ? (totalScore / totalShown).toFixed(1) : '0.0',
      minVal: totalShown > 0 ? minVal : 0,
      maxVal: totalShown > 0 ? maxVal : 0,
      convertedFromSem1,
    };
  }, [draftCells, targetStudents, mapelList, mode]);

  if (!open) return null;

  const handleSave = async () => {
    if (targetStudents.length === 0 || mapelList.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const items: GenerateNilaiItem[] = [];
      for (const s of targetStudents) {
        for (const m of mapelList) {
          const key = cellKey(s.id, m.id);
          const cell = draftCells[key];
          if (!cell || cell.preservedExisting) continue;
          const finalScore = hitungNilaiAkhir(cell.score);
          const deskripsiCapaian = autoCapaian
            ? buildGeneratedDeskripsi(
                capaianTemplates,
                m,
                activeSemester,
                s.agama,
                finalScore
              )
            : '';
          items.push({
            siswaId: s.id,
            mapelId: m.id,
            semester: activeSemester,
            sumatifAkhir: finalScore,
            deskripsiCapaian,
          });
        }
      }

      if (items.length === 0) {
        setErrorMsg('Tidak ada sel nilai baru untuk disimpan (semua nilai sudah terisi).');
        setSaving(false);
        return;
      }

      const res = await onSaveBatch(items);
      const modeLabel =
        mode === 'convert_sem1' ? 'konversi Semester 1' : 'acak rentang batas nilai';
      onSaved?.(res.saved, modeLabel);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil generate nilai ke SQLite.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Generate Nilai Massal Otomatis — {getSemesterLabel(activeSemester)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Isi nilai seluruh siswa &amp; semua mata pelajaran sekaligus dengan batas nilai terendah–maksimal, atau konversi langsung dari nilai Semester 1 dengan tambahan poin.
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

          {/* Switch Mode Generator */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setMode('random_range');
                recomputeCells({ nextMode: 'random_range' });
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                mode === 'random_range'
                  ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Shuffle className="h-4 w-4 text-teal-700" />
                <span>Mode 1: Generate Acak Batas Terendah &amp; Maksimal</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Tentukan sendiri batas nilai paling rendah dan paling tinggi (mis. 75 s/d 94), lalu acak ke seluruh siswa &amp; mapel.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('convert_sem1');
                recomputeCells({ nextMode: 'convert_sem1' });
              }}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                mode === 'convert_sem1'
                  ? 'border-indigo-700 bg-indigo-50/70 ring-1 ring-indigo-700'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <ArrowRight className="h-4 w-4 text-indigo-700" />
                  <span>Mode 2: Konversi Nilai Semester 1 + Tambah Poin</span>
                </div>
                {hasSem1Data && (
                  <span className="rounded bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-800">
                    {sem1ScoreMap.size} skor Sem 1 siap
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Ambil nilai Semester 1 tiap siswa lalu tambahkan poin (mis. +2 poin: 80 → 82) dengan batas terendah &amp; maksimal pilihan Anda.
              </p>
            </button>
          </div>

          {/* Konfigurasi Mode Aktif */}
          {mode === 'random_range' ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Batas Nilai Terendah (Min)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={randomMin}
                    onChange={(e) => {
                      const val = clampScore(Number(e.target.value));
                      setRandomMin(val);
                      recomputeCells({
                        nextRandomMin: val,
                        nextRandomMax: Math.max(val, randomMax),
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Batas Nilai Maksimal (Max)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={randomMax}
                    onChange={(e) => {
                      const val = clampScore(Number(e.target.value));
                      setRandomMax(val);
                      recomputeCells({
                        nextRandomMin: Math.min(randomMin, val),
                        nextRandomMax: val,
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Preset Rentang Cepat
                  </label>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {[
                      { label: '75–92', min: 75, max: 92 },
                      { label: '80–95', min: 80, max: 95 },
                      { label: '70–90', min: 70, max: 90 },
                      { label: '82–98', min: 82, max: 98 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setRandomMin(p.min);
                          setRandomMax(p.max);
                          recomputeCells({ nextRandomMin: p.min, nextRandomMax: p.max });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={floorAtKktp}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setFloorAtKktp(next);
                    recomputeCells({ nextFloorAtKktp: next });
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  Jaga minimal sama dengan KKTP masing-masing mapel (jika KKTP lebih tinggi dari batas terendah)
                </span>
              </label>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
              {!hasSem1Data && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                  Belum ditemukan nilai Semester 1 di SQLite. Sel yang belum memiliki nilai Semester 1 akan diisi acak otomatis dalam rentang batas terendah–maksimal di bawah.
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tambah Poin Minimal
                  </label>
                  <input
                    type="number"
                    min={-50}
                    max={50}
                    value={deltaMin}
                    onChange={(e) => {
                      const val = clampDelta(Number(e.target.value));
                      setDeltaMin(val);
                      recomputeCells({
                        nextDeltaMin: val,
                        nextDeltaMax: Math.max(val, deltaMax),
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-indigo-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tambah Poin Maksimal
                  </label>
                  <input
                    type="number"
                    min={-50}
                    max={50}
                    value={deltaMax}
                    onChange={(e) => {
                      const val = clampDelta(Number(e.target.value));
                      setDeltaMax(val);
                      recomputeCells({
                        nextDeltaMin: Math.min(deltaMin, val),
                        nextDeltaMax: val,
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-indigo-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Batas Nilai Terendah Hasil
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={convMinLimit}
                    onChange={(e) => {
                      const val = clampScore(Number(e.target.value));
                      setConvMinLimit(val);
                      recomputeCells({
                        nextConvMinLimit: val,
                        nextConvMaxLimit: Math.max(val, convMaxLimit),
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Batas Nilai Maksimal Hasil
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={convMaxLimit}
                    onChange={(e) => {
                      const val = clampScore(Number(e.target.value));
                      setConvMaxLimit(val);
                      recomputeCells({
                        nextConvMinLimit: Math.min(convMinLimit, val),
                        nextConvMaxLimit: val,
                      });
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 mr-1">
                    Preset Tambah Poin:
                  </span>
                  {[
                    { label: '+2 Poin Tetap (80→82)', dMin: 2, dMax: 2 },
                    { label: '+3 Poin Tetap', dMin: 3, dMax: 3 },
                    { label: '+1 s/d +4 Poin Acak', dMin: 1, dMax: 4 },
                    { label: 'Salin Sama (+0)', dMin: 0, dMax: 0 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setDeltaMin(p.dMin);
                        setDeltaMax(p.dMax);
                        recomputeCells({ nextDeltaMin: p.dMin, nextDeltaMax: p.dMax });
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        deltaMin === p.dMin && deltaMax === p.dMax
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-600'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 mr-1">
                    Preset Batas:
                  </span>
                  {[
                    { label: '70–98', min: 70, max: 98 },
                    { label: '75–95', min: 75, max: 95 },
                    { label: '0–100 (Bebas)', min: 0, max: 100 },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => {
                        setConvMinLimit(b.min);
                        setConvMaxLimit(b.max);
                        recomputeCells({ nextConvMinLimit: b.min, nextConvMaxLimit: b.max });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-600"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Target Scope, Opsi Deskripsi & Tombol Hitung Ulang */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTargetScope('all');
                    recomputeCells({ nextScope: 'all' });
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    targetScope === 'all'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Seluruh Siswa ({siswaList.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetScope('single');
                    recomputeCells({ nextScope: 'single' });
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                    targetScope === 'single'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Siswa Aktif ({currentSiswa.namaLengkap})
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={onlyEmpty}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setOnlyEmpty(next);
                    recomputeCells({ nextOnlyEmpty: next });
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Hanya sel yang masih kosong</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={autoCapaian}
                  onChange={(e) => setAutoCapaian(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Isi otomatis deskripsi capaian Semester {activeSemester}</span>
              </label>
            </div>

            <button
              type="button"
              onClick={() => recomputeCells()}
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 lg:self-auto whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {mode === 'convert_sem1' ? 'Hitung / Acak Ulang' : 'Acak Ulang Nilai'}
              </span>
            </button>
          </div>

          {/* Pratinjau Matriks Nilai */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Pratinjau Hasil ({summary.countToSave} sel siap disimpan · {targetStudents.length} siswa × {mapelList.length} mapel)
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                Rata-rata: {summary.avgScore} · Min: {summary.minVal} · Max: {summary.maxVal}
                {mode === 'convert_sem1' && ` · Terkonversi Sem 1: ${summary.convertedFromSem1}`}
              </span>
            </div>

            <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                  <tr className="border-b border-slate-200">
                    <th className="w-10 px-3 py-2 text-center">No</th>
                    <th className="min-w-[170px] px-3 py-2">Nama Peserta Didik</th>
                    {mapelList.map((m) => (
                      <th
                        key={m.id}
                        title={`${m.nama} (KKTP ${m.kktp})`}
                        className="px-2 py-2 text-center font-mono whitespace-nowrap"
                      >
                        <div>{m.kode}</div>
                        <div className="text-[9.5px] font-normal text-slate-500">KKTP {m.kktp}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {targetStudents.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 text-center font-mono text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">{s.namaLengkap}</div>
                        <div className="font-mono text-[10.5px] text-slate-500">{s.nis}</div>
                      </td>
                      {mapelList.map((m) => {
                        const key = cellKey(s.id, m.id);
                        const cell = draftCells[key] ?? {
                          score: 0,
                          sem1Score: sem1ScoreMap.get(key) ?? null,
                          preservedExisting: false,
                        };
                        const diffSem1 =
                          mode === 'convert_sem1' && cell.sem1Score !== null
                            ? cell.score - cell.sem1Score
                            : null;
                        return (
                          <td key={m.id} className="px-1.5 py-1.5 text-center">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              disabled={cell.preservedExisting}
                              value={cell.score}
                              onChange={(e) => {
                                const val = clampScore(Number(e.target.value));
                                setDraftCells((prev) => ({
                                  ...prev,
                                  [key]: { ...cell, score: val },
                                }));
                              }}
                              aria-label={`Nilai ${m.kode} ${s.namaLengkap}`}
                              className={`w-14 rounded-md border px-1.5 py-1 text-center font-mono text-xs font-bold tabular-nums focus:border-teal-600 focus:outline-none ${
                                cell.preservedExisting
                                  ? 'border-slate-200 bg-slate-100 text-slate-500'
                                  : cell.score < m.kktp
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-slate-300 bg-white text-slate-900'
                              }`}
                            />
                            {mode === 'convert_sem1' && (
                              <div className="mt-0.5 font-mono text-[9.5px] text-slate-500 tabular-nums">
                                {cell.sem1Score !== null ? (
                                  <>
                                    S1:{cell.sem1Score}{' '}
                                    <span
                                      className={
                                        diffSem1 !== null && diffSem1 >= 0
                                          ? 'font-semibold text-emerald-700'
                                          : 'font-semibold text-rose-700'
                                      }
                                    >
                                      {diffSem1 !== null && diffSem1 >= 0 ? `+${diffSem1}` : diffSem1}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-slate-400">S1:-</span>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              Tersimpan ke SQLite lokal dan langsung memperbarui Capaian Kompetensi, Leger, Peringkat, serta Raport.
            </span>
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
              disabled={saving || summary.countToSave === 0}
              onClick={handleSave}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <Save className="h-3.5 w-3.5 hidden" />
              <span>
                {saving
                  ? 'Menyimpan ke SQLite...'
                  : `Terapkan & Simpan ${summary.countToSave} Nilai ke SQLite`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

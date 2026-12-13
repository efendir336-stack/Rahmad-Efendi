import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  Check,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CapaianKompetensiTemplate,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  getSemesterLabel,
  hitungNilaiAkhir,
} from '../types/raport';
import {
  GenerateNilaiItem,
  GenerateNilaiMode,
  GeneratedDraftCell,
  buildGeneratedDeskripsi,
  buildQuickGenerateNilaiBatch,
  cellKey,
  clampDelta,
  clampScore,
  generateNilaiMatrix,
} from '../utils/nilaiGeneratorService';

export type { GenerateNilaiItem, GenerateNilaiMode };
export { buildQuickGenerateNilaiBatch };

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

interface StudentPreviewStat {
  jumlahNilai: number;
  rataNilai: number;
  rank: number;
  isTied: boolean;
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
  const [onlyEmpty, setOnlyEmpty] = useState(true);
  const [autoCapaian, setAutoCapaian] = useState(true);

  // Mode 1: Acak Rentang Min–Max
  const [randomMin, setRandomMin] = useState(75);
  const [randomMax, setRandomMax] = useState(94);
  const [floorAtKktp, setFloorAtKktp] = useState(false);

  // Mode 2: Konversi Nilai Semester 1 + Tambah Poin Bebas (tanpa batas & tanpa preset)
  const [tambahPoin, setTambahPoin] = useState(2);
  const [tambahPoinText, setTambahPoinText] = useState('2');

  // Fitur Tambahan: Nilai Unik Semua Siswa & Atur Peringkat Utama (mis. 1–10)
  const [strictUniqueTotals, setStrictUniqueTotals] = useState(true);
  const [enableRankControl, setEnableRankControl] = useState(true);
  const [pinnedRankIds, setPinnedRankIds] = useState<number[]>([]);
  const [rankSearch, setRankSearch] = useState('');
  const [previewSort, setPreviewSort] = useState<'absen' | 'rank'>('absen');

  const [draftCells, setDraftCells] = useState<Record<string, GeneratedDraftCell>>({});
  const [matrixWarning, setMatrixWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastInitializedSemesterRef = useRef<SemesterNumber | null>(null);

  const existingActiveMap = useMemo(() => {
    const map = new Map<string, number>();
    nilaiList.forEach((n) => map.set(cellKey(n.siswaId, n.mapelId), n.nilaiAkhir));
    return map;
  }, [nilaiList]);

  const targetStudents = useMemo(
    () => (targetScope === 'single' ? [currentSiswa] : siswaList),
    [targetScope, currentSiswa, siswaList]
  );

  const siswaById = useMemo(() => {
    const map = new Map<number, Siswa>();
    siswaList.forEach((s) => map.set(s.id, s));
    return map;
  }, [siswaList]);

  const recomputeCells = (opts?: {
    nextMode?: GenerateNilaiMode;
    nextScope?: 'all' | 'single';
    nextOnlyEmpty?: boolean;
    nextRandomMin?: number;
    nextRandomMax?: number;
    nextFloorAtKktp?: boolean;
    nextTambahPoin?: number;
    nextStrictUniqueTotals?: boolean;
    nextEnableRankControl?: boolean;
    nextPinnedRankIds?: number[];
  }) => {
    const mMode = opts?.nextMode ?? mode;
    const scope = opts?.nextScope ?? targetScope;
    const skipFilled = opts?.nextOnlyEmpty ?? onlyEmpty;
    const rMin = clampScore(opts?.nextRandomMin ?? randomMin);
    const rMax = clampScore(opts?.nextRandomMax ?? randomMax);
    const useKktpFloor = opts?.nextFloorAtKktp ?? floorAtKktp;
    const poinDelta = clampDelta(opts?.nextTambahPoin ?? tambahPoin);
    const uniqueFlag = opts?.nextStrictUniqueTotals ?? strictUniqueTotals;
    const rankFlag = opts?.nextEnableRankControl ?? enableRankControl;
    const pinnedIds = opts?.nextPinnedRankIds ?? pinnedRankIds;

    const students = scope === 'single' ? [currentSiswa] : siswaList;
    const effectivePinned = scope === 'all' && rankFlag ? pinnedIds : [];

    const result = generateNilaiMatrix({
      mode: mMode,
      students,
      mapelList,
      existingActiveMap,
      sem1ScoreMap,
      onlyEmpty: skipFilled,
      randomMin: rMin,
      randomMax: rMax,
      floorAtKktp: useKktpFloor,
      deltaMin: poinDelta,
      deltaMax: poinDelta,
      convMinLimit: 0,
      convMaxLimit: 100,
      strictUniqueTotals: uniqueFlag,
      pinnedRankIds: effectivePinned,
    });

    setDraftCells(result.cells);
    setMatrixWarning(result.warningMessage);
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const hasExistingActive = existingActiveMap.size > 0;
    // Selalu aktifkan mode aman saat modal dibuka jika sudah ada nilai agar revisi/nilai lama tidak berubah.
    setOnlyEmpty(hasExistingActive);

    let effectiveMode = mode;
    if (lastInitializedSemesterRef.current !== activeSemester) {
      effectiveMode =
        activeSemester === 2 && hasSem1Data ? 'convert_sem1' : 'random_range';
      setMode(effectiveMode);
      lastInitializedSemesterRef.current = activeSemester;
    }

    recomputeCells({
      nextMode: effectiveMode,
      nextOnlyEmpty: hasExistingActive,
    });
  }, [open, activeSemester, hasSem1Data, siswaList.length, mapelList.length, existingActiveMap.size]);

  // Prune any pinnedRankIds that no longer exist in siswaList
  useEffect(() => {
    const validIds = new Set(siswaList.map((s) => s.id));
    setPinnedRankIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [siswaList]);

  // Compute live total, average, and rank per student from current draftCells (matches rankUtils logic)
  const { studentStatsMap, uniqueTotalsCount, tiedStudentCount } = useMemo(() => {
    const entries = targetStudents.map((s) => {
      let jumlahNilai = 0;
      let count = 0;
      mapelList.forEach((m) => {
        const cell = draftCells[cellKey(s.id, m.id)];
        if (cell) {
          jumlahNilai += cell.score;
          count += 1;
        }
      });
      const rataNilai = count > 0 ? jumlahNilai / count : 0;
      return { id: s.id, nama: s.namaLengkap, jumlahNilai, rataNilai };
    });

    const sorted = [...entries].sort((a, b) => {
      if (b.jumlahNilai !== a.jumlahNilai) return b.jumlahNilai - a.jumlahNilai;
      if (b.rataNilai !== a.rataNilai) return b.rataNilai - a.rataNilai;
      return a.nama.localeCompare(b.nama, 'id');
    });

    const keyCounts = new Map<string, number>();
    sorted.forEach((e) => {
      const k = `${e.jumlahNilai}-${e.rataNilai.toFixed(2)}`;
      keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
    });

    const stats = new Map<number, StudentPreviewStat>();
    let prevKey = '';
    let currentRank = 0;

    sorted.forEach((item, idx) => {
      const k = `${item.jumlahNilai}-${item.rataNilai.toFixed(2)}`;
      if (k !== prevKey) {
        currentRank = idx + 1;
        prevKey = k;
      }
      stats.set(item.id, {
        jumlahNilai: item.jumlahNilai,
        rataNilai: item.rataNilai,
        rank: currentRank,
        isTied: (keyCounts.get(k) ?? 0) > 1,
      });
    });

    const uniqueCount = Array.from(keyCounts.values()).filter((c) => c === 1).length;
    const tiedCount = entries.length - uniqueCount;

    return {
      studentStatsMap: stats,
      uniqueTotalsCount: uniqueCount,
      tiedStudentCount: tiedCount,
    };
  }, [draftCells, targetStudents, mapelList]);

  const displayedStudents = useMemo(() => {
    if (previewSort === 'absen') return targetStudents;
    return [...targetStudents].sort((a, b) => {
      const statA = studentStatsMap.get(a.id);
      const statB = studentStatsMap.get(b.id);
      if ((statA?.rank ?? 999) !== (statB?.rank ?? 999)) {
        return (statA?.rank ?? 999) - (statB?.rank ?? 999);
      }
      if ((statB?.jumlahNilai ?? 0) !== (statA?.jumlahNilai ?? 0)) {
        return (statB?.jumlahNilai ?? 0) - (statA?.jumlahNilai ?? 0);
      }
      return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
    });
  }, [targetStudents, previewSort, studentStatsMap]);

  const filteredRosterForRank = useMemo(() => {
    const q = rankSearch.trim().toLowerCase();
    if (!q) return siswaList;
    return siswaList.filter(
      (s) =>
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q)
    );
  }, [siswaList, rankSearch]);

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

  const updatePinnedIds = (nextIds: number[], autoEnableRank = true) => {
    setPinnedRankIds(nextIds);
    const shouldEnable = autoEnableRank ? nextIds.length > 0 : enableRankControl;
    if (autoEnableRank && nextIds.length > 0 && !enableRankControl) {
      setEnableRankControl(true);
    }
    if (shouldEnable) {
      setPreviewSort('rank');
    }
    recomputeCells({
      nextPinnedRankIds: nextIds,
      nextEnableRankControl: shouldEnable,
    });
  };

  const handleToggleStudentRank = (siswaId: number) => {
    const exists = pinnedRankIds.includes(siswaId);
    const nextIds = exists
      ? pinnedRankIds.filter((id) => id !== siswaId)
      : [...pinnedRankIds, siswaId];
    updatePinnedIds(nextIds, !exists);
  };

  const handleMovePinned = (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= pinnedRankIds.length) return;
    const next = [...pinnedRankIds];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    updatePinnedIds(next, false);
  };

  const handlePickTopTenDefault = () => {
    const next = siswaList.slice(0, Math.min(10, siswaList.length)).map((s) => s.id);
    updatePinnedIds(next, true);
  };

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
      const baseLabel =
        mode === 'convert_sem1' ? 'konversi Semester 1' : 'acak rentang batas nilai';
      const rankNote =
        targetScope === 'all' && enableRankControl && pinnedRankIds.length > 0
          ? ` + peringkat utama 1–${pinnedRankIds.length}`
          : '';
      onSaved?.(res.saved, `${baseLabel}${rankNote}`);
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
              Atur batas nilai terendah–maksimal, konversi nilai Semester 1, pastikan nilai akhir &amp; rata-rata seluruh siswa berbeda, serta tentukan peringkat utama pilihan Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal generate nilai"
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

          {matrixWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{matrixWarning}</span>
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
                Tentukan sendiri batas nilai paling rendah dan paling tinggi (mis. 75 s/d 94), lalu acak alami ke seluruh siswa &amp; mapel.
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
                  <span className="font-mono text-[11px] font-semibold text-indigo-800">
                    {sem1ScoreMap.size} skor Sem 1 siap
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Semua nilai Semester 1 seluruh siswa tanpa terkecuali langsung ditambahkan poin sesuai angka yang Anda input.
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
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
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
                  Belum ditemukan nilai Semester 1 di SQLite. Sel yang belum memiliki nilai Semester 1 akan diisi acak otomatis dalam rentang 75–92.
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full sm:max-w-xs">
                  <label
                    htmlFor="input-tambah-poin-sem2"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tambah Poin ke Nilai Semester 1 (Semua Siswa &amp; Mapel)
                  </label>
                  <input
                    id="input-tambah-poin-sem2"
                    type="number"
                    min={-100}
                    max={100}
                    step={1}
                    value={tambahPoinText}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setTambahPoinText(raw);
                      if (raw === '' || raw === '-') return;
                      const parsed = clampDelta(Number(raw));
                      setTambahPoin(parsed);
                      recomputeCells({ nextTambahPoin: parsed });
                    }}
                    onBlur={() => {
                      const parsed = clampDelta(Number(tambahPoinText));
                      setTambahPoin(parsed);
                      setTambahPoinText(String(parsed));
                      recomputeCells({ nextTambahPoin: parsed });
                    }}
                    placeholder="Contoh: 2"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-indigo-900 tabular-nums focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <p className="text-xs leading-relaxed text-slate-600 sm:max-w-xl">
                  Seluruh nilai yang sudah ada di Semester 1 untuk semua siswa tanpa terkecuali langsung ditambahkan{' '}
                  <span className="font-mono font-semibold text-indigo-900">
                    {tambahPoin >= 0 ? `+${tambahPoin}` : tambahPoin} poin
                  </span>{' '}
                  tanpa dipengaruhi batas nilai terendah maupun KKTP (hanya mengikuti skala raport 0–100).
                </p>
              </div>
            </div>
          )}

          {/* Pengaturan Nilai Unik & Peringkat Utama (mis. 1–10) */}
          {targetScope === 'all' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 select-none">
                    <input
                      type="checkbox"
                      checked={strictUniqueTotals}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setStrictUniqueTotals(next);
                        recomputeCells({ nextStrictUniqueTotals: next });
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>
                      Pastikan nilai akhir &amp; rata-rata semua {siswaList.length} siswa berbeda (0 kembar)
                    </span>
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 select-none">
                    <input
                      type="checkbox"
                      checked={enableRankControl}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setEnableRankControl(next);
                        if (next) setPreviewSort('rank');
                        recomputeCells({ nextEnableRankControl: next });
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <Award className="h-3.5 w-3.5 text-amber-600" />
                    <span>Atur Peringkat Utama (Pilih Nama Juara 1–10 / Prioritas)</span>
                  </label>
                </div>

                {enableRankControl && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePickTopTenDefault}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
                    >
                      Pilih 10 Pertama
                    </button>
                    {pinnedRankIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => updatePinnedIds([], false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:border-rose-400 whitespace-nowrap"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Kosongkan ({pinnedRankIds.length})</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {enableRankControl && (
                <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 lg:grid-cols-2">
                  {/* Kolom Kiri: Pilih Nama Siswa */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        1. Klik Nama Siswa untuk Dijadikan Peringkat Utama
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {siswaList.length} siswa
                      </span>
                    </div>

                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={rankSearch}
                        onChange={(e) => setRankSearch(e.target.value)}
                        placeholder="Cari nama atau NIS siswa..."
                        className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                      />
                    </div>

                    <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50">
                      {filteredRosterForRank.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-slate-500">
                          Tidak ada siswa yang cocok dengan pencarian.
                        </div>
                      ) : (
                        filteredRosterForRank.map((s) => {
                          const pinnedIdx = pinnedRankIds.indexOf(s.id);
                          const isSelected = pinnedIdx >= 0;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => handleToggleStudentRank(s.id)}
                              className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                                isSelected
                                  ? 'bg-teal-50/90 font-semibold text-teal-900'
                                  : 'bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0 truncate">
                                <span className="truncate">{s.namaLengkap}</span>
                                <span className="ml-2 font-mono text-[11px] text-slate-400">
                                  {s.nis}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums">
                                {isSelected ? (
                                  <span className="text-teal-700">
                                    Peringkat #{pinnedIdx + 1}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">+ Pilih</span>
                                )}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Kolom Kanan: Urutan Peringkat Utama */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        2. Urutan Peringkat Utama Terpilih
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-teal-700 tabular-nums">
                        {pinnedRankIds.length} terpilih
                      </span>
                    </div>

                    {pinnedRankIds.length === 0 ? (
                      <div className="flex h-[226px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-4 text-center">
                        <p className="text-xs font-medium text-slate-600">
                          Belum ada nama yang dipilih sebagai peringkat utama.
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Klik nama siswa di sebelah kiri sesuai urutan juara 1, 2, 3... sampai 10 (atau sesuai jumlah yang diinginkan). Siswa lain otomatis menempati peringkat di bawahnya.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-[226px] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                        {pinnedRankIds.map((id, idx) => {
                          const s = siswaById.get(id);
                          if (!s) return null;
                          const stat = studentStatsMap.get(id);
                          return (
                            <div
                              key={id}
                              className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="w-7 shrink-0 font-mono text-xs font-bold text-teal-800 tabular-nums">
                                  #{idx + 1}
                                </span>
                                <span className="truncate font-medium text-slate-900">
                                  {s.namaLengkap}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {stat && (
                                  <span className="mr-1 font-mono text-[11px] text-slate-500 tabular-nums">
                                    {stat.rataNilai.toFixed(2)}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMovePinned(idx, -1)}
                                  aria-label={`Naikkan peringkat ${s.namaLengkap}`}
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === pinnedRankIds.length - 1}
                                  onClick={() => handleMovePinned(idx, 1)}
                                  aria-label={`Turunkan peringkat ${s.namaLengkap}`}
                                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStudentRank(id)}
                                  aria-label={`Hapus ${s.namaLengkap} dari peringkat utama`}
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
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
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    targetScope === 'single'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Siswa Aktif ({currentSiswa.namaLengkap})
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 select-none">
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
                <span>Pertahankan nilai yang sudah ada (hanya isi yang kosong)</span>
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
              className="inline-flex items-center gap-1.5 self-start rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 lg:self-auto whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {mode === 'convert_sem1' ? 'Hitung / Acak Ulang' : 'Acak Ulang Nilai'}
              </span>
            </button>
          </div>

          {existingActiveMap.size > 0 && (
            onlyEmpty ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-2.5 text-xs font-medium text-emerald-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div>
                  {summary.countToSave === 0 ? (
                    <>
                      <strong>Mode Aman Aktif:</strong> Seluruh{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {existingActiveMap.size}
                      </span>{' '}
                      nilai intrakurikuler yang sudah ada/direvisi dikunci aman dan{' '}
                      <strong>tidak akan berubah</strong> saat masuk atau klik generate. Hapus
                      centang <em>&ldquo;Pertahankan nilai yang sudah ada&rdquo;</em> hanya jika
                      Anda ingin menimpa ulang seluruh nilai lama.
                    </>
                  ) : (
                    <>
                      <strong>Mode Aman Aktif:</strong>{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {summary.totalShown - summary.countToSave}
                      </span>{' '}
                      nilai yang sudah ada dipertahankan (tidak berubah), dan hanya{' '}
                      <span className="font-mono font-bold tabular-nums">
                        {summary.countToSave}
                      </span>{' '}
                      sel yang masih kosong yang akan diisi.
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <strong>Mode Timpa Nilai Aktif:</strong> Anda menonaktifkan perlindungan nilai
                  lama. Nilai intrakurikuler yang sudah ada (
                  <span className="font-mono font-bold tabular-nums">
                    {existingActiveMap.size}
                  </span>{' '}
                  sel) akan ikut diganti saat Anda menekan tombol{' '}
                  <strong>Terapkan &amp; Simpan</strong>.
                </div>
              </div>
            )
          )}

          {/* Pratinjau Matriks Nilai */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-800">
                  Pratinjau Hasil ({summary.countToSave} sel siap disimpan · {targetStudents.length} siswa × {mapelList.length} mapel)
                </span>
                {targetStudents.length > 1 && (
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewSort('absen')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        previewSort === 'absen'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Urutan Absen
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSort('rank')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        previewSort === 'rank'
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Urutan Peringkat
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold tabular-nums">
                <span className="text-slate-600">
                  Rata-rata: {summary.avgScore} · Min: {summary.minVal} · Max: {summary.maxVal}
                  {mode === 'convert_sem1' && ` · Terkonversi Sem 1: ${summary.convertedFromSem1}`}
                </span>
                {targetStudents.length > 1 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span
                      className={
                        tiedStudentCount === 0
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {tiedStudentCount === 0
                        ? `Unik: ${uniqueTotalsCount}/${targetStudents.length} siswa (0 rata-rata sama)`
                        : `Peringatan: ${tiedStudentCount} siswa memiliki jumlah/rata-rata sama`}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                  <tr className="border-b border-slate-200">
                    <th className="w-10 px-3 py-2 text-center">No</th>
                    <th className="min-w-[170px] px-3 py-2">Nama Peserta Didik</th>
                    <th className="px-2.5 py-2 text-right font-mono whitespace-nowrap">Jumlah</th>
                    <th className="px-2.5 py-2 text-right font-mono whitespace-nowrap">Rata-rata</th>
                    <th className="px-2.5 py-2 text-center font-mono whitespace-nowrap">Peringkat</th>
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
                  {displayedStudents.map((s, idx) => {
                    const stat = studentStatsMap.get(s.id);
                    const pinnedPos =
                      enableRankControl && targetScope === 'all'
                        ? pinnedRankIds.indexOf(s.id)
                        : -1;
                    return (
                      <tr
                        key={s.id}
                        className={
                          pinnedPos >= 0
                            ? 'bg-teal-50/35 hover:bg-teal-50/60'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-3 py-2 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{s.namaLengkap}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">
                            {s.nis}
                            {pinnedPos >= 0 && (
                              <span className="ml-1.5 text-teal-700">
                                · Pilihan #{pinnedPos + 1}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold text-slate-800 tabular-nums">
                          {stat?.jumlahNilai ?? 0}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold text-slate-700 tabular-nums">
                          {(stat?.rataNilai ?? 0).toFixed(2)}
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono font-bold tabular-nums">
                          <span
                            className={
                              stat?.isTied
                                ? 'text-amber-700'
                                : (stat?.rank ?? 999) <= 10
                                ? 'text-teal-800'
                                : 'text-slate-600'
                            }
                          >
                            #{stat?.rank ?? idx + 1}
                            {stat?.isTied ? ' (sama)' : ''}
                          </span>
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
                    );
                  })}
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
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving || summary.countToSave === 0}
              onClick={handleSave}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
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

import React, { useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, Save, Shuffle, X } from 'lucide-react';
import { Siswa } from '../types/raport';
import { AbsensiBatchItem } from '../db/sqliteService';

interface RangeSpec {
  min: number;
  max: number;
}

interface AbsensiDraftMap {
  [siswaId: number]: {
    sakit: number;
    izin: number;
    alpha: number;
  };
}

interface BulkAbsensiRandomModalProps {
  open: boolean;
  siswaList: Siswa[];
  onClose: () => void;
  onSaveBatch: (items: AbsensiBatchItem[]) => Promise<number>;
  onSaved?: (updatedCount: number) => void;
}

function clampDays(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(30, Math.round(val)));
}

function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function generateRandomAttendance(
  siswaList: Siswa[],
  targetMode: 'all' | 'only_zero',
  sakitRange: RangeSpec,
  izinRange: RangeSpec,
  alphaRange: RangeSpec,
  ensureAnyAttendance: boolean
): AbsensiDraftMap {
  const next: AbsensiDraftMap = {};
  const canHaveNonZero = sakitRange.max > 0 || izinRange.max > 0 || alphaRange.max > 0;

  for (const s of siswaList) {
    const isAlreadyFilled = s.sakit > 0 || s.izin > 0 || s.alpha > 0;
    if (targetMode === 'only_zero' && isAlreadyFilled) {
      next[s.id] = {
        sakit: s.sakit,
        izin: s.izin,
        alpha: s.alpha,
      };
      continue;
    }

    let sakit = randomInt(sakitRange.min, sakitRange.max);
    let izin = randomInt(izinRange.min, izinRange.max);
    let alpha = randomInt(alphaRange.min, alphaRange.max);

    if (ensureAnyAttendance && canHaveNonZero && sakit + izin + alpha === 0) {
      const candidates: ('sakit' | 'izin' | 'alpha')[] = [];
      if (sakitRange.max > 0) candidates.push('sakit');
      if (izinRange.max > 0) candidates.push('izin');
      if (candidates.length === 0 && alphaRange.max > 0) candidates.push('alpha');
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      if (pick === 'sakit') {
        sakit = randomInt(Math.max(1, sakitRange.min), sakitRange.max);
      } else if (pick === 'izin') {
        izin = randomInt(Math.max(1, izinRange.min), izinRange.max);
      } else if (pick === 'alpha') {
        alpha = randomInt(Math.max(1, alphaRange.min), alphaRange.max);
      }
    }

    next[s.id] = { sakit, izin, alpha };
  }

  return next;
}

export function buildQuickRandomAbsensiBatch(siswaList: Siswa[]): AbsensiBatchItem[] {
  const generated = generateRandomAttendance(
    siswaList,
    'all',
    { min: 0, max: 3 },
    { min: 0, max: 2 },
    { min: 0, max: 1 },
    true
  );
  return siswaList.map((s) => {
    const row = generated[s.id] ?? { sakit: 1, izin: 0, alpha: 0 };
    return {
      siswaId: s.id,
      sakit: row.sakit,
      izin: row.izin,
      alpha: row.alpha,
    };
  });
}

export const BulkAbsensiRandomModal: React.FC<BulkAbsensiRandomModalProps> = ({
  open,
  siswaList,
  onClose,
  onSaveBatch,
  onSaved,
}) => {
  const [targetMode, setTargetMode] = useState<'all' | 'only_zero'>('all');
  const [sakitRange, setSakitRange] = useState<RangeSpec>({ min: 0, max: 3 });
  const [izinRange, setIzinRange] = useState<RangeSpec>({ min: 0, max: 2 });
  const [alphaRange, setAlphaRange] = useState<RangeSpec>({ min: 0, max: 1 });
  const [ensureAnyAttendance, setEnsureAnyAttendance] = useState(true);
  const [drafts, setDrafts] = useState<AbsensiDraftMap>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const emptyCount = useMemo(
    () => siswaList.filter((s) => s.sakit === 0 && s.izin === 0 && s.alpha === 0).length,
    [siswaList]
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setDrafts(
      generateRandomAttendance(
        siswaList,
        targetMode,
        sakitRange,
        izinRange,
        alphaRange,
        ensureAnyAttendance
      )
    );
  }, [open, siswaList]);

  const handleReroll = (
    nextTarget = targetMode,
    nextSakit = sakitRange,
    nextIzin = izinRange,
    nextAlpha = alphaRange,
    nextEnsure = ensureAnyAttendance
  ) => {
    setDrafts(
      generateRandomAttendance(
        siswaList,
        nextTarget,
        nextSakit,
        nextIzin,
        nextAlpha,
        nextEnsure
      )
    );
  };

  const applyPreset = (
    sRange: RangeSpec,
    iRange: RangeSpec,
    aRange: RangeSpec,
    ensure: boolean
  ) => {
    setSakitRange(sRange);
    setIzinRange(iRange);
    setAlphaRange(aRange);
    setEnsureAnyAttendance(ensure);
    handleReroll(targetMode, sRange, iRange, aRange, ensure);
  };

  const summary = useMemo(() => {
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;
    let terisi = 0;
    for (const s of siswaList) {
      const row = drafts[s.id] ?? { sakit: s.sakit, izin: s.izin, alpha: s.alpha };
      totalS += row.sakit;
      totalI += row.izin;
      totalA += row.alpha;
      if (row.sakit > 0 || row.izin > 0 || row.alpha > 0) {
        terisi += 1;
      }
    }
    return { totalS, totalI, totalA, terisi };
  }, [siswaList, drafts]);

  if (!open) return null;

  const handleSave = async () => {
    if (siswaList.length === 0) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const items: AbsensiBatchItem[] = siswaList.map((s) => {
        const d = drafts[s.id] ?? { sakit: s.sakit, izin: s.izin, alpha: s.alpha };
        return {
          siswaId: s.id,
          sakit: clampDays(d.sakit),
          izin: clampDays(d.izin),
          alpha: clampDays(d.alpha),
        };
      });
      const updatedCount = await onSaveBatch(items);
      onSaved?.(updatedCount);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan absensi acak ke basis data SQLite.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Isi Absensi Otomatis Random (Sakit, Izin, Alpha)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Atur rentang hari acak lalu langsung terapkan ke seluruh {siswaList.length} siswa sekaligus. Nilai tetap bisa disesuaikan manual sebelum disimpan.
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

          {/* Pengaturan Target & Preset */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Target Siswa yang Diisi
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setTargetMode('all');
                    handleReroll('all');
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    targetMode === 'all'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>Seluruh Siswa ({siswaList.length})</div>
                  <div
                    className={`mt-0.5 text-[10.5px] font-normal ${
                      targetMode === 'all' ? 'text-teal-100' : 'text-slate-500'
                    }`}
                  >
                    Timpa &amp; isi acak semua siswa
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetMode('only_zero');
                    handleReroll('only_zero');
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    targetMode === 'only_zero'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div>Hanya yang Masih 0/0/0 ({emptyCount})</div>
                  <div
                    className={`mt-0.5 text-[10.5px] font-normal ${
                      targetMode === 'only_zero' ? 'text-teal-100' : 'text-slate-500'
                    }`}
                  >
                    Jaga data siswa yang sudah diisi
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Preset Cepat Pola Kehadiran
              </label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({ min: 0, max: 3 }, { min: 0, max: 2 }, { min: 0, max: 1 }, true)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                >
                  Realistis SD (S:0-3, I:0-2, A:0-1)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({ min: 1, max: 4 }, { min: 1, max: 3 }, { min: 0, max: 2 }, true)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                >
                  Padat Terisi (S:1-4, I:1-3, A:0-2)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({ min: 0, max: 3 }, { min: 0, max: 2 }, { min: 0, max: 0 }, true)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                >
                  Tanpa Alpha (A: 0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyPreset({ min: 0, max: 0 }, { min: 0, max: 0 }, { min: 0, max: 0 }, false)
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-rose-400 hover:text-rose-700"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Nol-kan Semua</span>
                </button>
              </div>
            </div>
          </div>

          {/* Rentang Min - Max S / I / A */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                label: 'Sakit (hari)',
                range: sakitRange,
                setter: setSakitRange,
                accent: 'border-amber-200 bg-amber-50/40',
              },
              {
                label: 'Izin (hari)',
                range: izinRange,
                setter: setIzinRange,
                accent: 'border-sky-200 bg-sky-50/40',
              },
              {
                label: 'Tanpa Keterangan / Alpha (hari)',
                range: alphaRange,
                setter: setAlphaRange,
                accent: 'border-rose-200 bg-rose-50/40',
              },
            ].map((cfg) => (
              <div key={cfg.label} className={`rounded-xl border p-3 ${cfg.accent}`}>
                <div className="text-xs font-bold text-slate-800">{cfg.label}</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-medium text-slate-600">
                      Minimal
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={cfg.range.min}
                      onChange={(e) => {
                        const val = clampDays(Number(e.target.value));
                        cfg.setter({
                          min: val,
                          max: Math.max(val, cfg.range.max),
                        });
                      }}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-medium text-slate-600">
                      Maksimal
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={cfg.range.max}
                      onChange={(e) => {
                        const val = clampDays(Number(e.target.value));
                        cfg.setter({
                          min: Math.min(cfg.range.min, val),
                          max: val,
                        });
                      }}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
              <input
                type="checkbox"
                checked={ensureAnyAttendance}
                onChange={(e) => {
                  const next = e.target.checked;
                  setEnsureAnyAttendance(next);
                  handleReroll(targetMode, sakitRange, izinRange, alphaRange, next);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Pastikan setiap siswa terisi minimal 1 hari ketidakhadiran (tidak 0/0/0)</span>
            </label>

            <button
              type="button"
              onClick={() => handleReroll()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Acak Ulang Sekarang</span>
            </button>
          </div>

          {/* Pratinjau Daftar Hasil Acak (Editable) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Pratinjau Hasil Pengisian ({summary.terisi}/{siswaList.length} siswa memiliki catatan hari)
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                Total Kelas — Sakit: {summary.totalS} · Izin: {summary.totalI} · Alpha:{' '}
                {summary.totalA}
              </span>
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                  <tr className="border-b border-slate-200">
                    <th className="w-10 px-3 py-2 text-center">No</th>
                    <th className="px-3 py-2">Nama Peserta Didik</th>
                    <th className="w-24 px-2 py-2 text-center">Sakit</th>
                    <th className="w-24 px-2 py-2 text-center">Izin</th>
                    <th className="w-24 px-2 py-2 text-center">Alpha</th>
                    <th className="w-20 px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {siswaList.map((s, idx) => {
                    const row = drafts[s.id] ?? {
                      sakit: s.sakit,
                      izin: s.izin,
                      alpha: s.alpha,
                    };
                    const total = row.sakit + row.izin + row.alpha;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{s.namaLengkap}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">{s.nis}</div>
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.sakit}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  sakit: clampDays(Number(e.target.value)),
                                },
                              }))
                            }
                            aria-label={`Sakit ${s.namaLengkap}`}
                            className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.izin}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  izin: clampDays(Number(e.target.value)),
                                },
                              }))
                            }
                            aria-label={`Izin ${s.namaLengkap}`}
                            className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.alpha}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  alpha: clampDays(Number(e.target.value)),
                                },
                              }))
                            }
                            aria-label={`Alpha ${s.namaLengkap}`}
                            className="w-16 rounded-md border border-slate-300 px-2 py-1 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 tabular-nums">
                          {total} hr
                        </td>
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
            <span>Otomatis sinkron ke halaman Profil Siswa, Leger Excel, dan Cetak Raport.</span>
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
              onClick={handleSave}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : `Terapkan & Simpan ${siswaList.length} Siswa ke SQLite`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Layers,
  Save,
  Search,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import {
  AGAMA_LIST,
  AgamaOption,
  CapaianKompetensiTemplate,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  formatDeskripsiCapaian,
  getCpFaseCForSemester,
  getPredikatKetercapaian,
  getSemesterLabel,
  isMapelAgama,
  normalizeAgamaKey,
  resolveCapaianTemplate,
} from '../types/raport';

interface CapaianKompetensiViewProps {
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  allNilaiList: NilaiRecord[];
  capaianTemplates: CapaianKompetensiTemplate[];
  selectedSiswaId: number;
  onSelectSiswa: (id: number) => void;
  onSaveTemplate: (input: Omit<CapaianKompetensiTemplate, 'id' | 'updatedAt'>) => Promise<void>;
  onSaveTemplateBatch: (
    items: Omit<CapaianKompetensiTemplate, 'id' | 'updatedAt'>[]
  ) => Promise<void>;
  onSaveCapaianSiswaBatch: (
    items: {
      siswaId: number;
      mapelId: number;
      semester: SemesterNumber;
      sumatifAkhir?: number;
      deskripsiCapaian: string;
    }[]
  ) => Promise<void>;
  onExportExcel: () => void;
}

interface TemplateDraft {
  materiPokok: string;
  capaianTuntas: string;
  capaianPenguatan: string;
}

type SemesterFilter = 'both' | 1 | 2;
type BatchTargetSemester = 'both' | 1 | 2;
type BatchApplyMode = 'empty-only' | 'overwrite';

const makeTplKey = (mapelId: number, sem: SemesterNumber) => `${mapelId}-${sem}`;
const makeBankKey = (mapelId: number, sem: SemesterNumber, agama: string) =>
  `${mapelId}-${sem}-${agama}`;

export const CapaianKompetensiView: React.FC<CapaianKompetensiViewProps> = ({
  siswaList,
  mapelList,
  allNilaiList,
  capaianTemplates,
  selectedSiswaId,
  onSelectSiswa,
  onSaveTemplate,
  onSaveTemplateBatch,
  onSaveCapaianSiswaBatch,
  onExportExcel,
}) => {
  const [subTab, setSubTab] = useState<'siswa' | 'bank'>('siswa');
  const [semFilter, setSemFilter] = useState<SemesterFilter>('both');
  const [selectedAgamaBank, setSelectedAgamaBank] = useState<AgamaOption>('Islam');
  const [searchBank, setSearchBank] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Draft untuk Bank Capaian Kelas 5 (key: `${mapelId}-${semester}-${agama}`)
  const [bankDrafts, setBankDrafts] = useState<Record<string, TemplateDraft>>({});
  const [savingBankKey, setSavingBankKey] = useState<string | null>(null);
  const [savingAllBank, setSavingAllBank] = useState(false);

  // Draft untuk Capaian Siswa Sem 1 & Sem 2 (key: `${mapelId}-${semester}`)
  const [siswaDrafts, setSiswaDrafts] = useState<Record<string, string>>({});
  const [savingSiswaKey, setSavingSiswaKey] = useState<string | null>(null);
  const [savingAllSiswa, setSavingAllSiswa] = useState(false);

  // Pengaturan terapkan massal ke seluruh siswa
  const [showBatchPanel, setShowBatchPanel] = useState(false);
  const [batchTargetSem, setBatchTargetSem] = useState<BatchTargetSemester>('both');
  const [batchMode, setBatchMode] = useState<BatchApplyMode>('empty-only');
  const [applyingBatch, setApplyingBatch] = useState(false);

  const currentSiswaIdx = siswaList.findIndex((s) => s.id === selectedSiswaId);
  const currentSiswa = siswaList[currentSiswaIdx] ?? siswaList[0];

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  // Sinkronkan draft bank template (termasuk 6 agama untuk Pendidikan Agama)
  useEffect(() => {
    const next: Record<string, TemplateDraft> = {};
    mapelList.forEach((m) => {
      const agamaKeys = isMapelAgama(m) ? [...AGAMA_LIST] : [''];
      agamaKeys.forEach((ag) => {
        ([1, 2] as SemesterNumber[]).forEach((sem) => {
          const key = makeBankKey(m.id, sem, ag);
          const found = capaianTemplates.find(
            (t) => t.mapelId === m.id && t.semester === sem && (t.agama ?? '') === ag
          );
          next[key] = {
            materiPokok: found?.materiPokok ?? '',
            capaianTuntas: found?.capaianTuntas ?? '',
            capaianPenguatan: found?.capaianPenguatan ?? '',
          };
        });
      });
    });
    setBankDrafts(next);
  }, [mapelList, capaianTemplates]);

  // Sinkronkan draft capaian siswa aktif (Sem 1 & Sem 2)
  useEffect(() => {
    if (!currentSiswa) return;
    const next: Record<string, string> = {};
    mapelList.forEach((m) => {
      ([1, 2] as SemesterNumber[]).forEach((sem) => {
        const rec = allNilaiList.find(
          (n) => n.siswaId === currentSiswa.id && n.mapelId === m.id && n.semester === sem
        );
        next[makeTplKey(m.id, sem)] = rec?.deskripsiCapaian ?? '';
      });
    });
    setSiswaDrafts(next);
  }, [currentSiswa?.id, mapelList, allNilaiList]);

  const getNilaiSiswa = (siswaId: number, mapelId: number, sem: SemesterNumber) =>
    allNilaiList.find((n) => n.siswaId === siswaId && n.mapelId === mapelId && n.semester === sem);

  // Statistik kelengkapan capaian Sem 1 & Sem 2
  const stats = useMemo(() => {
    const totalTargetSiswa = siswaList.length * mapelList.length;
    const filledSem1 = allNilaiList.filter(
      (n) => n.semester === 1 && n.deskripsiCapaian.trim().length > 0
    ).length;
    const filledSem2 = allNilaiList.filter(
      (n) => n.semester === 2 && n.deskripsiCapaian.trim().length > 0
    ).length;
    const bankCount = capaianTemplates.filter(
      (t) => t.capaianTuntas.trim().length > 0
    ).length;
    const totalBankTarget = mapelList.reduce(
      (acc, m) => acc + (isMapelAgama(m) ? AGAMA_LIST.length * 2 : 2),
      0
    );
    return {
      totalTargetSiswa,
      filledSem1,
      filledSem2,
      bankCount,
      totalBankTarget,
    };
  }, [siswaList.length, mapelList, allNilaiList, capaianTemplates]);

  const filteredMapelBank = useMemo(() => {
    const q = searchBank.trim().toLowerCase();
    if (!q) return mapelList;
    return mapelList.filter((m) => {
      if (m.nama.toLowerCase().includes(q) || m.kode.toLowerCase().includes(q)) return true;
      const agamaKeys = isMapelAgama(m) ? [...AGAMA_LIST] : [''];
      return agamaKeys.some((ag) => {
        const d1 = bankDrafts[makeBankKey(m.id, 1, ag)];
        const d2 = bankDrafts[makeBankKey(m.id, 2, ag)];
        return (
          ag.toLowerCase().includes(q) ||
          (d1?.materiPokok || '').toLowerCase().includes(q) ||
          (d2?.materiPokok || '').toLowerCase().includes(q)
        );
      });
    });
  }, [mapelList, searchBank, bankDrafts]);

  const updateBankDraft = (
    mapelId: number,
    sem: SemesterNumber,
    agama: string,
    field: keyof TemplateDraft,
    value: string
  ) => {
    const key = makeBankKey(mapelId, sem, agama);
    setBankDrafts((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? { materiPokok: '', capaianTuntas: '', capaianPenguatan: '' }),
        [field]: value,
      },
    }));
  };

  const handleSaveOneTemplate = async (
    mapel: MataPelajaran,
    sem: SemesterNumber,
    agama: string
  ) => {
    const key = makeBankKey(mapel.id, sem, agama);
    const draft = bankDrafts[key];
    if (!draft) return;
    setSavingBankKey(key);
    setErrorMsg(null);
    try {
      await onSaveTemplate({
        mapelId: mapel.id,
        semester: sem,
        agama,
        materiPokok: draft.materiPokok.trim(),
        capaianTuntas: draft.capaianTuntas.trim(),
        capaianPenguatan: draft.capaianPenguatan.trim(),
      });
      const agamaTag = agama ? ` · Agama ${agama}` : '';
      showToast(`Template ${mapel.kode}${agamaTag} (${getSemesterLabel(sem)}) tersimpan ke SQLite.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan template capaian.');
    } finally {
      setSavingBankKey(null);
    }
  };

  const handleSaveAllBank = async () => {
    setSavingAllBank(true);
    setErrorMsg(null);
    try {
      const items: Omit<CapaianKompetensiTemplate, 'id' | 'updatedAt'>[] = [];
      mapelList.forEach((m) => {
        const agamaKeys = isMapelAgama(m) ? [...AGAMA_LIST] : [''];
        agamaKeys.forEach((ag) => {
          ([1, 2] as SemesterNumber[]).forEach((sem) => {
            const draft = bankDrafts[makeBankKey(m.id, sem, ag)];
            if (draft) {
              items.push({
                mapelId: m.id,
                semester: sem,
                agama: ag,
                materiPokok: draft.materiPokok.trim(),
                capaianTuntas: draft.capaianTuntas.trim(),
                capaianPenguatan: draft.capaianPenguatan.trim(),
              });
            }
          });
        });
      });
      await onSaveTemplateBatch(items);
      showToast('Seluruh Bank Capaian Kelas 5 (Semester 1 & 2, termasuk 6 Agama) berhasil disimpan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan seluruh bank capaian.');
    } finally {
      setSavingAllBank(false);
    }
  };

  const handleFillSiswaFromTemplate = (mapel: MataPelajaran, sem: SemesterNumber) => {
    if (!currentSiswa) return;
    const agamaKey = isMapelAgama(mapel) ? normalizeAgamaKey(currentSiswa.agama) : '';
    const draftTpl = bankDrafts[makeBankKey(mapel.id, sem, agamaKey)];
    const savedTpl = resolveCapaianTemplate(
      capaianTemplates,
      mapel,
      sem,
      currentSiswa.agama
    );
    const tpl =
      draftTpl && (draftTpl.capaianTuntas || draftTpl.capaianPenguatan)
        ? draftTpl
        : savedTpl;
    if (!tpl) return;

    const rec = getNilaiSiswa(currentSiswa.id, mapel.id, sem);
    const nilaiAkhir = rec?.nilaiAkhir ?? 80;
    const text = formatDeskripsiCapaian(tpl, nilaiAkhir, mapel.kktp, mapel.nama);
    setSiswaDrafts((prev) => ({ ...prev, [makeTplKey(mapel.id, sem)]: text }));
  };

  const handleFillAllCurrentSiswaFromTemplate = () => {
    if (!currentSiswa) return;
    setSiswaDrafts((prev) => {
      const next = { ...prev };
      mapelList.forEach((m) => {
        ([1, 2] as SemesterNumber[]).forEach((sem) => {
          const tpl = resolveCapaianTemplate(capaianTemplates, m, sem, currentSiswa.agama);
          if (!tpl) return;
          const rec = getNilaiSiswa(currentSiswa.id, m.id, sem);
          next[makeTplKey(m.id, sem)] = formatDeskripsiCapaian(
            tpl,
            rec?.nilaiAkhir ?? 80,
            m.kktp,
            m.nama
          );
        });
      });
      return next;
    });
    showToast(
      `Draft capaian Sem 1 & 2 untuk ${currentSiswa.namaLengkap} (${normalizeAgamaKey(
        currentSiswa.agama
      )}) diisi dari template.`
    );
  };

  const handleSaveOneSiswaCapaian = async (mapel: MataPelajaran, sem: SemesterNumber) => {
    if (!currentSiswa) return;
    const key = makeTplKey(mapel.id, sem);
    const deskripsi = (siswaDrafts[key] ?? '').trim();
    const rec = getNilaiSiswa(currentSiswa.id, mapel.id, sem);
    if (!rec && deskripsi.length === 0) {
      setErrorMsg(`Belum ada nilai atau deskripsi capaian ${mapel.kode} (Sem ${sem}) untuk disimpan.`);
      return;
    }
    setSavingSiswaKey(key);
    setErrorMsg(null);
    try {
      await onSaveCapaianSiswaBatch([
        {
          siswaId: currentSiswa.id,
          mapelId: mapel.id,
          semester: sem,
          sumatifAkhir: rec?.nilaiAkhir ?? 80,
          deskripsiCapaian: deskripsi,
        },
      ]);
      showToast(
        `Capaian ${mapel.kode} Sem ${sem} (${currentSiswa.namaLengkap}) berhasil disimpan.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan capaian siswa.');
    } finally {
      setSavingSiswaKey(null);
    }
  };

  const handleSaveAllSiswaCapaian = async () => {
    if (!currentSiswa) return;
    setSavingAllSiswa(true);
    setErrorMsg(null);
    try {
      const items: {
        siswaId: number;
        mapelId: number;
        semester: SemesterNumber;
        sumatifAkhir?: number;
        deskripsiCapaian: string;
      }[] = [];

      mapelList.forEach((m) => {
        ([1, 2] as SemesterNumber[]).forEach((sem) => {
          const key = makeTplKey(m.id, sem);
          const rec = getNilaiSiswa(currentSiswa.id, m.id, sem);
          const deskripsi = (siswaDrafts[key] ?? '').trim();
          if (!rec && deskripsi.length === 0) return;
          items.push({
            siswaId: currentSiswa.id,
            mapelId: m.id,
            semester: sem,
            sumatifAkhir: rec?.nilaiAkhir ?? 80,
            deskripsiCapaian: deskripsi,
          });
        });
      });

      if (items.length === 0) {
        setErrorMsg('Belum ada nilai atau deskripsi capaian yang perlu disimpan untuk siswa ini.');
        return;
      }

      await onSaveCapaianSiswaBatch(items);
      showToast(
        `${items.length} capaian Semester 1 & 2 untuk ${currentSiswa.namaLengkap} tersimpan ke SQLite.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan seluruh capaian siswa.');
    } finally {
      setSavingAllSiswa(false);
    }
  };

  const handleApplyBatchToAllSiswa = async () => {
    if (siswaList.length === 0 || mapelList.length === 0) return;
    setApplyingBatch(true);
    setErrorMsg(null);
    try {
      const targetSemesters: SemesterNumber[] =
        batchTargetSem === 'both' ? [1, 2] : [batchTargetSem];
      const items: {
        siswaId: number;
        mapelId: number;
        semester: SemesterNumber;
        sumatifAkhir?: number;
        deskripsiCapaian: string;
      }[] = [];

      siswaList.forEach((s) => {
        mapelList.forEach((m) => {
          targetSemesters.forEach((sem) => {
            const rec = getNilaiSiswa(s.id, m.id, sem);
            if (!rec) return;
            const tpl = resolveCapaianTemplate(capaianTemplates, m, sem, s.agama);
            if (!tpl) return;
            const hasExisting = (rec.deskripsiCapaian ?? '').trim().length > 0;
            if (batchMode === 'empty-only' && hasExisting) return;

            const generated = formatDeskripsiCapaian(
              tpl,
              rec.nilaiAkhir,
              m.kktp,
              m.nama
            );
            items.push({
              siswaId: s.id,
              mapelId: m.id,
              semester: sem,
              sumatifAkhir: rec.nilaiAkhir,
              deskripsiCapaian: generated,
            });
          });
        });
      });

      if (items.length === 0) {
        showToast(
          'Tidak ada data nilai dengan capaian kosong yang perlu diisi untuk pilihan semester ini.'
        );
        return;
      }

      await onSaveCapaianSiswaBatch(items);
      setShowBatchPanel(false);
      showToast(
        `${items.length} capaian kompetensi siswa berhasil diterapkan & disimpan ke SQLite.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerapkan template capaian massal.');
    } finally {
      setApplyingBatch(false);
    }
  };

  const renderPredikatBadge = (nilai: number | undefined, kktp: number) => {
    if (nilai === undefined) {
      return <span className="text-[11px] font-medium text-slate-400">Belum dinilai</span>;
    }
    const pred = getPredikatKetercapaian(nilai, kktp);
    const toneMap = {
      emerald: 'text-emerald-700',
      teal: 'text-teal-700',
      amber: 'text-amber-700',
      rose: 'text-rose-700',
    };
    return (
      <span className={`font-mono text-[11px] font-bold tabular-nums ${toneMap[pred.tone]}`}>
        {nilai} · {pred.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Ringkasan */}
      <div className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-brand" />
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Capaian Kompetensi Kelas 5 (Semester 1 & 2)
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Kelola dan simpan master bank capaian kompetensi Kelas V serta rekap deskripsi capaian
              setiap siswa untuk Semester 1 (Ganjil) dan Semester 2 (Genap) secara luring di SQLite.
            </p>
          </div>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Ekspor Excel (Sem 1 & 2)</span>
          </button>
        </div>

        {/* Statistik Ringkas */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Capaian Siswa Semester 1</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {stats.filledSem1} / {stats.totalTargetSiswa}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Capaian Siswa Semester 2</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {stats.filledSem2} / {stats.totalTargetSiswa}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Bank Template Kelas 5 (S1 & S2)</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {stats.bankCount} / {stats.totalBankTarget}
            </div>
          </div>
        </div>

        {/* Sub-tab Navigasi */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => setSubTab('siswa')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'siswa'
                ? 'btn-brand shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Capaian Siswa (Sem 1 & 2)</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('bank')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'bank'
                ? 'btn-brand shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Bank Capaian Kelas 5 (Sem 1 & 2)</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <Check className="h-4 w-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* SUB-TAB 1: CAPAIAN SISWA (SEMESTER 1 & SEMESTER 2 BERDAMPINGAN) */}
      {subTab === 'siswa' && (
        <div className="space-y-5">
          {siswaList.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white/95 p-8 text-center text-sm text-slate-500">
              Belum ada data siswa Kelas 5. Tambahkan siswa terlebih dahulu di menu Profil Siswa.
            </div>
          ) : (
            <>
              {/* Bar Pemilih Siswa & Aksi Batch */}
              <div className="rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs space-y-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={currentSiswaIdx <= 0}
                      onClick={() => onSelectSiswa(siswaList[currentSiswaIdx - 1].id)}
                      aria-label="Siswa sebelumnya"
                      className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <select
                      aria-label="Pilih siswa"
                      value={currentSiswa?.id ?? 0}
                      onChange={(e) => onSelectSiswa(Number(e.target.value))}
                      className="min-w-[230px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {siswaList.map((s, idx) => (
                        <option key={s.id} value={s.id}>
                          {idx + 1}. {s.namaLengkap} ({s.nis})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={currentSiswaIdx < 0 || currentSiswaIdx >= siswaList.length - 1}
                      onClick={() => onSelectSiswa(siswaList[currentSiswaIdx + 1].id)}
                      aria-label="Siswa berikutnya"
                      className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    {currentSiswa && (
                      <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 whitespace-nowrap">
                        Agama: {normalizeAgamaKey(currentSiswa.agama)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleFillAllCurrentSiswaFromTemplate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-brand" />
                      <span>Isi Siswa Ini dari Template</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowBatchPanel((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
                    >
                      <Wand2 className="h-3.5 w-3.5 text-brand" />
                      <span>Terapkan ke Semua Siswa</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveAllSiswaCapaian}
                      disabled={savingAllSiswa}
                      className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {savingAllSiswa
                          ? 'Menyimpan...'
                          : 'Simpan Semua Capaian Siswa (Sem 1 & 2)'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Panel Terapkan Massal */}
                {showBatchPanel && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-4 space-y-3">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">
                          Terapkan Template Capaian Kelas 5 ke Seluruh Siswa ({siswaList.length}{' '}
                          Siswa)
                        </h3>
                        <p className="text-[11px] text-slate-600">
                          Deskripsi otomatis disesuaikan dengan nilai dan KKTP masing-masing siswa
                          tanpa mengubah skor angka yang sudah tersimpan.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Target Semester
                        </label>
                        <select
                          value={String(batchTargetSem)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBatchTargetSem(val === '1' ? 1 : val === '2' ? 2 : 'both');
                          }}
                          className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="both">Semester 1 & Semester 2</option>
                          <option value="1">Hanya Semester 1 (Ganjil)</option>
                          <option value="2">Hanya Semester 2 (Genap)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700">
                          Mode Pengisian
                        </label>
                        <select
                          value={batchMode}
                          onChange={(e) =>
                            setBatchMode(
                              e.target.value === 'overwrite' ? 'overwrite' : 'empty-only'
                            )
                          }
                          className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="empty-only">Hanya Isi Capaian yang Masih Kosong</option>
                          <option value="overwrite">Timpa Semua Deskripsi Siswa</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleApplyBatchToAllSiswa}
                          disabled={applyingBatch}
                          className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>
                            {applyingBatch ? 'Menerapkan...' : 'Terapkan & Simpan ke SQLite'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBatchPanel(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Daftar Mapel: Sem 1 & Sem 2 Berdampingan */}
              <div className="space-y-4">
                {mapelList.map((mapel, idx) => {
                  const rec1 = currentSiswa ? getNilaiSiswa(currentSiswa.id, mapel.id, 1) : undefined;
                  const rec2 = currentSiswa ? getNilaiSiswa(currentSiswa.id, mapel.id, 2) : undefined;
                  const key1 = makeTplKey(mapel.id, 1);
                  const key2 = makeTplKey(mapel.id, 2);

                  return (
                    <div
                      key={mapel.id}
                      className="rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                            {mapel.kode}
                          </span>
                          <h2 className="text-sm font-bold text-slate-900">{mapel.nama}</h2>
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {mapel.kelompok} · KKTP {mapel.kktp}
                          {isMapelAgama(mapel) && currentSiswa
                            ? ` · Agama ${normalizeAgamaKey(currentSiswa.agama)}`
                            : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {([
                          { sem: 1 as SemesterNumber, rec: rec1, key: key1 },
                          { sem: 2 as SemesterNumber, rec: rec2, key: key2 },
                        ]).map(({ sem, rec, key }) => {
                          const tpl = currentSiswa
                            ? resolveCapaianTemplate(
                                capaianTemplates,
                                mapel,
                                sem,
                                currentSiswa.agama
                              )
                            : undefined;
                          return (
                            <div
                              key={sem}
                              className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                      sem === 1
                                        ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                        : 'bg-teal-50 text-teal-800 border border-teal-200'
                                    }`}
                                  >
                                    {getSemesterLabel(sem)}
                                  </span>
                                  {renderPredikatBadge(rec?.nilaiAkhir, mapel.kktp)}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={!tpl}
                                    onClick={() => handleFillSiswaFromTemplate(mapel, sem)}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-40 whitespace-nowrap"
                                  >
                                    <Sparkles className="h-3 w-3 text-brand" />
                                    <span>Ambil Template</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingSiswaKey === key}
                                    onClick={() => handleSaveOneSiswaCapaian(mapel, sem)}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-40 whitespace-nowrap"
                                  >
                                    <Save className="h-3 w-3" />
                                    <span>{savingSiswaKey === key ? '...' : 'Simpan'}</span>
                                  </button>
                                </div>
                              </div>

                              {tpl?.materiPokok && (
                                <p className="text-[11px] text-slate-500">
                                  <strong className="text-slate-700">Materi Pokok:</strong>{' '}
                                  {tpl.materiPokok}
                                </p>
                              )}

                              <textarea
                                rows={3}
                                value={siswaDrafts[key] ?? ''}
                                onChange={(e) =>
                                  setSiswaDrafts((prev) => ({
                                    ...prev,
                                    [key]: e.target.value,
                                  }))
                                }
                                placeholder={`Deskripsi capaian kompetensi ${mapel.nama} ${getSemesterLabel(sem)}...`}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 2: BANK CAPAIAN KOMPETENSI KELAS 5 (SEMESTER 1 & SEMESTER 2) */}
      {subTab === 'bank' && (
        <div className="space-y-5">
          {/* Toolbar Filter & Simpan Semua */}
          <div className="rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchBank}
                    onChange={(e) => setSearchBank(e.target.value)}
                    placeholder="Cari mapel atau materi pokok..."
                    className="w-64 rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                  />
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                  {(
                    [
                      { id: 'both', label: 'Sem 1 & 2' },
                      { id: 1, label: 'Semester 1' },
                      { id: 2, label: 'Semester 2' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={String(item.id)}
                      type="button"
                      onClick={() => setSemFilter(item.id)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        semFilter === item.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveAllBank}
                disabled={savingAllBank}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {savingAllBank ? 'Menyimpan...' : 'Simpan Semua Bank (Sem 1 & 2)'}
                </span>
              </button>
            </div>
          </div>

          {/* Daftar Kartu Template Mapel Kelas 5 */}
          <div className="space-y-4">
            {filteredMapelBank.map((mapel, idx) => {
              const semestersToRender: SemesterNumber[] =
                semFilter === 'both' ? [1, 2] : [semFilter];
              const isAgama = isMapelAgama(mapel);
              const activeAgama = isAgama ? selectedAgamaBank : '';

              return (
                <div
                  key={mapel.id}
                  className="rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                        {mapel.kode}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900">{mapel.nama}</h2>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {mapel.kelompok} · Fase C · KKTP {mapel.kktp}
                    </span>
                  </div>

                  {isAgama && (
                    <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-teal-900">
                          Pilih Agama (Otomatis Diterapkan Sesuai Agama di Profil Siswa):
                        </span>
                        <span className="text-[11px] text-teal-700">
                          6 Agama · Semester 1 & 2
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {AGAMA_LIST.map((ag) => (
                          <button
                            key={ag}
                            type="button"
                            onClick={() => setSelectedAgamaBank(ag)}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              selectedAgamaBank === ag
                                ? 'btn-brand shadow-xs'
                                : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-800'
                            }`}
                          >
                            {ag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      semFilter === 'both' ? 'lg:grid-cols-2' : ''
                    }`}
                  >
                    {semestersToRender.map((sem) => {
                      const key = makeBankKey(mapel.id, sem, activeAgama);
                      const draft = bankDrafts[key] ?? {
                        materiPokok: '',
                        capaianTuntas: '',
                        capaianPenguatan: '',
                      };

                      return (
                        <div
                          key={`${sem}-${activeAgama}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                                  sem === 1
                                    ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                    : 'bg-teal-50 text-teal-800 border border-teal-200'
                                }`}
                              >
                                {getSemesterLabel(sem)}
                              </span>
                              {isAgama && (
                                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                  Agama {activeAgama}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={savingBankKey === key}
                              onClick={() => handleSaveOneTemplate(mapel, sem, activeAgama)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50 whitespace-nowrap"
                            >
                              <Save className="h-3.5 w-3.5" />
                              <span>
                                {savingBankKey === key ? 'Menyimpan...' : `Simpan Sem ${sem}`}
                              </span>
                            </button>
                          </div>

                          <div className="rounded-md border border-slate-200 bg-white/80 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                            <span className="font-semibold text-slate-800">
                              CP Fase C Sem {sem}
                              {isAgama ? ` (${activeAgama})` : ''}:{' '}
                            </span>
                            {getCpFaseCForSemester(mapel, sem, activeAgama) || '-'}
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700">
                              Materi Pokok / Lingkup Materi Kelas 5
                            </label>
                            <input
                              type="text"
                              value={draft.materiPokok}
                              onChange={(e) =>
                                updateBankDraft(
                                  mapel.id,
                                  sem,
                                  activeAgama,
                                  'materiPokok',
                                  e.target.value
                                )
                              }
                              placeholder="Contoh: Bilangan Cacah s.d. 1.000.000, KPK & FPB..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-emerald-800">
                              Template Capaian Tuntas (Nilai ≥ KKTP / Sangat Baik)
                            </label>
                            <textarea
                              rows={2}
                              value={draft.capaianTuntas}
                              onChange={(e) =>
                                updateBankDraft(
                                  mapel.id,
                                  sem,
                                  activeAgama,
                                  'capaianTuntas',
                                  e.target.value
                                )
                              }
                              placeholder="Kalimat capaian kompetensi bagi siswa yang sudah tuntas..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-amber-800">
                              Template Capaian Perlu Penguatan (Area Pendampingan)
                            </label>
                            <textarea
                              rows={2}
                              value={draft.capaianPenguatan}
                              onChange={(e) =>
                                updateBankDraft(
                                  mapel.id,
                                  sem,
                                  activeAgama,
                                  'capaianPenguatan',
                                  e.target.value
                                )
                              }
                              placeholder="Kalimat pendampingan untuk kompetensi yang masih perlu penguatan..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

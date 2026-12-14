import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { postAiJson } from '../utils/aiClient';
import {
  CapaianKompetensiTemplate,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SemesterNumber,
  Siswa,
  formatDeskripsiCapaian,
  getCpByFase,
  getFaseDetail,
  getPredikatKetercapaian,
  getSemesterLabel,
  hitungNilaiAkhir,
  isMapelAgama,
  normalizeAgamaKey,
  normalizeFase,
  resolveCapaianTemplate,
} from '../types/raport';
import {
  AbsensiBatchItem,
  CatatanBatchItem,
} from '../db/sqliteService';
import {
  BulkAbsensiRandomModal,
  buildQuickRandomAbsensiBatch,
} from './BulkAbsensiRandomModal';
import { BulkCatatanWaliKelasModal } from './BulkCatatanWaliKelasModal';
import {
  BulkGenerateNilaiModal,
  buildQuickGenerateNilaiBatch,
} from './BulkGenerateNilaiModal';
import {
  generateBulkCatatanWaliKelas,
  generateSmartCatatanWaliKelas,
} from '../utils/catatanWaliKelasService';
import { computeRaportRankMap } from '../utils/rankUtils';
import { useOnlineStatus } from '../hooks/usePWA';
import {
  NilaiExcelParseResult,
  downloadTemplateNilaiExcel,
  exportNilaiKelasExcel,
  parseNilaiExcelFile,
} from '../utils/nilaiExcelService';

interface InputNilaiViewProps {
  activeSemester: SemesterNumber;
  sekolahNama: string;
  tahunAjaran: string;
  sekolahFase: string;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  programList: ProgramKurikulum[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  capaianTemplates: CapaianKompetensiTemplate[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  selectedSiswaId: number;
  onSelectSiswa: (id: number) => void;
  onSaveNilai: (input: {
    siswaId: number;
    mapelId: number;
    sumatifAkhir: number;
    deskripsiCapaian: string;
  }) => Promise<void>;
  onImportNilaiBatch: (
    items: {
      siswaId: number;
      mapelId: number;
      semester: SemesterNumber;
      sumatifAkhir: number;
      deskripsiCapaian: string;
    }[]
  ) => Promise<{ saved: number }>;
  onDeleteNilai: (siswaId: number, mapelId: number) => Promise<void>;
  onSaveDeepLearning: (input: Omit<DeepLearningObservasi, 'id' | 'updatedAt'>) => Promise<void>;
  onCreateEkskul: (input: Omit<EkstrakurikulerSiswaRecord, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateEkskul: (input: Omit<EkstrakurikulerSiswaRecord, 'updatedAt'>) => Promise<void>;
  onDeleteEkskul: (id: number, siswaId: number, semester: SemesterNumber) => Promise<void>;
  onUpdateAbsensiBatch: (items: AbsensiBatchItem[]) => Promise<number>;
  onUpdateCatatanBatch: (items: CatatanBatchItem[]) => Promise<number>;
}

interface DraftRow {
  sumatifAkhir: number;
  deskripsiCapaian: string;
}

type DeepLearningScoreKey =
  | 'berkesadaran'
  | 'bermakna'
  | 'menggembirakan'
  | 'keimanan'
  | 'kewargaan'
  | 'penalaranKritis'
  | 'kreativitas'
  | 'kolaborasi'
  | 'kemandirian'
  | 'kesehatan'
  | 'komunikasi';

const PRINSIP_DL_FIELDS: { key: DeepLearningScoreKey; label: string; hint: string }[] = [
  {
    key: 'berkesadaran',
    label: 'Berkesadaran (Mindful)',
    hint: 'Fokus, hadir penuh, dan reflektif terhadap proses belajar sendiri',
  },
  {
    key: 'bermakna',
    label: 'Bermakna (Meaningful)',
    hint: 'Mampu mengaitkan materi pelajaran dengan kehidupan nyata sehari-hari',
  },
  {
    key: 'menggembirakan',
    label: 'Menggembirakan (Joyful)',
    hint: 'Antusias, percaya diri, dan menikmati tantangan belajar di kelas',
  },
];

const DIMENSI_LULUSAN_FIELDS: { key: DeepLearningScoreKey; label: string }[] = [
  { key: 'keimanan', label: 'Keimanan & Ketakwaan' },
  { key: 'kewargaan', label: 'Kewargaan' },
  { key: 'penalaranKritis', label: 'Penalaran Kritis' },
  { key: 'kreativitas', label: 'Kreativitas' },
  { key: 'kolaborasi', label: 'Kolaborasi' },
  { key: 'kemandirian', label: 'Kemandirian' },
  { key: 'kesehatan', label: 'Kesehatan' },
  { key: 'komunikasi', label: 'Komunikasi' },
];

const PREDIKAT_EKSKUL: EkstrakurikulerSiswaRecord['predikat'][] = [
  'Sangat Baik',
  'Baik',
  'Cukup',
  'Perlu Bimbingan',
];

export const InputNilaiView: React.FC<InputNilaiViewProps> = ({
  activeSemester,
  sekolahNama,
  tahunAjaran,
  sekolahFase,
  siswaList,
  mapelList,
  programList,
  nilaiList,
  allNilaiList,
  capaianTemplates,
  deepLearningList,
  ekskulSiswaList,
  selectedSiswaId,
  onSelectSiswa,
  onSaveNilai,
  onImportNilaiBatch,
  onDeleteNilai,
  onSaveDeepLearning,
  onCreateEkskul,
  onUpdateEkskul,
  onDeleteEkskul,
  onUpdateAbsensiBatch,
  onUpdateCatatanBatch,
}) => {
  const isOnline = useOnlineStatus();
  const activeFase = normalizeFase(sekolahFase);

  const [subTab, setSubTab] = useState<
    'intrakurikuler' | 'kokurikuler' | 'ekstrakurikuler' | 'absensi' | 'catatan'
  >('intrakurikuler');
  const [drafts, setDrafts] = useState<Record<number, DraftRow>>({});
  const [autoFillCapaian, setAutoFillCapaian] = useState(true);
  const [manualDeskripsiMapelIds, setManualDeskripsiMapelIds] = useState<Record<number, boolean>>(
    {}
  );
  const [savingMapelId, setSavingMapelId] = useState<number | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [aiGeneratingMapelId, setAiGeneratingMapelId] = useState<number | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [dlDraft, setDlDraft] = useState<Omit<DeepLearningObservasi, 'id' | 'updatedAt'>>({
    siswaId: selectedSiswaId,
    semester: activeSemester,
    programKokurikuler: '',
    berkesadaran: 3,
    bermakna: 3,
    menggembirakan: 3,
    keimanan: 3,
    kewargaan: 3,
    penalaranKritis: 3,
    kreativitas: 3,
    kolaborasi: 3,
    kemandirian: 3,
    kesehatan: 3,
    komunikasi: 3,
    catatanObservasi: '',
  });
  const [savingDl, setSavingDl] = useState(false);

  // Ekstrakurikuler draft state
  const [newEkskulNama, setNewEkskulNama] = useState('');
  const [newEkskulPredikat, setNewEkskulPredikat] =
    useState<EkstrakurikulerSiswaRecord['predikat']>('Baik');
  const [newEkskulKet, setNewEkskulKet] = useState('');
  const [savingEkskul, setSavingEkskul] = useState(false);

  // State Impor / Ekspor Excel Nilai
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [parsedExcel, setParsedExcel] = useState<NilaiExcelParseResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importAutoCapaian, setImportAutoCapaian] = useState(true);
  const [parsingExcel, setParsingExcel] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  // Absensi massal draft state
  const [absensiDrafts, setAbsensiDrafts] = useState<
    Record<number, { sakit: number; izin: number; alpha: number }>
  >({});
  const [savingAbsensi, setSavingAbsensi] = useState(false);
  const [absensiRandomModalOpen, setAbsensiRandomModalOpen] = useState(false);
  // Catatan wali kelas massal draft state
  const [catatanDrafts, setCatatanDrafts] = useState<Record<number, string>>({});
  const [savingCatatan, setSavingCatatan] = useState(false);
  const [catatanModalOpen, setCatatanModalOpen] = useState(false);
  // Generate nilai massal & konversi Sem 1 -> Sem 2 state
  const [generateNilaiModalOpen, setGenerateNilaiModalOpen] = useState(false);
  const [quickGeneratingNilai, setQuickGeneratingNilai] = useState(false);

  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const dirtyMapelIdsRef = useRef<Set<number>>(new Set());
  const prevDraftContextRef = useRef<string>('');
  const dlDirtyRef = useRef<boolean>(false);
  const prevDlContextRef = useRef<string>('');
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const nextAbs: Record<number, { sakit: number; izin: number; alpha: number }> = {};
    const nextCat: Record<number, string> = {};
    for (const s of siswaList) {
      nextAbs[s.id] = { sakit: s.sakit, izin: s.izin, alpha: s.alpha };
      nextCat[s.id] = s.catatanWaliKelas ?? '';
    }
    setAbsensiDrafts(nextAbs);
    setCatatanDrafts(nextCat);
  }, [siswaList]);

  const kokurikulerPrograms = useMemo(
    () => programList.filter((p) => p.jenis === 'Kokurikuler'),
    [programList]
  );
  const ekstrakurikulerPrograms = useMemo(
    () => programList.filter((p) => p.jenis === 'Ekstrakurikuler'),
    [programList]
  );

  const currentSiswaIndex = siswaList.findIndex((s) => s.id === selectedSiswaId);
  const currentSiswa = siswaList[currentSiswaIndex] ?? siswaList[0];

  const currentEkskulList = useMemo(() => {
    if (!currentSiswa) return [];
    return ekskulSiswaList.filter((e) => e.siswaId === currentSiswa.id);
  }, [ekskulSiswaList, currentSiswa?.id]);

  const buildAutoCapaian = (
    mapel: MataPelajaran,
    nilaiAkhir: number,
    siswaAgama?: string
  ): string => {
    const tpl = resolveCapaianTemplate(
      capaianTemplates,
      mapel,
      activeSemester,
      siswaAgama ?? currentSiswa?.agama
    );
    if (tpl) {
      return formatDeskripsiCapaian(tpl, nilaiAkhir, mapel.kktp, mapel.nama);
    }
    const tp1 = mapel.tujuanPembelajaran[0] || `materi inti ${mapel.nama}`;
    const tp2 = mapel.tujuanPembelajaran[1] || `penerapan konsep ${mapel.nama}`;
    if (activeSemester === 2) {
      if (nilaiAkhir >= 88) {
        return `Menunjukkan penguasaan sangat baik pada materi lanjutan ${tp2.toLowerCase()} di semester genap serta mampu mengaplikasikan konsep ${mapel.nama} secara mandiri dan reflektif.`;
      }
      if (nilaiAkhir >= mapel.kktp) {
        return `Menunjukkan penguasaan baik pada capaian semester genap khususnya ${tp2.toLowerCase()}, namun perlu penguatan bertahap dalam memecahkan persoalan kontekstual.`;
      }
      return `Mulai berkembang dalam materi lanjutan ${tp2.toLowerCase()}, dan memerlukan bimbingan terarah untuk menuntaskan capaian akhir fase C.`;
    }
    if (nilaiAkhir >= 88) {
      return `Menunjukkan penguasaan sangat baik dalam ${tp1.toLowerCase()}, serta mampu merefleksikan pemahaman secara mendalam pada ${tp2.toLowerCase()}.`;
    }
    if (nilaiAkhir >= mapel.kktp) {
      return `Menunjukkan penguasaan baik dalam ${tp1.toLowerCase()}, namun perlu penguatan bertahap dalam ${tp2.toLowerCase()}.`;
    }
    return `Mulai memahami konsep dasar ${tp1.toLowerCase()}, dan memerlukan pendampingan kontekstual lebih lanjut pada ${tp2.toLowerCase()}.`;
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setManualDeskripsiMapelIds({});
  }, [currentSiswa?.id, activeSemester]);

  useEffect(() => {
    if (!currentSiswa) return;
    const contextKey = `${currentSiswa.id}|${currentSiswa.agama}|${activeSemester}`;
    const isContextChanged = prevDraftContextRef.current !== contextKey;
    if (isContextChanged) {
      prevDraftContextRef.current = contextKey;
      dirtyMapelIdsRef.current.clear();
    }

    setDrafts((prev) => {
      const nextDrafts: Record<number, DraftRow> = {};
      mapelList.forEach((m) => {
        if (!isContextChanged && dirtyMapelIdsRef.current.has(m.id) && prev[m.id]) {
          nextDrafts[m.id] = prev[m.id];
          return;
        }
        const rec = nilaiList.find((n) => n.siswaId === currentSiswa.id && n.mapelId === m.id);
        const initialScore = rec?.sumatifAkhir ?? rec?.nilaiAkhir ?? 80;
        const existingDeskripsi = rec?.deskripsiCapaian ?? '';
        nextDrafts[m.id] = {
          sumatifAkhir: initialScore,
          deskripsiCapaian:
            existingDeskripsi.trim().length > 0
              ? existingDeskripsi
              : autoFillCapaian
              ? buildAutoCapaian(m, hitungNilaiAkhir(initialScore))
              : '',
        };
      });
      return nextDrafts;
    });
  }, [
    currentSiswa?.id,
    currentSiswa?.agama,
    activeSemester,
    mapelList,
    nilaiList,
    capaianTemplates,
  ]);

  useEffect(() => {
    if (!currentSiswa) return;
    const dlContextKey = `${currentSiswa.id}|${activeSemester}`;
    const isContextChanged = prevDlContextRef.current !== dlContextKey;
    if (isContextChanged) {
      prevDlContextRef.current = dlContextKey;
      dlDirtyRef.current = false;
    } else if (dlDirtyRef.current) {
      return;
    }

    const existingDl = deepLearningList.find((d) => d.siswaId === currentSiswa.id);
    const defaultKokurikuler =
      kokurikulerPrograms[0]?.nama ||
      'Projek Lintas Disiplin & Gerakan 7 Kebiasaan Anak Indonesia Hebat';
    setDlDraft({
      siswaId: currentSiswa.id,
      semester: activeSemester,
      programKokurikuler: existingDl?.programKokurikuler || defaultKokurikuler,
      berkesadaran: existingDl?.berkesadaran ?? 3,
      bermakna: existingDl?.bermakna ?? 3,
      menggembirakan: existingDl?.menggembirakan ?? 3,
      keimanan: existingDl?.keimanan ?? 3,
      kewargaan: existingDl?.kewargaan ?? 3,
      penalaranKritis: existingDl?.penalaranKritis ?? 3,
      kreativitas: existingDl?.kreativitas ?? 3,
      kolaborasi: existingDl?.kolaborasi ?? 3,
      kemandirian: existingDl?.kemandirian ?? 3,
      kesehatan: existingDl?.kesehatan ?? 3,
      komunikasi: existingDl?.komunikasi ?? 3,
      catatanObservasi: existingDl?.catatanObservasi ?? '',
    });
  }, [currentSiswa?.id, activeSemester, deepLearningList, kokurikulerPrograms]);

  const showToast = (msg: string) => {
    setAiError(null);
    setSavedToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setSavedToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  const clampScore = (val: string) => {
    const num = Number(val);
    if (Number.isNaN(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const updateField = (mapelId: number, field: keyof DraftRow, value: number | string) => {
    dirtyMapelIdsRef.current.add(mapelId);
    setDrafts((prev) => ({
      ...prev,
      [mapelId]: {
        ...(prev[mapelId] ?? {
          sumatifAkhir: 80,
          deskripsiCapaian: '',
        }),
        [field]: value,
      },
    }));
  };

  const updateDlField = <K extends keyof Omit<DeepLearningObservasi, 'id' | 'updatedAt'>>(
    field: K,
    value: Omit<DeepLearningObservasi, 'id' | 'updatedAt'>[K]
  ) => {
    dlDirtyRef.current = true;
    setDlDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleScoreChange = (mapel: MataPelajaran, rawValue: string) => {
    const nextScore = clampScore(rawValue);
    const nextNilaiAkhir = hitungNilaiAkhir(nextScore);
    const shouldAutoFill = autoFillCapaian && !manualDeskripsiMapelIds[mapel.id];

    dirtyMapelIdsRef.current.add(mapel.id);
    setDrafts((prev) => {
      const currentRow = prev[mapel.id] ?? {
        sumatifAkhir: 80,
        deskripsiCapaian: '',
      };
      return {
        ...prev,
        [mapel.id]: {
          sumatifAkhir: nextScore,
          deskripsiCapaian: shouldAutoFill
            ? buildAutoCapaian(mapel, nextNilaiAkhir)
            : currentRow.deskripsiCapaian,
        },
      };
    });
  };

  const handleSaveOne = async (mapel: MataPelajaran) => {
    if (!currentSiswa) return;
    const row = drafts[mapel.id];
    if (!row) return;
    const deskripsiFinal =
      row.deskripsiCapaian.trim().length > 0 || !autoFillCapaian
        ? row.deskripsiCapaian
        : buildAutoCapaian(mapel, hitungNilaiAkhir(row.sumatifAkhir));

    setSavingMapelId(mapel.id);
    setAiError(null);
    try {
      await onSaveNilai({
        siswaId: currentSiswa.id,
        mapelId: mapel.id,
        sumatifAkhir: row.sumatifAkhir,
        deskripsiCapaian: deskripsiFinal,
      });
      dirtyMapelIdsRef.current.delete(mapel.id);
      showToast(`Nilai ${mapel.kode} tersimpan ke SQLite.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : `Gagal menyimpan nilai ${mapel.kode}.`);
    } finally {
      setSavingMapelId(null);
    }
  };

  const handleSaveAll = async () => {
    if (!currentSiswa) return;
    setSavingMapelId(-1);
    setAiError(null);
    try {
      for (const mapel of mapelList) {
        const row = drafts[mapel.id];
        if (row) {
          const deskripsiFinal =
            row.deskripsiCapaian.trim().length > 0 || !autoFillCapaian
              ? row.deskripsiCapaian
              : buildAutoCapaian(mapel, hitungNilaiAkhir(row.sumatifAkhir));
          await onSaveNilai({
            siswaId: currentSiswa.id,
            mapelId: mapel.id,
            sumatifAkhir: row.sumatifAkhir,
            deskripsiCapaian: deskripsiFinal,
          });
        }
      }
      dirtyMapelIdsRef.current.clear();
      showToast(`Seluruh nilai ${currentSiswa.namaLengkap} berhasil disimpan.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyimpan seluruh nilai siswa.');
    } finally {
      setSavingMapelId(null);
    }
  };

  const handleGenerateDeskripsiAi = async (mapel: MataPelajaran) => {
    if (!currentSiswa) return;
    if (!isOnline) {
      setAiError('Koneksi internet diperlukan untuk membuat deskripsi otomatis dengan AI.');
      return;
    }
    const row = drafts[mapel.id];
    if (!row) return;
    const nilaiAkhir = hitungNilaiAkhir(row.sumatifAkhir);
    const cpAktif = getCpByFase(mapel, activeFase, activeSemester, currentSiswa.agama);
    setAiGeneratingMapelId(mapel.id);
    setAiError(null);
    try {
      const data = await postAiJson<{ deskripsi?: string }>('/api/ai/generate-deskripsi', {
        namaSiswa: currentSiswa.namaLengkap,
        namaMapel: isMapelAgama(mapel)
          ? `${mapel.nama} (${normalizeAgamaKey(currentSiswa.agama)})`
          : mapel.nama,
        nilaiAkhir,
        kktp: mapel.kktp,
        fase: getFaseDetail(activeFase),
        cpFase: cpAktif,
        semester: getSemesterLabel(activeSemester),
        tujuanPembelajaran: mapel.tujuanPembelajaran,
      });
      if (data.deskripsi) {
        setManualDeskripsiMapelIds((prev) => ({ ...prev, [mapel.id]: true }));
        updateField(mapel.id, 'deskripsiCapaian', data.deskripsi);
        await onSaveNilai({
          siswaId: currentSiswa.id,
          mapelId: mapel.id,
          sumatifAkhir: row.sumatifAkhir,
          deskripsiCapaian: data.deskripsi,
        });
        dirtyMapelIdsRef.current.delete(mapel.id);
        showToast(`Deskripsi AI untuk ${mapel.kode} berhasil dibuat & disimpan.`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan pada layanan AI.');
    } finally {
      setAiGeneratingMapelId(null);
    }
  };

  const handleGenerateSemuaDeskripsiAi = async () => {
    if (!currentSiswa) return;
    if (!isOnline) {
      setAiError('Koneksi internet diperlukan untuk membuat deskripsi otomatis dengan AI.');
      return;
    }
    setAiGeneratingMapelId(-1);
    setAiError(null);
    let generated = 0;
    try {
      for (const mapel of mapelList) {
        const row = drafts[mapel.id];
        if (!row) continue;
        const nilaiAkhir = hitungNilaiAkhir(row.sumatifAkhir);
        const cpAktif = getCpByFase(mapel, activeFase, activeSemester, currentSiswa.agama);
        const data = await postAiJson<{ deskripsi?: string }>('/api/ai/generate-deskripsi', {
          namaSiswa: currentSiswa.namaLengkap,
          namaMapel: isMapelAgama(mapel)
            ? `${mapel.nama} (${normalizeAgamaKey(currentSiswa.agama)})`
            : mapel.nama,
          nilaiAkhir,
          kktp: mapel.kktp,
          fase: getFaseDetail(activeFase),
          cpFase: cpAktif,
          semester: getSemesterLabel(activeSemester),
          tujuanPembelajaran: mapel.tujuanPembelajaran,
        });
        if (data.deskripsi) {
          setManualDeskripsiMapelIds((prev) => ({ ...prev, [mapel.id]: true }));
          updateField(mapel.id, 'deskripsiCapaian', data.deskripsi);
          await onSaveNilai({
            siswaId: currentSiswa.id,
            mapelId: mapel.id,
            sumatifAkhir: row.sumatifAkhir,
            deskripsiCapaian: data.deskripsi,
          });
          dirtyMapelIdsRef.current.delete(mapel.id);
          generated++;
        }
      }
      if (generated > 0) {
        showToast(`Deskripsi AI untuk ${generated} mata pelajaran berhasil dibuat & disimpan.`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan pada layanan AI.');
    } finally {
      setAiGeneratingMapelId(null);
    }
  };

  const handleApplyTemplateKelas5 = async (mapel: MataPelajaran) => {
    if (!currentSiswa) return;
    const row = drafts[mapel.id];
    if (!row) return;
    const nilaiAkhir = hitungNilaiAkhir(row.sumatifAkhir);
    const deskripsi = buildAutoCapaian(mapel, nilaiAkhir);
    setManualDeskripsiMapelIds((prev) => ({ ...prev, [mapel.id]: false }));
    updateField(mapel.id, 'deskripsiCapaian', deskripsi);
    setSavingMapelId(mapel.id);
    setAiError(null);
    try {
      await onSaveNilai({
        siswaId: currentSiswa.id,
        mapelId: mapel.id,
        sumatifAkhir: row.sumatifAkhir,
        deskripsiCapaian: deskripsi,
      });
      dirtyMapelIdsRef.current.delete(mapel.id);
      showToast(
        `Template capaian ${mapel.kode} (${getSemesterLabel(activeSemester)}) diterapkan & disimpan.`
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : `Gagal menerapkan template ${mapel.kode}.`);
    } finally {
      setSavingMapelId(null);
    }
  };

  const handleSaveDl = async () => {
    setSavingDl(true);
    setAiError(null);
    try {
      await onSaveDeepLearning(dlDraft);
      dlDirtyRef.current = false;
      showToast(`Penilaian Kokurikuler ${currentSiswa?.namaLengkap} tersimpan.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian kokurikuler.');
    } finally {
      setSavingDl(false);
    }
  };

  const handleAddEkskul = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSiswa || !newEkskulNama.trim()) return;
    setSavingEkskul(true);
    try {
      const refProg = ekstrakurikulerPrograms.find((p) => p.nama === newEkskulNama.trim());
      const defaultKet =
        newEkskulKet.trim() ||
        (refProg
          ? `Aktif mengikuti ${refProg.nama} dengan predikat ${newEkskulPredikat.toLowerCase()}; ${getCpByFase(refProg, activeFase, activeSemester)}`
          : `Aktif berpartisipasi dalam kegiatan ${newEkskulNama.trim()} dengan capaian ${newEkskulPredikat.toLowerCase()}.`);

      await onCreateEkskul({
        siswaId: currentSiswa.id,
        semester: activeSemester,
        namaKegiatan: newEkskulNama.trim(),
        predikat: newEkskulPredikat,
        keterangan: defaultKet,
      });
      setNewEkskulNama('');
      setNewEkskulPredikat('Baik');
      setNewEkskulKet('');
      showToast('Kegiatan ekstrakurikuler berhasil ditambahkan.');
    } finally {
      setSavingEkskul(false);
    }
  };

  const handleExportNilaiExcel = () => {
    exportNilaiKelasExcel({
      namaSekolah: sekolahNama,
      tahunAjaran,
      semester: activeSemester,
      siswaList,
      mapelList,
      nilaiList,
      deepLearningList,
      ekskulSiswaList,
    });
    showToast(
      `Data nilai ${getSemesterLabel(activeSemester)} berhasil diekspor ke Excel.`
    );
  };

  const openImportModal = () => {
    setImportError(null);
    setImportModalOpen(true);
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingExcel(true);
    setImportError(null);
    setImportFileName(file.name);
    try {
      const result = await parseNilaiExcelFile(file, siswaList, mapelList);
      setParsedExcel(result);
    } catch (err) {
      setParsedExcel(null);
      setImportError(
        err instanceof Error ? err.message : 'Gagal membaca file Excel nilai siswa.'
      );
    } finally {
      setParsingExcel(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleConfirmImportNilai = async () => {
    if (!parsedExcel) return;
    const mapelById = new Map(mapelList.map((m) => [m.id, m]));
    const items: {
      siswaId: number;
      mapelId: number;
      semester: SemesterNumber;
      sumatifAkhir: number;
      deskripsiCapaian: string;
    }[] = [];

    parsedExcel.rows.forEach((row) => {
      if (!row.matchedSiswa) return;
      const siswa = row.matchedSiswa;
      row.cells.forEach((cell) => {
        const mapel = mapelById.get(cell.mapelId);
        if (!mapel) return;
        const nilaiAkhir = hitungNilaiAkhir(cell.score);
        let deskripsi = cell.customDeskripsi?.trim() || '';
        if (!deskripsi && importAutoCapaian) {
          deskripsi = buildAutoCapaian(mapel, nilaiAkhir, siswa.agama);
        }
        items.push({
          siswaId: siswa.id,
          mapelId: mapel.id,
          semester: activeSemester,
          sumatifAkhir: nilaiAkhir,
          deskripsiCapaian: deskripsi,
        });
      });
    });

    if (items.length === 0) {
      setImportError('Tidak ada nilai siswa yang siap diimpor.');
      return;
    }

    setImportingExcel(true);
    setImportError(null);
    try {
      dirtyMapelIdsRef.current.clear();
      const res = await onImportNilaiBatch(items);
      setImportModalOpen(false);
      setParsedExcel(null);
      setImportFileName('');
      showToast(
        `${res.saved} nilai siswa (${getSemesterLabel(activeSemester)}) berhasil diimpor ke SQLite.`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil impor nilai.'
      );
    } finally {
      setImportingExcel(false);
    }
  };

  const hasSem1Nilai = useMemo(
    () => (allNilaiList ?? []).some((n) => n.semester === 1),
    [allNilaiList]
  );

  const effectiveNilaiWithDrafts = useMemo(() => {
    if (!currentSiswa || dirtyMapelIdsRef.current.size === 0) return nilaiList;
    const map = new Map<string, NilaiRecord>();
    nilaiList.forEach((n) => map.set(`${n.siswaId}-${n.mapelId}`, n));
    dirtyMapelIdsRef.current.forEach((mapelId) => {
      const row = drafts[mapelId];
      if (!row) return;
      const key = `${currentSiswa.id}-${mapelId}`;
      const prevRec = map.get(key);
      const score = hitungNilaiAkhir(row.sumatifAkhir);
      map.set(key, {
        id: prevRec?.id ?? 0,
        siswaId: currentSiswa.id,
        mapelId,
        semester: activeSemester,
        formatif1: prevRec?.formatif1 ?? score,
        formatif2: prevRec?.formatif2 ?? score,
        formatif3: prevRec?.formatif3 ?? score,
        sumatifLingkup: prevRec?.sumatifLingkup ?? score,
        sumatifAkhir: row.sumatifAkhir,
        nilaiAkhir: score,
        deskripsiCapaian: row.deskripsiCapaian,
        updatedAt: prevRec?.updatedAt ?? '',
      });
    });
    return Array.from(map.values());
  }, [nilaiList, currentSiswa, drafts, activeSemester]);

  const handleQuickGenerateNilai = async () => {
    if (siswaList.length === 0 || mapelList.length === 0 || quickGeneratingNilai) return;
    const useSem1Convert = activeSemester === 2 && hasSem1Nilai;
    setQuickGeneratingNilai(true);
    try {
      const items = buildQuickGenerateNilaiBatch({
        mode: useSem1Convert ? 'convert_sem1' : 'random_range',
        activeSemester,
        siswaList,
        mapelList,
        existingNilaiList: effectiveNilaiWithDrafts,
        allNilaiList,
        capaianTemplates,
        minScore: useSem1Convert ? 0 : 75,
        maxScore: useSem1Convert ? 100 : 94,
        deltaMin: 2,
        deltaMax: 2,
        onlyEmpty: true,
      });
      if (items.length === 0) {
        showToast(
          'Semua nilai intrakurikuler sudah terisi & dipertahankan agar revisi tidak berubah. Klik "Atur Batas / Sem 1" bila ingin menimpa ulang.'
        );
        return;
      }
      if (currentSiswa) {
        items
          .filter((it) => it.siswaId === currentSiswa.id)
          .forEach((it) => dirtyMapelIdsRef.current.delete(it.mapelId));
      }
      const res = await onImportNilaiBatch(items);
      showToast(
        useSem1Convert
          ? `${res.saved} nilai kosong Semester 2 berhasil dikonversi dari Semester 1 (+2 poin); nilai yang sudah ada tetap aman.`
          : `${res.saved} nilai kosong (75–94) berhasil di-generate & tersimpan (nilai yang sudah ada tetap aman).`
      );
    } finally {
      setQuickGeneratingNilai(false);
    }
  };

  const rataKeseluruhan = useMemo(() => {
    if (mapelList.length === 0) return '0.0';
    let sum = 0;
    mapelList.forEach((m) => {
      const row = drafts[m.id];
      if (row) {
        sum += hitungNilaiAkhir(row.sumatifAkhir);
      }
    });
    return (sum / mapelList.length).toFixed(1);
  }, [mapelList, drafts]);

  if (!currentSiswa) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white/95 p-10 text-center">
        <p className="text-sm font-medium text-slate-700">Belum ada data siswa terdaftar.</p>
        <p className="mt-1 text-xs text-slate-500">
          Tambahkan siswa di menu Profil Siswa terlebih dahulu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Student Selector */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Penilaian Standar Baru (A · B · C)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {getSemesterLabel(activeSemester)} · {getFaseDetail(activeFase)} · Intrakurikuler (Sumatif Akhir), Kokurikuler (Deep Learning), dan Ekstrakurikuler.
          </p>
        </div>

        {/* Navigasi Cepat Antar Siswa, Generate Nilai & Impor/Ekspor Excel */}
        <div className="flex flex-col gap-2.5 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-stretch overflow-hidden rounded-lg border border-teal-700 bg-teal-50">
              <button
                type="button"
                disabled={quickGeneratingNilai || siswaList.length === 0 || mapelList.length === 0}
                onClick={handleQuickGenerateNilai}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
                title={
                  activeSemester === 2 && hasSem1Nilai
                    ? '1-Klik konversi Semester 1 (+2 poin) hanya untuk nilai yang masih kosong (nilai revisi/sudah ada tetap aman)'
                    : '1-Klik generate nilai acak (75–94) hanya untuk sel yang masih kosong (nilai yang sudah ada tetap aman)'
                }
              >
                {quickGeneratingNilai ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Shuffle className="h-3.5 w-3.5" />
                )}
                <span>
                  {quickGeneratingNilai
                    ? 'Memproses...'
                    : activeSemester === 2 && hasSem1Nilai
                    ? '1-Klik Konversi Sem 1 (+2)'
                    : '1-Klik Generate Nilai'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setGenerateNilaiModalOpen(true)}
                className="inline-flex items-center gap-1 border-l border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
                title="Atur Batas Min–Max atau Konversi Nilai Semester 1 + Tambah Poin"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Atur Batas / Sem 1</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportNilaiExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>Ekspor Nilai Excel</span>
            </button>
            <button
              type="button"
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-brand" />
              <span>Impor Nilai Excel</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={currentSiswaIndex <= 0}
              onClick={() => onSelectSiswa(siswaList[currentSiswaIndex - 1].id)}
              aria-label="Siswa sebelumnya"
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <select
              value={currentSiswa.id}
              onChange={(e) => onSelectSiswa(Number(e.target.value))}
              className="min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {siswaList.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx + 1}. {s.namaLengkap} ({s.nis})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={currentSiswaIndex >= siswaList.length - 1}
              onClick={() => onSelectSiswa(siswaList[currentSiswaIndex + 1].id)}
              aria-label="Siswa berikutnya"
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mode Switcher A. Intrakurikuler | B. Kokurikuler | C. Ekstrakurikuler */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('intrakurikuler')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'intrakurikuler'
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            A. Intrakurikuler
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kokurikuler')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'kokurikuler'
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            B. Kokurikuler
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ekstrakurikuler')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'ekstrakurikuler'
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            C. Ekstrakurikuler ({currentEkskulList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('absensi')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'absensi'
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            D. Ketidakhadiran ({siswaList.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('catatan')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'catatan'
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            E. Catatan Wali Kelas ({siswaList.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand">
              <Check className="h-3.5 w-3.5" />
              {savedToast}
            </span>
          )}
          {subTab === 'intrakurikuler' && (
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={autoFillCapaian}
                  onChange={(e) => setAutoFillCapaian(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Isi capaian otomatis saat isi nilai</span>
              </label>
              <span className="text-xs text-slate-500">
                Rata-rata:{' '}
                <strong className="font-mono text-sm text-slate-900 tabular-nums">
                  {rataKeseluruhan}
                </strong>
              </span>
              <button
                type="button"
                onClick={handleGenerateSemuaDeskripsiAi}
                disabled={aiGeneratingMapelId !== null || !isOnline || mapelList.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
              >
                {aiGeneratingMapelId === -1 ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {aiGeneratingMapelId === -1 ? 'Menyusun AI...' : 'Deskripsi AI Semua Mapel'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={savingMapelId !== null}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingMapelId === -1 ? 'Menyimpan...' : 'Simpan Semua Nilai'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {aiError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {aiError}
        </div>
      )}

      {/* TAB A: INTRAKURIKULER (INPUT CEPAT SUMATIF AKHIR = NILAI AKHIR) */}
      {subTab === 'intrakurikuler' && (
        <div className="space-y-4">
          {mapelList.map((mapel) => {
            const row = drafts[mapel.id] ?? {
              sumatifAkhir: 80,
              deskripsiCapaian: '',
            };
            const nilaiAkhir = hitungNilaiAkhir(row.sumatifAkhir);
            const predikat = getPredikatKetercapaian(nilaiAkhir, mapel.kktp);
            const cpAktif = getCpByFase(mapel, activeFase, activeSemester, currentSiswa.agama);
            const toneClass =
              predikat.tone === 'emerald'
                ? 'text-emerald-700'
                : predikat.tone === 'teal'
                ? 'text-teal-700'
                : predikat.tone === 'amber'
                ? 'text-amber-700'
                : 'text-rose-700';

            const hasSavedRecord = nilaiList.some(
              (n) => n.siswaId === currentSiswa.id && n.mapelId === mapel.id
            );

            return (
              <div
                key={mapel.id}
                className="rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs"
              >
                <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-brand">{mapel.kode}</span>
                      <span>·</span>
                      <span>{mapel.kelompok}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">KKTP {mapel.kktp}</span>
                      {isMapelAgama(mapel) && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-teal-700">
                            Agama Siswa: {normalizeAgamaKey(currentSiswa.agama)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{mapel.nama}</h3>
                    {cpAktif && (
                      <p className="mt-1.5 rounded-md border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-xs leading-relaxed text-slate-600">
                        <strong className="text-slate-800">
                          CP {activeFase} · Sem {activeSemester}
                          {isMapelAgama(mapel)
                            ? ` (${normalizeAgamaKey(currentSiswa.agama)})`
                            : ''}
                          :
                        </strong>{' '}
                        {cpAktif}
                      </p>
                    )}
                  </div>

                  {/* Input Cepat Sumatif Akhir (= Nilai Akhir) */}
                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <div>
                        <label
                          htmlFor={`nilai-sas-${mapel.id}`}
                          className="block text-[11px] font-semibold text-slate-600"
                        >
                          Sumatif Akhir (Nilai Akhir)
                        </label>
                        <div className="mt-1 flex items-center gap-2.5">
                          <input
                            id={`nilai-sas-${mapel.id}`}
                            type="number"
                            min={0}
                            max={100}
                            value={row.sumatifAkhir}
                            onChange={(e) => handleScoreChange(mapel, e.target.value)}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-center font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                          />
                          <div className={`text-xs font-semibold whitespace-nowrap ${toneClass}`}>
                            {predikat.label}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSaveOne(mapel)}
                        disabled={savingMapelId === mapel.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Simpan</span>
                      </button>
                      {hasSavedRecord && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteNilai(currentSiswa.id, mapel.id);
                              dirtyMapelIdsRef.current.delete(mapel.id);
                              showToast(`Nilai ${mapel.kode} dihapus.`);
                            } catch (err) {
                              setAiError(
                                err instanceof Error ? err.message : `Gagal menghapus nilai ${mapel.kode}.`
                              );
                            }
                          }}
                          aria-label={`Hapus nilai ${mapel.nama}`}
                          className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-rose-500 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Deskripsi Capaian Kompetensi */}
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Deskripsi Capaian Kompetensi ({activeFase})
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {capaianTemplates.some(
                        (t) => t.mapelId === mapel.id && t.semester === activeSemester
                      ) && (
                        <button
                          type="button"
                          onClick={() => handleApplyTemplateKelas5(mapel)}
                          disabled={savingMapelId === mapel.id}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-teal-700 disabled:opacity-50 whitespace-nowrap"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-brand" />
                          <span>Ambil Template Kelas 5</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleGenerateDeskripsiAi(mapel)}
                        disabled={aiGeneratingMapelId === mapel.id}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:opacity-80 disabled:opacity-50 whitespace-nowrap"
                      >
                        {aiGeneratingMapelId === mapel.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {aiGeneratingMapelId === mapel.id
                            ? 'Menyusun Deskripsi...'
                            : 'Buat Deskripsi AI'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={row.deskripsiCapaian}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualDeskripsiMapelIds((prev) => ({
                        ...prev,
                        [mapel.id]: val.trim().length > 0,
                      }));
                      updateField(mapel.id, 'deskripsiCapaian', val);
                    }}
                    placeholder="Tulis capaian tertinggi dan area penguatan siswa sesuai CP fase aktif, atau isi nilai untuk mengisi otomatis..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB B: KOKURIKULER (PEMBELAJARAN MENDALAM & 8 DIMENSI PROFIL LULUSAN) */}
      {subTab === 'kokurikuler' && (
        <div className="space-y-6">
          {/* Program / Tema Kokurikuler Lintas Disiplin */}
          <div className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs space-y-4">
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Program Kokurikuler & 3 Prinsip Pembelajaran Mendalam
                </h2>
                <p className="text-xs text-slate-500">
                  Skala: 1 (MB) Mulai Berkembang · 2 (SB) Sedang Berkembang · 3 (BSH) Berkembang Sesuai Harapan · 4 (SAB) Sangat Berkembang
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveDl}
                disabled={savingDl}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingDl ? 'Menyimpan...' : 'Simpan Kokurikuler'}</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tema / Program Kokurikuler ({getSemesterLabel(activeSemester)})
              </label>
              <input
                type="text"
                value={dlDraft.programKokurikuler}
                onChange={(e) => updateDlField('programKokurikuler', e.target.value)}
                placeholder="Contoh: Projek Lintas Disiplin & Gerakan 7 Kebiasaan Anak Indonesia Hebat"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {kokurikulerPrograms.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">Pilih cepat dari standar:</span>
                  {kokurikulerPrograms.map((prog) => (
                    <button
                      key={prog.id}
                      type="button"
                      onClick={() => updateDlField('programKokurikuler', prog.nama)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
                    >
                      {prog.kode}: {prog.nama}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {PRINSIP_DL_FIELDS.map(({ key, label, hint }) => {
                const currentVal = Number(dlDraft[key]);
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{label}</div>
                      <div className="text-xs text-slate-500">{hint}</div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
                      {[1, 2, 3, 4].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateDlField(key, val)}
                          className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                            currentVal === val
                              ? 'btn-brand'
                              : 'text-slate-600 hover:bg-white hover:text-slate-900'
                          }`}
                        >
                          {SKALA_DEEP_LEARNING[val].kode}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 8 Dimensi Profil Lulusan */}
          <div className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                8 Dimensi Profil Lulusan ({getFaseDetail(activeFase)})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Data ini diintegrasikan ke bagian B. Kokurikuler pada dokumen raport dan analisis AI siswa.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {DIMENSI_LULUSAN_FIELDS.map(({ key, label }) => {
                const currentVal = Number(dlDraft[key]);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">{label}</div>
                      <div className="text-xs text-slate-500">
                        {SKALA_DEEP_LEARNING[currentVal]?.label}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {[1, 2, 3, 4].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateDlField(key, val)}
                          className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                            currentVal === val
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:bg-white hover:text-slate-900'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5">
              <label className="block text-xs font-semibold text-slate-700">
                Deskripsi / Catatan Capaian Kokurikuler Siswa
              </label>
              <textarea
                rows={3}
                value={dlDraft.catatanObservasi}
                onChange={(e) => updateDlField('catatanObservasi', e.target.value)}
                placeholder="Catat refleksi harian, kontribusi proyek lintas disiplin, dan pembiasaan 7 Kebiasaan Anak Indonesia Hebat..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleSaveDl}
                disabled={savingDl}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingDl ? 'Menyimpan...' : 'Simpan Penilaian Kokurikuler'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB C: EKSTRAKURIKULER (TERSTRUKTUR PER SISWA & SEMESTER) */}
      {subTab === 'ekstrakurikuler' && (
        <div className="space-y-6">
          {/* Daftar Ekstrakurikuler Siswa Saat Ini */}
          <div className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                C. Penilaian Ekstrakurikuler — {currentSiswa.namaLengkap}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Kelola kegiatan pengembangan minat dan bakat untuk {getSemesterLabel(activeSemester)} yang akan dicetak pada bagian C. Ekstrakurikuler raport.
              </p>
            </div>

            {currentEkskulList.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Belum ada kegiatan ekstrakurikuler tercatat untuk siswa ini pada semester aktif.
              </p>
            ) : (
              <div className="space-y-3">
                {currentEkskulList.map((item) => (
                  <EkskulRowEditor
                    key={item.id}
                    item={item}
                    onSave={async (updated) => {
                      await onUpdateEkskul(updated);
                      showToast(`Ekstrakurikuler ${updated.namaKegiatan} diperbarui.`);
                    }}
                    onDelete={async () => {
                      await onDeleteEkskul(item.id, item.siswaId, item.semester);
                      showToast(`Ekstrakurikuler ${item.namaKegiatan} dihapus.`);
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Tambah Kegiatan Ekstrakurikuler Baru */}
          <form
            onSubmit={handleAddEkskul}
            className="rounded-xl border border-slate-200 bg-white/95 p-6 backdrop-blur-xs space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Tambah Kegiatan Ekstrakurikuler Siswa
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Kegiatan Ekstrakurikuler *
                </label>
                <input
                  type="text"
                  required
                  list="master-ekskul-list"
                  value={newEkskulNama}
                  onChange={(e) => setNewEkskulNama(e.target.value)}
                  placeholder="Pilih dari standar atau ketik nama kegiatan..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
                <datalist id="master-ekskul-list">
                  {ekstrakurikulerPrograms.map((p) => (
                    <option key={p.id} value={p.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Predikat</label>
                <select
                  value={newEkskulPredikat}
                  onChange={(e) =>
                    setNewEkskulPredikat(
                      e.target.value as EkstrakurikulerSiswaRecord['predikat']
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {PREDIKAT_EKSKUL.map((pred) => (
                    <option key={pred} value={pred}>
                      {pred}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Keterangan / Capaian Pembinaan (Opsional — otomatis diisi sesuai CP {activeFase} bila dikosongkan)
              </label>
              <textarea
                rows={2}
                value={newEkskulKet}
                onChange={(e) => setNewEkskulKet(e.target.value)}
                placeholder="Deskripsikan keaktifan, keterampilan, dan sikap siswa selama mengikuti ekstrakurikuler..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingEkskul}
                className="btn-brand inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{savingEkskul ? 'Menambahkan...' : 'Tambah ke Raport Siswa'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {subTab === 'absensi' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Ketidakhadiran Seluruh Siswa (Sakit, Izin, Alpha)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Isi langsung seluruh siswa secara otomatis menggunakan sistem acak (random) atau sesuaikan manual lalu simpan sekaligus.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={siswaList.length === 0 || savingAbsensi}
                onClick={async () => {
                  setSavingAbsensi(true);
                  try {
                    const items = buildQuickRandomAbsensiBatch(siswaList);
                    const updated = await onUpdateAbsensiBatch(items);
                    showToast(
                      `Berhasil! Absensi random untuk ${updated} siswa langsung terisi & tersimpan.`
                    );
                  } finally {
                    setSavingAbsensi(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{savingAbsensi ? 'Mengisi...' : '1-Klik Isi Random Semua'}</span>
              </button>
              <button
                type="button"
                disabled={siswaList.length === 0 || savingAbsensi}
                onClick={() => setAbsensiRandomModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-teal-700" />
                <span>Atur Rentang</span>
              </button>
              <button
                type="button"
                disabled={savingAbsensi || siswaList.length === 0}
                onClick={async () => {
                  setSavingAbsensi(true);
                  try {
                    const items: AbsensiBatchItem[] = siswaList.map((s) => {
                      const d = absensiDrafts[s.id] ?? {
                        sakit: s.sakit,
                        izin: s.izin,
                        alpha: s.alpha,
                      };
                      return {
                        siswaId: s.id,
                        sakit: Math.max(0, Math.min(30, Math.round(Number(d.sakit) || 0))),
                        izin: Math.max(0, Math.min(30, Math.round(Number(d.izin) || 0))),
                        alpha: Math.max(0, Math.min(30, Math.round(Number(d.alpha) || 0))),
                      };
                    });
                    const updated = await onUpdateAbsensiBatch(items);
                    showToast(`Absensi ${updated} siswa tersimpan ke SQLite.`);
                  } finally {
                    setSavingAbsensi(false);
                  }
                }}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingAbsensi ? 'Menyimpan...' : 'Simpan Semua Absensi'}</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 font-semibold text-slate-600">
                    <th className="w-12 px-4 py-3 text-center">No</th>
                    <th className="px-4 py-3">NIS / Nama Peserta Didik</th>
                    <th className="w-28 px-3 py-3 text-center">Sakit (hari)</th>
                    <th className="w-28 px-3 py-3 text-center">Izin (hari)</th>
                    <th className="w-28 px-3 py-3 text-center">Alpha (hari)</th>
                    <th className="w-24 px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {siswaList.map((s, idx) => {
                    const row = absensiDrafts[s.id] ?? {
                      sakit: s.sakit,
                      izin: s.izin,
                      alpha: s.alpha,
                    };
                    const total = row.sakit + row.izin + row.alpha;
                    const isActive = s.id === currentSiswa?.id;
                    return (
                      <tr
                        key={s.id}
                        className={isActive ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-4 py-2.5 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{s.namaLengkap}</div>
                          <div className="font-mono text-[11px] text-slate-500">{s.nis}</div>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.sakit}
                            onChange={(e) =>
                              setAbsensiDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  sakit: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                                },
                              }))
                            }
                            aria-label={`Sakit ${s.namaLengkap}`}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.izin}
                            onChange={(e) =>
                              setAbsensiDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  izin: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                                },
                              }))
                            }
                            aria-label={`Izin ${s.namaLengkap}`}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={row.alpha}
                            onChange={(e) =>
                              setAbsensiDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...row,
                                  alpha: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                                },
                              }))
                            }
                            aria-label={`Alpha ${s.namaLengkap}`}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-800 tabular-nums">
                          {total} hari
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'catatan' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Catatan Wali Kelas Otomatis (Menyebut Nama Siswa)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Susun otomatis seluruh catatan raport berbasis capaian nilai, Profil Lulusan, ekstrakurikuler, dan absensi masing-masing siswa dalam satu klik.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={siswaList.length === 0 || savingCatatan}
                onClick={async () => {
                  setSavingCatatan(true);
                  try {
                    const items = generateBulkCatatanWaliKelas({
                      siswaList,
                      activeSemester,
                      mapelList,
                      nilaiList,
                      allNilaiList,
                      deepLearningList,
                      ekskulSiswaList,
                    });
                    const count = await onUpdateCatatanBatch(items);
                    showToast(
                      `Berhasil! Catatan wali kelas otomatis untuk ${count} siswa langsung dibuat & tersimpan.`
                    );
                  } finally {
                    setSavingCatatan(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-600 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{savingCatatan ? 'Menyusun...' : '1-Klik Buat Semua Catatan'}</span>
              </button>
              <button
                type="button"
                disabled={siswaList.length === 0 || savingCatatan}
                onClick={() => setCatatanModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-700" />
                <span>Atur Gaya / Gemini AI</span>
              </button>
              <button
                type="button"
                disabled={savingCatatan || siswaList.length === 0}
                onClick={async () => {
                  setSavingCatatan(true);
                  try {
                    const items: CatatanBatchItem[] = siswaList.map((s) => ({
                      siswaId: s.id,
                      catatanWaliKelas: (catatanDrafts[s.id] ?? s.catatanWaliKelas ?? '').trim(),
                    }));
                    const updated = await onUpdateCatatanBatch(items);
                    showToast(`Catatan wali kelas ${updated} siswa tersimpan ke SQLite.`);
                  } finally {
                    setSavingCatatan(false);
                  }
                }}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingCatatan ? 'Menyimpan...' : 'Simpan Semua Catatan'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {siswaList.map((s, idx) => {
              const scores = nilaiList.filter((n) => n.siswaId === s.id);
              const avg =
                scores.length > 0
                  ? (scores.reduce((acc, r) => acc + r.nilaiAkhir, 0) / scores.length).toFixed(1)
                  : '-';
              const val = catatanDrafts[s.id] ?? '';
              const isActive = s.id === currentSiswa?.id;
              return (
                <div
                  key={s.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    isActive
                      ? 'border-teal-300 bg-teal-50/30'
                      : 'border-slate-200 bg-white'
                  }`}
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

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        Rata-rata: {avg} · S:{s.sakit} I:{s.izin} A:{s.alpha}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const rankMap = computeRaportRankMap(siswaList, mapelList, nilaiList);
                          const note = generateSmartCatatanWaliKelas({
                            siswa: s,
                            activeSemester,
                            mapelList,
                            nilaiList,
                            allNilaiList,
                            deepLearning: deepLearningList.find((d) => d.siswaId === s.id),
                            ekskulSiswa: ekskulSiswaList.filter((e) => e.siswaId === s.id),
                            rankInfo: rankMap.get(s.id),
                            studentIndex: idx,
                          });
                          setCatatanDrafts((prev) => ({ ...prev, [s.id]: note }));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Buat Otomatis</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={val}
                    onChange={(e) =>
                      setCatatanDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                    }
                    placeholder={`Klik "Buat Otomatis" atau ketik catatan untuk ${s.namaLengkap}...`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <BulkAbsensiRandomModal
        open={absensiRandomModalOpen}
        siswaList={siswaList}
        onClose={() => setAbsensiRandomModalOpen(false)}
        onSaveBatch={onUpdateAbsensiBatch}
        onSaved={(count) =>
          showToast(`Absensi acak (Sakit, Izin, Alpha) untuk ${count} siswa tersimpan.`)
        }
      />

      <BulkCatatanWaliKelasModal
        open={catatanModalOpen}
        activeSemester={activeSemester}
        siswaList={siswaList}
        mapelList={mapelList}
        nilaiList={nilaiList}
        allNilaiList={allNilaiList}
        deepLearningList={deepLearningList}
        ekskulSiswaList={ekskulSiswaList}
        onClose={() => setCatatanModalOpen(false)}
        onSaveBatch={onUpdateCatatanBatch}
        onSaved={(count) =>
          showToast(`Catatan wali kelas otomatis untuk ${count} siswa tersimpan.`)
        }
      />

      <BulkGenerateNilaiModal
        open={generateNilaiModalOpen}
        activeSemester={activeSemester}
        siswaList={siswaList}
        currentSiswa={currentSiswa}
        mapelList={mapelList}
        nilaiList={effectiveNilaiWithDrafts}
        allNilaiList={allNilaiList}
        capaianTemplates={capaianTemplates}
        onClose={() => setGenerateNilaiModalOpen(false)}
        onSaveBatch={async (items) => {
          if (currentSiswa) {
            items
              .filter((it) => it.siswaId === currentSiswa.id)
              .forEach((it) => dirtyMapelIdsRef.current.delete(it.mapelId));
          }
          return onImportNilaiBatch(items);
        }}
        onSaved={(count, modeLabel) =>
          showToast(
            `${count} nilai (${getSemesterLabel(activeSemester)}) hasil ${modeLabel} berhasil disimpan ke SQLite.`
          )
        }
      />

      {/* MODAL IMPOR NILAI EXCEL */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-brand" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Impor Nilai Siswa dari Excel ({getSemesterLabel(activeSemester)})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Unggah file hasil Ekspor Nilai Excel atau template leger nilai Kelas 5 (.xlsx / .xls / .csv).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Tutup modal impor nilai"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Langkah 1 & 2 */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    1. Unduh Template Nilai Kelas 5
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Template sudah berisi daftar NIS, NISN, nama, dan agama seluruh siswa beserta kolom kode mata pelajaran.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTemplateNilaiExcel({
                        namaSekolah: sekolahNama,
                        tahunAjaran,
                        semester: activeSemester,
                        siswaList,
                        mapelList,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Unduh Template Nilai Sem {activeSemester}</span>
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    2. Pilih File Excel Nilai Siswa
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Kolom siswa dicocokkan otomatis melalui NISN, NIS, atau Nama Lengkap. Sel kosong tidak akan menimpa nilai lama.
                  </p>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={parsingExcel}
                      onClick={() => excelInputRef.current?.click()}
                      className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{parsingExcel ? 'Membaca File...' : 'Pilih File Excel'}</span>
                    </button>
                    {importFileName && (
                      <span className="truncate max-w-[200px] text-xs font-medium text-slate-600">
                        {importFileName}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {importError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {importError}
                </div>
              )}

              {/* Pratinjau Hasil Parsing */}
              {parsedExcel && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <div className="text-[11px] font-medium text-slate-500">Siswa Cocok</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-emerald-700 tabular-nums">
                        {parsedExcel.matchedCount}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <div className="text-[11px] font-medium text-slate-500">Total Skor Terbaca</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                        {parsedExcel.totalScoreCells}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <div className="text-[11px] font-medium text-slate-500">Mapel Terdeteksi</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-teal-700 tabular-nums">
                        {parsedExcel.matchedMapels.length}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                      <div className="text-[11px] font-medium text-slate-500">Tidak Cocok</div>
                      <div className="mt-0.5 font-mono text-base font-bold text-amber-700 tabular-nums">
                        {parsedExcel.unmatchedCount}
                      </div>
                    </div>
                  </div>

                  {parsedExcel.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800"
                    >
                      {w}
                    </div>
                  ))}

                  <div className="rounded-lg border border-teal-200 bg-teal-50/50 px-4 py-3">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-800">
                      <input
                        type="checkbox"
                        checked={importAutoCapaian}
                        onChange={(e) => setImportAutoCapaian(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>
                        <strong className="font-semibold text-slate-900">
                          Isi deskripsi capaian kompetensi secara otomatis (Direkomendasikan)
                        </strong>
                        <span className="block text-[11px] text-slate-600 mt-0.5">
                          Menyusun deskripsi capaian Kelas 5 Semester {activeSemester} otomatis sesuai skor, KKTP, dan agama masing-masing siswa jika sheet Deskripsi Capaian kosong/tidak disertakan.
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Baris</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Nama Siswa</th>
                          <th className="px-3 py-2">NIS / NISN</th>
                          {parsedExcel.matchedMapels.map((mm) => (
                            <th key={mm.mapel.id} className="px-2.5 py-2 text-center font-mono">
                              {mm.mapel.kode}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {parsedExcel.rows.slice(0, 35).map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={row.matchedSiswa ? '' : 'bg-amber-50/50 text-slate-500'}
                          >
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                              {row.rowNumber}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {row.matchedSiswa ? (
                                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  Cocok
                                </span>
                              ) : (
                                <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                  Lewati
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {row.matchedSiswa?.namaLengkap || row.rawNama || '-'}
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                              {row.matchedSiswa
                                ? `${row.matchedSiswa.nis} / ${row.matchedSiswa.nisn}`
                                : `${row.rawNis || '-'} / ${row.rawNisn || '-'}`}
                            </td>
                            {parsedExcel.matchedMapels.map((mm) => {
                              const cell = row.cells.find((c) => c.mapelId === mm.mapel.id);
                              return (
                                <td
                                  key={mm.mapel.id}
                                  className="px-2.5 py-2 text-center font-mono font-semibold tabular-nums text-slate-800"
                                >
                                  {cell ? cell.score : '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parsedExcel.rows.length > 35 && (
                      <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                        Menampilkan 35 baris pertama dari total {parsedExcel.rows.length} baris.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!parsedExcel || parsedExcel.totalScoreCells === 0 || importingExcel}
                onClick={handleConfirmImportNilai}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {importingExcel
                    ? 'Menyimpan ke SQLite...'
                    : `Simpan ${parsedExcel?.totalScoreCells ?? 0} Nilai ke SQLite`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface EkskulRowEditorProps {
  item: EkstrakurikulerSiswaRecord;
  onSave: (updated: Omit<EkstrakurikulerSiswaRecord, 'updatedAt'>) => Promise<void>;
  onDelete: () => Promise<void>;
}

const EkskulRowEditor: React.FC<EkskulRowEditorProps> = ({ item, onSave, onDelete }) => {
  const [namaKegiatan, setNamaKegiatan] = useState(item.namaKegiatan);
  const [predikat, setPredikat] = useState(item.predikat);
  const [keterangan, setKeterangan] = useState(item.keterangan);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNamaKegiatan(item.namaKegiatan);
    setPredikat(item.predikat);
    setKeterangan(item.keterangan);
  }, [item]);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-6">
          <label className="block text-[11px] font-semibold text-slate-600">Kegiatan</label>
          <input
            type="text"
            value={namaKegiatan}
            onChange={(e) => setNamaKegiatan(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-semibold text-slate-600">Predikat</label>
          <select
            value={predikat}
            onChange={(e) =>
              setPredikat(e.target.value as EkstrakurikulerSiswaRecord['predikat'])
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {PREDIKAT_EKSKUL.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3 flex items-end justify-end gap-1.5">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({
                  id: item.id,
                  siswaId: item.siswaId,
                  semester: item.semester,
                  namaKegiatan: namaKegiatan.trim() || item.namaKegiatan,
                  predikat,
                  keterangan: keterangan.trim(),
                });
              } finally {
                setSaving(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? '...' : 'Simpan'}</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Hapus ${item.namaKegiatan}`}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-rose-500 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-600">
          Keterangan / Capaian
        </label>
        <textarea
          rows={2}
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
        />
      </div>
    </div>
  );
};

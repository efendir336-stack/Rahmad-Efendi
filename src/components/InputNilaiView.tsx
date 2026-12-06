import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SemesterNumber,
  Siswa,
  getCpByFase,
  getFaseDetail,
  getPredikatKetercapaian,
  getSemesterLabel,
  hitungNilaiAkhir,
  normalizeFase,
} from '../types/raport';
import { useOnlineStatus } from '../hooks/usePWA';
import { DlIndicatorKey, computeComprehensiveRankings } from '../utils/rankingService';

interface InputNilaiViewProps {
  activeSemester: SemesterNumber;
  sekolahFase: string;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  programList: ProgramKurikulum[];
  nilaiList: NilaiRecord[];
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
  onDeleteNilai: (siswaId: number, mapelId: number) => Promise<void>;
  onSaveDeepLearning: (input: Omit<DeepLearningObservasi, 'id' | 'updatedAt'>) => Promise<void>;
  onCreateEkskul: (input: Omit<EkstrakurikulerSiswaRecord, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateEkskul: (input: Omit<EkstrakurikulerSiswaRecord, 'updatedAt'>) => Promise<void>;
  onDeleteEkskul: (id: number, siswaId: number, semester: SemesterNumber) => Promise<void>;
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
  sekolahFase,
  siswaList,
  mapelList,
  programList,
  nilaiList,
  deepLearningList,
  ekskulSiswaList,
  selectedSiswaId,
  onSelectSiswa,
  onSaveNilai,
  onDeleteNilai,
  onSaveDeepLearning,
  onCreateEkskul,
  onUpdateEkskul,
  onDeleteEkskul,
}) => {
  const isOnline = useOnlineStatus();
  const activeFase = normalizeFase(sekolahFase);

  const [subTab, setSubTab] = useState<'intrakurikuler' | 'kokurikuler' | 'ekstrakurikuler'>(
    'intrakurikuler'
  );
  const [drafts, setDrafts] = useState<Record<number, DraftRow>>({});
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

  useEffect(() => {
    if (!currentSiswa) return;
    const nextDrafts: Record<number, DraftRow> = {};
    mapelList.forEach((m) => {
      const rec = nilaiList.find((n) => n.siswaId === currentSiswa.id && n.mapelId === m.id);
      nextDrafts[m.id] = {
        sumatifAkhir: rec?.sumatifAkhir ?? rec?.nilaiAkhir ?? 80,
        deskripsiCapaian: rec?.deskripsiCapaian ?? '',
      };
    });
    setDrafts(nextDrafts);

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
  }, [currentSiswa?.id, activeSemester, mapelList, nilaiList, deepLearningList, kokurikulerPrograms]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2600);
  };

  const clampScore = (val: string) => {
    const num = Number(val);
    if (Number.isNaN(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const updateField = (mapelId: number, field: keyof DraftRow, value: number | string) => {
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

  const handleSaveOne = async (mapel: MataPelajaran) => {
    if (!currentSiswa) return;
    const row = drafts[mapel.id];
    if (!row) return;
    setSavingMapelId(mapel.id);
    try {
      await onSaveNilai({
        siswaId: currentSiswa.id,
        mapelId: mapel.id,
        sumatifAkhir: row.sumatifAkhir,
        deskripsiCapaian: row.deskripsiCapaian,
      });
      showToast(`Nilai ${mapel.kode} tersimpan ke SQLite.`);
    } finally {
      setSavingMapelId(null);
    }
  };

  const handleSaveAll = async () => {
    if (!currentSiswa) return;
    setSavingMapelId(-1);
    try {
      for (const mapel of mapelList) {
        const row = drafts[mapel.id];
        if (row) {
          await onSaveNilai({
            siswaId: currentSiswa.id,
            mapelId: mapel.id,
            sumatifAkhir: row.sumatifAkhir,
            deskripsiCapaian: row.deskripsiCapaian,
          });
        }
      }
      showToast(`Seluruh nilai ${currentSiswa.namaLengkap} berhasil disimpan.`);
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
    const cpAktif = getCpByFase(mapel, activeFase);
    setAiGeneratingMapelId(mapel.id);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/generate-deskripsi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaSiswa: currentSiswa.namaLengkap,
          namaMapel: mapel.nama,
          nilaiAkhir,
          kktp: mapel.kktp,
          fase: getFaseDetail(activeFase),
          cpFase: cpAktif,
          semester: getSemesterLabel(activeSemester),
          tujuanPembelajaran: mapel.tujuanPembelajaran,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat deskripsi AI.');
      }
      if (data.deskripsi) {
        updateField(mapel.id, 'deskripsiCapaian', data.deskripsi);
        await onSaveNilai({
          siswaId: currentSiswa.id,
          mapelId: mapel.id,
          sumatifAkhir: row.sumatifAkhir,
          deskripsiCapaian: data.deskripsi,
        });
        showToast(`Deskripsi AI untuk ${mapel.kode} berhasil dibuat & disimpan.`);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan pada layanan AI.');
    } finally {
      setAiGeneratingMapelId(null);
    }
  };

  const handleSaveDl = async () => {
    setSavingDl(true);
    try {
      await onSaveDeepLearning(dlDraft);
      showToast(`Penilaian Kokurikuler ${currentSiswa?.namaLengkap} tersimpan.`);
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
          ? `Aktif mengikuti ${refProg.nama} dengan predikat ${newEkskulPredikat.toLowerCase()}; ${getCpByFase(refProg, activeFase)}`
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

  // Peringkat langsung (real-time) menggabungkan draft nilai & observasi siswa aktif
  const liveRankings = useMemo(() => {
    if (!currentSiswa) return null;
    const mergedNilai = nilaiList.filter((n) => n.siswaId !== currentSiswa.id);
    mapelList.forEach((m) => {
      const d = drafts[m.id];
      const existing = nilaiList.find((n) => n.siswaId === currentSiswa.id && n.mapelId === m.id);
      if (d) {
        mergedNilai.push({
          id: existing?.id ?? -m.id,
          siswaId: currentSiswa.id,
          mapelId: m.id,
          semester: activeSemester,
          formatif1: existing?.formatif1 ?? d.sumatifAkhir,
          formatif2: existing?.formatif2 ?? d.sumatifAkhir,
          formatif3: existing?.formatif3 ?? d.sumatifAkhir,
          sumatifLingkup: d.sumatifAkhir,
          sumatifAkhir: d.sumatifAkhir,
          nilaiAkhir: hitungNilaiAkhir(d.sumatifAkhir),
          deskripsiCapaian: d.deskripsiCapaian,
          updatedAt: existing?.updatedAt ?? '',
        });
      } else if (existing) {
        mergedNilai.push(existing);
      }
    });

    const mergedDl = [
      ...deepLearningList.filter((d) => d.siswaId !== currentSiswa.id),
      {
        id: -1,
        ...dlDraft,
        siswaId: currentSiswa.id,
        semester: activeSemester,
        updatedAt: '',
      },
    ];

    return computeComprehensiveRankings({
      siswaList,
      mapelList,
      nilaiList: mergedNilai,
      deepLearningList: mergedDl,
      ekskulSiswaList,
      programList,
    });
  }, [
    currentSiswa,
    siswaList,
    mapelList,
    nilaiList,
    drafts,
    deepLearningList,
    dlDraft,
    ekskulSiswaList,
    programList,
    activeSemester,
  ]);

  const currentRankSummary = currentSiswa && liveRankings ? liveRankings.bySiswaId.get(currentSiswa.id) : undefined;
  const dlIndicatorClassMap = useMemo(() => {
    const map = new Map<DlIndicatorKey, number>();
    liveRankings?.dlIndicatorRankings.forEach((item) => map.set(item.key, item.rank));
    return map;
  }, [liveRankings]);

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

        {/* Navigasi Cepat Antar Siswa */}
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
        </div>

        <div className="flex items-center gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand">
              <Check className="h-3.5 w-3.5" />
              {savedToast}
            </span>
          )}
          {subTab === 'intrakurikuler' && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">
                Rata-rata:{' '}
                <strong className="font-mono text-sm text-slate-900 tabular-nums">
                  {rataKeseluruhan}
                </strong>
              </span>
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

      {currentRankSummary && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <Trophy className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Peringkat Langsung {currentSiswa.namaLengkap}:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
            <span className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-bold text-amber-800">
              Gabungan #{currentRankSummary.rankKeseluruhan}/{currentRankSummary.totalSiswa} ({currentRankSummary.skorGabungan.toFixed(1)})
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-800">
              A. Intra #{currentRankSummary.rankIntrakurikuler}/{currentRankSummary.totalSiswa}
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-800">
              B. Koku #{currentRankSummary.rankKokurikuler}/{currentRankSummary.totalSiswa}
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-800">
              C. Ekskul #{currentRankSummary.rankEkstrakurikuler}/{currentRankSummary.totalSiswa}
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-700">
              Hadir #{currentRankSummary.rankKehadiran}/{currentRankSummary.totalSiswa}
            </span>
          </div>
        </div>
      )}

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
            const cpAktif = getCpByFase(mapel, activeFase);
            const mapelStudentRank = currentRankSummary?.rankPerMapel[mapel.id];
            const mapelClassRank = liveRankings?.mapelRankById.get(mapel.id);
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
                      {mapelStudentRank && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 tabular-nums">
                            Peringkat Siswa #{mapelStudentRank.rank}/{mapelStudentRank.totalPeserta}
                          </span>
                        </>
                      )}
                      {mapelClassRank && mapelClassRank.pesertaCount > 0 && (
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          (Mapel #{mapelClassRank.rank} kelas · Rata {mapelClassRank.rataRata})
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-base font-semibold text-slate-900">{mapel.nama}</h3>
                    {cpAktif && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 line-clamp-2">
                        <strong className="text-slate-700">CP {activeFase}:</strong> {cpAktif}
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
                            onChange={(e) =>
                              updateField(mapel.id, 'sumatifAkhir', clampScore(e.target.value))
                            }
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
                            await onDeleteNilai(currentSiswa.id, mapel.id);
                            showToast(`Nilai ${mapel.kode} dihapus.`);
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
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Deskripsi Capaian Kompetensi ({activeFase})
                    </label>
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
                  <textarea
                    rows={2}
                    value={row.deskripsiCapaian}
                    onChange={(e) => updateField(mapel.id, 'deskripsiCapaian', e.target.value)}
                    placeholder="Tulis capaian tertinggi dan area penguatan siswa sesuai CP fase aktif, atau gunakan tombol Buat Deskripsi AI..."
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
                onChange={(e) => setDlDraft({ ...dlDraft, programKokurikuler: e.target.value })}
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
                      onClick={() =>
                        setDlDraft({
                          ...dlDraft,
                          programKokurikuler: prog.nama,
                        })
                      }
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
                const indStudentRank = currentRankSummary?.rankPerDlIndicator[key];
                const indClassRank = dlIndicatorClassMap.get(key);
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{label}</span>
                        {indStudentRank && (
                          <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 tabular-nums">
                            Siswa #{indStudentRank.rank}/{indStudentRank.totalPeserta}
                          </span>
                        )}
                        {indClassRank && (
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                            (Item #{indClassRank} di kelas)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{hint}</div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
                      {[1, 2, 3, 4].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setDlDraft({ ...dlDraft, [key]: val })}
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
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  8 Dimensi Profil Lulusan ({getFaseDetail(activeFase)})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Data ini diintegrasikan ke bagian B. Kokurikuler pada dokumen raport dan analisis AI siswa.
                </p>
              </div>
              {currentRankSummary && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-xs font-bold text-amber-800 tabular-nums">
                  Peringkat Kokurikuler #{currentRankSummary.rankKokurikuler}/{currentRankSummary.totalSiswa} · Skor {currentRankSummary.kokurikulerSkor}/44
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {DIMENSI_LULUSAN_FIELDS.map(({ key, label }) => {
                const currentVal = Number(dlDraft[key]);
                const indStudentRank = currentRankSummary?.rankPerDlIndicator[key];
                const indClassRank = dlIndicatorClassMap.get(key);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium text-slate-900">{label}</span>
                        {indStudentRank && (
                          <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800 tabular-nums">
                            #{indStudentRank.rank}/{indStudentRank.totalPeserta}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {SKALA_DEEP_LEARNING[currentVal]?.label}
                        {indClassRank ? ` · Item #${indClassRank} kelas` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      {[1, 2, 3, 4].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setDlDraft({ ...dlDraft, [key]: val })}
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
                onChange={(e) => setDlDraft({ ...dlDraft, catatanObservasi: e.target.value })}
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
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  C. Penilaian Ekstrakurikuler — {currentSiswa.namaLengkap}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Kelola kegiatan pengembangan minat dan bakat untuk {getSemesterLabel(activeSemester)} yang akan dicetak pada bagian C. Ekstrakurikuler raport.
                </p>
              </div>
              {currentRankSummary && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-xs font-bold text-amber-800 tabular-nums shrink-0">
                  Peringkat Ekskul #{currentRankSummary.rankEkstrakurikuler}/{currentRankSummary.totalSiswa} · {currentRankSummary.ekskulCount} kegiatan
                </div>
              )}
            </div>

            {currentEkskulList.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Belum ada kegiatan ekstrakurikuler tercatat untuk siswa ini pada semester aktif.
              </p>
            ) : (
              <div className="space-y-3">
                {currentEkskulList.map((item) => {
                  const eksClassRank = liveRankings?.ekskulRankByName.get(
                    item.namaKegiatan.trim().toLowerCase()
                  );
                  return (
                    <div key={item.id} className="space-y-1">
                      {eksClassRank && (
                        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 tabular-nums px-1">
                          <span className="font-semibold text-amber-800">
                            Kegiatan #{eksClassRank.rank} di kelas
                          </span>
                          <span>·</span>
                          <span>{eksClassRank.jumlahPeserta} peserta</span>
                          <span>·</span>
                          <span>Rata skor {eksClassRank.rataSkor.toFixed(2)}/4</span>
                        </div>
                      )}
                      <EkskulRowEditor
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
                    </div>
                  );
                })}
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

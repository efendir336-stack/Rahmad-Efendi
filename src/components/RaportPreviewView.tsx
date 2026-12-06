import React, { useEffect, useMemo, useState } from 'react';
import { Check, FileSpreadsheet, FileText, Printer, Save, SlidersHorizontal, Trophy } from 'lucide-react';
import {
  AiAnalisisRecord,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  OrientasiKertas,
  PAPER_SPECS,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  Siswa,
  UkuranKertas,
  getPaperDimensionsMm,
  getPredikatKetercapaian,
} from '../types/raport';
import { computeComprehensiveRankings } from '../utils/rankingService';

export type PaperSettingsPatch = Pick<
  SekolahProfile,
  | 'ukuranKertas'
  | 'orientasiKertas'
  | 'marginAtas'
  | 'marginBawah'
  | 'marginKiri'
  | 'marginKanan'
  | 'tampilkanRanking'
>;

interface RaportPreviewViewProps {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  programList?: ProgramKurikulum[];
  nilaiList: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  aiAnalisisList: AiAnalisisRecord[];
  selectedSiswaId: number;
  onSelectSiswa: (id: number) => void;
  onUpdatePaperSettings: (patch: PaperSettingsPatch) => Promise<void>;
  onExportSinglePdf: (siswa: Siswa, paperOverride?: PaperSettingsPatch) => void;
  onExportBatchPdf: (paperOverride?: PaperSettingsPatch) => void;
  onExportExcel: () => void;
}

const MARGIN_PRESETS = [
  { label: 'Rapat (10 mm)', top: 10, bottom: 10, left: 10, right: 10 },
  { label: 'Standar (15 mm)', top: 15, bottom: 15, left: 15, right: 15 },
  { label: 'Lebar (20 mm)', top: 20, bottom: 20, left: 20, right: 20 },
  { label: 'Jilid Kiri (25/15 mm)', top: 15, bottom: 15, left: 25, right: 15 },
];

export const RaportPreviewView: React.FC<RaportPreviewViewProps> = ({
  sekolah,
  siswaList,
  mapelList,
  programList = [],
  nilaiList,
  deepLearningList,
  ekskulSiswaList,
  aiAnalisisList,
  selectedSiswaId,
  onSelectSiswa,
  onUpdatePaperSettings,
  onExportSinglePdf,
  onExportBatchPdf,
  onExportExcel,
}) => {
  const [showPaperPanel, setShowPaperPanel] = useState(false);
  const [paperForm, setPaperForm] = useState<PaperSettingsPatch>({
    ukuranKertas: sekolah.ukuranKertas || 'A4',
    orientasiKertas: sekolah.orientasiKertas || 'portrait',
    marginAtas: sekolah.marginAtas ?? 15,
    marginBawah: sekolah.marginBawah ?? 15,
    marginKiri: sekolah.marginKiri ?? 15,
    marginKanan: sekolah.marginKanan ?? 15,
    tampilkanRanking: sekolah.tampilkanRanking !== false,
  });
  const [savingPaper, setSavingPaper] = useState(false);
  const [paperSavedNotice, setPaperSavedNotice] = useState(false);

  useEffect(() => {
    setPaperForm({
      ukuranKertas: sekolah.ukuranKertas || 'A4',
      orientasiKertas: sekolah.orientasiKertas || 'portrait',
      marginAtas: sekolah.marginAtas ?? 15,
      marginBawah: sekolah.marginBawah ?? 15,
      marginKiri: sekolah.marginKiri ?? 15,
      marginKanan: sekolah.marginKanan ?? 15,
      tampilkanRanking: sekolah.tampilkanRanking !== false,
    });
  }, [
    sekolah.ukuranKertas,
    sekolah.orientasiKertas,
    sekolah.marginAtas,
    sekolah.marginBawah,
    sekolah.marginKiri,
    sekolah.marginKanan,
    sekolah.tampilkanRanking,
  ]);

  const currentSiswa = siswaList.find((s) => s.id === selectedSiswaId) ?? siswaList[0];

  const rankings = useMemo(
    () =>
      computeComprehensiveRankings({
        siswaList,
        mapelList,
        nilaiList,
        deepLearningList,
        ekskulSiswaList,
        programList,
      }),
    [siswaList, mapelList, nilaiList, deepLearningList, ekskulSiswaList, programList]
  );

  const currentRank = currentSiswa ? rankings.bySiswaId.get(currentSiswa.id) : undefined;

  const nilaiByMapel = useMemo(() => {
    const map = new Map<number, NilaiRecord>();
    if (!currentSiswa) return map;
    nilaiList
      .filter((n) => n.siswaId === currentSiswa.id)
      .forEach((n) => map.set(n.mapelId, n));
    return map;
  }, [nilaiList, currentSiswa]);

  const currentDl = deepLearningList.find((d) => d.siswaId === currentSiswa?.id);
  const currentAi = aiAnalisisList.find((a) => a.siswaId === currentSiswa?.id);
  const currentEkskul = useMemo(
    () => ekskulSiswaList.filter((e) => e.siswaId === currentSiswa?.id),
    [ekskulSiswaList, currentSiswa?.id]
  );

  if (!currentSiswa) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Belum ada siswa untuk ditampilkan pada pratinjau raport.
      </div>
    );
  }

  const fmtSkala = (v?: number) => {
    const item = SKALA_DEEP_LEARNING[v ?? 3] || SKALA_DEEP_LEARNING[3];
    return `${item.kode} — ${item.label}`;
  };

  const activeDimensions = getPaperDimensionsMm(paperForm.ukuranKertas, paperForm.orientasiKertas);
  const activePaperSpec = PAPER_SPECS[paperForm.ukuranKertas] ?? PAPER_SPECS.A4;
  const hasUnsavedPaperChanges =
    paperForm.ukuranKertas !== sekolah.ukuranKertas ||
    paperForm.orientasiKertas !== sekolah.orientasiKertas ||
    paperForm.marginAtas !== sekolah.marginAtas ||
    paperForm.marginBawah !== sekolah.marginBawah ||
    paperForm.marginKiri !== sekolah.marginKiri ||
    paperForm.marginKanan !== sekolah.marginKanan ||
    paperForm.tampilkanRanking !== (sekolah.tampilkanRanking !== false);

  const getSanitizedPaper = (): PaperSettingsPatch => ({
    ukuranKertas: paperForm.ukuranKertas,
    orientasiKertas: paperForm.orientasiKertas,
    marginAtas: Math.max(5, Math.min(40, Number(paperForm.marginAtas) || 15)),
    marginBawah: Math.max(5, Math.min(40, Number(paperForm.marginBawah) || 15)),
    marginKiri: Math.max(5, Math.min(40, Number(paperForm.marginKiri) || 15)),
    marginKanan: Math.max(5, Math.min(40, Number(paperForm.marginKanan) || 15)),
    tampilkanRanking: paperForm.tampilkanRanking,
  });

  const handleSavePaper = async () => {
    setSavingPaper(true);
    try {
      await onUpdatePaperSettings(getSanitizedPaper());
      setPaperSavedNotice(true);
      setTimeout(() => setPaperSavedNotice(false), 2500);
    } finally {
      setSavingPaper(false);
    }
  };

  const handleDirectPrint = async () => {
    if (hasUnsavedPaperChanges) {
      await handleSavePaper();
    }
    window.print();
  };

  const handlePdfSingle = async () => {
    const cleanPaper = getSanitizedPaper();
    if (hasUnsavedPaperChanges) {
      await handleSavePaper();
    }
    onExportSinglePdf(currentSiswa, cleanPaper);
  };

  const handlePdfBatch = async () => {
    const cleanPaper = getSanitizedPaper();
    if (hasUnsavedPaperChanges) {
      await handleSavePaper();
    }
    onExportBatchPdf(cleanPaper);
  };

  return (
    <div className="space-y-6">
      {/* Aturan ukuran kertas & margin dinamis untuk Cetak Peramban (window.print) */}
      <style>{`@media print { @page { size: ${activeDimensions.widthMm}mm ${activeDimensions.heightMm}mm; margin: ${paperForm.marginAtas}mm ${paperForm.marginKanan}mm ${paperForm.marginBawah}mm ${paperForm.marginKiri}mm; } }`}</style>

      {/* Toolbar Aksi */}
      <div className="no-print flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pratinjau & Ekspor Raport
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {sekolah.semester} · {sekolah.tahunAjaran} — Ekspor langsung ke PDF dan Excel (.xlsx) 100% offline dari basis data SQLite lokal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currentSiswa.id}
            onChange={(e) => onSelectSiswa(Number(e.target.value))}
            className="min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {siswaList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.namaLengkap}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setPaperForm((prev) => ({ ...prev, tampilkanRanking: !prev.tampilkanRanking }))
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              paperForm.tampilkanRanking
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-amber-600" />
            <span>{paperForm.tampilkanRanking ? 'Ranking: Tampil' : 'Ranking: Sembunyi'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPaperPanel((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              showPaperPanel
                ? 'border-teal-700 bg-teal-50 text-teal-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-700" />
            <span>
              Kertas: {paperForm.ukuranKertas} ({paperForm.orientasiKertas === 'landscape' ? 'Lanskap' : 'Potret'})
            </span>
          </button>

          <button
            type="button"
            onClick={handlePdfSingle}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Unduh PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePdfBatch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-teal-700" />
            <span>PDF Semua Siswa</span>
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleDirectPrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Panel Pengaturan Kertas & Margin Cetak */}
      {showPaperPanel && (
        <section className="no-print rounded-xl border border-slate-200 bg-white/95 p-5 backdrop-blur-xs space-y-4">
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pengaturan Kertas & Margin Cetak Raport
              </h2>
              <p className="text-xs text-slate-500">
                Berlaku otomatis untuk tombol Cetak langsung maupun ekspor Unduh PDF dan PDF Semua Siswa.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {paperSavedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Tersimpan
                </span>
              )}
              <button
                type="button"
                disabled={savingPaper}
                onClick={handleSavePaper}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPaper ? 'Menyimpan...' : 'Simpan Pengaturan Kertas'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Ukuran Kertas</label>
              <select
                value={paperForm.ukuranKertas}
                onChange={(e) =>
                  setPaperForm({ ...paperForm, ukuranKertas: e.target.value as UkuranKertas })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                {(Object.keys(PAPER_SPECS) as UkuranKertas[]).map((key) => (
                  <option key={key} value={key}>
                    {PAPER_SPECS[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Orientasi Kertas</label>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                {(['portrait', 'landscape'] as OrientasiKertas[]).map((ori) => (
                  <button
                    key={ori}
                    type="button"
                    onClick={() => setPaperForm({ ...paperForm, orientasiKertas: ori })}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      paperForm.orientasiKertas === ori
                        ? 'btn-brand shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    {ori === 'portrait' ? 'Potret (Tegak)' : 'Lanskap'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Dimensi Efektif</label>
              <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                {activeDimensions.widthMm} × {activeDimensions.heightMm} mm
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Margin Halaman (satuan milimeter / mm)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {MARGIN_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setPaperForm({
                        ...paperForm,
                        marginAtas: preset.top,
                        marginBawah: preset.bottom,
                        marginKiri: preset.left,
                        marginKanan: preset.right,
                      })
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Atas (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={paperForm.marginAtas}
                  onChange={(e) =>
                    setPaperForm({ ...paperForm, marginAtas: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Bawah (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={paperForm.marginBawah}
                  onChange={(e) =>
                    setPaperForm({ ...paperForm, marginBawah: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Kiri (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={paperForm.marginKiri}
                  onChange={(e) =>
                    setPaperForm({ ...paperForm, marginKiri: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Kanan (mm)</label>
                <input
                  type="number"
                  min={5}
                  max={40}
                  value={paperForm.marginKanan}
                  onChange={(e) =>
                    setPaperForm({ ...paperForm, marginKanan: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Info Ringkas Kertas Aktif */}
      <div
        className={`no-print mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 ${
          paperForm.orientasiKertas === 'landscape' ? 'max-w-5xl' : 'max-w-4xl'
        }`}
      >
        <span>
          Format Cetak Aktif:{' '}
          <strong className="text-slate-800">{activePaperSpec.shortLabel}</strong> ·{' '}
          <strong className="text-slate-800">
            {paperForm.orientasiKertas === 'landscape' ? 'Lanskap (Mendatar)' : 'Potret (Tegak)'}
          </strong>
        </span>
        <span className="font-mono tabular-nums">
          Margin (A/B/Ki/Ka): {paperForm.marginAtas}/{paperForm.marginBawah}/{paperForm.marginKiri}/
          {paperForm.marginKanan} mm
        </span>
      </div>

      {/* Lembar Pratinjau Raport */}
      <article
        className={`mx-auto rounded-xl border border-slate-200 bg-white p-8 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 ${
          paperForm.orientasiKertas === 'landscape' ? 'max-w-5xl' : 'max-w-4xl'
        }`}
      >
        {/* Kop Raport */}
        <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3 border-b-2 border-teal-700 pb-5 sm:grid-cols-[64px_1fr_64px] sm:gap-4">
          <div className="flex items-center justify-start">
            {sekolah.logoAplikasi && (
              <img
                src={sekolah.logoAplikasi}
                alt={`Logo Kiri ${sekolah.namaSekolah}`}
                referrerPolicy="no-referrer"
                className="h-14 w-14 object-contain sm:h-16 sm:w-16"
              />
            )}
          </div>
          <div className="text-center">
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              LAPORAN HASIL BELAJAR (RAPORT)
            </h2>
            <p className="mt-1 text-xs font-semibold text-teal-800">
              KURIKULUM MERDEKA — PENDEKATAN PEMBELAJARAN MENDALAM (DEEP LEARNING)
            </p>
            <p className="mt-1 text-xs text-slate-600">{sekolah.namaSekolah} · NPSN {sekolah.npsn}</p>
          </div>
          <div className="flex items-center justify-end">
            {sekolah.logoKopKanan && (
              <img
                src={sekolah.logoKopKanan}
                alt={`Logo Kanan ${sekolah.namaSekolah}`}
                referrerPolicy="no-referrer"
                className="h-14 w-14 object-contain sm:h-16 sm:w-16"
              />
            )}
          </div>
        </div>

        {/* Identitas */}
        <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-1.5 text-xs text-slate-700 sm:grid-cols-2">
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">Nama Peserta Didik</span>
            <span className="font-semibold text-slate-900">{currentSiswa.namaLengkap}</span>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">Kelas / Fase</span>
            <span className="font-semibold text-slate-900">
              {sekolah.kelas} / {sekolah.fase}
            </span>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">NIS / NISN</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {currentSiswa.nis} / {currentSiswa.nisn}
            </span>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">Semester / Tahun Ajaran</span>
            <span className="font-semibold text-slate-900">
              {sekolah.semester} · {sekolah.tahunAjaran}
            </span>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">Orang Tua / Wali</span>
            <span className="font-semibold text-slate-900">{currentSiswa.namaOrangTua}</span>
          </div>
          <div className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <span className="text-slate-500">Alamat Sekolah</span>
            <span className="truncate font-medium text-slate-900">{sekolah.alamat}</span>
          </div>
        </div>

        {/* Bagian A: Intrakurikuler */}
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              A. Intrakurikuler (Capaian Kompetensi Mata Pelajaran)
            </h3>
            {paperForm.tampilkanRanking && currentRank && (
              <span className="font-mono text-[11px] font-semibold text-teal-800 tabular-nums">
                Peringkat Intrakurikuler: #{currentRank.rankIntrakurikuler} dari {currentRank.totalSiswa} siswa (Rata-rata {currentRank.rataNilai.toFixed(1)})
              </span>
            )}
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-left text-xs">
              <thead>
                <tr className="bg-teal-700 text-white">
                  <th className="border border-teal-800 px-2.5 py-2 text-center w-10">No</th>
                  <th className="border border-teal-800 px-3 py-2 w-48">Mata Pelajaran</th>
                  <th className="border border-teal-800 px-2.5 py-2 text-center w-16">Nilai</th>
                  {paperForm.tampilkanRanking && (
                    <th className="border border-teal-800 px-2.5 py-2 text-center w-16">Rank</th>
                  )}
                  <th className="border border-teal-800 px-3 py-2">Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody>
                {mapelList.map((m, idx) => {
                  const rec = nilaiByMapel.get(m.id);
                  const pred = rec ? getPredikatKetercapaian(rec.nilaiAkhir, m.kktp) : null;
                  const mapelRank = currentRank?.rankPerMapel[m.id];
                  return (
                    <tr key={m.id} className="align-top odd:bg-white even:bg-slate-50/40">
                      <td className="border border-slate-300 px-2.5 py-2.5 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{m.nama}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {m.kelompok} · KKTP {m.kktp}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2.5 text-center">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {rec ? rec.nilaiAkhir : '-'}
                        </div>
                        {pred && <div className="text-[10px] text-slate-600">{pred.label}</div>}
                      </td>
                      {paperForm.tampilkanRanking && (
                        <td className="border border-slate-300 px-2.5 py-2.5 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {mapelRank ? `#${mapelRank.rank}/${mapelRank.totalPeserta}` : '-'}
                        </td>
                      )}
                      <td className="border border-slate-300 px-3 py-2.5 leading-relaxed text-slate-700">
                        {rec?.deskripsiCapaian || 'Belum ada deskripsi capaian kompetensi.'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bagian B: Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan) */}
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              B. Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan)
            </h3>
            {paperForm.tampilkanRanking && currentRank && (
              <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                Peringkat Kokurikuler: #{currentRank.rankKokurikuler}/{currentRank.totalSiswa} (Skor {currentRank.kokurikulerSkor}/44)
              </span>
            )}
          </div>
          <div className="mt-3 border border-slate-300 text-xs">
            {currentDl?.programKokurikuler && (
              <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                <span className="font-semibold text-slate-900">Program Kokurikuler: </span>
                <span className="text-slate-700">{currentDl.programKokurikuler}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 p-4 sm:grid-cols-2">
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Berkesadaran (Mindful)</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.berkesadaran)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Keimanan & Ketakwaan</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.keimanan)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Bermakna (Meaningful)</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.bermakna)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Kewargaan</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.kewargaan)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Menggembirakan (Joyful)</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.menggembirakan)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Penalaran Kritis</span>
                <span className="font-mono text-slate-900">{fmtSkala(currentDl?.penalaranKritis)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Kreativitas & Kolaborasi</span>
                <span className="font-mono text-slate-900">
                  {SKALA_DEEP_LEARNING[currentDl?.kreativitas ?? 3]?.kode} /{' '}
                  {SKALA_DEEP_LEARNING[currentDl?.kolaborasi ?? 3]?.kode}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="font-medium text-slate-700">Kemandirian, Kesehatan & Komunikasi</span>
                <span className="font-mono text-slate-900">
                  {SKALA_DEEP_LEARNING[currentDl?.kemandirian ?? 3]?.kode} /{' '}
                  {SKALA_DEEP_LEARNING[currentDl?.kesehatan ?? 3]?.kode} /{' '}
                  {SKALA_DEEP_LEARNING[currentDl?.komunikasi ?? 3]?.kode}
                </span>
              </div>
            </div>
            {currentDl?.catatanObservasi && (
              <div className="border-t border-slate-200 px-4 py-2.5 leading-relaxed text-slate-700">
                <span className="font-semibold text-slate-900">Catatan Capaian Kokurikuler: </span>
                {currentDl.catatanObservasi}
              </div>
            )}
          </div>
        </section>

        {/* Bagian C: Ekstrakurikuler */}
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">C. Ekstrakurikuler</h3>
            {paperForm.tampilkanRanking && currentRank && (
              <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                Peringkat Ekstrakurikuler: #{currentRank.rankEkstrakurikuler}/{currentRank.totalSiswa}
              </span>
            )}
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-left text-xs">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="border border-slate-700 px-2.5 py-2 text-center w-10">No</th>
                  <th className="border border-slate-700 px-3 py-2 w-52">Kegiatan Ekstrakurikuler</th>
                  <th className="border border-slate-700 px-3 py-2 text-center w-28">Predikat</th>
                  <th className="border border-slate-700 px-3 py-2">Keterangan / Capaian</th>
                </tr>
              </thead>
              <tbody>
                {currentEkskul.length > 0 ? (
                  currentEkskul.map((ek, idx) => (
                    <tr key={ek.id} className="align-top odd:bg-white even:bg-slate-50/40">
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-semibold text-slate-900">
                        {ek.namaKegiatan}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-center font-semibold text-teal-800">
                        {ek.predikat}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 leading-relaxed text-slate-700">
                        {ek.keterangan || '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-2 text-center font-mono">1</td>
                    <td className="border border-slate-300 px-3 py-2 text-slate-700" colSpan={3}>
                      {currentSiswa.ekstrakurikuler || 'Belum ada kegiatan ekstrakurikuler tercatat.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bagian D: Ketidakhadiran & Catatan Wali Kelas */}
        <section className="mt-7 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              D. Ketidakhadiran & Catatan Wali Kelas
            </h3>
            {paperForm.tampilkanRanking && currentRank && (
              <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                Peringkat Disiplin Kehadiran: #{currentRank.rankKehadiran}/{currentRank.totalSiswa}
              </span>
            )}
          </div>
          <div className="border border-slate-300 p-3.5">
            <div className="font-semibold text-slate-900">Ketidakhadiran</div>
            <div className="mt-1 flex flex-wrap items-center gap-6 font-mono text-slate-700 tabular-nums">
              <span>Sakit: {currentSiswa.sakit} hari</span>
              <span>Izin: {currentSiswa.izin} hari</span>
              <span>Tanpa Keterangan (Alpha): {currentSiswa.alpha} hari</span>
            </div>
          </div>

          <div className="border border-slate-300 p-3.5">
            <div className="font-semibold text-slate-900">Catatan Wali Kelas</div>
            <p className="mt-1 leading-relaxed text-slate-700">
              {currentSiswa.catatanWaliKelas ||
                currentAi?.catatanWaliKelas ||
                'Terus pertahankan semangat belajar dan rasa ingin tahu dalam setiap kegiatan di kelas.'}
            </p>
          </div>
        </section>

        {/* Rekap Peringkat Prestasi Semua Item (A, B, C & Kehadiran) */}
        {paperForm.tampilkanRanking && currentRank && (
          <section className="mt-6 border border-slate-300 bg-slate-50/70 p-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Rekap Peringkat Prestasi (Seluruh Item Penilaian)
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5 font-mono tabular-nums">
              <div className="border border-slate-300 bg-white px-2.5 py-2">
                <div className="text-[10px] text-slate-500">Gabungan A+B+C</div>
                <div className="mt-0.5 text-sm font-bold text-teal-800">
                  #{currentRank.rankKeseluruhan} / {currentRank.totalSiswa}
                </div>
              </div>
              <div className="border border-slate-300 bg-white px-2.5 py-2">
                <div className="text-[10px] text-slate-500">A. Intrakurikuler</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  #{currentRank.rankIntrakurikuler} / {currentRank.totalSiswa}
                </div>
              </div>
              <div className="border border-slate-300 bg-white px-2.5 py-2">
                <div className="text-[10px] text-slate-500">B. Kokurikuler</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  #{currentRank.rankKokurikuler} / {currentRank.totalSiswa}
                </div>
              </div>
              <div className="border border-slate-300 bg-white px-2.5 py-2">
                <div className="text-[10px] text-slate-500">C. Ekstrakurikuler</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  #{currentRank.rankEkstrakurikuler} / {currentRank.totalSiswa}
                </div>
              </div>
              <div className="border border-slate-300 bg-white px-2.5 py-2">
                <div className="text-[10px] text-slate-500">Kehadiran</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  #{currentRank.rankKehadiran} / {currentRank.totalSiswa}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Keputusan Kenaikan Kelas (Khusus Semester 2 / Genap) */}
        {sekolah.semesterAktif === 2 && (
          <section className="mt-6 border border-slate-400 bg-slate-50/70 p-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Keputusan Kenaikan Kelas</h3>
            <p className="mt-1 leading-relaxed text-slate-700">
              Berdasarkan pencapaian seluruh kompetensi pada Semester 1 dan Semester 2 Tahun Ajaran{' '}
              {sekolah.tahunAjaran}, peserta didik dinyatakan:
            </p>
            <p className="mt-1.5 text-sm font-bold text-teal-800">
              {currentSiswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}
            </p>
          </section>
        )}

        {/* Tanda Tangan */}
        <div className="mt-10 grid grid-cols-2 gap-8 text-xs text-slate-800">
          <div>
            <p>Mengetahui,</p>
            <p>Orang Tua / Wali,</p>
            <p className="mt-14 font-bold">{currentSiswa.namaOrangTua || '( .............................. )'}</p>
          </div>
          <div className="text-right sm:text-left sm:pl-16">
            <p>{sekolah.tempatTanggalRaport}</p>
            <p>Wali Kelas V,</p>
            <p className="mt-14 font-bold">{sekolah.namaWaliKelas}</p>
            <p className="font-mono text-[11px] text-slate-600">NIP. {sekolah.nipWaliKelas}</p>
          </div>
        </div>

        <div className="mt-8 text-center text-xs text-slate-800">
          <p>Mengetahui, Kepala Sekolah</p>
          <p className="mt-14 font-bold">{sekolah.namaKepalaSekolah}</p>
          <p className="font-mono text-[11px] text-slate-600">NIP. {sekolah.nipKepalaSekolah}</p>
        </div>
      </article>
    </div>
  );
};

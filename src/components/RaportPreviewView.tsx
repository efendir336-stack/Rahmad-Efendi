import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  FileSpreadsheet,
  FileText,
  Palette,
  Printer,
  Save,
  SlidersHorizontal,
  Stamp,
  Table2,
  Trophy,
} from 'lucide-react';
import { CertificateFrameSvg } from './CertificateFrameSvg';
import {
  CERTIFICATE_FONT_OPTIONS,
  CERTIFICATE_FRAME_OPTIONS,
  CERTIFICATE_THEME_OPTIONS,
  CERTIFICATE_TITLE_OPTIONS,
  resolveCertificateFontMeta,
  resolveCertificateThemeColors,
  type CertificateFont,
  type CertificateFrame,
  type CertificateTheme,
  type CertificateTitleOption,
} from '../utils/certificateStyles';
import {
  AiAnalisisRecord,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  OrientasiKertas,
  PAPER_SPECS,
  RAPORT_COLUMN_COLOR_PRESETS,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  Siswa,
  UkuranKertas,
  WatermarkTipe,
  getContrastTextColor,
  getPaperDimensionsMm,
  getPredikatKetercapaian,
  getSoftTintRgba,
  normalizeHexColor,
  normalizeWatermarkTipe,
} from '../types/raport';
import { computeRaportRankMap } from '../utils/rankUtils';

export type PaperSettingsPatch = Pick<
  SekolahProfile,
  | 'ukuranKertas'
  | 'orientasiKertas'
  | 'marginAtas'
  | 'marginBawah'
  | 'marginKiri'
  | 'marginKanan'
  | 'warnaKolomRaport'
  | 'watermarkAktif'
  | 'watermarkTipe'
  | 'watermarkTeks'
  | 'watermarkOpasitas'
>;

interface RaportPreviewViewProps {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  aiAnalisisList: AiAnalisisRecord[];
  selectedSiswaId: number;
  onSelectSiswa: (id: number) => void;
  onUpdatePaperSettings: (patch: PaperSettingsPatch) => Promise<void>;
  onExportSinglePdf: (siswa: Siswa, paperOverride?: PaperSettingsPatch) => Promise<void> | void;
  onExportBatchPdf: (paperOverride?: PaperSettingsPatch) => Promise<void> | void;
  onExportExcel: () => Promise<void> | void;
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
  nilaiList,
  allNilaiList,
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
  const [previewTab, setPreviewTab] = useState<'raport' | 'rekap' | 'keseluruhan' | 'sertifikat'>('raport');
  const [rekapSort, setRekapSort] = useState<'rank' | 'absen'>('rank');
  const [keseluruhanMode, setKeseluruhanMode] = useState<'semester' | 'tahunan'>('semester');
  const [keseluruhanSort, setKeseluruhanSort] = useState<'absen' | 'nama'>('absen');
  const [certTheme, setCertTheme] = useState<CertificateTheme>('gold');
  const [certFont, setCertFont] = useState<CertificateFont>('classic-serif');
  const [certFrame, setCertFrame] = useState<CertificateFrame>('taman-bunga');
  const [certTitle, setCertTitle] = useState<CertificateTitleOption>('SERTIFIKAT PENGHARGAAN');
  const [showCertStudio, setShowCertStudio] = useState<boolean>(true);
  const [selectedCertRank, setSelectedCertRank] = useState<'all' | number>('all');
  const [exportingExtraPdf, setExportingExtraPdf] = useState(false);
  const [paperForm, setPaperForm] = useState<PaperSettingsPatch>({
    ukuranKertas: sekolah.ukuranKertas || 'A4',
    orientasiKertas: sekolah.orientasiKertas || 'portrait',
    marginAtas: sekolah.marginAtas ?? 15,
    marginBawah: sekolah.marginBawah ?? 15,
    marginKiri: sekolah.marginKiri ?? 15,
    marginKanan: sekolah.marginKanan ?? 15,
    warnaKolomRaport: normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E'),
    watermarkAktif: sekolah.watermarkAktif ?? true,
    watermarkTipe: normalizeWatermarkTipe(sekolah.watermarkTipe),
    watermarkTeks: sekolah.watermarkTeks ?? '',
    watermarkOpasitas: Math.max(4, Math.min(25, Number(sekolah.watermarkOpasitas) || 8)),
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
      warnaKolomRaport: normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E'),
      watermarkAktif: sekolah.watermarkAktif ?? true,
      watermarkTipe: normalizeWatermarkTipe(sekolah.watermarkTipe),
      watermarkTeks: sekolah.watermarkTeks ?? '',
      watermarkOpasitas: Math.max(4, Math.min(25, Number(sekolah.watermarkOpasitas) || 8)),
    });
  }, [
    sekolah.ukuranKertas,
    sekolah.orientasiKertas,
    sekolah.marginAtas,
    sekolah.marginBawah,
    sekolah.marginKiri,
    sekolah.marginKanan,
    sekolah.warnaKolomRaport,
    sekolah.watermarkAktif,
    sekolah.watermarkTipe,
    sekolah.watermarkTeks,
    sekolah.watermarkOpasitas,
  ]);

  const currentSiswa = siswaList.find((s) => s.id === selectedSiswaId) ?? siswaList[0];

  const nilaiByMapel = useMemo(() => {
    const map = new Map<number, NilaiRecord>();
    if (!currentSiswa) return map;
    nilaiList
      .filter((n) => n.siswaId === currentSiswa.id)
      .forEach((n) => map.set(n.mapelId, n));
    return map;
  }, [nilaiList, currentSiswa]);

  const nilaiSummary = useMemo(() => {
    let jumlahNilai = 0;
    let mapelDinilai = 0;
    mapelList.forEach((m) => {
      const rec = nilaiByMapel.get(m.id);
      if (rec) {
        jumlahNilai += rec.nilaiAkhir;
        mapelDinilai += 1;
      }
    });
    const rataNilai = mapelDinilai > 0 ? jumlahNilai / mapelDinilai : 0;
    return { jumlahNilai, mapelDinilai, rataNilai };
  }, [mapelList, nilaiByMapel]);

  const rankMap = useMemo(
    () => computeRaportRankMap(siswaList, mapelList, nilaiList),
    [siswaList, mapelList, nilaiList]
  );
  const currentRank = currentSiswa ? rankMap.get(currentSiswa.id) : undefined;

  const nilaiLookup = useMemo(() => {
    const map = new Map<string, number>();
    nilaiList.forEach((n) => map.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir));
    return map;
  }, [nilaiList]);

  const rekapOrderedSiswa = useMemo(() => {
    if (rekapSort === 'absen') return siswaList;
    return [...siswaList].sort((a, b) => {
      const ra = rankMap.get(a.id);
      const rb = rankMap.get(b.id);
      const diff = (ra?.rank ?? 999) - (rb?.rank ?? 999);
      if (diff !== 0) return diff;
      return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
    });
  }, [siswaList, rankMap, rekapSort]);

  const rekapClassSummary = useMemo(() => {
    const mapelSums = new Array<number>(mapelList.length).fill(0);
    const mapelCounts = new Array<number>(mapelList.length).fill(0);
    let totalAll = 0;
    let avgAll = 0;
    let counted = 0;

    siswaList.forEach((s) => {
      mapelList.forEach((m, idx) => {
        const val = nilaiLookup.get(`${s.id}-${m.id}`);
        if (val !== undefined) {
          mapelSums[idx] += val;
          mapelCounts[idx] += 1;
        }
      });
      const rInfo = rankMap.get(s.id);
      if (rInfo && rInfo.mapelDinilai > 0) {
        totalAll += rInfo.jumlahNilai;
        avgAll += rInfo.rataNilai;
        counted += 1;
      }
    });

    return {
      mapelAvgs: mapelList.map((_, idx) =>
        mapelCounts[idx] > 0 ? (mapelSums[idx] / mapelCounts[idx]).toFixed(1) : '-'
      ),
      avgJumlah: counted > 0 ? (totalAll / counted).toFixed(1) : '-',
      avgRata: counted > 0 ? (avgAll / counted).toFixed(2) : '-',
      counted,
    };
  }, [siswaList, mapelList, nilaiLookup, rankMap]);

  const topFiveEntries = useMemo(() => {
    return siswaList
      .map((s) => ({ siswa: s, rankInfo: rankMap.get(s.id) }))
      .filter(
        (item): item is { siswa: Siswa; rankInfo: NonNullable<typeof item.rankInfo> } =>
          Boolean(item.rankInfo && item.rankInfo.mapelDinilai > 0 && item.rankInfo.rank >= 1 && item.rankInfo.rank <= 5)
      )
      .sort((a, b) => a.rankInfo.rank - b.rankInfo.rank)
      .slice(0, 5);
  }, [siswaList, rankMap]);

  const displayedCertificates = useMemo(() => {
    if (selectedCertRank === 'all') return topFiveEntries;
    return topFiveEntries.filter((e) => e.rankInfo.rank === selectedCertRank);
  }, [topFiveEntries, selectedCertRank]);

  const keseluruhanOrderedSiswa = useMemo(() => {
    if (keseluruhanSort === 'nama') {
      return [...siswaList].sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, 'id'));
    }
    return siswaList;
  }, [siswaList, keseluruhanSort]);

  const keseluruhanSemesterStats = useMemo(() => {
    const mapelSums = new Array<number>(mapelList.length).fill(0);
    const mapelCounts = new Array<number>(mapelList.length).fill(0);
    const mapelMax = new Array<number>(mapelList.length).fill(-Infinity);
    const mapelMin = new Array<number>(mapelList.length).fill(Infinity);

    let sumJumlah = 0;
    let sumRata = 0;
    let counted = 0;
    let maxJumlah = -Infinity;
    let minJumlah = Infinity;
    let maxRata = -Infinity;
    let minRata = Infinity;
    let sumSakit = 0;
    let sumIzin = 0;
    let sumAlpha = 0;

    const rows = keseluruhanOrderedSiswa.map((s) => {
      let total = 0;
      let count = 0;
      mapelList.forEach((m, idx) => {
        const val = nilaiLookup.get(`${s.id}-${m.id}`);
        if (val !== undefined) {
          total += val;
          count += 1;
          mapelSums[idx] += val;
          mapelCounts[idx] += 1;
          if (val > mapelMax[idx]) mapelMax[idx] = val;
          if (val < mapelMin[idx]) mapelMin[idx] = val;
        }
      });
      const avg = count > 0 ? total / count : 0;
      if (count > 0) {
        sumJumlah += total;
        sumRata += avg;
        counted += 1;
        if (total > maxJumlah) maxJumlah = total;
        if (total < minJumlah) minJumlah = total;
        if (avg > maxRata) maxRata = avg;
        if (avg < minRata) minRata = avg;
      }
      sumSakit += s.sakit;
      sumIzin += s.izin;
      sumAlpha += s.alpha;
      return { siswa: s, total, count, avg };
    });

    return {
      rows,
      mapelAvgs: mapelList.map((_, i) =>
        mapelCounts[i] > 0 ? (mapelSums[i] / mapelCounts[i]).toFixed(1) : '-'
      ),
      mapelMaxs: mapelList.map((_, i) =>
        mapelMax[i] > -Infinity ? String(mapelMax[i]) : '-'
      ),
      mapelMins: mapelList.map((_, i) =>
        mapelMin[i] < Infinity ? String(mapelMin[i]) : '-'
      ),
      avgJumlah: counted > 0 ? (sumJumlah / counted).toFixed(1) : '-',
      maxJumlah: maxJumlah > -Infinity ? String(maxJumlah) : '-',
      minJumlah: minJumlah < Infinity ? String(minJumlah) : '-',
      avgRata: counted > 0 ? (sumRata / counted).toFixed(2) : '-',
      maxRata: maxRata > -Infinity ? maxRata.toFixed(2) : '-',
      minRata: minRata < Infinity ? minRata.toFixed(2) : '-',
      sumSakit,
      sumIzin,
      sumAlpha,
      counted,
    };
  }, [keseluruhanOrderedSiswa, mapelList, nilaiLookup]);

  const keseluruhanTahunanStats = useMemo(() => {
    const sourceAll = allNilaiList && allNilaiList.length > 0 ? allNilaiList : nilaiList;
    const s1Lookup = new Map<string, number>();
    const s2Lookup = new Map<string, number>();
    sourceAll.forEach((n) => {
      if (n.semester === 1) s1Lookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir);
      if (n.semester === 2) s2Lookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir);
    });

    let sumAvg1 = 0;
    let cntAvg1 = 0;
    let sumAvg2 = 0;
    let cntAvg2 = 0;
    let sumAvgYear = 0;
    let cntAvgYear = 0;

    const rows = keseluruhanOrderedSiswa.map((s) => {
      let j1 = 0;
      let c1 = 0;
      let j2 = 0;
      let c2 = 0;
      mapelList.forEach((m) => {
        const v1 = s1Lookup.get(`${s.id}-${m.id}`);
        if (v1 !== undefined) {
          j1 += v1;
          c1 += 1;
        }
        const v2 = s2Lookup.get(`${s.id}-${m.id}`);
        if (v2 !== undefined) {
          j2 += v2;
          c2 += 1;
        }
      });
      const r1 = c1 > 0 ? j1 / c1 : null;
      const r2 = c2 > 0 ? j2 / c2 : null;
      const rYear =
        r1 !== null && r2 !== null
          ? (r1 + r2) / 2
          : r2 !== null
          ? r2
          : r1 !== null
          ? r1
          : null;
      const delta = r1 !== null && r2 !== null ? r2 - r1 : null;

      if (r1 !== null) {
        sumAvg1 += r1;
        cntAvg1 += 1;
      }
      if (r2 !== null) {
        sumAvg2 += r2;
        cntAvg2 += 1;
      }
      if (rYear !== null) {
        sumAvgYear += rYear;
        cntAvgYear += 1;
      }

      return { siswa: s, j1, r1, j2, r2, delta, rYear };
    });

    return {
      rows,
      avgS1: cntAvg1 > 0 ? (sumAvg1 / cntAvg1).toFixed(2) : '-',
      avgS2: cntAvg2 > 0 ? (sumAvg2 / cntAvg2).toFixed(2) : '-',
      avgYear: cntAvgYear > 0 ? (sumAvgYear / cntAvgYear).toFixed(2) : '-',
    };
  }, [keseluruhanOrderedSiswa, mapelList, allNilaiList, nilaiList]);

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
  const activeColColor = normalizeHexColor(paperForm.warnaKolomRaport, '#0F766E');
  const activeHeaderTextColor = getContrastTextColor(activeColColor);
  const activeSoftTint = getSoftTintRgba(activeColColor, 0.08);
  const savedColColor = normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E');
  const activeWatermarkTipe = normalizeWatermarkTipe(paperForm.watermarkTipe);
  const activeWatermarkOpacity = Math.max(4, Math.min(25, Number(paperForm.watermarkOpasitas) || 8));
  const activeWatermarkText = (paperForm.watermarkTeks ?? '').trim();
  const savedWatermarkAktif = sekolah.watermarkAktif ?? true;
  const savedWatermarkTipe = normalizeWatermarkTipe(sekolah.watermarkTipe);
  const savedWatermarkText = (sekolah.watermarkTeks ?? '').trim();
  const savedWatermarkOpacity = Math.max(4, Math.min(25, Number(sekolah.watermarkOpasitas) || 8));

  const hasUnsavedPaperChanges =
    paperForm.ukuranKertas !== sekolah.ukuranKertas ||
    paperForm.orientasiKertas !== sekolah.orientasiKertas ||
    paperForm.marginAtas !== sekolah.marginAtas ||
    paperForm.marginBawah !== sekolah.marginBawah ||
    paperForm.marginKiri !== sekolah.marginKiri ||
    paperForm.marginKanan !== sekolah.marginKanan ||
    activeColColor !== savedColColor ||
    paperForm.watermarkAktif !== savedWatermarkAktif ||
    activeWatermarkTipe !== savedWatermarkTipe ||
    activeWatermarkText !== savedWatermarkText ||
    activeWatermarkOpacity !== savedWatermarkOpacity;

  const getSanitizedPaper = (overridePatch?: Partial<PaperSettingsPatch>): PaperSettingsPatch => {
    const merged = { ...paperForm, ...overridePatch };
    return {
      ukuranKertas: merged.ukuranKertas,
      orientasiKertas: merged.orientasiKertas,
      marginAtas: Math.max(5, Math.min(40, Number(merged.marginAtas) || 15)),
      marginBawah: Math.max(5, Math.min(40, Number(merged.marginBawah) || 15)),
      marginKiri: Math.max(5, Math.min(40, Number(merged.marginKiri) || 15)),
      marginKanan: Math.max(5, Math.min(40, Number(merged.marginKanan) || 15)),
      warnaKolomRaport: normalizeHexColor(merged.warnaKolomRaport, '#0F766E'),
      watermarkAktif: Boolean(merged.watermarkAktif),
      watermarkTipe: normalizeWatermarkTipe(merged.watermarkTipe),
      watermarkTeks: (merged.watermarkTeks ?? '').trim(),
      watermarkOpasitas: Math.max(4, Math.min(25, Number(merged.watermarkOpasitas) || 8)),
    };
  };

  const handleSavePaper = async (overridePatch?: Partial<PaperSettingsPatch>) => {
    setSavingPaper(true);
    try {
      await onUpdatePaperSettings(getSanitizedPaper(overridePatch));
      setPaperSavedNotice(true);
      setTimeout(() => setPaperSavedNotice(false), 2500);
    } finally {
      setSavingPaper(false);
    }
  };

  const handleSelectColumnColor = async (hex: string) => {
    const clean = normalizeHexColor(hex, '#0F766E');
    setPaperForm((prev) => ({ ...prev, warnaKolomRaport: clean }));
    await handleSavePaper({ warnaKolomRaport: clean });
  };

  const handleToggleWatermark = async () => {
    const next = !paperForm.watermarkAktif;
    setPaperForm((prev) => ({ ...prev, watermarkAktif: next }));
    await handleSavePaper({ watermarkAktif: next });
  };

  const handleSelectWatermarkTipe = async (tipe: WatermarkTipe) => {
    setPaperForm((prev) => ({ ...prev, watermarkTipe: tipe }));
    await handleSavePaper({ watermarkTipe: tipe });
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
    await onExportSinglePdf(currentSiswa, cleanPaper);
  };

  const handlePdfBatch = async () => {
    const cleanPaper = getSanitizedPaper();
    if (hasUnsavedPaperChanges) {
      await handleSavePaper();
    }
    await onExportBatchPdf(cleanPaper);
  };

  const handlePdfRekap = async () => {
    setExportingExtraPdf(true);
    try {
      const cleanPaper = getSanitizedPaper();
      if (hasUnsavedPaperChanges) {
        await handleSavePaper();
      }
      const { exportRekapNilaiPeringkatPdf } = await import('../utils/exportService');
      await exportRekapNilaiPeringkatPdf({
        sekolah: { ...sekolah, ...cleanPaper },
        siswaList,
        mapel: mapelList,
        nilai: nilaiList,
        sortBy: rekapSort,
      });
    } finally {
      setExportingExtraPdf(false);
    }
  };

  const handlePdfKeseluruhan = async () => {
    setExportingExtraPdf(true);
    try {
      const cleanPaper = getSanitizedPaper();
      if (hasUnsavedPaperChanges) {
        await handleSavePaper();
      }
      const { exportRekapNilaiKeseluruhanPdf } = await import('../utils/exportService');
      await exportRekapNilaiKeseluruhanPdf({
        sekolah: { ...sekolah, ...cleanPaper },
        siswaList,
        mapel: mapelList,
        nilai: nilaiList,
        allNilai: allNilaiList && allNilaiList.length > 0 ? allNilaiList : nilaiList,
        mode: keseluruhanMode,
        sortBy: keseluruhanSort,
      });
    } finally {
      setExportingExtraPdf(false);
    }
  };

  const handlePdfSertifikat = async () => {
    setExportingExtraPdf(true);
    try {
      const cleanPaper = getSanitizedPaper();
      if (hasUnsavedPaperChanges) {
        await handleSavePaper();
      }
      const { exportSertifikatPeringkatPdf } = await import('../utils/exportService');
      await exportSertifikatPeringkatPdf({
        sekolah: { ...sekolah, ...cleanPaper },
        siswaList,
        mapel: mapelList,
        nilai: nilaiList,
        theme: certTheme,
        font: certFont,
        frame: certFrame,
        titleText: certTitle,
        onlyRank: selectedCertRank === 'all' ? undefined : selectedCertRank,
      });
    } finally {
      setExportingExtraPdf(false);
    }
  };

  const sanitizedPaper = getSanitizedPaper();
  const headerCellStyle: React.CSSProperties = {
    backgroundColor: activeColColor,
    color: activeHeaderTextColor,
  };
  const softCellStyle: React.CSSProperties = {
    backgroundColor: activeSoftTint,
  };

  const printPageSizeCss =
    previewTab === 'raport'
      ? `@media print { @page { size: ${activeDimensions.widthMm}mm ${activeDimensions.heightMm}mm; margin: ${sanitizedPaper.marginAtas}mm ${sanitizedPaper.marginKanan}mm ${sanitizedPaper.marginBawah}mm ${sanitizedPaper.marginKiri}mm; } }`
      : `@media print { @page { size: ${Math.max(activePaperSpec.widthMm, activePaperSpec.heightMm)}mm ${Math.min(activePaperSpec.widthMm, activePaperSpec.heightMm)}mm; margin: 10mm 10mm 10mm 10mm; } }`;

  return (
    <div className="space-y-5">
      {/* Aturan ukuran kertas & margin dinamis untuk Cetak Peramban (window.print) */}
      <style>{printPageSizeCss}</style>

      {/* Toolbar Aksi */}
      <div className="no-print flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pratinjau &amp; Ekspor Raport
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {sekolah.semester} · {sekolah.tahunAjaran} — Cetak Raport Siswa, Rekap Nilai &amp; Peringkat, Rekap Nilai Keseluruhan Siswa, serta Sertifikat Peringkat 1–5.
          </p>

          {/* Mode Cetak Segmented Tabs */}
          <div className="mt-3 inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPreviewTab('raport')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                previewTab === 'raport'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Raport Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('rekap')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                previewTab === 'rekap'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-teal-700" />
              <span>Rekap Nilai &amp; Peringkat</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('keseluruhan')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                previewTab === 'keseluruhan'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5 text-sky-700" />
              <span>Rekap Nilai Keseluruhan Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('sertifikat')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                previewTab === 'sertifikat'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-amber-600" />
              <span>Sertifikat Peringkat 1–5</span>
            </button>
          </div>
        </div>

        {previewTab === 'raport' ? (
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
        ) : previewTab === 'rekap' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setRekapSort('rank')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  rekapSort === 'rank'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Urut Peringkat (1 → {siswaList.length})
              </button>
              <button
                type="button"
                onClick={() => setRekapSort('absen')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  rekapSort === 'absen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Urut Absen
              </button>
            </div>

            <button
              type="button"
              disabled={exportingExtraPdf || siswaList.length === 0}
              onClick={handlePdfRekap}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{exportingExtraPdf ? 'Menyusun PDF...' : 'Unduh PDF Tabel'}</span>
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
              <span>Cetak Peringkat</span>
            </button>
          </div>
        ) : previewTab === 'keseluruhan' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setKeseluruhanMode('semester')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  keseluruhanMode === 'semester'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Leger Semester {sekolah.semesterAktif === 2 ? '2' : '1'}
              </button>
              <button
                type="button"
                onClick={() => setKeseluruhanMode('tahunan')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  keseluruhanMode === 'tahunan'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap Sem 1 &amp; 2
              </button>
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setKeseluruhanSort('absen')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  keseluruhanSort === 'absen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Urut Absen
              </button>
              <button
                type="button"
                onClick={() => setKeseluruhanSort('nama')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  keseluruhanSort === 'nama'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nama (A–Z)
              </button>
            </div>

            <button
              type="button"
              disabled={exportingExtraPdf || siswaList.length === 0}
              onClick={handlePdfKeseluruhan}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{exportingExtraPdf ? 'Menyusun PDF...' : 'Unduh PDF Keseluruhan'}</span>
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
              <span>Cetak Rekap</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectedCertRank('all')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCertRank === 'all'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua (1–5)
              </button>
              {topFiveEntries.map((entry) => (
                <button
                  key={entry.siswa.id}
                  type="button"
                  onClick={() => setSelectedCertRank(entry.rankInfo.rank)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedCertRank === entry.rankInfo.rank
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  #{entry.rankInfo.rank}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowCertStudio((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                showCertStudio
                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>{showCertStudio ? 'Tutup Studio Desain' : 'Studio Desain (12 Tema · 10 Font · 16 Bingkai)'}</span>
            </button>

            <button
              type="button"
              disabled={exportingExtraPdf || displayedCertificates.length === 0}
              onClick={handlePdfSertifikat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5" />
              <span>
                {exportingExtraPdf
                  ? 'Menyusun PDF...'
                  : selectedCertRank === 'all'
                  ? 'Unduh PDF Sertifikat (1–5)'
                  : `Unduh PDF Sertifikat #${selectedCertRank}`}
              </span>
            </button>

            <button
              type="button"
              disabled={displayedCertificates.length === 0}
              onClick={handleDirectPrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Sertifikat</span>
            </button>
          </div>
        )}
      </div>

      {/* Bilah Cepat Pemilihan Warna Kolom & Watermark Cetak Raport */}
      <section className="no-print space-y-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 text-teal-700 shrink-0" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                Warna Header Kolom Raport (Pratinjau, Print &amp; PDF)
              </div>
              <p className="text-[11px] text-slate-500">
                Pilih warna kolom di bawah — otomatis ikut tercetak saat menekan Cetak maupun Unduh PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {RAPORT_COLUMN_COLOR_PRESETS.map((preset) => {
              const isSelected = activeColColor === preset.hex;
              return (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.nama}
                  aria-label={`Pilih warna kolom ${preset.nama}`}
                  onClick={() => handleSelectColumnColor(preset.hex)}
                  style={{ backgroundColor: preset.hex }}
                  className={`relative h-7 w-7 rounded-lg border transition-transform hover:scale-105 ${
                    isSelected
                      ? 'border-slate-950 ring-2 ring-slate-900 ring-offset-1'
                      : 'border-slate-300'
                  }`}
                >
                  {isSelected && (
                    <Check
                      className="mx-auto h-3.5 w-3.5"
                      style={{ color: getContrastTextColor(preset.hex) }}
                    />
                  )}
                </button>
              );
            })}

            <label className="ml-1 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-slate-500">
              <input
                type="color"
                value={activeColColor}
                onChange={(e) =>
                  setPaperForm((prev) => ({
                    ...prev,
                    warnaKolomRaport: normalizeHexColor(e.target.value, '#0F766E'),
                  }))
                }
                onBlur={(e) => handleSelectColumnColor(e.target.value)}
                aria-label="Pilih warna kustom kolom raport"
                className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[11px] uppercase tabular-nums">{activeColColor}</span>
            </label>

            {hasUnsavedPaperChanges && (
              <button
                type="button"
                disabled={savingPaper}
                onClick={() => handleSavePaper()}
                className="btn-brand inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
              >
                <Save className="h-3 w-3" />
                <span>Simpan Tampilan</span>
              </button>
            )}

            {paperSavedNotice && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                Tersimpan
              </span>
            )}
          </div>
        </div>

        {/* Kontrol Watermark Mode Cetak Raport */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <Stamp className="h-4 w-4 text-teal-700 shrink-0" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                Watermark Resmi Mode Cetak Raport
              </div>
              <p className="text-[11px] text-slate-500">
                Muncul otomatis di setiap halaman saat Cetak langsung maupun ekspor PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleWatermark}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                paperForm.watermarkAktif
                  ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {paperForm.watermarkAktif ? 'Watermark: Aktif' : 'Watermark: Nonaktif'}
            </button>

            {paperForm.watermarkAktif && (
              <>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                  {(
                    [
                      { id: 'logo_dan_teks', label: 'Logo & Teks' },
                      { id: 'teks', label: 'Teks Saja' },
                      { id: 'logo', label: 'Logo Saja' },
                    ] as { id: WatermarkTipe; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectWatermarkTipe(item.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        activeWatermarkTipe === item.id
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {activeWatermarkTipe !== 'logo' && (
                  <input
                    type="text"
                    value={paperForm.watermarkTeks}
                    onChange={(e) =>
                      setPaperForm((prev) => ({ ...prev, watermarkTeks: e.target.value }))
                    }
                    onBlur={(e) =>
                      handleSavePaper({ watermarkTeks: e.target.value.trim() })
                    }
                    placeholder={sekolah.namaSekolah || 'Teks watermark (otomatis nama sekolah)'}
                    aria-label="Teks watermark raport"
                    className="w-52 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                )}

                <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  <span>Opasitas</span>
                  <input
                    type="range"
                    min={4}
                    max={25}
                    value={activeWatermarkOpacity}
                    onChange={(e) =>
                      setPaperForm((prev) => ({
                        ...prev,
                        watermarkOpasitas: Number(e.target.value),
                      }))
                    }
                    onMouseUp={(e) =>
                      handleSavePaper({
                        watermarkOpasitas: Number((e.target as HTMLInputElement).value),
                      })
                    }
                    onTouchEnd={(e) =>
                      handleSavePaper({
                        watermarkOpasitas: Number((e.target as HTMLInputElement).value),
                      })
                    }
                    className="w-20 accent-teal-700"
                  />
                  <span className="font-mono tabular-nums">{activeWatermarkOpacity}%</span>
                </label>
              </>
            )}
          </div>
        </div>
      </section>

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
                onClick={() => handleSavePaper()}
                className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPaper ? 'Menyimpan...' : 'Simpan Pengaturan Cetak'}</span>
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
          previewTab !== 'raport' || paperForm.orientasiKertas === 'landscape'
            ? 'max-w-6xl'
            : 'max-w-4xl'
        }`}
      >
        <span>
          Format Cetak Aktif:{' '}
          <strong className="text-slate-800">{activePaperSpec.shortLabel}</strong> ·{' '}
          <strong className="text-slate-800">
            {previewTab !== 'raport' || paperForm.orientasiKertas === 'landscape'
              ? 'Lanskap (Mendatar)'
              : 'Potret (Tegak)'}
          </strong>
        </span>
        <span className="font-mono tabular-nums">
          {previewTab === 'raport'
            ? `Margin (A/B/Ki/Ka): ${paperForm.marginAtas}/${paperForm.marginBawah}/${paperForm.marginKiri}/${paperForm.marginKanan} mm`
            : previewTab === 'rekap'
            ? `Peringkat ${siswaList.length} Siswa · ${mapelList.length} Mata Pelajaran`
            : previewTab === 'keseluruhan'
            ? `Leger Keseluruhan ${siswaList.length} Siswa · ${keseluruhanMode === 'tahunan' ? 'Sem 1 & Sem 2' : sekolah.semester}`
            : `Khusus Peringkat 1–5 (${topFiveEntries.length} penerima sertifikat)`}
        </span>
      </div>

      {/* TAB 1: RAPORT SISWA */}
      {previewTab === 'raport' && (
      <article
        className={`raport-print-sheet relative overflow-hidden mx-auto rounded-xl border border-slate-300 bg-white p-8 text-slate-950 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:overflow-visible ${
          paperForm.orientasiKertas === 'landscape' ? 'max-w-5xl' : 'max-w-4xl'
        }`}
      >
        {/* Watermark Resmi Raport (Tampil pada Pratinjau & Berulang di Setiap Halaman Cetak) */}
        {paperForm.watermarkAktif && (
          <div
            aria-hidden="true"
            className="raport-watermark-layer pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
            style={{ opacity: activeWatermarkOpacity / 100 }}
          >
            <div className="relative flex flex-col items-center justify-center text-center">
              {(activeWatermarkTipe === 'logo' || activeWatermarkTipe === 'logo_dan_teks') &&
                sekolah.logoAplikasi && (
                  <img
                    src={sekolah.logoAplikasi}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-72 w-72 object-contain grayscale sm:h-80 sm:w-80"
                  />
                )}
              {(activeWatermarkTipe === 'teks' || activeWatermarkTipe === 'logo_dan_teks') && (
                <div
                  className={`${
                    activeWatermarkTipe === 'logo_dan_teks' && sekolah.logoAplikasi
                      ? 'absolute inset-0 flex flex-col items-center justify-center'
                      : 'flex flex-col items-center justify-center'
                  } -rotate-[28deg]`}
                >
                  <span className="max-w-xl text-2xl font-black uppercase tracking-[0.2em] text-slate-950 sm:text-4xl">
                    {activeWatermarkText || sekolah.namaSekolah || 'RAPORT RESMI'}
                  </span>
                  <span className="mt-2 text-xs font-bold uppercase tracking-[0.32em] text-slate-900 sm:text-sm">
                    DOKUMEN RESMI • KURIKULUM MERDEKA
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="raport-print-foreground relative z-10">
          {/* Kop Surat + Judul + Identitas (Dijaga utuh tidak terpotong halaman) */}
          <div className="raport-print-avoid">
          {/* Kop Surat Resmi Sekolah */}
          <header className="font-serif text-slate-950">
            <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3 sm:grid-cols-[72px_1fr_72px] sm:gap-4">
              <div className="flex items-center justify-center">
                {sekolah.logoAplikasi && (
                  <img
                    src={sekolah.logoAplikasi}
                    alt={`Logo Kiri ${sekolah.namaSekolah}`}
                    referrerPolicy="no-referrer"
                    className="h-16 w-14 object-contain sm:h-20 sm:w-16"
                  />
                )}
              </div>

              <div className="text-center leading-tight">
                {sekolah.kopInstansi && (
                  <div className="text-sm font-semibold uppercase tracking-wide sm:text-base">
                    {sekolah.kopInstansi}
                  </div>
                )}
                {sekolah.kopDinas && (
                  <div className="mt-0.5 text-sm font-semibold uppercase tracking-wide sm:text-base">
                    {sekolah.kopDinas}
                  </div>
                )}
                <div className="mt-0.5 text-lg font-bold uppercase tracking-wide sm:text-2xl">
                  {sekolah.namaSekolah}
                </div>
                {sekolah.alamat && (
                  <div className="mt-0.5 text-[11px] italic text-slate-950 sm:text-xs">
                    {sekolah.alamat}
                  </div>
                )}
                <div className="mt-0.5 text-[11px] sm:text-xs">
                  {sekolah.npsn && (
                    <span>
                      <strong className="font-bold">NPSN</strong> : {sekolah.npsn}
                    </span>
                  )}
                  {sekolah.emailSekolah && (
                    <span className="ml-2">
                      Email : <span className="italic">{sekolah.emailSekolah}</span>
                    </span>
                  )}
                  {sekolah.nss && <span className="ml-2">NSS : {sekolah.nss}</span>}
                </div>
                {sekolah.akreditasi && (
                  <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide">
                    TERAKREDITASI : {sekolah.akreditasi}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center">
                {sekolah.logoKopKanan && (
                  <img
                    src={sekolah.logoKopKanan}
                    alt={`Logo Kanan ${sekolah.namaSekolah}`}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 object-contain sm:h-[76px] sm:w-[76px]"
                  />
                )}
              </div>
            </div>

            <div className="mt-2.5 border-b-[3px] border-slate-950" />
            <div className="mt-[2px] border-b border-slate-950" />
          </header>

          {/* Judul Raport */}
          <div className="mt-4 text-center">
            <h2 className="text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">
              LAPORAN HASIL BELAJAR (RAPORT)
            </h2>
            <p className="mt-0.5 text-xs font-bold text-slate-900">
              KURIKULUM MERDEKA — PENDEKATAN PEMBELAJARAN MENDALAM (DEEP LEARNING)
            </p>
          </div>

          {/* Identitas Siswa */}
          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-1 text-xs text-slate-950 sm:grid-cols-2">
            <div className="flex justify-between gap-2 border-b border-slate-400 py-1">
              <span className="font-medium text-slate-800">Nama Peserta Didik</span>
              <span className="font-bold text-slate-950">{currentSiswa.namaLengkap}</span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-400 py-1">
              <span className="font-medium text-slate-800">Kelas / Fase</span>
              <span className="font-bold text-slate-950">
                {sekolah.kelas} / {sekolah.fase}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-400 py-1">
              <span className="font-medium text-slate-800">NIS / NISN</span>
              <span className="font-mono font-bold text-slate-950 tabular-nums">
                {currentSiswa.nis} / {currentSiswa.nisn}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-400 py-1">
              <span className="font-medium text-slate-800">Semester / Tahun Ajaran</span>
              <span className="font-bold text-slate-950">
                {sekolah.semester} · {sekolah.tahunAjaran}
              </span>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-400 py-1 sm:col-span-2">
              <span className="font-medium text-slate-800">Orang Tua / Wali</span>
              <span className="font-bold text-slate-950">{currentSiswa.namaOrangTua}</span>
            </div>
          </div>
        </div>

        {/* Bagian A: Intrakurikuler */}
        <section className="mt-6">
          <h3 className="raport-print-heading text-sm font-bold text-slate-950">
            A. Intrakurikuler (Capaian Kompetensi Mata Pelajaran)
          </h3>
          <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
              <colgroup>
                <col className="w-[6%]" />
                <col className="w-[26%]" />
                <col className="w-[14%]" />
                <col className="w-[54%]" />
              </colgroup>
              <thead>
                <tr style={headerCellStyle} className="raport-print-avoid">
                  <th className="border-[1.25px] border-slate-900 px-2 py-2.5 text-center font-bold">
                    No
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2.5 font-bold">
                    Mata Pelajaran
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-2 py-2.5 text-center font-bold">
                    Nilai
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2.5 font-bold">
                    Capaian Kompetensi
                  </th>
                </tr>
              </thead>
              <tbody>
                {mapelList.map((m, idx) => {
                  const rec = nilaiByMapel.get(m.id);
                  const pred = rec ? getPredikatKetercapaian(rec.nilaiAkhir, m.kktp) : null;
                  return (
                    <tr key={m.id} className="raport-print-avoid align-top bg-transparent">
                      <td className="border border-slate-900 px-2 py-2.5 text-center font-mono font-semibold text-slate-950 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-900 px-3 py-2.5 break-words">
                        <div className="font-bold text-slate-950">{m.nama}</div>
                        <div className="mt-0.5 text-[11px] font-medium text-slate-800">
                          {m.kelompok} · KKTP {m.kktp}
                        </div>
                      </td>
                      <td className="border border-slate-900 px-2 py-2.5 text-center">
                        <div className="font-mono text-sm font-extrabold text-slate-950 tabular-nums">
                          {rec ? rec.nilaiAkhir : '-'}
                        </div>
                        {pred && (
                          <div className="mt-0.5 text-[10.5px] font-semibold text-slate-900 leading-tight">
                            {pred.label}
                          </div>
                        )}
                      </td>
                      <td className="border border-slate-900 px-3 py-2.5 font-medium leading-relaxed text-slate-950 break-words">
                        {rec?.deskripsiCapaian || 'Belum ada deskripsi capaian kompetensi.'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={softCellStyle} className="raport-print-avoid font-bold text-slate-950">
                  <td colSpan={2} className="border border-slate-900 px-3 py-2 text-right">
                    Jumlah Nilai
                  </td>
                  <td className="border border-slate-900 px-2 py-2 text-center font-mono text-sm font-extrabold tabular-nums">
                    {nilaiSummary.jumlahNilai}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-medium text-slate-900">
                    Total nilai dari {nilaiSummary.mapelDinilai} mata pelajaran yang telah dinilai
                  </td>
                </tr>
                <tr style={softCellStyle} className="raport-print-avoid font-bold text-slate-950">
                  <td colSpan={2} className="border border-slate-900 px-3 py-2 text-right">
                    Rata-Rata Nilai
                  </td>
                  <td className="border border-slate-900 px-2 py-2 text-center font-mono text-sm font-extrabold tabular-nums">
                    {nilaiSummary.rataNilai.toFixed(1)}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-medium text-slate-900">
                    Rata-rata pencapaian kompetensi Intrakurikuler
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Bagian B: Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan) */}
        <section className="raport-print-avoid mt-6">
          <h3 className="raport-print-heading text-sm font-bold text-slate-950">
            B. Kokurikuler (Pembelajaran Mendalam &amp; 8 Dimensi Profil Lulusan)
          </h3>
          <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
              <colgroup>
                <col className="w-[27%]" />
                <col className="w-[23%]" />
                <col className="w-[27%]" />
                <col className="w-[23%]" />
              </colgroup>
              <thead>
                <tr style={headerCellStyle}>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                    Prinsip / Dimensi
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">Capaian</th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                    Dimensi Profil Lulusan
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">Capaian</th>
                </tr>
              </thead>
              <tbody>
                {currentDl?.programKokurikuler && (
                  <tr style={softCellStyle} className="raport-print-avoid">
                    <td colSpan={4} className="border border-slate-900 px-3 py-2 break-words">
                      <span className="font-bold text-slate-950">Program Kokurikuler: </span>
                      <span className="font-medium text-slate-950">
                        {currentDl.programKokurikuler}
                      </span>
                    </td>
                  </tr>
                )}
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Berkesadaran (Mindful)
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.berkesadaran)}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Keimanan &amp; Ketakwaan
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.keimanan)}
                  </td>
                </tr>
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Bermakna (Meaningful)
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.bermakna)}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-semibold">Kewargaan</td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.kewargaan)}
                  </td>
                </tr>
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Menggembirakan (Joyful)
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.menggembirakan)}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Penalaran Kritis
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {fmtSkala(currentDl?.penalaranKritis)}
                  </td>
                </tr>
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Kreativitas &amp; Kolaborasi
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {SKALA_DEEP_LEARNING[currentDl?.kreativitas ?? 3]?.kode} /{' '}
                    {SKALA_DEEP_LEARNING[currentDl?.kolaborasi ?? 3]?.kode}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    Kemandirian, Kesehatan &amp; Komunikasi
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                    {SKALA_DEEP_LEARNING[currentDl?.kemandirian ?? 3]?.kode} /{' '}
                    {SKALA_DEEP_LEARNING[currentDl?.kesehatan ?? 3]?.kode} /{' '}
                    {SKALA_DEEP_LEARNING[currentDl?.komunikasi ?? 3]?.kode}
                  </td>
                </tr>
                {currentDl?.catatanObservasi && (
                  <tr className="raport-print-avoid bg-transparent">
                    <td
                      colSpan={4}
                      className="border border-slate-900 px-3 py-2 leading-relaxed break-words"
                    >
                      <span className="font-bold text-slate-950">
                        Catatan Capaian Kokurikuler:{' '}
                      </span>
                      <span className="font-medium text-slate-950">
                        {currentDl.catatanObservasi}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bagian C: Ekstrakurikuler */}
        <section className="raport-print-avoid mt-6">
          <h3 className="raport-print-heading text-sm font-bold text-slate-950">
            C. Ekstrakurikuler
          </h3>
          <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
              <colgroup>
                <col className="w-[6%]" />
                <col className="w-[26%]" />
                <col className="w-[14%]" />
                <col className="w-[54%]" />
              </colgroup>
              <thead>
                <tr style={headerCellStyle} className="raport-print-avoid">
                  <th className="border-[1.25px] border-slate-900 px-2 py-2.5 text-center font-bold">
                    No
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2.5 font-bold">
                    Kegiatan Ekstrakurikuler
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-2 py-2.5 text-center font-bold">
                    Predikat
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2.5 font-bold">
                    Keterangan / Capaian
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentEkskul.length > 0 ? (
                  currentEkskul.map((ek, idx) => (
                    <tr key={ek.id} className="raport-print-avoid align-top bg-transparent">
                      <td className="border border-slate-900 px-2 py-2 text-center font-mono font-semibold tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-900 px-3 py-2 font-bold text-slate-950 break-words">
                        {ek.namaKegiatan}
                      </td>
                      <td className="border border-slate-900 px-2 py-2 text-center font-bold text-slate-950">
                        {ek.predikat}
                      </td>
                      <td className="border border-slate-900 px-3 py-2 font-medium leading-relaxed text-slate-950 break-words">
                        {ek.keterangan || '-'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr className="raport-print-avoid bg-transparent">
                    <td className="border border-slate-900 px-2 py-2 text-center font-mono font-semibold">
                      1
                    </td>
                    <td className="border border-slate-900 px-3 py-2 font-medium text-slate-950" colSpan={3}>
                      {currentSiswa.ekstrakurikuler || 'Belum ada kegiatan ekstrakurikuler tercatat.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bagian D: Ketidakhadiran & Catatan Wali Kelas */}
        <section className="raport-print-avoid mt-6 text-xs text-slate-950">
          <h3 className="raport-print-heading text-sm font-bold text-slate-950">
            D. Ketidakhadiran &amp; Catatan Wali Kelas
          </h3>
          <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
              <colgroup>
                <col className="w-[32%]" />
                <col className="w-[68%]" />
              </colgroup>
              <thead>
                <tr style={headerCellStyle}>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                    Aspek Evaluasi
                  </th>
                  <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                    Keterangan / Catatan
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td style={softCellStyle} className="border border-slate-900 px-3 py-2.5 font-bold">
                    Ketidakhadiran
                  </td>
                  <td className="border border-slate-900 px-3 py-2.5 font-mono font-semibold text-slate-950 tabular-nums">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                      <span>Sakit: {currentSiswa.sakit} hari</span>
                      <span>Izin: {currentSiswa.izin} hari</span>
                      <span>Tanpa Keterangan (Alpha): {currentSiswa.alpha} hari</span>
                    </div>
                  </td>
                </tr>
                <tr className="raport-print-avoid align-top bg-transparent">
                  <td style={softCellStyle} className="border border-slate-900 px-3 py-2.5 font-bold">
                    Catatan Wali Kelas
                  </td>
                  <td className="border border-slate-900 px-3 py-2.5 font-medium leading-relaxed text-slate-950 break-words">
                    {currentSiswa.catatanWaliKelas ||
                      currentAi?.catatanWaliKelas ||
                      'Terus pertahankan semangat belajar dan rasa ingin tahu dalam setiap kegiatan di kelas.'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Bagian E: Peringkat Kelas */}
        {currentRank && (
          <section className="raport-print-avoid mt-6 text-xs text-slate-950">
            <h3 className="raport-print-heading text-sm font-bold text-slate-950">
              E. Peringkat Kelas
            </h3>
            <div className="mt-2.5 overflow-x-auto print:overflow-visible">
              <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
                <colgroup>
                  <col className="w-[32%]" />
                  <col className="w-[68%]" />
                </colgroup>
                <thead>
                  <tr style={headerCellStyle}>
                    <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                      Peringkat Peserta Didik
                    </th>
                    <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                      Capaian Kolektif Kelas
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={softCellStyle} className="raport-print-avoid">
                    <td className="border border-slate-900 px-3 py-2.5 font-mono text-sm font-extrabold text-slate-950 tabular-nums">
                      Peringkat #{currentRank.rank} dari {currentRank.totalSiswa} siswa
                    </td>
                    <td className="border border-slate-900 px-3 py-2.5 font-medium text-slate-950">
                      Jumlah Nilai:{' '}
                      <strong className="font-mono font-bold tabular-nums">
                        {currentRank.jumlahNilai}
                      </strong>{' '}
                      · Rata-Rata:{' '}
                      <strong className="font-mono font-bold tabular-nums">
                        {currentRank.rataNilai.toFixed(1)}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Bagian F: Keputusan Kenaikan Kelas (Khusus Semester 2 / Genap) */}
        {sekolah.semesterAktif === 2 && (
          <section className="raport-print-avoid mt-6 text-xs text-slate-950">
            <h3 className="raport-print-heading text-sm font-bold text-slate-950">
              {currentRank ? 'F. Keputusan Kenaikan Kelas' : 'E. Keputusan Kenaikan Kelas'}
            </h3>
            <div className="mt-2.5 overflow-x-auto print:overflow-visible">
              <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-900 text-left text-xs text-slate-950">
                <colgroup>
                  <col className="w-[32%]" />
                  <col className="w-[68%]" />
                </colgroup>
                <thead>
                  <tr style={headerCellStyle}>
                    <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                      Keputusan Akhir Tahun
                    </th>
                    <th className="border-[1.25px] border-slate-900 px-3 py-2 font-bold">
                      Penetapan Kenaikan Kelas
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={softCellStyle} className="raport-print-avoid">
                    <td className="border border-slate-900 px-3 py-2.5 font-bold text-slate-950">
                      Status Peserta Didik
                    </td>
                    <td className="border border-slate-900 px-3 py-2.5 leading-relaxed text-slate-950">
                      <div>
                        Berdasarkan pencapaian seluruh kompetensi pada Semester 1 dan Semester 2
                        Tahun Ajaran {sekolah.tahunAjaran}, peserta didik dinyatakan:
                      </div>
                      <div className="mt-1 text-sm font-extrabold text-slate-950">
                        {currentSiswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Blok Tanda Tangan (Dijaga utuh tidak terpisah halaman) */}
        <div className="raport-print-avoid mt-9 text-xs text-slate-950">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <p className="font-medium">Mengetahui,</p>
              <p className="font-medium">Orang Tua / Wali,</p>
              <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                {currentSiswa.namaOrangTua || '( .............................. )'}
              </p>
            </div>
            <div className="text-right sm:text-left sm:pl-16">
              <p className="font-medium">{sekolah.tempatTanggalRaport}</p>
              <p className="font-medium">Wali Kelas V,</p>
              <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                {sekolah.namaWaliKelas}
              </p>
              <p className="font-mono text-[11px] font-medium text-slate-900">
                NIP. {sekolah.nipWaliKelas}
              </p>
            </div>
          </div>

          <div className="mt-8 text-center">
            <p className="font-medium">Mengetahui, Kepala Sekolah</p>
            <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
              {sekolah.namaKepalaSekolah}
            </p>
            <p className="font-mono text-[11px] font-medium text-slate-900">
              NIP. {sekolah.nipKepalaSekolah}
            </p>
          </div>
        </div>
        </div>
      </article>
      )}

      {/* TAB 2: CETAK NILAI KESELURUHAN SISWA BESERTA PERINGKAT (TABEL) */}
      {previewTab === 'rekap' && (
        <article className="raport-print-sheet relative overflow-hidden mx-auto max-w-6xl rounded-xl border border-slate-300 bg-white p-6 text-slate-950 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:overflow-visible">
          {paperForm.watermarkAktif && (
            <div
              aria-hidden="true"
              className="raport-watermark-layer pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
              style={{ opacity: activeWatermarkOpacity / 100 }}
            >
              <div className="relative flex flex-col items-center justify-center text-center">
                {(activeWatermarkTipe === 'logo' || activeWatermarkTipe === 'logo_dan_teks') &&
                  sekolah.logoAplikasi && (
                    <img
                      src={sekolah.logoAplikasi}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-72 w-72 object-contain grayscale sm:h-80 sm:w-80"
                    />
                  )}
                {(activeWatermarkTipe === 'teks' || activeWatermarkTipe === 'logo_dan_teks') && (
                  <div
                    className={`${
                      activeWatermarkTipe === 'logo_dan_teks' && sekolah.logoAplikasi
                        ? 'absolute inset-0 flex flex-col items-center justify-center'
                        : 'flex flex-col items-center justify-center'
                    } -rotate-[28deg]`}
                  >
                    <span className="max-w-xl text-2xl font-black uppercase tracking-[0.2em] text-slate-950 sm:text-4xl">
                      {activeWatermarkText || sekolah.namaSekolah || 'RAPORT RESMI'}
                    </span>
                    <span className="mt-2 text-xs font-bold uppercase tracking-[0.32em] text-slate-900 sm:text-sm">
                      DOKUMEN RESMI • KURIKULUM MERDEKA
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="raport-print-foreground relative z-10">
            <div className="raport-print-avoid">
              {/* Kop Surat Resmi Sekolah */}
              <header className="font-serif text-slate-950">
                <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3 sm:grid-cols-[72px_1fr_72px] sm:gap-4">
                  <div className="flex items-center justify-center">
                    {sekolah.logoAplikasi && (
                      <img
                        src={sekolah.logoAplikasi}
                        alt={`Logo Kiri ${sekolah.namaSekolah}`}
                        referrerPolicy="no-referrer"
                        className="h-16 w-14 object-contain sm:h-20 sm:w-16"
                      />
                    )}
                  </div>

                  <div className="text-center leading-tight">
                    {sekolah.kopInstansi && (
                      <div className="text-sm font-semibold uppercase tracking-wide sm:text-base">
                        {sekolah.kopInstansi}
                      </div>
                    )}
                    {sekolah.kopDinas && (
                      <div className="mt-0.5 text-sm font-semibold uppercase tracking-wide sm:text-base">
                        {sekolah.kopDinas}
                      </div>
                    )}
                    <div className="mt-0.5 text-lg font-bold uppercase tracking-wide sm:text-2xl">
                      {sekolah.namaSekolah}
                    </div>
                    {sekolah.alamat && (
                      <div className="mt-0.5 text-[11px] italic text-slate-950 sm:text-xs">
                        {sekolah.alamat}
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px] sm:text-xs">
                      {sekolah.npsn && (
                        <span>
                          <strong className="font-bold">NPSN</strong> : {sekolah.npsn}
                        </span>
                      )}
                      {sekolah.emailSekolah && (
                        <span className="ml-2">
                          Email : <span className="italic">{sekolah.emailSekolah}</span>
                        </span>
                      )}
                      {sekolah.nss && <span className="ml-2">NSS : {sekolah.nss}</span>}
                    </div>
                    {sekolah.akreditasi && (
                      <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide">
                        TERAKREDITASI : {sekolah.akreditasi}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center">
                    {sekolah.logoKopKanan && (
                      <img
                        src={sekolah.logoKopKanan}
                        alt={`Logo Kanan ${sekolah.namaSekolah}`}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 object-contain sm:h-[76px] sm:w-[76px]"
                      />
                    )}
                  </div>
                </div>

                <div className="mt-2.5 border-b-[3px] border-slate-950" />
                <div className="mt-[2px] border-b border-slate-950" />
              </header>

              <div className="mt-4 text-center">
                <h2 className="text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">
                  DAFTAR REKAPITULASI NILAI &amp; PERINGKAT PESERTA DIDIK
                </h2>
                <p className="mt-0.5 text-xs font-bold text-slate-800">
                  {sekolah.kelas} · {sekolah.fase} · {sekolah.semester} · Tahun Ajaran {sekolah.tahunAjaran}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse border-[1.5px] border-slate-900 text-left text-[11px] text-slate-950">
                <thead>
                  <tr style={headerCellStyle} className="raport-print-avoid">
                    <th className="w-9 border-[1.25px] border-slate-900 px-1.5 py-2 text-center font-bold">
                      No
                    </th>
                    <th className="w-20 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                      NIS
                    </th>
                    <th className="min-w-[160px] border-[1.25px] border-slate-900 px-2.5 py-2 font-bold">
                      Nama Peserta Didik
                    </th>
                    {mapelList.map((m) => (
                      <th
                        key={m.id}
                        title={m.nama}
                        className="border-[1.25px] border-slate-900 px-1.5 py-2 text-center font-mono font-bold whitespace-nowrap"
                      >
                        {m.kode}
                      </th>
                    ))}
                    <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                      Jumlah
                    </th>
                    <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                      Rata2
                    </th>
                    <th className="w-20 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                      Peringkat
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rekapOrderedSiswa.map((s, idx) => {
                    const rInfo = rankMap.get(s.id);
                    const isTopFive = Boolean(rInfo && rInfo.mapelDinilai > 0 && rInfo.rank <= 5);
                    return (
                      <tr
                        key={s.id}
                        style={isTopFive ? softCellStyle : undefined}
                        className="raport-print-avoid"
                      >
                        <td className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {s.nis}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 font-semibold text-slate-950">
                          {s.namaLengkap}
                        </td>
                        {mapelList.map((m) => {
                          const score = nilaiLookup.get(`${s.id}-${m.id}`);
                          return (
                            <td
                              key={m.id}
                              className="border border-slate-900 px-1.5 py-1.5 text-center font-mono font-semibold tabular-nums"
                            >
                              {score !== undefined ? score : '-'}
                            </td>
                          );
                        })}
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {rInfo ? rInfo.jumlahNilai : 0}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {rInfo ? rInfo.rataNilai.toFixed(2) : '0.00'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono font-extrabold tabular-nums">
                          {rInfo && rInfo.mapelDinilai > 0 ? `#${rInfo.rank}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={softCellStyle} className="raport-print-avoid font-bold text-slate-950">
                    <td colSpan={3} className="border border-slate-900 px-2.5 py-2 text-right">
                      Rata-Rata Kelas ({rekapClassSummary.counted} siswa)
                    </td>
                    {rekapClassSummary.mapelAvgs.map((avg, mIdx) => (
                      <td
                        key={mapelList[mIdx]?.id ?? mIdx}
                        className="border border-slate-900 px-1.5 py-2 text-center font-mono tabular-nums"
                      >
                        {avg}
                      </td>
                    ))}
                    <td className="border border-slate-900 px-2 py-2 text-right font-mono tabular-nums">
                      {rekapClassSummary.avgJumlah}
                    </td>
                    <td className="border border-slate-900 px-2 py-2 text-right font-mono tabular-nums">
                      {rekapClassSummary.avgRata}
                    </td>
                    <td className="border border-slate-900 px-2 py-2 text-center font-mono">
                      —
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="raport-print-avoid mt-7 grid grid-cols-2 gap-8 text-xs text-slate-950">
              <div className="pl-4">
                <p className="font-medium">Mengetahui,</p>
                <p className="font-medium">Kepala Sekolah,</p>
                <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                  {sekolah.namaKepalaSekolah}
                </p>
                <p className="font-mono text-[11px] font-medium text-slate-900">
                  NIP. {sekolah.nipKepalaSekolah}
                </p>
              </div>
              <div className="text-right sm:text-left sm:pl-24">
                <p className="font-medium">{sekolah.tempatTanggalRaport}</p>
                <p className="font-medium">Wali Kelas V,</p>
                <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                  {sekolah.namaWaliKelas}
                </p>
                <p className="font-mono text-[11px] font-medium text-slate-900">
                  NIP. {sekolah.nipWaliKelas}
                </p>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* TAB 3: REKAP NILAI KESELURUHAN SISWA (LEGER & REKAP TAHUNAN) */}
      {previewTab === 'keseluruhan' && (
        <article className="raport-print-sheet relative overflow-hidden mx-auto max-w-6xl rounded-xl border border-slate-300 bg-white p-6 text-slate-950 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0 print:overflow-visible">
          {paperForm.watermarkAktif && (
            <div
              aria-hidden="true"
              className="raport-watermark-layer pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
              style={{ opacity: activeWatermarkOpacity / 100 }}
            >
              <div className="relative flex flex-col items-center justify-center text-center">
                {(activeWatermarkTipe === 'logo' || activeWatermarkTipe === 'logo_dan_teks') &&
                  sekolah.logoAplikasi && (
                    <img
                      src={sekolah.logoAplikasi}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-72 w-72 object-contain grayscale sm:h-80 sm:w-80"
                    />
                  )}
                {(activeWatermarkTipe === 'teks' || activeWatermarkTipe === 'logo_dan_teks') && (
                  <div
                    className={`${
                      activeWatermarkTipe === 'logo_dan_teks' && sekolah.logoAplikasi
                        ? 'absolute inset-0 flex flex-col items-center justify-center'
                        : 'flex flex-col items-center justify-center'
                    } -rotate-[28deg]`}
                  >
                    <span className="max-w-xl text-2xl font-black uppercase tracking-[0.2em] text-slate-950 sm:text-4xl">
                      {activeWatermarkText || sekolah.namaSekolah || 'RAPORT RESMI'}
                    </span>
                    <span className="mt-2 text-xs font-bold uppercase tracking-[0.32em] text-slate-900 sm:text-sm">
                      DOKUMEN RESMI • KURIKULUM MERDEKA
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="raport-print-foreground relative z-10">
            <div className="raport-print-avoid">
              {/* Kop Surat Resmi Sekolah */}
              <header className="font-serif text-slate-950">
                <div className="grid grid-cols-[56px_1fr_56px] items-center gap-3 sm:grid-cols-[72px_1fr_72px] sm:gap-4">
                  <div className="flex items-center justify-center">
                    {sekolah.logoAplikasi && (
                      <img
                        src={sekolah.logoAplikasi}
                        alt={`Logo Kiri ${sekolah.namaSekolah}`}
                        referrerPolicy="no-referrer"
                        className="h-16 w-14 object-contain sm:h-20 sm:w-16"
                      />
                    )}
                  </div>

                  <div className="text-center leading-tight">
                    {sekolah.kopInstansi && (
                      <div className="text-sm font-semibold uppercase tracking-wide sm:text-base">
                        {sekolah.kopInstansi}
                      </div>
                    )}
                    {sekolah.kopDinas && (
                      <div className="mt-0.5 text-sm font-semibold uppercase tracking-wide sm:text-base">
                        {sekolah.kopDinas}
                      </div>
                    )}
                    <div className="mt-0.5 text-lg font-bold uppercase tracking-wide sm:text-2xl">
                      {sekolah.namaSekolah}
                    </div>
                    {sekolah.alamat && (
                      <div className="mt-0.5 text-[11px] italic text-slate-950 sm:text-xs">
                        {sekolah.alamat}
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px] sm:text-xs">
                      {sekolah.npsn && (
                        <span>
                          <strong className="font-bold">NPSN</strong> : {sekolah.npsn}
                        </span>
                      )}
                      {sekolah.emailSekolah && (
                        <span className="ml-2">
                          Email : <span className="italic">{sekolah.emailSekolah}</span>
                        </span>
                      )}
                      {sekolah.nss && <span className="ml-2">NSS : {sekolah.nss}</span>}
                    </div>
                    {sekolah.akreditasi && (
                      <div className="mt-0.5 text-xs font-semibold uppercase tracking-wide">
                        TERAKREDITASI : {sekolah.akreditasi}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-center">
                    {sekolah.logoKopKanan && (
                      <img
                        src={sekolah.logoKopKanan}
                        alt={`Logo Kanan ${sekolah.namaSekolah}`}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 object-contain sm:h-[76px] sm:w-[76px]"
                      />
                    )}
                  </div>
                </div>

                <div className="mt-2.5 border-b-[3px] border-slate-950" />
                <div className="mt-[2px] border-b border-slate-950" />
              </header>

              <div className="mt-4 text-center">
                <h2 className="text-base font-extrabold tracking-tight text-slate-950 sm:text-lg">
                  {keseluruhanMode === 'tahunan'
                    ? 'REKAPITULASI NILAI KESELURUHAN SISWA (SEMESTER 1 & SEMESTER 2)'
                    : 'LEGER & REKAPITULASI NILAI KESELURUHAN PESERTA DIDIK'}
                </h2>
                <p className="mt-0.5 text-xs font-bold text-slate-800">
                  {keseluruhanMode === 'tahunan'
                    ? `${sekolah.kelas} · ${sekolah.fase} · Tahun Ajaran ${sekolah.tahunAjaran}`
                    : `${sekolah.kelas} · ${sekolah.fase} · ${sekolah.semester} · Tahun Ajaran ${sekolah.tahunAjaran}`}
                </p>
              </div>
            </div>

            {keseluruhanMode === 'semester' ? (
              <div className="mt-4 overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse border-[1.5px] border-slate-900 text-left text-[11px] text-slate-950">
                  <thead>
                    <tr style={headerCellStyle} className="raport-print-avoid">
                      <th className="w-8 border-[1.25px] border-slate-900 px-1.5 py-2 text-center font-bold">
                        No
                      </th>
                      <th className="w-18 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                        NIS
                      </th>
                      <th className="min-w-[155px] border-[1.25px] border-slate-900 px-2.5 py-2 font-bold">
                        Nama Peserta Didik
                      </th>
                      <th className="w-9 border-[1.25px] border-slate-900 px-1 py-2 text-center font-bold">
                        L/P
                      </th>
                      {mapelList.map((m) => (
                        <th
                          key={m.id}
                          title={m.nama}
                          className="border-[1.25px] border-slate-900 px-1.5 py-2 text-center font-mono font-bold whitespace-nowrap"
                        >
                          {m.kode}
                        </th>
                      ))}
                      <th className="w-15 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Jumlah
                      </th>
                      <th className="w-15 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Rata2
                      </th>
                      <th className="w-8 border-[1.25px] border-slate-900 px-1 py-2 text-center font-bold" title="Sakit">
                        S
                      </th>
                      <th className="w-8 border-[1.25px] border-slate-900 px-1 py-2 text-center font-bold" title="Izin">
                        I
                      </th>
                      <th className="w-8 border-[1.25px] border-slate-900 px-1 py-2 text-center font-bold" title="Alpha">
                        A
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {keseluruhanSemesterStats.rows.map(({ siswa, total, avg }, idx) => (
                      <tr key={siswa.id} className="raport-print-avoid odd:bg-white even:bg-slate-50/50">
                        <td className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {siswa.nis}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 font-semibold text-slate-950">
                          {siswa.namaLengkap}
                        </td>
                        <td className="border border-slate-900 px-1 py-1.5 text-center font-mono font-semibold">
                          {siswa.jenisKelamin}
                        </td>
                        {mapelList.map((m) => {
                          const score = nilaiLookup.get(`${siswa.id}-${m.id}`);
                          return (
                            <td
                              key={m.id}
                              className="border border-slate-900 px-1.5 py-1.5 text-center font-mono font-semibold tabular-nums"
                            >
                              {score !== undefined ? score : '-'}
                            </td>
                          );
                        })}
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {total}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {avg.toFixed(2)}
                        </td>
                        <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                          {siswa.sakit}
                        </td>
                        <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                          {siswa.izin}
                        </td>
                        <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                          {siswa.alpha}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={softCellStyle} className="raport-print-avoid font-bold text-slate-950">
                      <td colSpan={4} className="border border-slate-900 px-2.5 py-1.5 text-right">
                        Rata-Rata Kelas ({keseluruhanSemesterStats.counted} siswa)
                      </td>
                      {keseluruhanSemesterStats.mapelAvgs.map((val, mIdx) => (
                        <td
                          key={`avg-${mapelList[mIdx]?.id ?? mIdx}`}
                          className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums"
                        >
                          {val}
                        </td>
                      ))}
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.avgJumlah}
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.avgRata}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                        {keseluruhanSemesterStats.sumSakit}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                        {keseluruhanSemesterStats.sumIzin}
                      </td>
                      <td className="border border-slate-900 px-1 py-1.5 text-center font-mono tabular-nums">
                        {keseluruhanSemesterStats.sumAlpha}
                      </td>
                    </tr>
                    <tr className="raport-print-avoid bg-slate-50 font-semibold text-slate-900">
                      <td colSpan={4} className="border border-slate-900 px-2.5 py-1.5 text-right">
                        Nilai Tertinggi
                      </td>
                      {keseluruhanSemesterStats.mapelMaxs.map((val, mIdx) => (
                        <td
                          key={`max-${mapelList[mIdx]?.id ?? mIdx}`}
                          className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums"
                        >
                          {val}
                        </td>
                      ))}
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.maxJumlah}
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.maxRata}
                      </td>
                      <td colSpan={3} className="border border-slate-900 px-1 py-1.5 text-center">
                        —
                      </td>
                    </tr>
                    <tr className="raport-print-avoid bg-white font-semibold text-slate-900">
                      <td colSpan={4} className="border border-slate-900 px-2.5 py-1.5 text-right">
                        Nilai Terendah
                      </td>
                      {keseluruhanSemesterStats.mapelMins.map((val, mIdx) => (
                        <td
                          key={`min-${mapelList[mIdx]?.id ?? mIdx}`}
                          className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums"
                        >
                          {val}
                        </td>
                      ))}
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.minJumlah}
                      </td>
                      <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                        {keseluruhanSemesterStats.minRata}
                      </td>
                      <td colSpan={3} className="border border-slate-900 px-1 py-1.5 text-center">
                        —
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse border-[1.5px] border-slate-900 text-left text-[11px] text-slate-950">
                  <thead>
                    <tr style={headerCellStyle} className="raport-print-avoid">
                      <th className="w-8 border-[1.25px] border-slate-900 px-1.5 py-2 text-center font-bold">
                        No
                      </th>
                      <th className="w-18 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                        NIS
                      </th>
                      <th className="min-w-[160px] border-[1.25px] border-slate-900 px-2.5 py-2 font-bold">
                        Nama Peserta Didik
                      </th>
                      <th className="w-9 border-[1.25px] border-slate-900 px-1 py-2 text-center font-bold">
                        L/P
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Jml S1
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Rata S1
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Jml S2
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Rata S2
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                        Selisih
                      </th>
                      <th className="w-20 border-[1.25px] border-slate-900 px-2 py-2 text-right font-bold">
                        Rata Tahunan
                      </th>
                      <th className="w-16 border-[1.25px] border-slate-900 px-2 py-2 text-center font-bold">
                        S/I/A
                      </th>
                      <th className="min-w-[130px] border-[1.25px] border-slate-900 px-2.5 py-2 font-bold">
                        Status Kenaikan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {keseluruhanTahunanStats.rows.map(({ siswa, j1, r1, j2, r2, delta, rYear }, idx) => (
                      <tr key={siswa.id} className="raport-print-avoid odd:bg-white even:bg-slate-50/50">
                        <td className="border border-slate-900 px-1.5 py-1.5 text-center font-mono tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {siswa.nis}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 font-semibold text-slate-950">
                          {siswa.namaLengkap}
                        </td>
                        <td className="border border-slate-900 px-1 py-1.5 text-center font-mono font-semibold">
                          {siswa.jenisKelamin}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                          {r1 !== null ? j1 : '-'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {r1 !== null ? r1.toFixed(2) : '-'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono tabular-nums">
                          {r2 !== null ? j2 : '-'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                          {r2 !== null ? r2.toFixed(2) : '-'}
                        </td>
                        <td
                          className={`border border-slate-900 px-2 py-1.5 text-center font-mono font-semibold tabular-nums ${
                            delta === null
                              ? 'text-slate-500'
                              : delta >= 0
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : '-'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-right font-mono font-extrabold tabular-nums">
                          {rYear !== null ? rYear.toFixed(2) : '-'}
                        </td>
                        <td className="border border-slate-900 px-2 py-1.5 text-center font-mono tabular-nums">
                          {siswa.sakit}/{siswa.izin}/{siswa.alpha}
                        </td>
                        <td className="border border-slate-900 px-2.5 py-1.5 font-medium text-slate-900">
                          {siswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={softCellStyle} className="raport-print-avoid font-bold text-slate-950">
                      <td colSpan={4} className="border border-slate-900 px-2.5 py-2 text-right">
                        Rata-Rata Kelas
                      </td>
                      <td className="border border-slate-900 px-2 py-2 text-right font-mono">—</td>
                      <td className="border border-slate-900 px-2 py-2 text-right font-mono tabular-nums">
                        {keseluruhanTahunanStats.avgS1}
                      </td>
                      <td className="border border-slate-900 px-2 py-2 text-right font-mono">—</td>
                      <td className="border border-slate-900 px-2 py-2 text-right font-mono tabular-nums">
                        {keseluruhanTahunanStats.avgS2}
                      </td>
                      <td className="border border-slate-900 px-2 py-2 text-center font-mono">—</td>
                      <td className="border border-slate-900 px-2 py-2 text-right font-mono tabular-nums">
                        {keseluruhanTahunanStats.avgYear}
                      </td>
                      <td colSpan={2} className="border border-slate-900 px-2 py-2 text-center">
                        —
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <div className="raport-print-avoid mt-7 grid grid-cols-2 gap-8 text-xs text-slate-950">
              <div className="pl-4">
                <p className="font-medium">Mengetahui,</p>
                <p className="font-medium">Kepala Sekolah,</p>
                <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                  {sekolah.namaKepalaSekolah}
                </p>
                <p className="font-mono text-[11px] font-medium text-slate-900">
                  NIP. {sekolah.nipKepalaSekolah}
                </p>
              </div>
              <div className="text-right sm:text-left sm:pl-24">
                <p className="font-medium">{sekolah.tempatTanggalRaport}</p>
                <p className="font-medium">Wali Kelas V,</p>
                <p className="mt-14 font-bold underline decoration-slate-400 underline-offset-4">
                  {sekolah.namaWaliKelas}
                </p>
                <p className="font-mono text-[11px] font-medium text-slate-900">
                  NIP. {sekolah.nipWaliKelas}
                </p>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* TAB 4: CETAK SERTIFIKAT KHUSUS PERINGKAT 1–5 */}
      {previewTab === 'sertifikat' && (() => {
        const activeCertColors = resolveCertificateThemeColors(certTheme, activeColColor);
        const activeCertFont = resolveCertificateFontMeta(certFont);
        const activeThemeLabel =
          CERTIFICATE_THEME_OPTIONS.find((t) => t.id === certTheme)?.label ?? 'Emas Klasik';
        const activeFrameLabel =
          CERTIFICATE_FRAME_OPTIONS.find((f) => f.id === certFrame)?.label ?? 'Ganda & Siku Klasik';

        return (
          <div className="space-y-6">
            {/* Studio Desain Sertifikat (Tema Warna, Font, Bingkai, Judul) */}
            {showCertStudio && (
              <section className="no-print mx-auto max-w-6xl space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Studio Kustomisasi Sertifikat Peringkat 1–5
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Aktif: <strong className="text-slate-700">{activeThemeLabel}</strong> ·{' '}
                      <strong className="text-slate-700">{activeCertFont.label}</strong> ·{' '}
                      <strong className="text-slate-700">{activeFrameLabel}</strong> — sinkron langsung ke pratinjau, cetak, &amp; unduhan PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCertTheme('gold');
                      setCertFont('classic-serif');
                      setCertFrame('taman-bunga');
                      setCertTitle('SERTIFIKAT PENGHARGAAN');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset Desain Standar
                  </button>
                </div>

                {/* 1. Pilihan Judul Piagam */}
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    1. Judul Utama Piagam ({CERTIFICATE_TITLE_OPTIONS.length} Pilihan)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {CERTIFICATE_TITLE_OPTIONS.map((titleOpt) => {
                      const active = certTitle === titleOpt;
                      return (
                        <button
                          key={titleOpt}
                          type="button"
                          onClick={() => setCertTitle(titleOpt)}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors ${
                            active
                              ? 'border-teal-700 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{titleOpt}</span>
                          {active && <Check className="ml-1.5 h-3.5 w-3.5 shrink-0 text-teal-700" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Pilihan 12 Tema Warna */}
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    2. Tema Warna Piagam ({CERTIFICATE_THEME_OPTIONS.length} Pilihan)
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {CERTIFICATE_THEME_OPTIONS.map((themeOpt) => {
                      const active = certTheme === themeOpt.id;
                      const swatchPrimary =
                        themeOpt.id === 'column' ? activeColColor : themeOpt.primaryHex;
                      const swatchAccent =
                        themeOpt.id === 'column' ? activeColColor : themeOpt.accentHex;
                      return (
                        <button
                          key={themeOpt.id}
                          type="button"
                          onClick={() => setCertTheme(themeOpt.id)}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all ${
                            active
                              ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex shrink-0 overflow-hidden rounded border border-slate-200">
                            <span
                              className="h-5 w-3"
                              style={{ backgroundColor: swatchPrimary }}
                            />
                            <span
                              className="h-5 w-2.5"
                              style={{ backgroundColor: swatchAccent }}
                            />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-800">
                            {themeOpt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Pilihan 10 Gaya Huruf / Font */}
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    3. Gaya Huruf &amp; Tipografi ({CERTIFICATE_FONT_OPTIONS.length} Pilihan)
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                    {CERTIFICATE_FONT_OPTIONS.map((fontOpt) => {
                      const active = certFont === fontOpt.id;
                      return (
                        <button
                          key={fontOpt.id}
                          type="button"
                          onClick={() => setCertFont(fontOpt.id)}
                          className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-all ${
                            active
                              ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-base font-bold text-slate-900"
                            style={{
                              fontFamily: fontOpt.nameFontFamily,
                              fontWeight: fontOpt.nameIsScript ? 400 : 700,
                              fontSize: fontOpt.nameIsScript ? '1.35rem' : '1rem',
                            }}
                          >
                            Aa
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11px] font-bold text-slate-900">
                              {fontOpt.label}
                            </span>
                            <span className="block truncate text-[10px] text-slate-500">
                              {fontOpt.subtitle}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Pilihan 16 Model Bingkai / Frame */}
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    4. Model Bingkai Flora &amp; Ornamen ({CERTIFICATE_FRAME_OPTIONS.length} Pilihan)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {CERTIFICATE_FRAME_OPTIONS.map((frameOpt) => {
                      const active = certFrame === frameOpt.id;
                      return (
                        <button
                          key={frameOpt.id}
                          type="button"
                          onClick={() => setCertFrame(frameOpt.id)}
                          className={`group flex flex-col rounded-lg border p-2 text-left transition-all ${
                            active
                              ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="relative aspect-[10/7] w-full overflow-hidden rounded border border-slate-100 bg-white">
                            <CertificateFrameSvg
                              frame={frameOpt.id}
                              primaryColor={activeCertColors.primaryHex}
                              accentColor={activeCertColors.accentHex}
                              compact
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                              <span
                                className="text-[8px] font-bold tracking-wider uppercase"
                                style={{ color: activeCertColors.primaryHex }}
                              >
                                SERTIFIKAT
                              </span>
                              <span
                                className="mt-1 h-[1.5px] w-10"
                                style={{ backgroundColor: activeCertColors.accentHex }}
                              />
                            </div>
                          </div>
                          <span className="mt-1.5 block truncate text-[11px] font-bold text-slate-900">
                            {frameOpt.label}
                          </span>
                          <span className="block truncate text-[10px] text-slate-500">
                            {frameOpt.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {displayedCertificates.length === 0 ? (
              <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  Belum ada data nilai untuk mencetak Sertifikat Peringkat 1–5.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Silakan isi atau generate nilai siswa pada menu Penilaian A·B·C terlebih dahulu.
                </p>
              </div>
            ) : (
              displayedCertificates.map(({ siswa, rankInfo }) => {
                const rankTitle =
                  rankInfo.rank === 1
                    ? 'JUARA I'
                    : rankInfo.rank === 2
                    ? 'JUARA II'
                    : rankInfo.rank === 3
                    ? 'JUARA III'
                    : rankInfo.rank === 4
                    ? 'HARAPAN I'
                    : 'HARAPAN II';
                const semNum = sekolah.semesterAktif === 2 ? 2 : 1;
                const cleanYear = sekolah.tahunAjaran.replace(/\s+/g, '');

                return (
                  <article
                    key={siswa.id}
                    className="raport-print-sheet raport-page-break relative mx-auto max-w-6xl overflow-hidden rounded-xl border border-slate-300 bg-white p-4 text-slate-950 sm:p-6 print:max-w-none print:rounded-none print:border-0 print:p-0"
                  >
                    {/* Kontainer Sertifikat dengan Bingkai Ornamen Terpilih */}
                    <div className="relative flex min-h-[630px] flex-col justify-between px-12 py-12 sm:aspect-[10/7] sm:px-20 sm:py-16 print:aspect-auto print:min-h-[186mm] print:px-16 print:py-14">
                      <CertificateFrameSvg
                        frame={certFrame}
                        primaryColor={activeCertColors.primaryHex}
                        accentColor={activeCertColors.accentHex}
                      />

                      {/* Watermark Logo Sekolah */}
                      {paperForm.watermarkAktif && sekolah.logoAplikasi && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center select-none opacity-[0.05]"
                        >
                          <img
                            src={sekolah.logoAplikasi}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-72 w-72 object-contain grayscale"
                          />
                        </div>
                      )}

                      {/* Header Sekolah */}
                      <div
                        className="relative z-20 flex items-center justify-between gap-4 border-b pb-3"
                        style={{ borderColor: activeCertColors.accentHex }}
                      >
                        <div className="flex w-16 items-center justify-center sm:w-20">
                          {sekolah.logoAplikasi && (
                            <img
                              src={sekolah.logoAplikasi}
                              alt={`Logo ${sekolah.namaSekolah}`}
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                            />
                          )}
                        </div>

                        <div
                          className="flex-1 text-center leading-tight"
                          style={{ fontFamily: activeCertFont.titleFontFamily }}
                        >
                          {sekolah.kopInstansi && (
                            <div className="text-xs font-bold uppercase tracking-wide sm:text-sm">
                              {sekolah.kopInstansi}
                            </div>
                          )}
                          {sekolah.kopDinas && (
                            <div className="mt-0.5 text-xs font-bold uppercase tracking-wide sm:text-sm">
                              {sekolah.kopDinas}
                            </div>
                          )}
                          <div className="mt-0.5 text-base font-extrabold uppercase tracking-wide sm:text-xl">
                            {sekolah.namaSekolah}
                          </div>
                        </div>

                        <div className="flex w-16 items-center justify-center sm:w-20">
                          {sekolah.logoKopKanan && (
                            <img
                              src={sekolah.logoKopKanan}
                              alt="Logo Tut Wuri Handayani"
                              referrerPolicy="no-referrer"
                              className="h-14 w-14 object-contain sm:h-16 sm:w-16"
                            />
                          )}
                        </div>
                      </div>

                      {/* Isi Sertifikat */}
                      <div
                        className="relative z-20 my-3 flex flex-col items-center text-center"
                        style={{ fontFamily: activeCertFont.bodyFontFamily }}
                      >
                        <h2
                          className="text-2xl font-black uppercase sm:text-4xl"
                          style={{
                            fontFamily: activeCertFont.titleFontFamily,
                            letterSpacing: activeCertFont.titleLetterSpacing,
                            color: activeCertColors.primaryHex,
                          }}
                        >
                          {certTitle}
                        </h2>
                        <p className="mt-1.5 font-mono text-xs font-semibold text-slate-600">
                          Nomor: 00{rankInfo.rank}/PRG/KLS-V/S{semNum}/{cleanYear}
                        </p>

                        <p className="mt-5 text-sm font-medium text-slate-700">
                          Diberikan dengan bangga kepada:
                        </p>

                        <div
                          className={`mt-2 text-slate-950 ${
                            activeCertFont.nameIsScript
                              ? 'text-4xl font-normal sm:text-5xl'
                              : 'text-2xl font-extrabold tracking-wide sm:text-3xl'
                          }`}
                          style={{ fontFamily: activeCertFont.nameFontFamily }}
                        >
                          {siswa.namaLengkap}
                        </div>
                        <div
                          className="mt-1.5 h-[1.5px] w-72 sm:w-96"
                          style={{ backgroundColor: activeCertColors.accentHex }}
                        />

                        <p className="mt-2 font-mono text-xs font-semibold text-slate-600 tabular-nums">
                          NIS / NISN: {siswa.nis} / {siswa.nisn} · {sekolah.kelas} ({sekolah.fase})
                        </p>

                        <p className="mt-4 max-w-2xl text-sm text-slate-700">
                          Atas prestasi akademik gemilang yang diraih pada{' '}
                          <strong className="text-slate-950">{sekolah.semester}</strong> Tahun Ajaran{' '}
                          <strong className="text-slate-950">{sekolah.tahunAjaran}</strong> sebagai:
                        </p>

                        <div
                          className="mt-3 rounded-lg px-8 py-3.5"
                          style={{
                            backgroundColor: activeCertColors.softCss,
                            border: `2px solid ${activeCertColors.accentHex}`,
                          }}
                        >
                          <div
                            className="text-lg font-extrabold tracking-wide uppercase sm:text-xl"
                            style={{
                              fontFamily: activeCertFont.titleFontFamily,
                              color: activeCertColors.primaryHex,
                            }}
                          >
                            PERINGKAT {rankInfo.rank} ({rankTitle})
                          </div>
                          <div className="mt-1 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                            Dari {rankInfo.totalSiswa} Peserta Didik · Jumlah Nilai: {rankInfo.jumlahNilai} · Rata-Rata: {rankInfo.rataNilai.toFixed(2)}
                          </div>
                        </div>

                        <p className="mt-4 max-w-2xl text-sm italic text-slate-600">
                          Semoga prestasi ini menjadi motivasi untuk terus belajar, berkarakter mulia, dan menginspirasi sesama.
                        </p>
                      </div>

                      {/* Tanda Tangan */}
                      <div
                        className="relative z-20 mt-2 grid grid-cols-2 gap-8 px-4 pb-2 text-xs text-slate-950 sm:px-10 print:px-8 print:pb-3"
                        style={{ fontFamily: activeCertFont.bodyFontFamily }}
                      >
                        <div>
                          <p className="font-medium">Mengetahui,</p>
                          <p className="font-medium">Wali Kelas V,</p>
                          <p className="mt-11 font-bold underline decoration-slate-400 underline-offset-4 sm:mt-12">
                            {sekolah.namaWaliKelas}
                          </p>
                          <p className="font-mono text-[11px] font-medium text-slate-900">
                            NIP. {sekolah.nipWaliKelas}
                          </p>
                        </div>
                        <div className="justify-self-end text-left">
                          <p className="font-medium">{sekolah.tempatTanggalRaport}</p>
                          <p className="font-medium">Kepala Sekolah,</p>
                          <p className="mt-11 font-bold underline decoration-slate-400 underline-offset-4 sm:mt-12">
                            {sekolah.namaKepalaSekolah}
                          </p>
                          <p className="font-mono text-[11px] font-medium text-slate-900">
                            NIP. {sekolah.nipKepalaSekolah}
                          </p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        );
      })()}
    </div>
  );
};

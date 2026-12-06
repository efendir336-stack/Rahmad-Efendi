import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  Siswa,
} from '../types/raport';

export type DlIndicatorKey =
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

export const DL_INDICATOR_META: {
  key: DlIndicatorKey;
  label: string;
  kelompok: 'Prinsip Deep Learning' | '8 Dimensi Profil Lulusan';
}[] = [
  { key: 'berkesadaran', label: 'Berkesadaran (Mindful)', kelompok: 'Prinsip Deep Learning' },
  { key: 'bermakna', label: 'Bermakna (Meaningful)', kelompok: 'Prinsip Deep Learning' },
  { key: 'menggembirakan', label: 'Menggembirakan (Joyful)', kelompok: 'Prinsip Deep Learning' },
  { key: 'keimanan', label: 'Keimanan & Ketakwaan', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'kewargaan', label: 'Kewargaan', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'penalaranKritis', label: 'Penalaran Kritis', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'kreativitas', label: 'Kreativitas', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'kolaborasi', label: 'Kolaborasi', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'kemandirian', label: 'Kemandirian', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'kesehatan', label: 'Kesehatan', kelompok: '8 Dimensi Profil Lulusan' },
  { key: 'komunikasi', label: 'Komunikasi', kelompok: '8 Dimensi Profil Lulusan' },
];

export interface SubjectRankInfo {
  rank: number;
  totalPeserta: number;
  nilai: number;
}

export interface StudentRankingSummary {
  siswa: Siswa;
  totalSiswa: number;
  // A. Intrakurikuler
  jumlahNilai: number;
  rataNilai: number;
  mapelDinilai: number;
  tuntasCount: number;
  rankIntrakurikuler: number;
  rankPerMapel: Record<number, SubjectRankInfo>;
  // B. Kokurikuler (Deep Learning + 8 Dimensi)
  kokurikulerSkor: number; // maks 44 (11 * 4)
  kokurikulerRata: number; // 1.00 - 4.00
  rankKokurikuler: number;
  rankPerDlIndicator: Record<DlIndicatorKey, { rank: number; skor: number; totalPeserta: number }>;
  // C. Ekstrakurikuler
  ekskulCount: number;
  ekskulSkor: number;
  ekskulRata: number; // 0 - 4
  rankEkstrakurikuler: number;
  // Kehadiran
  totalAbsen: number;
  rankKehadiran: number;
  // Gabungan (Holistik A + B + C)
  skorGabungan: number;
  rankKeseluruhan: number;
}

export interface MapelClassRanking {
  rank: number;
  mapel: MataPelajaran;
  rataRata: number;
  nilaiTertinggi: number;
  nilaiTerendah: number;
  tuntasCount: number;
  pesertaCount: number;
  tuntasPct: number;
  topSiswaNames: string[];
}

export interface DlIndicatorClassRanking {
  rank: number;
  key: DlIndicatorKey;
  label: string;
  kelompok: 'Prinsip Deep Learning' | '8 Dimensi Profil Lulusan';
  rataRata: number;
  sabCount: number; // jumlah siswa skor 4 (Sangat Berkembang)
  pesertaCount: number;
}

export interface EkskulClassRanking {
  rank: number;
  namaKegiatan: string;
  program?: ProgramKurikulum;
  jumlahPeserta: number;
  rataSkor: number;
  sangatBaikCount: number;
}

export interface ComprehensiveRankingData {
  bySiswaId: Map<number, StudentRankingSummary>;
  siswaListSortedKeseluruhan: StudentRankingSummary[];
  siswaListSortedIntrakurikuler: StudentRankingSummary[];
  siswaListSortedKokurikuler: StudentRankingSummary[];
  siswaListSortedEkstrakurikuler: StudentRankingSummary[];
  mapelRankings: MapelClassRanking[];
  mapelRankById: Map<number, MapelClassRanking>;
  dlIndicatorRankings: DlIndicatorClassRanking[];
  ekskulProgramRankings: EkskulClassRanking[];
  ekskulRankByName: Map<string, EkskulClassRanking>;
}

export function predikatEkskulToScore(predikat?: string): number {
  const p = (predikat || '').toLowerCase();
  if (p.includes('sangat baik')) return 4;
  if (p.includes('baik')) return 3;
  if (p.includes('cukup')) return 2;
  if (p.includes('perlu')) return 1;
  return 0;
}

/**
 * Competition ranking (1, 2, 2, 4) untuk daftar yang sudah terurut dari terbaik ke terendah.
 */
function assignCompetitionRanks<T>(
  items: T[],
  getScoreKey: (item: T) => string,
  setRank: (item: T, rank: number) => void
) {
  let prevKey: string | null = null;
  let currentRank = 0;
  items.forEach((item, idx) => {
    const key = getScoreKey(item);
    if (key !== prevKey) {
      currentRank = idx + 1;
      prevKey = key;
    }
    setRank(item, currentRank);
  });
}

export function computeComprehensiveRankings(params: {
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  programList?: ProgramKurikulum[];
}): ComprehensiveRankingData {
  const { siswaList, mapelList, nilaiList, deepLearningList, ekskulSiswaList, programList = [] } =
    params;

  const totalSiswa = siswaList.length;
  const mapelById = new Map(mapelList.map((m) => [m.id, m]));
  const dlBySiswa = new Map(deepLearningList.map((d) => [d.siswaId, d]));

  const ekskulBySiswa = new Map<number, EkstrakurikulerSiswaRecord[]>();
  ekskulSiswaList.forEach((ek) => {
    const arr = ekskulBySiswa.get(ek.siswaId) ?? [];
    arr.push(ek);
    ekskulBySiswa.set(ek.siswaId, arr);
  });

  const nilaiBySiswa = new Map<number, NilaiRecord[]>();
  nilaiList.forEach((n) => {
    const arr = nilaiBySiswa.get(n.siswaId) ?? [];
    arr.push(n);
    nilaiBySiswa.set(n.siswaId, arr);
  });

  const summaries: StudentRankingSummary[] = siswaList.map((siswa) => {
    const sNilai = nilaiBySiswa.get(siswa.id) ?? [];
    const activeMapelIds = new Set(mapelList.map((m) => m.id));
    const validNilai = sNilai.filter((n) => activeMapelIds.has(n.mapelId));

    const jumlahNilai = validNilai.reduce((acc, n) => acc + n.nilaiAkhir, 0);
    const mapelDinilai = validNilai.length;
    const rataNilai =
      mapelList.length > 0 && mapelDinilai > 0
        ? Number((jumlahNilai / mapelDinilai).toFixed(2))
        : 0;

    let tuntasCount = 0;
    validNilai.forEach((n) => {
      const m = mapelById.get(n.mapelId);
      if (m && n.nilaiAkhir >= m.kktp) tuntasCount += 1;
    });

    const dl = dlBySiswa.get(siswa.id);
    const kokurikulerSkor = DL_INDICATOR_META.reduce(
      (acc, ind) => acc + Number(dl ? dl[ind.key] : 3),
      0
    );
    const kokurikulerRata = Number((kokurikulerSkor / DL_INDICATOR_META.length).toFixed(2));

    const sEkskul = ekskulBySiswa.get(siswa.id) ?? [];
    let ekskulCount = sEkskul.length;
    let ekskulSkor = sEkskul.reduce((acc, ek) => acc + predikatEkskulToScore(ek.predikat), 0);

    // Fallback bila ekskul masih tercatat hanya di teks biodata siswa
    if (ekskulCount === 0 && siswa.ekstrakurikuler && siswa.ekstrakurikuler.trim()) {
      const parts = siswa.ekstrakurikuler
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      ekskulCount = parts.length;
      ekskulSkor = parts.reduce((acc, part) => acc + (predikatEkskulToScore(part) || 3), 0);
    }

    const ekskulRata = ekskulCount > 0 ? Number((ekskulSkor / ekskulCount).toFixed(2)) : 0;
    const totalAbsen = (siswa.sakit || 0) + (siswa.izin || 0) + (siswa.alpha || 0);

    // Skor gabungan holistik (skala 0–100): 70% Intrakurikuler + 20% Kokurikuler + 10% Ekstrakurikuler
    const intraNorm = rataNilai;
    const kokuNorm = (kokurikulerRata / 4) * 100;
    const ekskulNorm = ekskulCount > 0 ? Math.min(100, (ekskulRata / 4) * 85 + Math.min(3, ekskulCount) * 5) : 0;
    const skorGabungan = Number((intraNorm * 0.7 + kokuNorm * 0.2 + ekskulNorm * 0.1).toFixed(2));

    const rankPerDlIndicator = {} as Record<
      DlIndicatorKey,
      { rank: number; skor: number; totalPeserta: number }
    >;
    DL_INDICATOR_META.forEach((ind) => {
      rankPerDlIndicator[ind.key] = {
        rank: 1,
        skor: Number(dl ? dl[ind.key] : 3),
        totalPeserta: totalSiswa,
      };
    });

    return {
      siswa,
      totalSiswa,
      jumlahNilai,
      rataNilai,
      mapelDinilai,
      tuntasCount,
      rankIntrakurikuler: 1,
      rankPerMapel: {},
      kokurikulerSkor,
      kokurikulerRata,
      rankKokurikuler: 1,
      rankPerDlIndicator,
      ekskulCount,
      ekskulSkor,
      ekskulRata,
      rankEkstrakurikuler: 1,
      totalAbsen,
      rankKehadiran: 1,
      skorGabungan,
      rankKeseluruhan: 1,
    };
  });

  // 1. Peringkat Intrakurikuler (berdasarkan jumlah nilai lalu rata-rata)
  const siswaListSortedIntrakurikuler = [...summaries].sort((a, b) => {
    if (b.jumlahNilai !== a.jumlahNilai) return b.jumlahNilai - a.jumlahNilai;
    if (b.rataNilai !== a.rataNilai) return b.rataNilai - a.rataNilai;
    return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
  });
  assignCompetitionRanks(
    siswaListSortedIntrakurikuler,
    (x) => `${x.jumlahNilai}|${x.rataNilai}`,
    (x, r) => {
      x.rankIntrakurikuler = r;
    }
  );

  // 2. Peringkat Kokurikuler (Pembelajaran Mendalam & 8 Dimensi)
  const siswaListSortedKokurikuler = [...summaries].sort((a, b) => {
    if (b.kokurikulerSkor !== a.kokurikulerSkor) return b.kokurikulerSkor - a.kokurikulerSkor;
    if (b.jumlahNilai !== a.jumlahNilai) return b.jumlahNilai - a.jumlahNilai;
    return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
  });
  assignCompetitionRanks(
    siswaListSortedKokurikuler,
    (x) => `${x.kokurikulerSkor}`,
    (x, r) => {
      x.rankKokurikuler = r;
    }
  );

  // 3. Peringkat Ekstrakurikuler
  const siswaListSortedEkstrakurikuler = [...summaries].sort((a, b) => {
    if (b.ekskulSkor !== a.ekskulSkor) return b.ekskulSkor - a.ekskulSkor;
    if (b.ekskulRata !== a.ekskulRata) return b.ekskulRata - a.ekskulRata;
    return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
  });
  assignCompetitionRanks(
    siswaListSortedEkstrakurikuler,
    (x) => `${x.ekskulSkor}|${x.ekskulRata}`,
    (x, r) => {
      x.rankEkstrakurikuler = r;
    }
  );

  // 4. Peringkat Kehadiran (paling sedikit absen = #1)
  const sortedKehadiran = [...summaries].sort((a, b) => {
    if (a.totalAbsen !== b.totalAbsen) return a.totalAbsen - b.totalAbsen;
    return (a.siswa.alpha || 0) - (b.siswa.alpha || 0);
  });
  assignCompetitionRanks(
    sortedKehadiran,
    (x) => `${x.totalAbsen}|${x.siswa.alpha}`,
    (x, r) => {
      x.rankKehadiran = r;
    }
  );

  // 5. Peringkat Gabungan Keseluruhan (A + B + C)
  const siswaListSortedKeseluruhan = [...summaries].sort((a, b) => {
    if (b.skorGabungan !== a.skorGabungan) return b.skorGabungan - a.skorGabungan;
    if (b.jumlahNilai !== a.jumlahNilai) return b.jumlahNilai - a.jumlahNilai;
    return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
  });
  assignCompetitionRanks(
    siswaListSortedKeseluruhan,
    (x) => `${x.skorGabungan}`,
    (x, r) => {
      x.rankKeseluruhan = r;
    }
  );

  // 6. Peringkat Siswa di Setiap Item Mata Pelajaran & Peringkat Kelas per Mapel
  const mapelRankRaw: MapelClassRanking[] = mapelList.map((mapel) => {
    const entries = summaries
      .map((sum) => {
        const rec = (nilaiBySiswa.get(sum.siswa.id) ?? []).find((n) => n.mapelId === mapel.id);
        return {
          sum,
          hasNilai: Boolean(rec),
          nilai: rec ? rec.nilaiAkhir : -1,
        };
      })
      .filter((e) => e.hasNilai)
      .sort((a, b) => b.nilai - a.nilai);

    assignCompetitionRanks(
      entries,
      (e) => `${e.nilai}`,
      (e, r) => {
        e.sum.rankPerMapel[mapel.id] = {
          rank: r,
          totalPeserta: entries.length,
          nilai: e.nilai,
        };
      }
    );

    const pesertaCount = entries.length;
    const rataRata =
      pesertaCount > 0
        ? Number((entries.reduce((acc, e) => acc + e.nilai, 0) / pesertaCount).toFixed(1))
        : 0;
    const nilaiTertinggi = pesertaCount > 0 ? entries[0].nilai : 0;
    const nilaiTerendah = pesertaCount > 0 ? entries[pesertaCount - 1].nilai : 0;
    const tuntasCount = entries.filter((e) => e.nilai >= mapel.kktp).length;
    const tuntasPct = pesertaCount > 0 ? Math.round((tuntasCount / pesertaCount) * 100) : 0;
    const topSiswaNames =
      pesertaCount > 0
        ? entries.filter((e) => e.nilai === nilaiTertinggi).map((e) => e.sum.siswa.namaLengkap)
        : [];

    return {
      rank: 1,
      mapel,
      rataRata,
      nilaiTertinggi,
      nilaiTerendah,
      tuntasCount,
      pesertaCount,
      tuntasPct,
      topSiswaNames,
    };
  });

  const mapelRankings = [...mapelRankRaw].sort((a, b) => {
    if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
    if (b.tuntasPct !== a.tuntasPct) return b.tuntasPct - a.tuntasPct;
    return a.mapel.urutan - b.mapel.urutan;
  });
  assignCompetitionRanks(
    mapelRankings,
    (m) => `${m.rataRata}|${m.tuntasPct}`,
    (m, r) => {
      m.rank = r;
    }
  );
  const mapelRankById = new Map(mapelRankings.map((m) => [m.mapel.id, m]));

  // 7. Peringkat Siswa per Indikator Kokurikuler & Peringkat Kelas per Indikator
  const dlIndicatorRaw: DlIndicatorClassRanking[] = DL_INDICATOR_META.map((ind) => {
    const entries = [...summaries].sort(
      (a, b) => b.rankPerDlIndicator[ind.key].skor - a.rankPerDlIndicator[ind.key].skor
    );
    assignCompetitionRanks(
      entries,
      (x) => `${x.rankPerDlIndicator[ind.key].skor}`,
      (x, r) => {
        x.rankPerDlIndicator[ind.key].rank = r;
      }
    );

    const totalSkor = entries.reduce((acc, x) => acc + x.rankPerDlIndicator[ind.key].skor, 0);
    const sabCount = entries.filter((x) => x.rankPerDlIndicator[ind.key].skor === 4).length;
    return {
      rank: 1,
      key: ind.key,
      label: ind.label,
      kelompok: ind.kelompok,
      rataRata: totalSiswa > 0 ? Number((totalSkor / totalSiswa).toFixed(2)) : 0,
      sabCount,
      pesertaCount: totalSiswa,
    };
  });

  const dlIndicatorRankings = [...dlIndicatorRaw].sort((a, b) => {
    if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
    return b.sabCount - a.sabCount;
  });
  assignCompetitionRanks(
    dlIndicatorRankings,
    (d) => `${d.rataRata}|${d.sabCount}`,
    (d, r) => {
      d.rank = r;
    }
  );

  // 8. Peringkat Kegiatan Ekstrakurikuler di Kelas
  const ekskulPrograms = programList.filter((p) => p.jenis === 'Ekstrakurikuler');
  const ekskulGrouped = new Map<
    string,
    { namaKegiatan: string; scores: number[]; sabCount: number }
  >();

  ekskulPrograms.forEach((p) => {
    ekskulGrouped.set(p.nama.toLowerCase(), {
      namaKegiatan: p.nama,
      scores: [],
      sabCount: 0,
    });
  });

  ekskulSiswaList.forEach((ek) => {
    const key = ek.namaKegiatan.trim().toLowerCase();
    if (!key) return;
    const entry = ekskulGrouped.get(key) ?? {
      namaKegiatan: ek.namaKegiatan.trim(),
      scores: [],
      sabCount: 0,
    };
    const sc = predikatEkskulToScore(ek.predikat);
    entry.scores.push(sc);
    if (sc === 4) entry.sabCount += 1;
    ekskulGrouped.set(key, entry);
  });

  const ekskulProgramRankings: EkskulClassRanking[] = Array.from(ekskulGrouped.values())
    .map((g) => {
      const jumlahPeserta = g.scores.length;
      const rataSkor =
        jumlahPeserta > 0
          ? Number((g.scores.reduce((a, b) => a + b, 0) / jumlahPeserta).toFixed(2))
          : 0;
      const program = ekskulPrograms.find(
        (p) => p.nama.toLowerCase() === g.namaKegiatan.toLowerCase()
      );
      return {
        rank: 1,
        namaKegiatan: g.namaKegiatan,
        program,
        jumlahPeserta,
        rataSkor,
        sangatBaikCount: g.sabCount,
      };
    })
    .sort((a, b) => {
      if (b.jumlahPeserta !== a.jumlahPeserta) return b.jumlahPeserta - a.jumlahPeserta;
      if (b.rataSkor !== a.rataSkor) return b.rataSkor - a.rataSkor;
      return a.namaKegiatan.localeCompare(b.namaKegiatan, 'id');
    });

  assignCompetitionRanks(
    ekskulProgramRankings,
    (e) => `${e.jumlahPeserta}|${e.rataSkor}`,
    (e, r) => {
      e.rank = r;
    }
  );
  const ekskulRankByName = new Map(
    ekskulProgramRankings.map((e) => [e.namaKegiatan.toLowerCase(), e])
  );

  const bySiswaId = new Map(summaries.map((s) => [s.siswa.id, s]));

  return {
    bySiswaId,
    siswaListSortedKeseluruhan,
    siswaListSortedIntrakurikuler,
    siswaListSortedKokurikuler,
    siswaListSortedEkstrakurikuler,
    mapelRankings,
    mapelRankById,
    dlIndicatorRankings,
    ekskulProgramRankings,
    ekskulRankByName,
  };
}

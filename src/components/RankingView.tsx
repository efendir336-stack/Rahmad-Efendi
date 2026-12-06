import React, { useMemo, useState } from 'react';
import { Award, FileSpreadsheet, FileText, Medal, Trophy } from 'lucide-react';
import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  SemesterNumber,
  Siswa,
  getPredikatKetercapaian,
  getSemesterLabel,
} from '../types/raport';
import {
  DL_INDICATOR_META,
  DlIndicatorKey,
  computeComprehensiveRankings,
} from '../utils/rankingService';

interface RankingViewProps {
  sekolah: SekolahProfile;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  programList: ProgramKurikulum[];
  nilaiList: NilaiRecord[];
  allNilaiList: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  onOpenRaport: (siswaId: number) => void;
  onExportExcel: () => void;
}

type RankingTab = 'keseluruhan' | 'intrakurikuler' | 'kokurikuler' | 'ekskul-kehadiran';

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-xs font-bold text-amber-800 tabular-nums">
        <Trophy className="h-3 w-3 text-amber-600" />
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 tabular-nums">
        <Medal className="h-3 w-3 text-slate-500" />
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 font-mono text-xs font-bold text-orange-800 tabular-nums">
        <Award className="h-3 w-3 text-orange-600" />
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 tabular-nums">
      #{rank}
    </span>
  );
}

export const RankingView: React.FC<RankingViewProps> = ({
  sekolah,
  activeSemester,
  siswaList,
  mapelList,
  programList,
  nilaiList,
  allNilaiList,
  deepLearningList,
  ekskulSiswaList,
  onOpenRaport,
  onExportExcel,
}) => {
  const [activeTab, setActiveTab] = useState<RankingTab>('keseluruhan');
  const [selectedMapelId, setSelectedMapelId] = useState<number | 'ALL'>('ALL');
  const [selectedDlKey, setSelectedDlKey] = useState<DlIndicatorKey | 'ALL'>('ALL');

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

  // Hitung peringkat perbandingan Semester 1 vs 2 bila tersedia
  const sem1RankBySiswa = useMemo(() => {
    const map = new Map<number, number>();
    const s1Nilai = allNilaiList.filter((n) => n.semester === 1);
    if (s1Nilai.length === 0) return map;
    const s1 = computeComprehensiveRankings({
      siswaList,
      mapelList,
      nilaiList: s1Nilai,
      deepLearningList: [],
      ekskulSiswaList: [],
      programList: [],
    });
    s1.siswaListSortedIntrakurikuler.forEach((item) => {
      map.set(item.siswa.id, item.rankIntrakurikuler);
    });
    return map;
  }, [allNilaiList, siswaList, mapelList]);

  const top3 = rankings.siswaListSortedKeseluruhan.slice(0, 3);

  const intraRows = useMemo(() => {
    if (selectedMapelId === 'ALL') {
      return rankings.siswaListSortedIntrakurikuler;
    }
    return [...rankings.siswaListSortedIntrakurikuler].sort((a, b) => {
      const ra = a.rankPerMapel[selectedMapelId]?.rank ?? 999;
      const rb = b.rankPerMapel[selectedMapelId]?.rank ?? 999;
      if (ra !== rb) return ra - rb;
      return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
    });
  }, [rankings, selectedMapelId]);

  const kokuRows = useMemo(() => {
    if (selectedDlKey === 'ALL') {
      return rankings.siswaListSortedKokurikuler;
    }
    return [...rankings.siswaListSortedKokurikuler].sort((a, b) => {
      const ra = a.rankPerDlIndicator[selectedDlKey]?.rank ?? 999;
      const rb = b.rankPerDlIndicator[selectedDlKey]?.rank ?? 999;
      if (ra !== rb) return ra - rb;
      return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
    });
  }, [rankings, selectedDlKey]);

  const disiplinSorted = useMemo(
    () =>
      [...rankings.siswaListSortedKeseluruhan].sort((a, b) => {
        if (a.rankKehadiran !== b.rankKehadiran) return a.rankKehadiran - b.rankKehadiran;
        return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
      }),
    [rankings]
  );

  if (siswaList.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white/95 p-10 text-center text-sm text-slate-500">
        Belum ada data siswa untuk diperingkat.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Peringkat &amp; Ranking Semua Item
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {sekolah.kelas} · {getSemesterLabel(activeSemester)} · {sekolah.tahunAjaran} — Peringkat menyeluruh untuk gabungan A+B+C, setiap mata pelajaran, 11 indikator Deep Learning, ekstrakurikuler, dan kehadiran.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
          <span>Ekspor Leger &amp; Ranking (.xlsx)</span>
        </button>
      </div>

      {/* Podium Top 3 Keseluruhan */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {top3.map((item, idx) => {
          const badgeTheme =
            idx === 0
              ? 'border-amber-200 bg-amber-50/40'
              : idx === 1
              ? 'border-slate-200 bg-slate-50/60'
              : 'border-orange-200 bg-orange-50/35';
          return (
            <div
              key={item.siswa.id}
              className={`rounded-xl border p-5 bg-white/95 backdrop-blur-xs ${badgeTheme}`}
            >
              <div className="flex items-start justify-between gap-2">
                <RankBadge rank={item.rankKeseluruhan} />
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  Skor Gabungan: <strong className="text-slate-900">{item.skorGabungan.toFixed(1)}</strong>
                </span>
              </div>
              <h2 className="mt-3 text-base font-bold text-slate-900 truncate">
                {item.siswa.namaLengkap}
              </h2>
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                NIS {item.siswa.nis} · Rata-rata Mapel {item.rataNilai.toFixed(1)}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-[11px]">
                <div>
                  <span className="text-slate-500">Intra</span>
                  <div className="font-mono font-bold text-slate-900">
                    #{item.rankIntrakurikuler}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Kokurikuler</span>
                  <div className="font-mono font-bold text-slate-900">
                    #{item.rankKokurikuler}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Ekskul</span>
                  <div className="font-mono font-bold text-slate-900">
                    #{item.rankEkstrakurikuler}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tab Navigasi Kategori Ranking */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'keseluruhan', label: 'Gabungan Semua Item (A+B+C)' },
            { id: 'intrakurikuler', label: 'A. Per Mata Pelajaran' },
            { id: 'kokurikuler', label: 'B. Kokurikuler & 8 Dimensi' },
            { id: 'ekskul-kehadiran', label: 'C. Ekstrakurikuler & Kehadiran' },
          ] as { id: RankingTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'btn-brand shadow-xs'
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GABUNGAN SEMUA ITEM */}
      {activeTab === 'keseluruhan' && (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Klasemen Peringkat Siswa — Seluruh Pilar (A · B · C)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Skor Gabungan dihitung dari 70% Intrakurikuler + 20% Kokurikuler (Deep Learning &amp; 8 Dimensi) + 10% Ekstrakurikuler.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="px-4 py-3 text-center">Rank Akhir</th>
                    <th className="px-4 py-3">Peserta Didik</th>
                    <th className="px-3 py-3 text-right">Jumlah</th>
                    <th className="px-3 py-3 text-right">Rata-Rata</th>
                    <th className="px-3 py-3 text-center">Rank Intra</th>
                    <th className="px-3 py-3 text-center">Rank Koku</th>
                    <th className="px-3 py-3 text-center">Rank Ekskul</th>
                    <th className="px-3 py-3 text-center">Rank Hadir</th>
                    {activeSemester === 2 && <th className="px-3 py-3 text-center">Sem 1 → 2</th>}
                    <th className="px-4 py-3 text-right">Skor Gabungan</th>
                    <th className="px-4 py-3 text-right">Raport</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rankings.siswaListSortedKeseluruhan.map((item) => {
                    const prevRankSem1 = sem1RankBySiswa.get(item.siswa.id);
                    const deltaRank =
                      prevRankSem1 !== undefined ? prevRankSem1 - item.rankIntrakurikuler : null;
                    return (
                      <tr key={item.siswa.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 text-center">
                          <RankBadge rank={item.rankKeseluruhan} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{item.siswa.namaLengkap}</div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                            NIS {item.siswa.nis} · {item.tuntasCount}/{item.mapelDinilai} tuntas
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {item.jumlahNilai}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {item.rataNilai.toFixed(1)}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold text-teal-700 tabular-nums">
                          #{item.rankIntrakurikuler}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold text-slate-700 tabular-nums">
                          #{item.rankKokurikuler}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-semibold text-slate-700 tabular-nums">
                          #{item.rankEkstrakurikuler}
                        </td>
                        <td className="px-3 py-3 text-center font-mono text-slate-600 tabular-nums">
                          #{item.rankKehadiran}
                        </td>
                        {activeSemester === 2 && (
                          <td className="px-3 py-3 text-center font-mono text-[11px] tabular-nums">
                            {prevRankSem1 !== undefined ? (
                              <span
                                className={
                                  deltaRank && deltaRank > 0
                                    ? 'font-semibold text-emerald-700'
                                    : deltaRank && deltaRank < 0
                                    ? 'font-semibold text-rose-700'
                                    : 'text-slate-600'
                                }
                              >
                                #{prevRankSem1} → #{item.rankIntrakurikuler}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {item.skorGabungan.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenRaport(item.siswa.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-teal-600 hover:text-teal-700"
                          >
                            <FileText className="h-3 w-3" />
                            Raport
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Matriks Peringkat Per Item Mata Pelajaran */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Matriks Peringkat Siswa di Setiap Mata Pelajaran
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Menampilkan nilai dan posisi peringkat siswa pada masing-masing mata pelajaran.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="px-4 py-2.5">Rank Kelas</th>
                    <th className="px-4 py-2.5 min-w-[160px]">Nama Siswa</th>
                    {mapelList.map((m) => (
                      <th key={m.id} className="px-2.5 py-2.5 text-center font-mono">
                        {m.kode}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rankings.siswaListSortedIntrakurikuler.map((item) => (
                    <tr key={item.siswa.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <RankBadge rank={item.rankIntrakurikuler} />
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {item.siswa.namaLengkap}
                      </td>
                      {mapelList.map((m) => {
                        const info = item.rankPerMapel[m.id];
                        return (
                          <td
                            key={m.id}
                            className="px-2.5 py-2.5 text-center font-mono tabular-nums"
                          >
                            {info ? (
                              <div>
                                <span className="font-semibold text-slate-900">{info.nilai}</span>
                                <span
                                  className={`ml-1 text-[10px] ${
                                    info.rank <= 3
                                      ? 'font-bold text-teal-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  (#{info.rank})
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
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
      )}

      {/* TAB 2: PER MATA PELAJARAN (INTRAKURIKULER) */}
      {activeTab === 'intrakurikuler' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Kiri: Peringkat Siswa per Mapel terpilih */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs lg:col-span-7">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Peringkat Siswa Intrakurikuler
                </h2>
                <p className="text-xs text-slate-500">
                  Pilih semua mata pelajaran atau mata pelajaran tertentu
                </p>
              </div>
              <select
                value={selectedMapelId}
                onChange={(e) =>
                  setSelectedMapelId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="ALL">Semua Mapel (Total &amp; Rata-Rata)</option>
                {mapelList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.kode} — {m.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="px-4 py-3">Peringkat</th>
                    <th className="px-4 py-3">Peserta Didik</th>
                    <th className="px-4 py-3 text-right">
                      {selectedMapelId === 'ALL' ? 'Jumlah / Rata-Rata' : 'Nilai Akhir'}
                    </th>
                    <th className="px-4 py-3">Status Ketercapaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {intraRows.map((item) => {
                    const mapelObj =
                      selectedMapelId === 'ALL'
                        ? null
                        : mapelList.find((m) => m.id === selectedMapelId);
                    const subRank =
                      selectedMapelId === 'ALL' ? null : item.rankPerMapel[selectedMapelId];
                    const rank =
                      selectedMapelId === 'ALL'
                        ? item.rankIntrakurikuler
                        : subRank?.rank ?? item.totalSiswa;
                    const scoreVal =
                      selectedMapelId === 'ALL' ? item.rataNilai : subRank?.nilai ?? 0;
                    const pred = getPredikatKetercapaian(scoreVal, mapelObj?.kktp ?? 75);

                    return (
                      <tr key={item.siswa.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <RankBadge rank={rank} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{item.siswa.namaLengkap}</div>
                          <div className="font-mono text-[11px] text-slate-500">NIS {item.siswa.nis}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {selectedMapelId === 'ALL' ? (
                            <div>
                              <span className="font-bold text-slate-900">{item.jumlahNilai}</span>
                              <span className="ml-1.5 text-slate-500">
                                ({item.rataNilai.toFixed(1)})
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm font-bold text-slate-900">
                              {subRank ? subRank.nilai : '-'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-700">{pred.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kanan: Peringkat Mata Pelajaran di Kelas */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs lg:col-span-5">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Peringkat Capaian per Mata Pelajaran
              </h2>
              <p className="text-xs text-slate-500">
                Urutan mata pelajaran berdasarkan rata-rata kelas tertinggi
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {rankings.mapelRankings.map((mr) => (
                <div
                  key={mr.mapel.id}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <RankBadge rank={mr.rank} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {mr.mapel.nama}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {mr.tuntasPct}% tuntas KKTP {mr.mapel.kktp}
                        {mr.topSiswaNames.length > 0 &&
                          ` · Tertinggi: ${mr.topSiswaNames[0]} (${mr.nilaiTertinggi})`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-teal-800">{mr.rataRata.toFixed(1)}</div>
                    <div className="text-[10px] text-slate-400">Rata kelas</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: KOKURIKULER & 8 DIMENSI PROFIL LULUSAN */}
      {activeTab === 'kokurikuler' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs lg:col-span-7">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Peringkat Siswa Kokurikuler
                </h2>
                <p className="text-xs text-slate-500">
                  3 Prinsip Deep Learning + 8 Dimensi Profil Lulusan (maks. 44 poin)
                </p>
              </div>
              <select
                value={selectedDlKey}
                onChange={(e) =>
                  setSelectedDlKey(
                    e.target.value === 'ALL' ? 'ALL' : (e.target.value as DlIndicatorKey)
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="ALL">Semua 11 Indikator Kokurikuler</option>
                {DL_INDICATOR_META.map((ind) => (
                  <option key={ind.key} value={ind.key}>
                    {ind.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="px-4 py-3">Peringkat</th>
                    <th className="px-4 py-3">Peserta Didik</th>
                    <th className="px-4 py-3 text-right">
                      {selectedDlKey === 'ALL' ? 'Total Skor (44)' : 'Skor Indikator (4)'}
                    </th>
                    <th className="px-4 py-3">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {kokuRows.map((item) => {
                    const indInfo =
                      selectedDlKey === 'ALL' ? null : item.rankPerDlIndicator[selectedDlKey];
                    const rank =
                      selectedDlKey === 'ALL' ? item.rankKokurikuler : indInfo?.rank ?? 1;
                    const skalaRounded =
                      selectedDlKey === 'ALL'
                        ? Math.min(4, Math.max(1, Math.round(item.kokurikulerRata)))
                        : indInfo?.skor ?? 3;
                    const skalaMeta = SKALA_DEEP_LEARNING[skalaRounded] || SKALA_DEEP_LEARNING[3];

                    return (
                      <tr key={item.siswa.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <RankBadge rank={rank} />
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {item.siswa.namaLengkap}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {selectedDlKey === 'ALL'
                            ? `${item.kokurikulerSkor} / 44 (${item.kokurikulerRata.toFixed(2)})`
                            : `${indInfo?.skor ?? 3} / 4`}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono font-semibold text-teal-800">
                            {skalaMeta.kode}
                          </span>
                          <span className="ml-1 text-slate-500">· {skalaMeta.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kanan: Ranking 11 Indikator Kokurikuler di Kelas */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs lg:col-span-5">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Peringkat 11 Indikator Pembelajaran Mendalam
              </h2>
              <p className="text-xs text-slate-500">
                Indikator dengan rata-rata penguasaan tertinggi di kelas
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {rankings.dlIndicatorRankings.map((ind) => (
                <div
                  key={ind.key}
                  className="flex items-center justify-between gap-3 px-6 py-3 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <RankBadge rank={ind.rank} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {ind.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ind.kelompok} · {ind.sabCount}/{ind.pesertaCount} siswa SAB
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-slate-900">{ind.rataRata.toFixed(2)}</div>
                    <div className="text-[10px] text-slate-400">skala 4.00</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EKSTRAKURIKULER & KEHADIRAN */}
      {activeTab === 'ekskul-kehadiran' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Peringkat Ekstrakurikuler Siswa */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs lg:col-span-6">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Peringkat Keaktifan Ekstrakurikuler Siswa
              </h2>
              <p className="text-xs text-slate-500">
                Berdasarkan jumlah kegiatan diikuti dan bobot predikat (Sangat Baik = 4, Baik = 3)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Peserta Didik</th>
                    <th className="px-3 py-3 text-center">Kegiatan</th>
                    <th className="px-4 py-3 text-right">Skor Ekskul</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rankings.siswaListSortedEkstrakurikuler.map((item) => (
                    <tr key={item.siswa.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <RankBadge rank={item.rankEkstrakurikuler} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{item.siswa.namaLengkap}</div>
                        <div className="max-w-[200px] truncate text-[11px] text-slate-500">
                          {item.siswa.ekstrakurikuler || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-semibold text-slate-700 tabular-nums">
                        {item.ekskulCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {item.ekskulSkor}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Peringkat Program Ekskul & Peringkat Disiplin Kehadiran */}
          <div className="space-y-6 lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Peringkat Program Ekstrakurikuler Terpopuler
                </h2>
              </div>
              <div className="divide-y divide-slate-200">
                {rankings.ekskulProgramRankings.map((ek) => (
                  <div
                    key={ek.namaKegiatan}
                    className="flex items-center justify-between gap-3 px-6 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <RankBadge rank={ek.rank} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">
                          {ek.namaKegiatan}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ek.sangatBaikCount} predikat Sangat Baik
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <span className="font-bold text-slate-900">{ek.jumlahPeserta}</span>{' '}
                      <span className="text-slate-500">siswa</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Peringkat Disiplin Kehadiran Siswa
                </h2>
                <p className="text-xs text-slate-500">
                  Diurutkan dari total ketidakhadiran paling sedikit (Sakit + Izin + Alpha)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                      <th className="px-4 py-2.5">Rank</th>
                      <th className="px-4 py-2.5">Nama Siswa</th>
                      <th className="px-4 py-2.5 text-right">S / I / A (Total)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {disiplinSorted.map((item) => (
                      <tr key={item.siswa.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <RankBadge rank={item.rankKehadiran} />
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {item.siswa.namaLengkap}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                          {item.siswa.sakit} / {item.siswa.izin} / {item.siswa.alpha} (
                          <strong>{item.totalAbsen}</strong> hr)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

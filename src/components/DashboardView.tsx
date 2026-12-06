import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, FileSpreadsheet, FileText, Sparkles } from 'lucide-react';
import {
  ActiveTab,
  AiAnalisisRecord,
  DeepLearningObservasi,
  MataPelajaran,
  NilaiRecord,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  Siswa,
  getPredikatKetercapaian,
} from '../types/raport';

interface DashboardViewProps {
  sekolah: SekolahProfile;
  siswa: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  deepLearning: DeepLearningObservasi[];
  aiAnalisis: AiAnalisisRecord[];
  onNavigate: (tab: ActiveTab) => void;
  onExportExcel: () => void;
  onExportBatchPdf: () => void;
  onSelectStudentForAi: (siswaId: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  sekolah,
  siswa,
  mapel,
  nilai,
  deepLearning,
  aiAnalisis,
  onNavigate,
  onExportExcel,
  onExportBatchPdf,
  onSelectStudentForAi,
}) => {
  const stats = useMemo(() => {
    const totalExpected = siswa.length * mapel.length;
    const filled = nilai.length;
    const completionPct = totalExpected > 0 ? Math.round((filled / totalExpected) * 100) : 0;

    const avgScore =
      nilai.length > 0
        ? (nilai.reduce((acc, n) => acc + n.nilaiAkhir, 0) / nilai.length).toFixed(1)
        : '0.0';

    const mapelById = new Map(mapel.map((m) => [m.id, m]));
    let tuntasCount = 0;
    nilai.forEach((n) => {
      const m = mapelById.get(n.mapelId);
      if (m && n.nilaiAkhir >= m.kktp) tuntasCount++;
    });
    const tuntasPct = nilai.length > 0 ? Math.round((tuntasCount / nilai.length) * 100) : 0;

    return {
      totalSiswa: siswa.length,
      totalMapel: mapel.length,
      avgScore,
      completionPct,
      tuntasPct,
      aiCount: aiAnalisis.length,
    };
  }, [siswa, mapel, nilai, aiAnalisis]);

  const mapelChartData = useMemo(() => {
    return mapel.map((m) => {
      const scores = nilai.filter((n) => n.mapelId === m.id);
      const rata =
        scores.length > 0
          ? Number((scores.reduce((s, x) => s + x.nilaiAkhir, 0) / scores.length).toFixed(1))
          : 0;
      return {
        kode: m.kode,
        nama: m.nama,
        rataRata: rata,
        kktp: m.kktp,
      };
    });
  }, [mapel, nilai]);

  const studentSummaryRows = useMemo(() => {
    const mapelById = new Map(mapel.map((m) => [m.id, m]));
    return siswa.map((s) => {
      const sNilai = nilai.filter((n) => n.siswaId === s.id);
      const avg =
        sNilai.length > 0
          ? Number((sNilai.reduce((acc, n) => acc + n.nilaiAkhir, 0) / sNilai.length).toFixed(1))
          : 0;
      const belumTuntas = sNilai.filter((n) => {
        const m = mapelById.get(n.mapelId);
        return m ? n.nilaiAkhir < m.kktp : false;
      }).length;
      const dl = deepLearning.find((d) => d.siswaId === s.id);
      const dlAvg = dl
        ? Math.round((dl.berkesadaran + dl.bermakna + dl.menggembirakan) / 3)
        : 3;
      const hasAi = aiAnalisis.some((a) => a.siswaId === s.id);

      return {
        siswa: s,
        avg,
        filledCount: sNilai.length,
        belumTuntas,
        dlSkala: SKALA_DEEP_LEARNING[dlAvg] || SKALA_DEEP_LEARNING[3],
        hasAi,
      };
    });
  }, [siswa, mapel, nilai, deepLearning, aiAnalisis]);

  return (
    <div className="space-y-8">
      {/* Header Ringkasan */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {sekolah.namaSekolah} · {sekolah.kelas} ({sekolah.fase}) · {sekolah.semester} {sekolah.tahunAjaran}
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Ikhtisar Evaluasi & Raport Kelas 5
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau capaian kompetensi Kurikulum Merdeka, observasi Pembelajaran Mendalam, dan kesiapan cetak raport.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            <span>Ekspor Leger Excel</span>
          </button>
          <button
            type="button"
            onClick={onExportBatchPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4" />
            <span>Unduh Semua Raport PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Metrik Utama (Flat Single Elevation) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Peserta Didik Aktif</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.totalSiswa}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {stats.totalMapel} mata pelajaran Fase C terdaftar
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Rata-Rata Nilai Kelas</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.avgScore}
          </p>
          <p className="mt-1.5 text-xs text-teal-700">
            {stats.tuntasPct}% capaian memenuhi KKTP
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Kelengkapan Input Nilai</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.completionPct}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {nilai.length} dari {siswa.length * mapel.length} sel penilaian terisi
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Analisis AI Tersimpan</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {stats.aiCount}
            <span className="text-base font-normal text-slate-400">/{stats.totalSiswa}</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Tersimpan di SQLite lokal untuk akses offline
          </p>
        </div>
      </div>

      {/* Grafik Rata-Rata per Mata Pelajaran */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Rata-Rata Capaian per Mata Pelajaran
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan nilai akhir kelas terhadap KKTP Kurikulum Merdeka Kelas 5
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('nilai')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            <span>Buka Input Nilai</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-6 h-72 w-full">
          {mapelChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Belum ada mata pelajaran untuk ditampilkan.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mapelChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="kode"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    boxShadow: 'none',
                  }}
                />
                <Bar dataKey="rataRata" name="Rata-rata Kelas" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={38} />
                <Bar dataKey="kktp" name="Target KKTP" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Ringkasan Perkembangan Per Siswa */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Daftar Perkembangan Belajar Siswa
            </h2>
            <p className="text-xs text-slate-500">
              Status ketercapaian akademik, profil Deep Learning, dan ketersediaan analisis AI
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('siswa')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
          >
            <span>Kelola Data Siswa</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Siswa</th>
                <th className="px-4 py-3 text-right">Rata-Rata</th>
                <th className="px-4 py-3">Status Akademik</th>
                <th className="px-4 py-3">Deep Learning</th>
                <th className="px-4 py-3">Analisis AI</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {studentSummaryRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    Belum ada data siswa. Tambahkan profil siswa terlebih dahulu.
                  </td>
                </tr>
              ) : (
                studentSummaryRows.map(({ siswa: s, avg, belumTuntas, dlSkala, hasAi }) => {
                  const predikat = getPredikatKetercapaian(avg, 75);
                  const toneText =
                    predikat.tone === 'emerald'
                      ? 'text-emerald-700'
                      : predikat.tone === 'teal'
                      ? 'text-teal-700'
                      : predikat.tone === 'amber'
                      ? 'text-amber-700'
                      : 'text-rose-700';

                  return (
                    <tr key={s.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{s.namaLengkap}</div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          NIS {s.nis} · {s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {avg.toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className={`font-semibold ${toneText}`}>{predikat.label}</span>
                        {belumTuntas > 0 && (
                          <span className="ml-1.5 text-slate-500">
                            · {belumTuntas} mapel di bawah KKTP
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <span className="font-mono font-semibold text-slate-900">{dlSkala.kode}</span>
                        <span className="text-slate-500"> · {dlSkala.label}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {hasAi ? (
                          <span className="font-medium text-teal-700">Tersimpan</span>
                        ) : (
                          <span className="text-slate-400">Belum dianalisis</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectStudentForAi(s.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{hasAi ? 'Lihat AI' : 'Analisis AI'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};


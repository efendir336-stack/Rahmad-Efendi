import React, { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import { Check, Loader2, RefreshCw, Sparkles, Trophy, WifiOff } from 'lucide-react';
import {
  AiAnalisisRecord,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SekolahProfile,
  SemesterNumber,
  Siswa,
  getSemesterLabel,
} from '../types/raport';
import { useOnlineStatus } from '../hooks/usePWA';
import { computeComprehensiveRankings } from '../utils/rankingService';

interface AiAnalisisViewProps {
  sekolah: SekolahProfile;
  activeSemester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList?: EkstrakurikulerSiswaRecord[];
  programList?: ProgramKurikulum[];
  aiAnalisisList: AiAnalisisRecord[];
  selectedSiswaId: number;
  onSelectSiswa: (id: number) => void;
  onSaveAiAnalisis: (data: Omit<AiAnalisisRecord, 'id' | 'createdAt'>) => Promise<void>;
  onApplyCatatanToSiswa: (siswa: Siswa, catatan: string) => Promise<void>;
}

export const AiAnalisisView: React.FC<AiAnalisisViewProps> = ({
  sekolah,
  activeSemester,
  siswaList,
  mapelList,
  nilaiList,
  allNilaiList,
  deepLearningList,
  ekskulSiswaList = [],
  programList = [],
  aiAnalisisList,
  selectedSiswaId,
  onSelectSiswa,
  onSaveAiAnalisis,
  onApplyCatatanToSiswa,
}) => {
  const isOnline = useOnlineStatus();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [appliedToast, setAppliedToast] = useState(false);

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

  const currentDl = useMemo(
    () => deepLearningList.find((d) => d.siswaId === currentSiswa?.id),
    [deepLearningList, currentSiswa?.id]
  );

  const currentAi = useMemo(
    () => aiAnalisisList.find((a) => a.siswaId === currentSiswa?.id),
    [aiAnalisisList, currentSiswa?.id]
  );

  const radarData = useMemo(() => {
    const dl = currentDl;
    return [
      { dimensi: 'Keimanan', skor: dl?.keimanan ?? 3 },
      { dimensi: 'Kewargaan', skor: dl?.kewargaan ?? 3 },
      { dimensi: 'Kritis', skor: dl?.penalaranKritis ?? 3 },
      { dimensi: 'Kreativitas', skor: dl?.kreativitas ?? 3 },
      { dimensi: 'Kolaborasi', skor: dl?.kolaborasi ?? 3 },
      { dimensi: 'Kemandirian', skor: dl?.kemandirian ?? 3 },
      { dimensi: 'Kesehatan', skor: dl?.kesehatan ?? 3 },
      { dimensi: 'Komunikasi', skor: dl?.komunikasi ?? 3 },
    ];
  }, [currentDl]);

  const studentScores = useMemo(() => {
    if (!currentSiswa) return [];
    return mapelList.map((m) => {
      const rec = nilaiList.find((n) => n.siswaId === currentSiswa.id && n.mapelId === m.id);
      const sem1Rec =
        activeSemester === 2 && allNilaiList
          ? allNilaiList.find(
              (n) => n.siswaId === currentSiswa.id && n.mapelId === m.id && n.semester === 1
            )
          : undefined;
      return {
        mapelId: m.id,
        mapelNama: m.nama,
        kode: m.kode,
        kktp: m.kktp,
        sumatifAkhir: rec?.sumatifAkhir ?? rec?.nilaiAkhir ?? 0,
        nilaiAkhir: rec?.nilaiAkhir ?? 0,
        nilaiSem1: sem1Rec?.nilaiAkhir ?? null,
        deskripsiCapaian: rec?.deskripsiCapaian ?? '',
      };
    });
  }, [currentSiswa, mapelList, nilaiList, activeSemester, allNilaiList]);

  const handleAnalyze = async () => {
    if (!currentSiswa) return;
    if (!isOnline) {
      setErrorMsg('Perangkat sedang offline. Sambungkan ke internet untuk menjalankan analisis AI baru.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const nilaiSemester1 =
        activeSemester === 2
          ? studentScores
              .filter((sc) => sc.nilaiSem1 !== null)
              .map((sc) => ({
                mapelNama: sc.mapelNama,
                nilaiAkhir: sc.nilaiSem1 as number,
              }))
          : undefined;

      const res = await fetch('/api/ai/analyze-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sekolah,
          activeSemester,
          siswa: currentSiswa,
          nilaiList: studentScores,
          nilaiSemester1,
          deepLearning: currentDl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis AI.');
      }

      await onSaveAiAnalisis({
        siswaId: currentSiswa.id,
        semester: activeSemester,
        ringkasan: String(data.ringkasan || ''),
        kekuatanUtama: Array.isArray(data.kekuatanUtama) ? data.kekuatanUtama.map(String) : [],
        areaPenguatan: Array.isArray(data.areaPenguatan) ? data.areaPenguatan.map(String) : [],
        strategiMindful: String(data.strategiMindful || ''),
        strategiMeaningful: String(data.strategiMeaningful || ''),
        strategiJoyful: String(data.strategiJoyful || ''),
        catatanWaliKelas: String(data.catatanWaliKelas || ''),
        rekomendasiOrangTua: String(data.rekomendasiOrangTua || ''),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi AI.');
    } finally {
      setLoading(false);
    }
  };

  if (!currentSiswa) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Belum ada siswa terdaftar untuk dianalisis.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Analisis Perkembangan Siswa Berbasis AI
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {getSemesterLabel(activeSemester)} · Evaluasi otomatis nilai mapel{activeSemester === 2 ? ' (termasuk perbandingan Semester 1 vs 2)' : ''}, kehadiran, dan rubrik Pembelajaran Mendalam.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={currentSiswa.id}
            onChange={(e) => onSelectSiswa(Number(e.target.value))}
            className="min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            {siswaList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.namaLengkap} ({s.nis})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading || !isOnline}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : currentAi ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {loading
                ? 'Menganalisis Data...'
                : currentAi
                ? 'Perbarui Analisis AI'
                : 'Analisis Perkembangan AI'}
            </span>
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Anda sedang dalam mode offline. Anda tetap dapat membaca hasil analisis AI yang sudah tersimpan di SQLite lokal.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Grid Profil 8 Dimensi + Hasil Analisis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kiri: Radar 8 Dimensi Profil Lulusan */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">
            Profil 8 Dimensi Lulusan
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {currentSiswa.namaLengkap} · Skala 1 (MB) hingga 4 (SAB)
          </p>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis dataKey="dimensi" tick={{ fill: '#334155', fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 4]} tickCount={5} tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <Radar
                  name={currentSiswa.namaLengkap}
                  dataKey="skor"
                  stroke="#0F766E"
                  fill="#0F766E"
                  fillOpacity={0.22}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {currentRank && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <Trophy className="h-3.5 w-3.5 text-amber-600" />
                <span>Posisi Peringkat Siswa (Semua Item)</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                <div className="rounded border border-amber-200 bg-white px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-500">Gabungan A+B+C</div>
                  <div className="font-bold text-amber-800">
                    #{currentRank.rankKeseluruhan}/{currentRank.totalSiswa} ({currentRank.skorGabungan.toFixed(1)})
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-500">A. Intrakurikuler</div>
                  <div className="font-bold text-slate-900">
                    #{currentRank.rankIntrakurikuler}/{currentRank.totalSiswa} (Rata {currentRank.rataNilai.toFixed(1)})
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-500">B. Kokurikuler</div>
                  <div className="font-bold text-slate-900">
                    #{currentRank.rankKokurikuler}/{currentRank.totalSiswa} ({currentRank.kokurikulerSkor}/44)
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-500">C. Ekskul · Hadir</div>
                  <div className="font-bold text-slate-900">
                    #{currentRank.rankEkstrakurikuler} · #{currentRank.rankKehadiran}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700">
              Ringkasan Nilai & Peringkat Mapel ({getSemesterLabel(activeSemester)})
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {studentScores.map((sc) => {
                const delta =
                  activeSemester === 2 && sc.nilaiSem1 !== null ? sc.nilaiAkhir - sc.nilaiSem1 : null;
                const mRank = currentRank?.rankPerMapel[sc.mapelId];
                return (
                  <div
                    key={sc.kode}
                    className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs"
                  >
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-slate-600">{sc.kode}</span>
                      {mRank && (
                        <span className="rounded bg-amber-50 px-1 font-mono text-[10px] font-bold text-amber-800">
                          #{mRank.rank}
                        </span>
                      )}
                    </div>
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          sc.nilaiAkhir < sc.kktp ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {sc.nilaiAkhir}
                      </span>
                      {delta !== null && delta !== 0 && (
                        <span
                          className={`text-[10px] font-medium ${
                            delta > 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kanan: Hasil Analisis AI */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          {!currentAi ? (
            <div className="flex h-full flex-col items-center justify-center py-14 text-center">
              <Sparkles className="h-8 w-8 text-teal-700" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                Belum Ada Analisis AI untuk {currentSiswa.namaLengkap}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-600">
                Klik tombol <strong>Analisis Perkembangan AI</strong> di atas untuk menyusun evaluasi
                holistik Kurikulum Merdeka Deep Learning, rekomendasi strategi mengajar, dan draf catatan raport.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Hasil Analisis Pedagogis AI
                  </h2>
                  <span className="font-mono text-xs text-slate-500">
                    Tersimpan lokal · {new Date(currentAi.createdAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                  {currentAi.ringkasan}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-teal-800">Kekuatan Utama Siswa</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                    {currentAi.kekuatanUtama.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {idx + 1}. {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-amber-800">Area Perlu Penguatan</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                    {currentAi.areaPenguatan.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {idx + 1}. {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Strategi Deep Learning */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold text-slate-900">
                  Rekomendasi Strategi Pembelajaran Mendalam (Guru)
                </h3>
                <div className="mt-3 space-y-3 text-sm text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-900">Berkesadaran (Mindful): </span>
                    {currentAi.strategiMindful}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Bermakna (Meaningful): </span>
                    {currentAi.strategiMeaningful}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Menggembirakan (Joyful): </span>
                    {currentAi.strategiJoyful}
                  </div>
                </div>
              </div>

              {/* Draf Catatan Wali Kelas & Orang Tua */}
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Draf Catatan Wali Kelas (Siap Cetak Raport)
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        await onApplyCatatanToSiswa(currentSiswa, currentAi.catatanWaliKelas);
                        setAppliedToast(true);
                        setTimeout(() => setAppliedToast(false), 2500);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 whitespace-nowrap"
                    >
                      {appliedToast ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Diterapkan ke Raport</span>
                        </>
                      ) : (
                        <span>Terapkan ke Catatan Raport</span>
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-800">
                    {currentAi.catatanWaliKelas}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Saran Pendampingan untuk Orang Tua / Wali
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {currentAi.rekomendasiOrangTua}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

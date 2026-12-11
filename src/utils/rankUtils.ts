import { MataPelajaran, NilaiRecord, Siswa } from '../types/raport';

export interface RaportRankInfo {
  rank: number;
  totalSiswa: number;
  jumlahNilai: number;
  rataNilai: number;
  mapelDinilai: number;
}

export function computeRaportRankMap(
  siswaList: Siswa[],
  mapel: MataPelajaran[],
  nilai: NilaiRecord[]
): Map<number, RaportRankInfo> {
  const entries = siswaList.map((s) => {
    const sNilai = new Map(nilai.filter((n) => n.siswaId === s.id).map((n) => [n.mapelId, n]));
    let jumlahNilai = 0;
    let mapelDinilai = 0;
    mapel.forEach((m) => {
      const rec = sNilai.get(m.id);
      if (rec) {
        jumlahNilai += rec.nilaiAkhir;
        mapelDinilai += 1;
      }
    });
    const rataNilai = mapelDinilai > 0 ? jumlahNilai / mapelDinilai : 0;
    return { siswa: s, jumlahNilai, rataNilai, mapelDinilai };
  });

  const sorted = [...entries].sort((a, b) => {
    if (b.jumlahNilai !== a.jumlahNilai) return b.jumlahNilai - a.jumlahNilai;
    if (b.rataNilai !== a.rataNilai) return b.rataNilai - a.rataNilai;
    return a.siswa.namaLengkap.localeCompare(b.siswa.namaLengkap, 'id');
  });

  const result = new Map<number, RaportRankInfo>();
  let prevKey = '';
  let currentRank = 0;
  const totalSiswa = siswaList.length;

  sorted.forEach((item, idx) => {
    const key = `${item.jumlahNilai}-${item.rataNilai.toFixed(2)}`;
    if (key !== prevKey) {
      currentRank = idx + 1;
      prevKey = key;
    }
    result.set(item.siswa.id, {
      rank: currentRank,
      totalSiswa,
      jumlahNilai: item.jumlahNilai,
      rataNilai: item.rataNilai,
      mapelDinilai: item.mapelDinilai,
    });
  });

  return result;
}

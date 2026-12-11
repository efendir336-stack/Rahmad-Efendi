export type SemesterNumber = 1 | 2;
export type FaseKurikulum = 'Fase A' | 'Fase B' | 'Fase C';
export type PilarKurikulum = 'Intrakurikuler' | 'Kokurikuler' | 'Ekstrakurikuler';

export function getSemesterLabel(semester: SemesterNumber): string {
  return semester === 2 ? 'Semester 2 (Genap)' : 'Semester 1 (Ganjil)';
}

export function normalizeFase(raw?: string): FaseKurikulum {
  if (!raw) return 'Fase C';
  const upper = raw.toUpperCase();
  if (upper.includes('FASE A') || upper === 'A') return 'Fase A';
  if (upper.includes('FASE B') || upper === 'B') return 'Fase B';
  return 'Fase C';
}

export function getFaseDetail(fase: FaseKurikulum): string {
  if (fase === 'Fase A') return 'Fase A (Kelas I–II)';
  if (fase === 'Fase B') return 'Fase B (Kelas III–IV)';
  return 'Fase C (Kelas V–VI)';
}

export type UkuranKertas = 'A4' | 'F4' | 'Letter' | 'Legal';
export type OrientasiKertas = 'portrait' | 'landscape';

export interface PaperDimensionSpec {
  id: UkuranKertas;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SPECS: Record<UkuranKertas, PaperDimensionSpec> = {
  A4: {
    id: 'A4',
    label: 'A4 — Standar Nasional (210 × 297 mm)',
    shortLabel: 'A4 (210 × 297 mm)',
    widthMm: 210,
    heightMm: 297,
  },
  F4: {
    id: 'F4',
    label: 'F4 / Folio — Standar Raport SD (215 × 330 mm)',
    shortLabel: 'F4 / Folio (215 × 330 mm)',
    widthMm: 215,
    heightMm: 330,
  },
  Letter: {
    id: 'Letter',
    label: 'Letter / Kwarto (216 × 279 mm)',
    shortLabel: 'Letter (216 × 279 mm)',
    widthMm: 216,
    heightMm: 279,
  },
  Legal: {
    id: 'Legal',
    label: 'Legal (216 × 356 mm)',
    shortLabel: 'Legal (216 × 356 mm)',
    widthMm: 216,
    heightMm: 356,
  },
};

export function normalizeUkuranKertas(raw?: string): UkuranKertas {
  if (raw === 'F4' || raw === 'Letter' || raw === 'Legal' || raw === 'A4') {
    return raw;
  }
  return 'A4';
}

export function normalizeOrientasiKertas(raw?: string): OrientasiKertas {
  return raw === 'landscape' ? 'landscape' : 'portrait';
}

export function getPaperDimensionsMm(
  ukuran: UkuranKertas,
  orientasi: OrientasiKertas
): { widthMm: number; heightMm: number } {
  const spec = PAPER_SPECS[ukuran] ?? PAPER_SPECS.A4;
  return orientasi === 'landscape'
    ? { widthMm: spec.heightMm, heightMm: spec.widthMm }
    : { widthMm: spec.widthMm, heightMm: spec.heightMm };
}

export interface SekolahProfile {
  id: number;
  kopInstansi: string;
  kopDinas: string;
  namaSekolah: string;
  npsn: string;
  nss: string;
  emailSekolah: string;
  akreditasi: string;
  alamat: string;
  kelas: string;
  fase: string;
  semester: string;
  semesterAktif: SemesterNumber;
  tahunAjaran: string;
  namaWaliKelas: string;
  nipWaliKelas: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  tempatTanggalRaport: string;
  tempatTanggalRaportSem2: string;
  logoAplikasi: string;
  logoKopKanan: string;
  ukuranKertas: UkuranKertas;
  orientasiKertas: OrientasiKertas;
  marginAtas: number;
  marginBawah: number;
  marginKiri: number;
  marginKanan: number;
}

export interface Siswa {
  id: number;
  nis: string;
  nisn: string;
  namaLengkap: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  namaOrangTua: string;
  alamat: string;
  sakit: number;
  izin: number;
  alpha: number;
  ekstrakurikuler: string;
  catatanWaliKelas: string;
  statusKenaikan: string;
}

export interface MataPelajaran {
  id: number;
  kode: string;
  nama: string;
  kelompok: 'Wajib' | 'Muatan Lokal';
  kktp: number;
  cpFaseA: string;
  cpFaseB: string;
  cpFaseC: string;
  tujuanPembelajaran: string[];
  urutan: number;
}

export interface ProgramKurikulum {
  id: number;
  jenis: 'Kokurikuler' | 'Ekstrakurikuler';
  kode: string;
  nama: string;
  dimensiUtama: string;
  cpFaseA: string;
  cpFaseB: string;
  cpFaseC: string;
  urutan: number;
}

export interface EkstrakurikulerSiswaRecord {
  id: number;
  siswaId: number;
  semester: SemesterNumber;
  namaKegiatan: string;
  predikat: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';
  keterangan: string;
  updatedAt: string;
}

export const AGAMA_LIST = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
] as const;

export type AgamaOption = (typeof AGAMA_LIST)[number];

export function normalizeAgamaKey(raw?: string): AgamaOption {
  const s = (raw || '').trim().toLowerCase();
  if (s.includes('katolik')) return 'Katolik';
  if (s.includes('kristen') || s.includes('protestan')) return 'Kristen';
  if (s.includes('hindu')) return 'Hindu';
  if (s.includes('buddha') || s.includes('budha')) return 'Buddha';
  if (s.includes('konghucu') || s.includes('khonghucu')) return 'Konghucu';
  return 'Islam';
}

export function isMapelAgama(mapel: Pick<MataPelajaran, 'kode' | 'nama'>): boolean {
  const kode = mapel.kode.trim().toUpperCase();
  const nama = mapel.nama.trim().toLowerCase();
  return (
    kode === 'PAIBP' ||
    kode.startsWith('PAI') ||
    kode === 'PABP' ||
    nama.includes('pendidikan agama')
  );
}

export interface CapaianKompetensiTemplate {
  id: number;
  mapelId: number;
  semester: SemesterNumber;
  agama: string;
  materiPokok: string;
  capaianTuntas: string;
  capaianPenguatan: string;
  updatedAt: string;
}

export interface NilaiRecord {
  id: number;
  siswaId: number;
  mapelId: number;
  semester: SemesterNumber;
  formatif1: number;
  formatif2: number;
  formatif3: number;
  sumatifLingkup: number;
  sumatifAkhir: number;
  nilaiAkhir: number;
  deskripsiCapaian: string;
  updatedAt: string;
}

export interface DeepLearningObservasi {
  id: number;
  siswaId: number;
  semester: SemesterNumber;
  programKokurikuler: string;
  berkesadaran: number;
  bermakna: number;
  menggembirakan: number;
  keimanan: number;
  kewargaan: number;
  penalaranKritis: number;
  kreativitas: number;
  kolaborasi: number;
  kemandirian: number;
  kesehatan: number;
  komunikasi: number;
  catatanObservasi: string;
  updatedAt: string;
}

export interface AiAnalisisRecord {
  id: number;
  siswaId: number;
  semester: SemesterNumber;
  ringkasan: string;
  kekuatanUtama: string[];
  areaPenguatan: string[];
  strategiMindful: string;
  strategiMeaningful: string;
  strategiJoyful: string;
  catatanWaliKelas: string;
  rekomendasiOrangTua: string;
  createdAt: string;
}

export interface TemaTampilan {
  id: number;
  nama: string;
  kategori: string;
  deskripsi: string;
  aksenUtama: string;
  aksenGelap: string;
  aksenLembut: string;
  bgTipe: 'solid' | 'preset' | 'upload';
  bgNilai: string;
  bgOpasitas: number;
  bgBlur: number;
  isBawaan: boolean;
  isAktif: boolean;
}

export type ActiveTab =
  | 'dashboard'
  | 'siswa'
  | 'mapel'
  | 'nilai'
  | 'capaian'
  | 'ai-analisis'
  | 'raport'
  | 'tema'
  | 'android-kotlin'
  | 'pengaturan';

export function getCpByFase(
  item: { cpFaseA: string; cpFaseB: string; cpFaseC: string },
  fase: FaseKurikulum
): string {
  if (fase === 'Fase A') return item.cpFaseA;
  if (fase === 'Fase B') return item.cpFaseB;
  return item.cpFaseC;
}

export function hitungNilaiAkhir(sumatifAkhir: number): number {
  return Math.round(Math.min(100, Math.max(0, sumatifAkhir)));
}

export function getPredikatKetercapaian(nilai: number, kktp: number): {
  label: string;
  tone: 'emerald' | 'teal' | 'amber' | 'rose';
} {
  if (nilai >= 90) {
    return { label: 'Sangat Baik', tone: 'emerald' };
  }
  if (nilai >= kktp) {
    return { label: 'Tuntas', tone: 'teal' };
  }
  if (nilai >= kktp - 10) {
    return { label: 'Perlu Penguatan', tone: 'amber' };
  }
  return { label: 'Perlu Bimbingan', tone: 'rose' };
}

export const SKALA_DEEP_LEARNING: Record<number, { kode: string; label: string }> = {
  1: { kode: 'MB', label: 'Mulai Berkembang' },
  2: { kode: 'SB', label: 'Sedang Berkembang' },
  3: { kode: 'BSH', label: 'Berkembang Sesuai Harapan' },
  4: { kode: 'SAB', label: 'Sangat Berkembang' },
};

export function formatDeskripsiCapaian(
  template: Pick<CapaianKompetensiTemplate, 'materiPokok' | 'capaianTuntas' | 'capaianPenguatan'>,
  nilaiAkhir: number,
  kktp: number,
  namaMapel: string
): string {
  const tuntas = template.capaianTuntas.trim();
  const penguatan = template.capaianPenguatan.trim();
  if (!tuntas && !penguatan) {
    return `Menunjukkan perkembangan capaian pembelajaran ${namaMapel}.`;
  }
  if (nilaiAkhir >= 88) {
    return tuntas || penguatan;
  }
  if (nilaiAkhir >= kktp) {
    if (tuntas && penguatan) {
      const cleanTuntas = tuntas.replace(/\.+$/, '');
      const cleanPenguatan = penguatan.charAt(0).toLowerCase() + penguatan.slice(1);
      return `${cleanTuntas}, dan ${cleanPenguatan}`;
    }
    return tuntas || penguatan;
  }
  return penguatan || tuntas;
}

export function resolveCapaianTemplate(
  templates: CapaianKompetensiTemplate[],
  mapel: Pick<MataPelajaran, 'id' | 'kode' | 'nama'>,
  semester: SemesterNumber,
  siswaAgama?: string
): CapaianKompetensiTemplate | undefined {
  if (isMapelAgama(mapel)) {
    const targetAgama = normalizeAgamaKey(siswaAgama);
    return (
      templates.find(
        (t) =>
          t.mapelId === mapel.id &&
          t.semester === semester &&
          t.agama !== '' &&
          normalizeAgamaKey(t.agama) === targetAgama
      ) ??
      templates.find(
        (t) => t.mapelId === mapel.id && t.semester === semester && t.agama === 'Islam'
      ) ??
      templates.find((t) => t.mapelId === mapel.id && t.semester === semester)
    );
  }
  return (
    templates.find(
      (t) => t.mapelId === mapel.id && t.semester === semester && (!t.agama || t.agama === '')
    ) ?? templates.find((t) => t.mapelId === mapel.id && t.semester === semester)
  );
}

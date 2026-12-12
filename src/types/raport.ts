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

export type WatermarkTipe = 'logo_dan_teks' | 'teks' | 'logo';

export function normalizeWatermarkTipe(raw?: string): WatermarkTipe {
  if (raw === 'teks' || raw === 'logo' || raw === 'logo_dan_teks') {
    return raw;
  }
  return 'logo_dan_teks';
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
  warnaKolomRaport: string;
  watermarkAktif: boolean;
  watermarkTipe: WatermarkTipe;
  watermarkTeks: string;
  watermarkOpasitas: number;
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

export type CpFaseCAgamaMap = Partial<Record<AgamaOption, { sem1: string; sem2: string }>>;

export interface MataPelajaran {
  id: number;
  kode: string;
  nama: string;
  kelompok: 'Wajib' | 'Muatan Lokal';
  kktp: number;
  cpFaseA: string;
  cpFaseB: string;
  cpFaseC: string;
  cpFaseCSem1: string;
  cpFaseCSem2: string;
  cpFaseCAgama?: CpFaseCAgamaMap;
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
  cpFaseCSem1: string;
  cpFaseCSem2: string;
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

export const DEFAULT_CP_FASE_C_AGAMA: Record<AgamaOption, { sem1: string; sem2: string }> = {
  Islam: {
    sem1: 'Memahami pesan pokok Surah Al-Ma’un tentang kepedulian terhadap anak yatim dan kaum dhuafa, meneladani Asmaulhusna (Al-Qawiyyu, Al-Qayyum, Al-Muhyi, Al-Mumit, Al-Ba’its), memahami makna hidup lapang dengan berbagi (zakat, infak, sedekah), serta meneladani akhlak mulia dalam kehidupan sehari-hari.',
    sem2: 'Memahami pesan pokok Surah Ali Imran/64 dan Al-Baqarah/256 tentang toleransi, meyakini hikmah iman kepada Hari Akhir, menerapkan sikap persaudaraan dan saling menghargai antarumat beragama, serta memahami ketentuan ibadah haji, kurban, dan keteladanan khulafaurrasyidin.',
  },
  Kristen: {
    sem1: 'Memahami kasih dan pemeliharaan Allah dalam kehidupan keluarga dan sekolah, meneladani pelayanan Yesus Kristus yang penuh kerendahan hati, serta mempraktikkan sikap saling mengampuni, jujur, dan hidup rukun bersama sesama.',
    sem2: 'Memahami makna karya Roh Kudus dan Buah Roh (kasih, sukacita, damai sejahtera, kesabaran, kebaikan, dan penguasaan diri), bertanggung jawab menjaga kelestarian alam ciptaan Tuhan, serta melayani teman dalam keberagaman.',
  },
  Katolik: {
    sem1: 'Memahami pribadi laki-laki dan perempuan sebagai citra Allah yang sederajat dan unik, mengembangkan talenta anugerah Tuhan untuk kebaikan bersama, serta meneladani keteguhan iman tokoh-tokoh Perjanjian Lama.',
    sem2: 'Memahami karya Yesus yang mewartakan Kerajaan Allah melalui perumpamaan dan mukjizat, mengenal peran Roh Kudus dalam hidup menggereja, serta mempraktikkan nilai kejujuran, keadilan, belas kasih, dan doa harian secara sadar.',
  },
  Hindu: {
    sem1: 'Memahami Kitab Suci Weda sebagai sumber ajaran kebenaran, mendalami keyakinan Panca Sradha khususnya hukum Karma Phala dan Moksha, serta menerapkan ajaran Tri Hita Karana melalui bakti kepada Hyang Widhi, keharmonisan sesama, dan cinta lingkungan.',
    sem2: 'Memahami ajaran Catur Guru (bakti kepada orang tua, guru, pemerintah, dan Hyang Widhi), mengenal tahapan Catur Asrama, serta membiasakan Tri Kaya Parisudha (berpikir, berkata, dan berbuat baik) dalam pergaulan.',
  },
  Buddha: {
    sem1: 'Memahami riwayat agung dan sifat luhur Buddha Gotama, mendalami hukum sebab-akibat perbuatan (Karma), serta mengembangkan empat sifat luhur Brahmavihara (Metta, Karuna, Mudita, Upekkha) terhadap teman dan makhluk hidup.',
    sem2: 'Memahami dan menerapkan latihan moral Pancasila Buddhis dalam keseharian, mempraktikkan kemurahan hati (Dana), melatih kesadaran penuh (Sati) melalui ketenangan batin, serta menjaga kerukunan bermasyarakat.',
  },
  Konghucu: {
    sem1: 'Memahami ajaran Lima Sifat Mulia (Wu Chang: Ren, Yi, Li, Zhi, Xin) dalam Kitab Suci, menumbuhkan bakti tulus kepada orang tua dan guru (Xiao), serta membiasakan tata krama santun dan menepati janji di rumah maupun sekolah.',
    sem2: 'Memahami ajaran Satya dan Tepasalira (Zhong Shu) serta mengenal pokok ajaran Kitab Suci Si Shu untuk menumbuhkan sikap tenggang rasa, keadilan, dan menjaga harmoni keluarga serta sekolah.',
  },
};

export function getCpFaseCForSemester(
  item: {
    kode?: string;
    nama?: string;
    cpFaseC: string;
    cpFaseCSem1?: string;
    cpFaseCSem2?: string;
    cpFaseCAgama?: CpFaseCAgamaMap;
  },
  semester: SemesterNumber = 1,
  agama?: string
): string {
  const semKey = semester === 2 ? 'sem2' : 'sem1';
  if (item.kode && item.nama && isMapelAgama({ kode: item.kode, nama: item.nama })) {
    const agamaKey = normalizeAgamaKey(agama);
    const custom = item.cpFaseCAgama?.[agamaKey]?.[semKey]?.trim();
    if (custom) return custom;
    if (agamaKey === 'Islam') {
      const semFallback =
        semester === 2 ? item.cpFaseCSem2?.trim() : item.cpFaseCSem1?.trim();
      if (semFallback) return semFallback;
    }
    return DEFAULT_CP_FASE_C_AGAMA[agamaKey][semKey];
  }
  if (semester === 2) {
    return item.cpFaseCSem2?.trim() || item.cpFaseC?.trim() || item.cpFaseCSem1?.trim() || '';
  }
  return item.cpFaseCSem1?.trim() || item.cpFaseC?.trim() || item.cpFaseCSem2?.trim() || '';
}

export function getCpByFase(
  item: {
    kode?: string;
    nama?: string;
    cpFaseA: string;
    cpFaseB: string;
    cpFaseC: string;
    cpFaseCSem1?: string;
    cpFaseCSem2?: string;
    cpFaseCAgama?: CpFaseCAgamaMap;
  },
  fase: FaseKurikulum,
  semester: SemesterNumber = 1,
  agama?: string
): string {
  if (fase === 'Fase A') return item.cpFaseA;
  if (fase === 'Fase B') return item.cpFaseB;
  return getCpFaseCForSemester(item, semester, agama);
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

export const RAPORT_COLUMN_COLOR_PRESETS: { nama: string; hex: string }[] = [
  { nama: 'Teal Merdeka', hex: '#0F766E' },
  { nama: 'Biru Dongker', hex: '#1E3A8A' },
  { nama: 'Biru Langit', hex: '#0369A1' },
  { nama: 'Hijau Zamrud', hex: '#047857' },
  { nama: 'Abu Gelap', hex: '#1E293B' },
  { nama: 'Merah Marun', hex: '#9F1239' },
  { nama: 'Cokelat Soga', hex: '#92400E' },
  { nama: 'Ungu Indigo', hex: '#4338CA' },
  { nama: 'Hitam Klasik', hex: '#111827' },
  { nama: 'Abu Terang (Hemat Tinta)', hex: '#E2E8F0' },
];

export function normalizeHexColor(raw?: string, fallback = '#0F766E'): string {
  const cleaned = (raw || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return fallback.toUpperCase();
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const norm = normalizeHexColor(hex);
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return [r, g, b];
}

export function getContrastTextColor(hex: string): '#FFFFFF' | '#0F172A' {
  const [r, g, b] = hexToRgbTuple(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

export function getSoftTintHex(hex: string, tintRatio = 0.09): string {
  const [r, g, b] = hexToRgbTuple(hex);
  const mix = (c: number) =>
    Math.min(255, Math.max(0, Math.round(c * tintRatio + 255 * (1 - tintRatio))));
  return `#${mix(r).toString(16).padStart(2, '0')}${mix(g).toString(16).padStart(2, '0')}${mix(b)
    .toString(16)
    .padStart(2, '0')}`.toUpperCase();
}

export function getSoftTintRgba(hex: string, alpha = 0.08): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

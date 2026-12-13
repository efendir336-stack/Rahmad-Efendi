import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import {
  AiAnalisisRecord,
  CapaianKompetensiTemplate,
  CpFaseCAgamaMap,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  ProgramKurikulum,
  SekolahProfile,
  SemesterNumber,
  Siswa,
  TemaTampilan,
  formatDeskripsiCapaian,
  getSemesterLabel,
  hitungNilaiAkhir,
  isMapelAgama,
  normalizeAgamaKey,
  normalizeHexColor,
  normalizeOrientasiKertas,
  normalizeUkuranKertas,
  normalizeWatermarkTipe,
} from '../types/raport';
import {
  DEFAULT_MAPEL,
  DEFAULT_PROGRAM_KURIKULUM,
  DEFAULT_SEKOLAH,
  DEFAULT_SISWA,
  DEFAULT_TEMA,
  buildSeedCapaianKelas5,
  buildSeedDeepLearning,
  buildSeedNilai,
  parseEkskulStringToRecords,
} from './seedData';

const IDB_NAME = 'RaportKu5SQLiteDB';
const IDB_STORE = 'sqlite_files';
const IDB_KEY = 'raportku_kelas5.sqlite';
const SEKOLAH_SNAPSHOT_KEY = 'raportku5_sekolah_snapshot_v1';

let sqlPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;

function saveSekolahSnapshot(profile: Omit<SekolahProfile, 'id'> | SekolahProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const payload: Omit<SekolahProfile, 'id'> = {
    kopInstansi: profile.kopInstansi ?? DEFAULT_SEKOLAH.kopInstansi,
    kopDinas: profile.kopDinas ?? DEFAULT_SEKOLAH.kopDinas,
    namaSekolah: profile.namaSekolah,
    npsn: profile.npsn,
    nss: profile.nss ?? DEFAULT_SEKOLAH.nss,
    emailSekolah: profile.emailSekolah ?? DEFAULT_SEKOLAH.emailSekolah,
    akreditasi: profile.akreditasi ?? DEFAULT_SEKOLAH.akreditasi,
    alamat: profile.alamat,
    kelas: profile.kelas,
    fase: profile.fase,
    semester: profile.semester,
    semesterAktif: profile.semesterAktif === 2 ? 2 : 1,
    tahunAjaran: profile.tahunAjaran,
    namaWaliKelas: profile.namaWaliKelas,
    nipWaliKelas: profile.nipWaliKelas,
    namaKepalaSekolah: profile.namaKepalaSekolah,
    nipKepalaSekolah: profile.nipKepalaSekolah,
    tempatTanggalRaport: profile.tempatTanggalRaport,
    tempatTanggalRaportSem2: profile.tempatTanggalRaportSem2,
    logoAplikasi: profile.logoAplikasi ?? '',
    logoKopKanan: profile.logoKopKanan ?? '',
    ukuranKertas: normalizeUkuranKertas(profile.ukuranKertas),
    orientasiKertas: normalizeOrientasiKertas(profile.orientasiKertas),
    marginAtas: Number(profile.marginAtas ?? 15),
    marginBawah: Number(profile.marginBawah ?? 15),
    marginKiri: Number(profile.marginKiri ?? 15),
    marginKanan: Number(profile.marginKanan ?? 15),
    warnaKolomRaport: normalizeHexColor(profile.warnaKolomRaport, DEFAULT_SEKOLAH.warnaKolomRaport),
    watermarkAktif: profile.watermarkAktif ?? true,
    watermarkTipe: normalizeWatermarkTipe(profile.watermarkTipe),
    watermarkTeks: profile.watermarkTeks ?? '',
    watermarkOpasitas: Math.max(4, Math.min(25, Number(profile.watermarkOpasitas ?? 8))),
  };
  try {
    window.localStorage.setItem(SEKOLAH_SNAPSHOT_KEY, JSON.stringify(payload));
  } catch {
    try {
      window.localStorage.setItem(
        SEKOLAH_SNAPSHOT_KEY,
        JSON.stringify({
          ...payload,
          logoAplikasi: DEFAULT_SEKOLAH.logoAplikasi,
          logoKopKanan: DEFAULT_SEKOLAH.logoKopKanan,
        })
      );
    } catch {
      // Abaikan jika localStorage penuh / diblokir
    }
  }
}

function loadSekolahSnapshot(): Omit<SekolahProfile, 'id'> | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SEKOLAH_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SekolahProfile>;
    if (!parsed || typeof parsed !== 'object' || !parsed.namaSekolah) return null;
    const semAktif: SemesterNumber = Number(parsed.semesterAktif) === 2 ? 2 : 1;
    return {
      kopInstansi: String(parsed.kopInstansi ?? DEFAULT_SEKOLAH.kopInstansi),
      kopDinas: String(parsed.kopDinas ?? DEFAULT_SEKOLAH.kopDinas),
      namaSekolah: String(parsed.namaSekolah || DEFAULT_SEKOLAH.namaSekolah),
      npsn: String(parsed.npsn ?? DEFAULT_SEKOLAH.npsn),
      nss: String(parsed.nss ?? DEFAULT_SEKOLAH.nss),
      emailSekolah: String(parsed.emailSekolah ?? DEFAULT_SEKOLAH.emailSekolah),
      akreditasi: String(parsed.akreditasi ?? DEFAULT_SEKOLAH.akreditasi),
      alamat: String(parsed.alamat ?? DEFAULT_SEKOLAH.alamat),
      kelas: String(parsed.kelas ?? DEFAULT_SEKOLAH.kelas),
      fase: String(parsed.fase ?? DEFAULT_SEKOLAH.fase),
      semester: getSemesterLabel(semAktif),
      semesterAktif: semAktif,
      tahunAjaran: String(parsed.tahunAjaran ?? DEFAULT_SEKOLAH.tahunAjaran),
      namaWaliKelas: String(parsed.namaWaliKelas ?? DEFAULT_SEKOLAH.namaWaliKelas),
      nipWaliKelas: String(parsed.nipWaliKelas ?? DEFAULT_SEKOLAH.nipWaliKelas),
      namaKepalaSekolah: String(parsed.namaKepalaSekolah ?? DEFAULT_SEKOLAH.namaKepalaSekolah),
      nipKepalaSekolah: String(parsed.nipKepalaSekolah ?? DEFAULT_SEKOLAH.nipKepalaSekolah),
      tempatTanggalRaport: String(
        parsed.tempatTanggalRaport ?? DEFAULT_SEKOLAH.tempatTanggalRaport
      ),
      tempatTanggalRaportSem2: String(
        parsed.tempatTanggalRaportSem2 ?? DEFAULT_SEKOLAH.tempatTanggalRaportSem2
      ),
      logoAplikasi: String(parsed.logoAplikasi || DEFAULT_SEKOLAH.logoAplikasi),
      logoKopKanan: String(parsed.logoKopKanan || DEFAULT_SEKOLAH.logoKopKanan),
      ukuranKertas: normalizeUkuranKertas(parsed.ukuranKertas),
      orientasiKertas: normalizeOrientasiKertas(parsed.orientasiKertas),
      marginAtas: Number(parsed.marginAtas ?? 15),
      marginBawah: Number(parsed.marginBawah ?? 15),
      marginKiri: Number(parsed.marginKiri ?? 15),
      marginKanan: Number(parsed.marginKanan ?? 15),
      warnaKolomRaport: normalizeHexColor(
        parsed.warnaKolomRaport,
        DEFAULT_SEKOLAH.warnaKolomRaport
      ),
      watermarkAktif: parsed.watermarkAktif ?? true,
      watermarkTipe: normalizeWatermarkTipe(parsed.watermarkTipe),
      watermarkTeks: String(parsed.watermarkTeks ?? ''),
      watermarkOpasitas: Math.max(4, Math.min(25, Number(parsed.watermarkOpasitas ?? 8))),
    };
  } catch {
    return null;
  }
}

function clearSekolahSnapshot(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(SEKOLAH_SNAPSHOT_KEY);
  } catch {
    // noop
  }
}

function mapSekolahRow(sekolahRaw: Record<string, unknown>): SekolahProfile {
  const semAktif: SemesterNumber = Number(sekolahRaw.semester_aktif) === 2 ? 2 : 1;
  return {
    id: Number(sekolahRaw.id ?? 1),
    kopInstansi: String(sekolahRaw.kop_instansi ?? DEFAULT_SEKOLAH.kopInstansi),
    kopDinas: String(sekolahRaw.kop_dinas ?? DEFAULT_SEKOLAH.kopDinas),
    namaSekolah: String(sekolahRaw.nama_sekolah ?? DEFAULT_SEKOLAH.namaSekolah),
    npsn: String(sekolahRaw.npsn ?? DEFAULT_SEKOLAH.npsn),
    nss: String(sekolahRaw.nss ?? DEFAULT_SEKOLAH.nss),
    emailSekolah: String(sekolahRaw.email_sekolah ?? DEFAULT_SEKOLAH.emailSekolah),
    akreditasi: String(sekolahRaw.akreditasi ?? DEFAULT_SEKOLAH.akreditasi),
    alamat: String(sekolahRaw.alamat ?? DEFAULT_SEKOLAH.alamat),
    kelas: String(sekolahRaw.kelas ?? DEFAULT_SEKOLAH.kelas),
    fase: String(sekolahRaw.fase ?? DEFAULT_SEKOLAH.fase),
    semester: getSemesterLabel(semAktif),
    semesterAktif: semAktif,
    tahunAjaran: String(sekolahRaw.tahun_ajaran ?? DEFAULT_SEKOLAH.tahunAjaran),
    namaWaliKelas: String(sekolahRaw.nama_wali_kelas ?? DEFAULT_SEKOLAH.namaWaliKelas),
    nipWaliKelas: String(sekolahRaw.nip_wali_kelas ?? DEFAULT_SEKOLAH.nipWaliKelas),
    namaKepalaSekolah: String(sekolahRaw.nama_kepala_sekolah ?? DEFAULT_SEKOLAH.namaKepalaSekolah),
    nipKepalaSekolah: String(sekolahRaw.nip_kepala_sekolah ?? DEFAULT_SEKOLAH.nipKepalaSekolah),
    tempatTanggalRaport: String(
      sekolahRaw.tempat_tanggal_raport ?? DEFAULT_SEKOLAH.tempatTanggalRaport
    ),
    tempatTanggalRaportSem2: String(
      sekolahRaw.tempat_tanggal_raport_sem2 ?? DEFAULT_SEKOLAH.tempatTanggalRaportSem2
    ),
    logoAplikasi: String(sekolahRaw.logo_aplikasi ?? ''),
    logoKopKanan: String(sekolahRaw.logo_kop_kanan ?? ''),
    ukuranKertas: normalizeUkuranKertas(String(sekolahRaw.ukuran_kertas ?? 'A4')),
    orientasiKertas: normalizeOrientasiKertas(String(sekolahRaw.orientasi_kertas ?? 'portrait')),
    marginAtas: Number(sekolahRaw.margin_atas ?? 15),
    marginBawah: Number(sekolahRaw.margin_bawah ?? 15),
    marginKiri: Number(sekolahRaw.margin_kiri ?? 15),
    marginKanan: Number(sekolahRaw.margin_kanan ?? 15),
    warnaKolomRaport: normalizeHexColor(
      String(sekolahRaw.warna_kolom_raport ?? DEFAULT_SEKOLAH.warnaKolomRaport),
      DEFAULT_SEKOLAH.warnaKolomRaport
    ),
    watermarkAktif: Number(sekolahRaw.watermark_aktif ?? 1) !== 0,
    watermarkTipe: normalizeWatermarkTipe(String(sekolahRaw.watermark_tipe ?? 'logo_dan_teks')),
    watermarkTeks: String(sekolahRaw.watermark_teks ?? ''),
    watermarkOpasitas: Math.max(4, Math.min(25, Number(sekolahRaw.watermark_opasitas ?? 8))),
  };
}

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadBinaryFromIDB(): Promise<Uint8Array | null> {
  try {
    const idb = await openIndexedDB();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const res = req.result;
        if (res instanceof Uint8Array) resolve(res);
        else if (res instanceof ArrayBuffer) resolve(new Uint8Array(res));
        else resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function saveBinaryToIDB(data: Uint8Array): Promise<void> {
  try {
    const idb = await openIndexedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(data, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Gagal menyimpan binary SQLite ke IndexedDB:', err);
  }
}

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlPromise;
}

function queryAll<T>(db: Database, sql: string, params: (string | number | null)[] = []): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

function safeParseCpAgama(raw: string): CpFaseCAgamaMap | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CpFaseCAgamaMap;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function createSchema(db: Database) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sekolah (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kop_instansi TEXT NOT NULL DEFAULT 'PEMERINTAH KABUPATEN BERAU',
      kop_dinas TEXT NOT NULL DEFAULT 'DINAS PENDIDIKAN',
      nama_sekolah TEXT NOT NULL,
      npsn TEXT NOT NULL,
      nss TEXT NOT NULL DEFAULT '101160307003',
      email_sekolah TEXT NOT NULL DEFAULT 'sdn001segah@yahoo.com',
      akreditasi TEXT NOT NULL DEFAULT 'A',
      alamat TEXT NOT NULL,
      kelas TEXT NOT NULL,
      fase TEXT NOT NULL,
      semester TEXT NOT NULL,
      semester_aktif INTEGER NOT NULL DEFAULT 1,
      tahun_ajaran TEXT NOT NULL,
      nama_wali_kelas TEXT NOT NULL,
      nip_wali_kelas TEXT NOT NULL,
      nama_kepala_sekolah TEXT NOT NULL,
      nip_kepala_sekolah TEXT NOT NULL,
      tempat_tanggal_raport TEXT NOT NULL,
      tempat_tanggal_raport_sem2 TEXT NOT NULL DEFAULT 'Gunung Sari, 19 Juni 2026',
      logo_aplikasi TEXT NOT NULL DEFAULT '',
      logo_kop_kanan TEXT NOT NULL DEFAULT '',
      ukuran_kertas TEXT NOT NULL DEFAULT 'A4',
      orientasi_kertas TEXT NOT NULL DEFAULT 'portrait',
      margin_atas INTEGER NOT NULL DEFAULT 15,
      margin_bawah INTEGER NOT NULL DEFAULT 15,
      margin_kiri INTEGER NOT NULL DEFAULT 15,
      margin_kanan INTEGER NOT NULL DEFAULT 15,
      warna_kolom_raport TEXT NOT NULL DEFAULT '#0F766E',
      watermark_aktif INTEGER NOT NULL DEFAULT 1,
      watermark_tipe TEXT NOT NULL DEFAULT 'logo_dan_teks',
      watermark_teks TEXT NOT NULL DEFAULT '',
      watermark_opasitas INTEGER NOT NULL DEFAULT 8,
      tampilkan_ranking INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS siswa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nis TEXT NOT NULL,
      nisn TEXT NOT NULL,
      nama_lengkap TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL,
      tempat_lahir TEXT NOT NULL,
      tanggal_lahir TEXT NOT NULL,
      agama TEXT NOT NULL,
      nama_orang_tua TEXT NOT NULL,
      alamat TEXT NOT NULL,
      sakit INTEGER NOT NULL DEFAULT 0,
      izin INTEGER NOT NULL DEFAULT 0,
      alpha INTEGER NOT NULL DEFAULT 0,
      ekstrakurikuler TEXT NOT NULL DEFAULT '',
      catatan_wali_kelas TEXT NOT NULL DEFAULT '',
      status_kenaikan TEXT NOT NULL DEFAULT 'Naik ke Kelas VI (Enam)'
    );

    CREATE TABLE IF NOT EXISTS mata_pelajaran (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode TEXT NOT NULL,
      nama TEXT NOT NULL,
      kelompok TEXT NOT NULL,
      kktp INTEGER NOT NULL DEFAULT 75,
      cp_fase_a TEXT NOT NULL DEFAULT '',
      cp_fase_b TEXT NOT NULL DEFAULT '',
      cp_fase_c TEXT NOT NULL DEFAULT '',
      cp_fase_c_sem1 TEXT NOT NULL DEFAULT '',
      cp_fase_c_sem2 TEXT NOT NULL DEFAULT '',
      cp_fase_c_agama TEXT NOT NULL DEFAULT '{}',
      tujuan_pembelajaran TEXT NOT NULL DEFAULT '[]',
      urutan INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS program_kurikulum (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis TEXT NOT NULL,
      kode TEXT NOT NULL,
      nama TEXT NOT NULL,
      dimensi_utama TEXT NOT NULL DEFAULT '',
      cp_fase_a TEXT NOT NULL DEFAULT '',
      cp_fase_b TEXT NOT NULL DEFAULT '',
      cp_fase_c TEXT NOT NULL DEFAULT '',
      cp_fase_c_sem1 TEXT NOT NULL DEFAULT '',
      cp_fase_c_sem2 TEXT NOT NULL DEFAULT '',
      urutan INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ekstrakurikuler_siswa (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      siswa_id INTEGER NOT NULL,
      semester INTEGER NOT NULL DEFAULT 1,
      nama_kegiatan TEXT NOT NULL,
      predikat TEXT NOT NULL DEFAULT 'Baik',
      keterangan TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nilai (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      siswa_id INTEGER NOT NULL,
      mapel_id INTEGER NOT NULL,
      semester INTEGER NOT NULL DEFAULT 1,
      formatif_1 INTEGER NOT NULL DEFAULT 0,
      formatif_2 INTEGER NOT NULL DEFAULT 0,
      formatif_3 INTEGER NOT NULL DEFAULT 0,
      sumatif_lingkup INTEGER NOT NULL DEFAULT 0,
      sumatif_akhir INTEGER NOT NULL DEFAULT 0,
      nilai_akhir INTEGER NOT NULL DEFAULT 0,
      deskripsi_capaian TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(siswa_id, mapel_id, semester),
      FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE,
      FOREIGN KEY (mapel_id) REFERENCES mata_pelajaran(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deep_learning (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      siswa_id INTEGER NOT NULL,
      semester INTEGER NOT NULL DEFAULT 1,
      program_kokurikuler TEXT NOT NULL DEFAULT '',
      berkesadaran INTEGER NOT NULL DEFAULT 3,
      bermakna INTEGER NOT NULL DEFAULT 3,
      menggembirakan INTEGER NOT NULL DEFAULT 3,
      keimanan INTEGER NOT NULL DEFAULT 3,
      kewargaan INTEGER NOT NULL DEFAULT 3,
      penalaran_kritis INTEGER NOT NULL DEFAULT 3,
      kreativitas INTEGER NOT NULL DEFAULT 3,
      kolaborasi INTEGER NOT NULL DEFAULT 3,
      kemandirian INTEGER NOT NULL DEFAULT 3,
      kesehatan INTEGER NOT NULL DEFAULT 3,
      komunikasi INTEGER NOT NULL DEFAULT 3,
      catatan_observasi TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(siswa_id, semester),
      FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_analisis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      siswa_id INTEGER NOT NULL,
      semester INTEGER NOT NULL DEFAULT 1,
      ringkasan TEXT NOT NULL,
      kekuatan_utama TEXT NOT NULL,
      area_penguatan TEXT NOT NULL,
      strategi_mindful TEXT NOT NULL,
      strategi_meaningful TEXT NOT NULL,
      strategi_joyful TEXT NOT NULL,
      catatan_wali_kelas TEXT NOT NULL,
      rekomendasi_orang_tua TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(siswa_id, semester),
      FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tema_tampilan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      kategori TEXT NOT NULL DEFAULT 'Pendidikan',
      deskripsi TEXT NOT NULL DEFAULT '',
      aksen_utama TEXT NOT NULL DEFAULT '#0F766E',
      aksen_gelap TEXT NOT NULL DEFAULT '#115E59',
      aksen_lembut TEXT NOT NULL DEFAULT '#F0FDFA',
      bg_tipe TEXT NOT NULL DEFAULT 'solid',
      bg_nilai TEXT NOT NULL DEFAULT '#F8FAFC',
      bg_opasitas INTEGER NOT NULL DEFAULT 30,
      bg_blur INTEGER NOT NULL DEFAULT 0,
      is_bawaan INTEGER NOT NULL DEFAULT 0,
      is_aktif INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS capaian_kompetensi_kelas5 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mapel_id INTEGER NOT NULL,
      semester INTEGER NOT NULL DEFAULT 1,
      agama TEXT NOT NULL DEFAULT '',
      materi_pokok TEXT NOT NULL DEFAULT '',
      capaian_tuntas TEXT NOT NULL DEFAULT '',
      capaian_penguatan TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(mapel_id, semester, agama),
      FOREIGN KEY (mapel_id) REFERENCES mata_pelajaran(id) ON DELETE CASCADE
    );
  `);
}

function ensureSeedTema(db: Database): boolean {
  const count = queryAll<{ c: number }>(db, 'SELECT COUNT(*) as c FROM tema_tampilan')[0]?.c ?? 0;
  if (count > 0) return false;

  for (const t of DEFAULT_TEMA) {
    db.run(
      `INSERT INTO tema_tampilan (
        nama, kategori, deskripsi, aksen_utama, aksen_gelap, aksen_lembut,
        bg_tipe, bg_nilai, bg_opasitas, bg_blur, is_bawaan, is_aktif
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.nama,
        t.kategori,
        t.deskripsi,
        t.aksenUtama,
        t.aksenGelap,
        t.aksenLembut,
        t.bgTipe,
        t.bgNilai,
        t.bgOpasitas,
        t.bgBlur,
        t.isBawaan ? 1 : 0,
        t.isAktif ? 1 : 0,
      ]
    );
  }
  return true;
}

function seedSemester2IfEmpty(db: Database): boolean {
  const siswaIds = queryAll<{ id: number }>(db, 'SELECT id FROM siswa ORDER BY id ASC').map((r) => r.id);
  if (siswaIds.length === 0) return false;

  const sem2NilaiCount =
    queryAll<{ c: number }>(db, 'SELECT COUNT(*) as c FROM nilai WHERE semester = 2')[0]?.c ?? 0;
  const sem2DlCount =
    queryAll<{ c: number }>(db, 'SELECT COUNT(*) as c FROM deep_learning WHERE semester = 2')[0]?.c ?? 0;

  let seeded = false;

  if (sem2NilaiCount === 0) {
    const mapelRows = queryAll<{
      id: number;
      kode: string;
      nama: string;
      kelompok: 'Wajib' | 'Muatan Lokal';
      kktp: number;
      cp_fase_a?: string;
      cp_fase_b?: string;
      cp_fase_c?: string;
      cp_fase_c_sem1?: string;
      cp_fase_c_sem2?: string;
      cp_fase_c_agama?: string;
      tujuan_pembelajaran: string;
      urutan: number;
    }>(db, 'SELECT * FROM mata_pelajaran ORDER BY urutan ASC').map((r) => ({
      id: r.id,
      kode: r.kode,
      nama: r.nama,
      kelompok: r.kelompok,
      kktp: r.kktp,
      cpFaseA: r.cp_fase_a || '',
      cpFaseB: r.cp_fase_b || '',
      cpFaseC: r.cp_fase_c || '',
      cpFaseCSem1: r.cp_fase_c_sem1 || r.cp_fase_c || '',
      cpFaseCSem2: r.cp_fase_c_sem2 || '',
      cpFaseCAgama: safeParseCpAgama(r.cp_fase_c_agama || ''),
      tujuanPembelajaran: safeParseStringArray(r.tujuan_pembelajaran || '[]'),
      urutan: r.urutan,
    }));

    const siswaRows = queryAll<{ id: number; agama: string }>(
      db,
      'SELECT id, agama FROM siswa ORDER BY id ASC'
    );
    const siswaAgamaMap = new Map(siswaRows.map((r) => [r.id, r.agama]));
    const sem2Nilai = buildSeedNilai(siswaIds, mapelRows, 2, siswaAgamaMap);
    for (const n of sem2Nilai) {
      db.run(
        `INSERT OR IGNORE INTO nilai (
          siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
          sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          n.siswaId,
          n.mapelId,
          2,
          n.formatif1,
          n.formatif2,
          n.formatif3,
          n.sumatifLingkup,
          n.sumatifAkhir,
          n.nilaiAkhir,
          n.deskripsiCapaian,
          n.updatedAt,
        ]
      );
    }
    seeded = true;
  }

  if (sem2DlCount === 0) {
    const sem2Dl = buildSeedDeepLearning(siswaIds, 2);
    for (const d of sem2Dl) {
      db.run(
        `INSERT OR IGNORE INTO deep_learning (
          siswa_id, semester, program_kokurikuler, berkesadaran, bermakna, menggembirakan,
          keimanan, kewargaan, penalaran_kritis, kreativitas,
          kolaborasi, kemandirian, kesehatan, komunikasi, catatan_observasi, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.siswaId,
          2,
          d.programKokurikuler,
          d.berkesadaran,
          d.bermakna,
          d.menggembirakan,
          d.keimanan,
          d.kewargaan,
          d.penalaranKritis,
          d.kreativitas,
          d.kolaborasi,
          d.kemandirian,
          d.kesehatan,
          d.komunikasi,
          d.catatanObservasi,
          d.updatedAt,
        ]
      );
    }
    seeded = true;
  }

  return seeded;
}

function ensureSeedProgramKurikulum(db: Database): boolean {
  const count =
    queryAll<{ c: number }>(db, 'SELECT COUNT(*) as c FROM program_kurikulum')[0]?.c ?? 0;
  if (count > 0) return false;

  for (const p of DEFAULT_PROGRAM_KURIKULUM) {
    db.run(
      `INSERT INTO program_kurikulum (
        jenis, kode, nama, dimensi_utama, cp_fase_a, cp_fase_b, cp_fase_c, cp_fase_c_sem1, cp_fase_c_sem2, urutan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.jenis,
        p.kode,
        p.nama,
        p.dimensiUtama,
        p.cpFaseA,
        p.cpFaseB,
        p.cpFaseC,
        p.cpFaseCSem1,
        p.cpFaseCSem2,
        p.urutan,
      ]
    );
  }
  return true;
}

function ensureSeedEkskulSiswa(db: Database): boolean {
  const count =
    queryAll<{ c: number }>(db, 'SELECT COUNT(*) as c FROM ekstrakurikuler_siswa')[0]?.c ?? 0;
  if (count > 0) return false;

  const siswaRows = queryAll<{ id: number; ekstrakurikuler: string }>(
    db,
    'SELECT id, ekstrakurikuler FROM siswa ORDER BY id ASC'
  );
  if (siswaRows.length === 0) return false;

  for (const s of siswaRows) {
    for (const sem of [1, 2] as SemesterNumber[]) {
      const items = parseEkskulStringToRecords(s.id, sem, s.ekstrakurikuler || '');
      for (const item of items) {
        db.run(
          `INSERT INTO ekstrakurikuler_siswa (
            siswa_id, semester, nama_kegiatan, predikat, keterangan, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [
            item.siswaId,
            item.semester,
            item.namaKegiatan,
            item.predikat,
            item.keterangan,
            item.updatedAt,
          ]
        );
      }
    }
  }
  return true;
}

function ensureSeedCapaianKelas5(db: Database): boolean {
  const mapelRows = queryAll<{
    id: number;
    kode: string;
    nama: string;
    kelompok: 'Wajib' | 'Muatan Lokal';
    kktp: number;
    cp_fase_a?: string;
    cp_fase_b?: string;
    cp_fase_c?: string;
    cp_fase_c_sem1?: string;
    cp_fase_c_sem2?: string;
    cp_fase_c_agama?: string;
    tujuan_pembelajaran: string;
    urutan: number;
  }>(db, 'SELECT * FROM mata_pelajaran ORDER BY urutan ASC').map((r) => ({
    id: r.id,
    kode: r.kode,
    nama: r.nama,
    kelompok: r.kelompok,
    kktp: r.kktp,
    cpFaseA: r.cp_fase_a || '',
    cpFaseB: r.cp_fase_b || '',
    cpFaseC: r.cp_fase_c || '',
    cpFaseCSem1: r.cp_fase_c_sem1 || r.cp_fase_c || '',
    cpFaseCSem2: r.cp_fase_c_sem2 || '',
    cpFaseCAgama: safeParseCpAgama(r.cp_fase_c_agama || ''),
    tujuanPembelajaran: safeParseStringArray(r.tujuan_pembelajaran || '[]'),
    urutan: r.urutan,
  }));

  if (mapelRows.length === 0) return false;

  const existingTriples = new Set(
    queryAll<{ mapel_id: number; semester: number; agama: string }>(
      db,
      'SELECT mapel_id, semester, agama FROM capaian_kompetensi_kelas5'
    ).map((r) => `${r.mapel_id}-${r.semester}-${r.agama ?? ''}`)
  );

  const templates = buildSeedCapaianKelas5(mapelRows);
  let inserted = false;

  for (const t of templates) {
    const key = `${t.mapelId}-${t.semester}-${t.agama ?? ''}`;
    if (existingTriples.has(key)) continue;
    db.run(
      `INSERT OR IGNORE INTO capaian_kompetensi_kelas5 (
        mapel_id, semester, agama, materi_pokok, capaian_tuntas, capaian_penguatan, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        t.mapelId,
        t.semester,
        t.agama ?? '',
        t.materiPokok,
        t.capaianTuntas,
        t.capaianPenguatan,
        t.updatedAt,
      ]
    );
    inserted = true;
  }

  return inserted;
}

function ensureMigrations(db: Database): boolean {
  let migrated = false;

  // 1. Sekolah columns
  const sekolahCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(sekolah)');
  if (!sekolahCols.some((c) => c.name === 'logo_aplikasi')) {
    db.run("ALTER TABLE sekolah ADD COLUMN logo_aplikasi TEXT NOT NULL DEFAULT ''");
    migrated = true;
  }
  if (!sekolahCols.some((c) => c.name === 'logo_kop_kanan')) {
    db.run("ALTER TABLE sekolah ADD COLUMN logo_kop_kanan TEXT NOT NULL DEFAULT ''");
    migrated = true;
  }
  if (!sekolahCols.some((c) => c.name === 'semester_aktif')) {
    db.run('ALTER TABLE sekolah ADD COLUMN semester_aktif INTEGER NOT NULL DEFAULT 1');
    migrated = true;
  }
  if (!sekolahCols.some((c) => c.name === 'tempat_tanggal_raport_sem2')) {
    db.run(
      "ALTER TABLE sekolah ADD COLUMN tempat_tanggal_raport_sem2 TEXT NOT NULL DEFAULT 'Bandung, 19 Juni 2026'"
    );
    migrated = true;
  }

  // 2. Siswa status_kenaikan
  const siswaCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(siswa)');
  if (!siswaCols.some((c) => c.name === 'status_kenaikan')) {
    db.run(
      "ALTER TABLE siswa ADD COLUMN status_kenaikan TEXT NOT NULL DEFAULT 'Naik ke Kelas VI (Enam)'"
    );
    migrated = true;
  }

  // 3. Migrate nilai table to include semester in UNIQUE(siswa_id, mapel_id, semester)
  const nilaiCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(nilai)');
  if (!nilaiCols.some((c) => c.name === 'semester')) {
    db.run('PRAGMA foreign_keys = OFF;');
    db.run(`
      CREATE TABLE nilai_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        siswa_id INTEGER NOT NULL,
        mapel_id INTEGER NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        formatif_1 INTEGER NOT NULL DEFAULT 0,
        formatif_2 INTEGER NOT NULL DEFAULT 0,
        formatif_3 INTEGER NOT NULL DEFAULT 0,
        sumatif_lingkup INTEGER NOT NULL DEFAULT 0,
        sumatif_akhir INTEGER NOT NULL DEFAULT 0,
        nilai_akhir INTEGER NOT NULL DEFAULT 0,
        deskripsi_capaian TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(siswa_id, mapel_id, semester),
        FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE,
        FOREIGN KEY (mapel_id) REFERENCES mata_pelajaran(id) ON DELETE CASCADE
      );
      INSERT INTO nilai_v2 (
        id, siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
        sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
      )
      SELECT id, siswa_id, mapel_id, 1, formatif_1, formatif_2, formatif_3,
             sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
      FROM nilai;
      DROP TABLE nilai;
      ALTER TABLE nilai_v2 RENAME TO nilai;
    `);
    db.run('PRAGMA foreign_keys = ON;');
    migrated = true;
  }

  // 4. Migrate deep_learning table to include semester in UNIQUE(siswa_id, semester)
  const dlCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(deep_learning)');
  if (!dlCols.some((c) => c.name === 'semester')) {
    db.run('PRAGMA foreign_keys = OFF;');
    db.run(`
      CREATE TABLE deep_learning_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        siswa_id INTEGER NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        berkesadaran INTEGER NOT NULL DEFAULT 3,
        bermakna INTEGER NOT NULL DEFAULT 3,
        menggembirakan INTEGER NOT NULL DEFAULT 3,
        keimanan INTEGER NOT NULL DEFAULT 3,
        kewargaan INTEGER NOT NULL DEFAULT 3,
        penalaran_kritis INTEGER NOT NULL DEFAULT 3,
        kreativitas INTEGER NOT NULL DEFAULT 3,
        kolaborasi INTEGER NOT NULL DEFAULT 3,
        kemandirian INTEGER NOT NULL DEFAULT 3,
        kesehatan INTEGER NOT NULL DEFAULT 3,
        komunikasi INTEGER NOT NULL DEFAULT 3,
        catatan_observasi TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(siswa_id, semester),
        FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
      );
      INSERT INTO deep_learning_v2 (
        id, siswa_id, semester, berkesadaran, bermakna, menggembirakan,
        keimanan, kewargaan, penalaran_kritis, kreativitas,
        kolaborasi, kemandirian, kesehatan, komunikasi, catatan_observasi, updated_at
      )
      SELECT id, siswa_id, 1, berkesadaran, bermakna, menggembirakan,
             keimanan, kewargaan, penalaran_kritis, kreativitas,
             kolaborasi, kemandirian, kesehatan, komunikasi, catatan_observasi, updated_at
      FROM deep_learning;
      DROP TABLE deep_learning;
      ALTER TABLE deep_learning_v2 RENAME TO deep_learning;
    `);
    db.run('PRAGMA foreign_keys = ON;');
    migrated = true;
  }

  // 5. Migrate ai_analisis table to include semester in UNIQUE(siswa_id, semester)
  const aiCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(ai_analisis)');
  if (!aiCols.some((c) => c.name === 'semester')) {
    db.run('PRAGMA foreign_keys = OFF;');
    db.run(`
      CREATE TABLE ai_analisis_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        siswa_id INTEGER NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        ringkasan TEXT NOT NULL,
        kekuatan_utama TEXT NOT NULL,
        area_penguatan TEXT NOT NULL,
        strategi_mindful TEXT NOT NULL,
        strategi_meaningful TEXT NOT NULL,
        strategi_joyful TEXT NOT NULL,
        catatan_wali_kelas TEXT NOT NULL,
        rekomendasi_orang_tua TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(siswa_id, semester),
        FOREIGN KEY (siswa_id) REFERENCES siswa(id) ON DELETE CASCADE
      );
      INSERT INTO ai_analisis_v2 (
        id, siswa_id, semester, ringkasan, kekuatan_utama, area_penguatan,
        strategi_mindful, strategi_meaningful, strategi_joyful,
        catatan_wali_kelas, rekomendasi_orang_tua, created_at
      )
      SELECT id, siswa_id, 1, ringkasan, kekuatan_utama, area_penguatan,
             strategi_mindful, strategi_meaningful, strategi_joyful,
             catatan_wali_kelas, rekomendasi_orang_tua, created_at
      FROM ai_analisis;
      DROP TABLE ai_analisis;
      ALTER TABLE ai_analisis_v2 RENAME TO ai_analisis;
    `);
    db.run('PRAGMA foreign_keys = ON;');
    migrated = true;
  }

  // 6. Add CP Fase A, B, C columns on mata_pelajaran and backfill defaults
  const mapelCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(mata_pelajaran)');
  let addedCpCols = false;
  if (!mapelCols.some((c) => c.name === 'cp_fase_a')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_a TEXT NOT NULL DEFAULT ''");
    addedCpCols = true;
    migrated = true;
  }
  if (!mapelCols.some((c) => c.name === 'cp_fase_b')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_b TEXT NOT NULL DEFAULT ''");
    addedCpCols = true;
    migrated = true;
  }
  if (!mapelCols.some((c) => c.name === 'cp_fase_c')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_c TEXT NOT NULL DEFAULT ''");
    addedCpCols = true;
    migrated = true;
  }
  if (addedCpCols) {
    for (const def of DEFAULT_MAPEL) {
      db.run(
        `UPDATE mata_pelajaran
         SET cp_fase_a = CASE WHEN cp_fase_a = '' THEN ? ELSE cp_fase_a END,
             cp_fase_b = CASE WHEN cp_fase_b = '' THEN ? ELSE cp_fase_b END,
             cp_fase_c = CASE WHEN cp_fase_c = '' THEN ? ELSE cp_fase_c END
         WHERE kode = ?`,
        [def.cpFaseA, def.cpFaseB, def.cpFaseC, def.kode]
      );
    }
  }

  // 6b. Add CP Fase C Semester 1, Semester 2 & 6-Agama columns on mata_pelajaran and program_kurikulum
  const mapelColsSem = queryAll<{ name: string }>(db, 'PRAGMA table_info(mata_pelajaran)');
  let addedMapelSemCols = false;
  if (!mapelColsSem.some((c) => c.name === 'cp_fase_c_sem1')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_c_sem1 TEXT NOT NULL DEFAULT ''");
    addedMapelSemCols = true;
    migrated = true;
  }
  if (!mapelColsSem.some((c) => c.name === 'cp_fase_c_sem2')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_c_sem2 TEXT NOT NULL DEFAULT ''");
    addedMapelSemCols = true;
    migrated = true;
  }
  if (!mapelColsSem.some((c) => c.name === 'cp_fase_c_agama')) {
    db.run("ALTER TABLE mata_pelajaran ADD COLUMN cp_fase_c_agama TEXT NOT NULL DEFAULT '{}'");
    addedMapelSemCols = true;
    migrated = true;
  }
  if (addedMapelSemCols) {
    for (const def of DEFAULT_MAPEL) {
      db.run(
        `UPDATE mata_pelajaran
         SET cp_fase_c = ?,
             cp_fase_c_sem1 = CASE WHEN cp_fase_c_sem1 = '' THEN ? ELSE cp_fase_c_sem1 END,
             cp_fase_c_sem2 = CASE WHEN cp_fase_c_sem2 = '' THEN ? ELSE cp_fase_c_sem2 END,
             cp_fase_c_agama = CASE WHEN (cp_fase_c_agama = '' OR cp_fase_c_agama = '{}') THEN ? ELSE cp_fase_c_agama END
         WHERE kode = ?`,
        [
          def.cpFaseC,
          def.cpFaseCSem1,
          def.cpFaseCSem2,
          def.cpFaseCAgama ? JSON.stringify(def.cpFaseCAgama) : '{}',
          def.kode,
        ]
      );
    }
    db.run(
      `UPDATE mata_pelajaran
       SET cp_fase_c_sem1 = cp_fase_c
       WHERE cp_fase_c_sem1 = '' AND cp_fase_c != ''`
    );
  }

  const progColsSem = queryAll<{ name: string }>(db, 'PRAGMA table_info(program_kurikulum)');
  let addedProgSemCols = false;
  if (!progColsSem.some((c) => c.name === 'cp_fase_c_sem1')) {
    db.run("ALTER TABLE program_kurikulum ADD COLUMN cp_fase_c_sem1 TEXT NOT NULL DEFAULT ''");
    addedProgSemCols = true;
    migrated = true;
  }
  if (!progColsSem.some((c) => c.name === 'cp_fase_c_sem2')) {
    db.run("ALTER TABLE program_kurikulum ADD COLUMN cp_fase_c_sem2 TEXT NOT NULL DEFAULT ''");
    addedProgSemCols = true;
    migrated = true;
  }
  if (addedProgSemCols) {
    for (const def of DEFAULT_PROGRAM_KURIKULUM) {
      db.run(
        `UPDATE program_kurikulum
         SET cp_fase_c = ?,
             cp_fase_c_sem1 = CASE WHEN cp_fase_c_sem1 = '' THEN ? ELSE cp_fase_c_sem1 END,
             cp_fase_c_sem2 = CASE WHEN cp_fase_c_sem2 = '' THEN ? ELSE cp_fase_c_sem2 END
         WHERE kode = ?`,
        [def.cpFaseC, def.cpFaseCSem1, def.cpFaseCSem2, def.kode]
      );
    }
    db.run(
      `UPDATE program_kurikulum
       SET cp_fase_c_sem1 = cp_fase_c
       WHERE cp_fase_c_sem1 = '' AND cp_fase_c != ''`
    );
  }

  // 7. Add program_kokurikuler on deep_learning
  const dlColsAfter = queryAll<{ name: string }>(db, 'PRAGMA table_info(deep_learning)');
  if (!dlColsAfter.some((c) => c.name === 'program_kokurikuler')) {
    db.run("ALTER TABLE deep_learning ADD COLUMN program_kokurikuler TEXT NOT NULL DEFAULT ''");
    db.run(
      `UPDATE deep_learning SET program_kokurikuler = CASE
         WHEN semester = 2 THEN 'Gelar Karya Kearifan Lokal & Kewirausahaan Cilik · Gerakan 7 Kebiasaan Anak Indonesia Hebat'
         ELSE 'Projek Lintas Disiplin: Peduli Ekosistem & Sampah Sekolah · Gerakan 7 Kebiasaan Anak Indonesia Hebat'
       END
       WHERE program_kokurikuler = ''`
    );
    migrated = true;
  }

  // 8. Add paper & print settings columns on sekolah
  const sekolahColsAfter = queryAll<{ name: string }>(db, 'PRAGMA table_info(sekolah)');
  if (!sekolahColsAfter.some((c) => c.name === 'ukuran_kertas')) {
    db.run("ALTER TABLE sekolah ADD COLUMN ukuran_kertas TEXT NOT NULL DEFAULT 'A4'");
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'orientasi_kertas')) {
    db.run("ALTER TABLE sekolah ADD COLUMN orientasi_kertas TEXT NOT NULL DEFAULT 'portrait'");
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'margin_atas')) {
    db.run('ALTER TABLE sekolah ADD COLUMN margin_atas INTEGER NOT NULL DEFAULT 15');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'margin_bawah')) {
    db.run('ALTER TABLE sekolah ADD COLUMN margin_bawah INTEGER NOT NULL DEFAULT 15');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'margin_kiri')) {
    db.run('ALTER TABLE sekolah ADD COLUMN margin_kiri INTEGER NOT NULL DEFAULT 15');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'margin_kanan')) {
    db.run('ALTER TABLE sekolah ADD COLUMN margin_kanan INTEGER NOT NULL DEFAULT 15');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'warna_kolom_raport')) {
    db.run(
      "ALTER TABLE sekolah ADD COLUMN warna_kolom_raport TEXT NOT NULL DEFAULT '#0F766E'"
    );
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'watermark_aktif')) {
    db.run('ALTER TABLE sekolah ADD COLUMN watermark_aktif INTEGER NOT NULL DEFAULT 1');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'watermark_tipe')) {
    db.run(
      "ALTER TABLE sekolah ADD COLUMN watermark_tipe TEXT NOT NULL DEFAULT 'logo_dan_teks'"
    );
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'watermark_teks')) {
    db.run("ALTER TABLE sekolah ADD COLUMN watermark_teks TEXT NOT NULL DEFAULT ''");
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'watermark_opasitas')) {
    db.run('ALTER TABLE sekolah ADD COLUMN watermark_opasitas INTEGER NOT NULL DEFAULT 8');
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'tampilkan_ranking')) {
    db.run('ALTER TABLE sekolah ADD COLUMN tampilkan_ranking INTEGER NOT NULL DEFAULT 1');
    migrated = true;
  }
  const addedKopColumns = !sekolahColsAfter.some((c) => c.name === 'kop_instansi');
  if (addedKopColumns) {
    db.run(
      "ALTER TABLE sekolah ADD COLUMN kop_instansi TEXT NOT NULL DEFAULT 'PEMERINTAH KABUPATEN BERAU'"
    );
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'kop_dinas')) {
    db.run("ALTER TABLE sekolah ADD COLUMN kop_dinas TEXT NOT NULL DEFAULT 'DINAS PENDIDIKAN'");
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'nss')) {
    db.run("ALTER TABLE sekolah ADD COLUMN nss TEXT NOT NULL DEFAULT '101160307003'");
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'email_sekolah')) {
    db.run(
      "ALTER TABLE sekolah ADD COLUMN email_sekolah TEXT NOT NULL DEFAULT 'sdn001segah@yahoo.com'"
    );
    migrated = true;
  }
  if (!sekolahColsAfter.some((c) => c.name === 'akreditasi')) {
    db.run("ALTER TABLE sekolah ADD COLUMN akreditasi TEXT NOT NULL DEFAULT 'A'");
    migrated = true;
  }

  // Auto-isi kop & identitas resmi jika database lama masih memakai data contoh bawaan awal
  const curSekolah = queryAll<Record<string, unknown>>(db, 'SELECT * FROM sekolah LIMIT 1')[0];
  if (curSekolah) {
    const isOldSeed =
      String(curSekolah.nama_sekolah ?? '') === 'SD Negeri 01 Nusantara Merdeka' &&
      String(curSekolah.npsn ?? '') === '20105482';
    if (isOldSeed) {
      db.run(
        `UPDATE sekolah SET
          kop_instansi = ?, kop_dinas = ?, nama_sekolah = ?, npsn = ?, nss = ?,
          email_sekolah = ?, akreditasi = ?, alamat = ?,
          tempat_tanggal_raport = ?, tempat_tanggal_raport_sem2 = ?,
          logo_aplikasi = CASE WHEN logo_aplikasi = '' THEN ? ELSE logo_aplikasi END,
          logo_kop_kanan = CASE WHEN logo_kop_kanan = '' THEN ? ELSE logo_kop_kanan END`,
        [
          DEFAULT_SEKOLAH.kopInstansi,
          DEFAULT_SEKOLAH.kopDinas,
          DEFAULT_SEKOLAH.namaSekolah,
          DEFAULT_SEKOLAH.npsn,
          DEFAULT_SEKOLAH.nss,
          DEFAULT_SEKOLAH.emailSekolah,
          DEFAULT_SEKOLAH.akreditasi,
          DEFAULT_SEKOLAH.alamat,
          DEFAULT_SEKOLAH.tempatTanggalRaport,
          DEFAULT_SEKOLAH.tempatTanggalRaportSem2,
          DEFAULT_SEKOLAH.logoAplikasi,
          DEFAULT_SEKOLAH.logoKopKanan,
        ]
      );
      migrated = true;
    } else if (addedKopColumns) {
      if (String(curSekolah.logo_aplikasi ?? '') === '') {
        db.run('UPDATE sekolah SET logo_aplikasi = ?', [DEFAULT_SEKOLAH.logoAplikasi]);
        migrated = true;
      }
      if (String(curSekolah.logo_kop_kanan ?? '') === '') {
        db.run('UPDATE sekolah SET logo_kop_kanan = ?', [DEFAULT_SEKOLAH.logoKopKanan]);
        migrated = true;
      }
    }
  }

  // 9. Migrate capaian_kompetensi_kelas5 to include agama in UNIQUE(mapel_id, semester, agama)
  const capCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(capaian_kompetensi_kelas5)');
  if (capCols.length > 0 && !capCols.some((c) => c.name === 'agama')) {
    const mapelAgamaIds = new Set(
      queryAll<{ id: number; kode: string; nama: string }>(
        db,
        'SELECT id, kode, nama FROM mata_pelajaran'
      )
        .filter((m) => isMapelAgama(m))
        .map((m) => m.id)
    );
    const oldRows = queryAll<{
      mapel_id: number;
      semester: number;
      materi_pokok: string;
      capaian_tuntas: string;
      capaian_penguatan: string;
      updated_at: string;
    }>(db, 'SELECT * FROM capaian_kompetensi_kelas5');

    db.run('PRAGMA foreign_keys = OFF;');
    db.run(`
      CREATE TABLE capaian_kompetensi_kelas5_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mapel_id INTEGER NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        agama TEXT NOT NULL DEFAULT '',
        materi_pokok TEXT NOT NULL DEFAULT '',
        capaian_tuntas TEXT NOT NULL DEFAULT '',
        capaian_penguatan TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(mapel_id, semester, agama),
        FOREIGN KEY (mapel_id) REFERENCES mata_pelajaran(id) ON DELETE CASCADE
      );
    `);
    for (const r of oldRows) {
      const agamaVal = mapelAgamaIds.has(r.mapel_id) ? 'Islam' : '';
      db.run(
        `INSERT OR IGNORE INTO capaian_kompetensi_kelas5_v2 (
          mapel_id, semester, agama, materi_pokok, capaian_tuntas, capaian_penguatan, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          r.mapel_id,
          r.semester,
          agamaVal,
          r.materi_pokok,
          r.capaian_tuntas,
          r.capaian_penguatan,
          r.updated_at,
        ]
      );
    }
    db.run('DROP TABLE capaian_kompetensi_kelas5;');
    db.run('ALTER TABLE capaian_kompetensi_kelas5_v2 RENAME TO capaian_kompetensi_kelas5;');
    db.run('PRAGMA foreign_keys = ON;');
    migrated = true;
  }

  if (ensureSeedTema(db)) migrated = true;
  if (ensureSeedProgramKurikulum(db)) migrated = true;
  if (seedSemester2IfEmpty(db)) migrated = true;
  if (ensureSeedEkskulSiswa(db)) migrated = true;
  if (ensureSeedCapaianKelas5(db)) migrated = true;

  return migrated;
}

function seedDatabase(db: Database, sekolahOverride?: Omit<SekolahProfile, 'id'> | null) {
  const sSeed = sekolahOverride ?? loadSekolahSnapshot() ?? DEFAULT_SEKOLAH;
  db.run(
    `INSERT INTO sekolah (
      kop_instansi, kop_dinas, nama_sekolah, npsn, nss, email_sekolah, akreditasi,
      alamat, kelas, fase, semester, semester_aktif, tahun_ajaran,
      nama_wali_kelas, nip_wali_kelas, nama_kepala_sekolah, nip_kepala_sekolah,
      tempat_tanggal_raport, tempat_tanggal_raport_sem2, logo_aplikasi, logo_kop_kanan,
      ukuran_kertas, orientasi_kertas, margin_atas, margin_bawah, margin_kiri, margin_kanan,
      warna_kolom_raport, watermark_aktif, watermark_tipe, watermark_teks, watermark_opasitas
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sSeed.kopInstansi,
      sSeed.kopDinas,
      sSeed.namaSekolah,
      sSeed.npsn,
      sSeed.nss,
      sSeed.emailSekolah,
      sSeed.akreditasi,
      sSeed.alamat,
      sSeed.kelas,
      sSeed.fase,
      sSeed.semester,
      sSeed.semesterAktif,
      sSeed.tahunAjaran,
      sSeed.namaWaliKelas,
      sSeed.nipWaliKelas,
      sSeed.namaKepalaSekolah,
      sSeed.nipKepalaSekolah,
      sSeed.tempatTanggalRaport,
      sSeed.tempatTanggalRaportSem2,
      sSeed.logoAplikasi,
      sSeed.logoKopKanan,
      sSeed.ukuranKertas,
      sSeed.orientasiKertas,
      sSeed.marginAtas,
      sSeed.marginBawah,
      sSeed.marginKiri,
      sSeed.marginKanan,
      normalizeHexColor(sSeed.warnaKolomRaport, DEFAULT_SEKOLAH.warnaKolomRaport),
      sSeed.watermarkAktif === false ? 0 : 1,
      normalizeWatermarkTipe(sSeed.watermarkTipe),
      sSeed.watermarkTeks ?? '',
      Math.max(4, Math.min(25, Math.round(Number(sSeed.watermarkOpasitas ?? 8)))),
    ]
  );

  for (const m of DEFAULT_MAPEL) {
    db.run(
      `INSERT INTO mata_pelajaran (
        kode, nama, kelompok, kktp, cp_fase_a, cp_fase_b, cp_fase_c,
        cp_fase_c_sem1, cp_fase_c_sem2, cp_fase_c_agama, tujuan_pembelajaran, urutan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.kode,
        m.nama,
        m.kelompok,
        m.kktp,
        m.cpFaseA,
        m.cpFaseB,
        m.cpFaseC,
        m.cpFaseCSem1,
        m.cpFaseCSem2,
        m.cpFaseCAgama ? JSON.stringify(m.cpFaseCAgama) : '{}',
        JSON.stringify(m.tujuanPembelajaran),
        m.urutan,
      ]
    );
  }

  for (const s of DEFAULT_SISWA) {
    db.run(
      `INSERT INTO siswa (
        nis, nisn, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir,
        agama, nama_orang_tua, alamat, sakit, izin, alpha, ekstrakurikuler, catatan_wali_kelas, status_kenaikan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        s.nis,
        s.nisn,
        s.namaLengkap,
        s.jenisKelamin,
        s.tempatLahir,
        s.tanggalLahir,
        s.agama,
        s.namaOrangTua,
        s.alamat,
        s.sakit,
        s.izin,
        s.alpha,
        s.ekstrakurikuler,
        s.catatanWaliKelas,
        s.statusKenaikan,
      ]
    );
  }

  const siswaDbRows = queryAll<{ id: number; agama: string }>(
    db,
    'SELECT id, agama FROM siswa ORDER BY id ASC'
  );
  const siswaIds = siswaDbRows.map((r) => r.id);
  const siswaAgamaMap = new Map(siswaDbRows.map((r) => [r.id, r.agama]));
  const mapelRows = queryAll<{
    id: number;
    kode: string;
    nama: string;
    kelompok: 'Wajib' | 'Muatan Lokal';
    kktp: number;
    cp_fase_a: string;
    cp_fase_b: string;
    cp_fase_c: string;
    cp_fase_c_sem1: string;
    cp_fase_c_sem2: string;
    cp_fase_c_agama: string;
    tujuan_pembelajaran: string;
    urutan: number;
  }>(db, 'SELECT * FROM mata_pelajaran ORDER BY urutan ASC').map((r) => ({
    id: r.id,
    kode: r.kode,
    nama: r.nama,
    kelompok: r.kelompok,
    kktp: r.kktp,
    cpFaseA: r.cp_fase_a || '',
    cpFaseB: r.cp_fase_b || '',
    cpFaseC: r.cp_fase_c || '',
    cpFaseCSem1: r.cp_fase_c_sem1 || r.cp_fase_c || '',
    cpFaseCSem2: r.cp_fase_c_sem2 || '',
    cpFaseCAgama: safeParseCpAgama(r.cp_fase_c_agama || ''),
    tujuanPembelajaran: safeParseStringArray(r.tujuan_pembelajaran || '[]'),
    urutan: r.urutan,
  }));

  for (const sem of [1, 2] as SemesterNumber[]) {
    const seedNilai = buildSeedNilai(siswaIds, mapelRows, sem, siswaAgamaMap);
    for (const n of seedNilai) {
      db.run(
        `INSERT INTO nilai (
          siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
          sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          n.siswaId,
          n.mapelId,
          sem,
          n.formatif1,
          n.formatif2,
          n.formatif3,
          n.sumatifLingkup,
          n.sumatifAkhir,
          n.nilaiAkhir,
          n.deskripsiCapaian,
          n.updatedAt,
        ]
      );
    }

    const seedDL = buildSeedDeepLearning(siswaIds, sem);
    for (const d of seedDL) {
      db.run(
        `INSERT INTO deep_learning (
          siswa_id, semester, program_kokurikuler, berkesadaran, bermakna, menggembirakan,
          keimanan, kewargaan, penalaran_kritis, kreativitas,
          kolaborasi, kemandirian, kesehatan, komunikasi, catatan_observasi, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.siswaId,
          sem,
          d.programKokurikuler,
          d.berkesadaran,
          d.bermakna,
          d.menggembirakan,
          d.keimanan,
          d.kewargaan,
          d.penalaranKritis,
          d.kreativitas,
          d.kolaborasi,
          d.kemandirian,
          d.kesehatan,
          d.komunikasi,
          d.catatanObservasi,
          d.updatedAt,
        ]
      );
    }
  }

  ensureSeedTema(db);
  ensureSeedProgramKurikulum(db);
  ensureSeedEkskulSiswa(db);
  ensureSeedCapaianKelas5(db);
}

export async function persistDb(): Promise<void> {
  if (!dbInstance) return;
  const data = dbInstance.export();
  await saveBinaryToIDB(data);
}

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;
  const SQL = await getSqlJs();
  const saved = await loadBinaryFromIDB();

  if (saved && saved.byteLength > 0) {
    try {
      dbInstance = new SQL.Database(saved);
      createSchema(dbInstance);
      const count = queryAll<{ c: number }>(dbInstance, 'SELECT COUNT(*) as c FROM sekolah')[0]?.c ?? 0;
      if (count === 0) {
        seedDatabase(dbInstance);
        await persistDb();
      } else if (ensureMigrations(dbInstance)) {
        await persistDb();
      }
      return dbInstance;
    } catch {
      let rescuedSekolah: Omit<SekolahProfile, 'id'> | null = null;
      try {
        const rescueDb = dbInstance ?? new SQL.Database(saved);
        const raw = queryAll<Record<string, unknown>>(rescueDb, 'SELECT * FROM sekolah LIMIT 1')[0];
        if (raw) {
          rescuedSekolah = mapSekolahRow(raw);
          saveSekolahSnapshot(rescuedSekolah);
        }
      } catch {
        rescuedSekolah = loadSekolahSnapshot();
      }
      dbInstance = new SQL.Database();
      createSchema(dbInstance);
      seedDatabase(dbInstance, rescuedSekolah);
      await persistDb();
      return dbInstance;
    }
  }

  dbInstance = new SQL.Database();
  createSchema(dbInstance);
  seedDatabase(dbInstance);
  await persistDb();
  return dbInstance;
}

export async function resetDatabase(preserveSekolah = true): Promise<void> {
  const SQL = await getSqlJs();
  let preservedProfile: Omit<SekolahProfile, 'id'> | null = null;
  if (preserveSekolah) {
    try {
      if (dbInstance) {
        const raw = queryAll<Record<string, unknown>>(dbInstance, 'SELECT * FROM sekolah LIMIT 1')[0];
        if (raw) {
          const mapped = mapSekolahRow(raw);
          preservedProfile = mapped;
        }
      }
      if (!preservedProfile) {
        preservedProfile = loadSekolahSnapshot();
      }
    } catch {
      preservedProfile = loadSekolahSnapshot();
    }
  } else {
    clearSekolahSnapshot();
  }

  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = new SQL.Database();
  createSchema(dbInstance);
  seedDatabase(dbInstance, preserveSekolah ? preservedProfile : DEFAULT_SEKOLAH);
  if (preserveSekolah && preservedProfile) {
    saveSekolahSnapshot(preservedProfile);
  }
  await persistDb();
}

export async function exportSqliteFile(): Promise<Uint8Array> {
  const db = await initDatabase();
  return db.export();
}

export interface SqliteImportSummary {
  sekolahNama: string;
  npsn: string;
  siswaCount: number;
  mapelCount: number;
  nilaiCount: number;
}

export async function importSqliteFile(bytes: Uint8Array): Promise<SqliteImportSummary> {
  const magic = new TextDecoder().decode(bytes.slice(0, 15));
  if (bytes.byteLength < 100 || magic !== 'SQLite format 3') {
    throw new Error('Berkas yang dipilih bukan file basis data SQLite (.sqlite / .db) yang valid.');
  }
  const SQL = await getSqlJs();
  const testDb = new SQL.Database(bytes);
  try {
    createSchema(testDb);
    ensureMigrations(testDb);
    const sekolahRows = queryAll<Record<string, unknown>>(testDb, 'SELECT * FROM sekolah LIMIT 1');
    if (sekolahRows.length === 0) {
      throw new Error('File SQLite tidak memiliki tabel Identitas Satuan Pendidikan (sekolah) yang valid.');
    }
    const restoredSekolah = mapSekolahRow(sekolahRows[0]);
    const siswaCount = queryAll<{ c: number }>(testDb, 'SELECT COUNT(*) as c FROM siswa')[0]?.c ?? 0;
    const mapelCount = queryAll<{ c: number }>(testDb, 'SELECT COUNT(*) as c FROM mata_pelajaran')[0]?.c ?? 0;
    const nilaiCount = queryAll<{ c: number }>(testDb, 'SELECT COUNT(*) as c FROM nilai')[0]?.c ?? 0;

    if (dbInstance) dbInstance.close();
    dbInstance = testDb;
    saveSekolahSnapshot(restoredSekolah);
    await persistDb();
    return {
      sekolahNama: restoredSekolah.namaSekolah,
      npsn: restoredSekolah.npsn,
      siswaCount,
      mapelCount,
      nilaiCount,
    };
  } catch (err) {
    testDb.close();
    throw err;
  }
}

export async function getAllData(): Promise<{
  sekolah: SekolahProfile;
  siswa: Siswa[];
  mapel: MataPelajaran[];
  programKurikulum: ProgramKurikulum[];
  ekskulSiswa: EkstrakurikulerSiswaRecord[];
  capaianKelas5: CapaianKompetensiTemplate[];
  nilai: NilaiRecord[];
  deepLearning: DeepLearningObservasi[];
  aiAnalisis: AiAnalisisRecord[];
  temaList: TemaTampilan[];
  dbSizeBytes: number;
}> {
  const db = await initDatabase();

  const sekolahRaw = queryAll<Record<string, unknown>>(db, 'SELECT * FROM sekolah LIMIT 1')[0];
  const sekolah = mapSekolahRow(sekolahRaw ?? {});
  if (
    sekolah.namaSekolah !== DEFAULT_SEKOLAH.namaSekolah ||
    sekolah.npsn !== DEFAULT_SEKOLAH.npsn ||
    Boolean(sekolah.logoAplikasi) ||
    Boolean(sekolah.logoKopKanan)
  ) {
    saveSekolahSnapshot(sekolah);
  }

  const siswa: Siswa[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM siswa ORDER BY nama_lengkap ASC'
  ).map((r) => ({
    id: Number(r.id),
    nis: String(r.nis),
    nisn: String(r.nisn),
    namaLengkap: String(r.nama_lengkap),
    jenisKelamin: r.jenis_kelamin === 'P' ? 'P' : 'L',
    tempatLahir: String(r.tempat_lahir),
    tanggalLahir: String(r.tanggal_lahir),
    agama: String(r.agama),
    namaOrangTua: String(r.nama_orang_tua),
    alamat: String(r.alamat),
    sakit: Number(r.sakit ?? 0),
    izin: Number(r.izin ?? 0),
    alpha: Number(r.alpha ?? 0),
    ekstrakurikuler: String(r.ekstrakurikuler ?? ''),
    catatanWaliKelas: String(r.catatan_wali_kelas ?? ''),
    statusKenaikan: String(r.status_kenaikan ?? 'Naik ke Kelas VI (Enam)'),
  }));

  const mapel: MataPelajaran[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM mata_pelajaran ORDER BY urutan ASC, nama ASC'
  ).map((r) => {
    const cpC = String(r.cp_fase_c ?? '');
    return {
      id: Number(r.id),
      kode: String(r.kode),
      nama: String(r.nama),
      kelompok: r.kelompok === 'Muatan Lokal' ? 'Muatan Lokal' : 'Wajib',
      kktp: Number(r.kktp ?? 75),
      cpFaseA: String(r.cp_fase_a ?? ''),
      cpFaseB: String(r.cp_fase_b ?? ''),
      cpFaseC: cpC,
      cpFaseCSem1: String(r.cp_fase_c_sem1 ?? '') || cpC,
      cpFaseCSem2: String(r.cp_fase_c_sem2 ?? ''),
      cpFaseCAgama: safeParseCpAgama(String(r.cp_fase_c_agama ?? '')),
      tujuanPembelajaran: safeParseStringArray(String(r.tujuan_pembelajaran ?? '[]')),
      urutan: Number(r.urutan ?? 1),
    };
  });

  const programKurikulum: ProgramKurikulum[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM program_kurikulum ORDER BY jenis ASC, urutan ASC, nama ASC'
  ).map((r) => {
    const cpC = String(r.cp_fase_c ?? '');
    return {
      id: Number(r.id),
      jenis: r.jenis === 'Ekstrakurikuler' ? 'Ekstrakurikuler' : 'Kokurikuler',
      kode: String(r.kode ?? ''),
      nama: String(r.nama ?? ''),
      dimensiUtama: String(r.dimensi_utama ?? ''),
      cpFaseA: String(r.cp_fase_a ?? ''),
      cpFaseB: String(r.cp_fase_b ?? ''),
      cpFaseC: cpC,
      cpFaseCSem1: String(r.cp_fase_c_sem1 ?? '') || cpC,
      cpFaseCSem2: String(r.cp_fase_c_sem2 ?? ''),
      urutan: Number(r.urutan ?? 1),
    };
  });

  const ekskulSiswa: EkstrakurikulerSiswaRecord[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM ekstrakurikuler_siswa ORDER BY id ASC'
  ).map((r) => {
    const rawPred = String(r.predikat ?? 'Baik');
    const predikat: EkstrakurikulerSiswaRecord['predikat'] =
      rawPred === 'Sangat Baik' || rawPred === 'Cukup' || rawPred === 'Perlu Bimbingan'
        ? rawPred
        : 'Baik';
    return {
      id: Number(r.id),
      siswaId: Number(r.siswa_id),
      semester: Number(r.semester) === 2 ? 2 : 1,
      namaKegiatan: String(r.nama_kegiatan ?? ''),
      predikat,
      keterangan: String(r.keterangan ?? ''),
      updatedAt: String(r.updated_at ?? ''),
    };
  });

  const nilai: NilaiRecord[] = queryAll<Record<string, unknown>>(db, 'SELECT * FROM nilai').map((r) => ({
    id: Number(r.id),
    siswaId: Number(r.siswa_id),
    mapelId: Number(r.mapel_id),
    semester: Number(r.semester) === 2 ? 2 : 1,
    formatif1: Number(r.formatif_1 ?? 0),
    formatif2: Number(r.formatif_2 ?? 0),
    formatif3: Number(r.formatif_3 ?? 0),
    sumatifLingkup: Number(r.sumatif_lingkup ?? 0),
    sumatifAkhir: Number(r.sumatif_akhir ?? 0),
    nilaiAkhir: Number(r.nilai_akhir ?? 0),
    deskripsiCapaian: String(r.deskripsi_capaian ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }));

  const deepLearning: DeepLearningObservasi[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM deep_learning'
  ).map((r) => ({
    id: Number(r.id),
    siswaId: Number(r.siswa_id),
    semester: Number(r.semester) === 2 ? 2 : 1,
    programKokurikuler: String(r.program_kokurikuler ?? ''),
    berkesadaran: Number(r.berkesadaran ?? 3),
    bermakna: Number(r.bermakna ?? 3),
    menggembirakan: Number(r.menggembirakan ?? 3),
    keimanan: Number(r.keimanan ?? 3),
    kewargaan: Number(r.kewargaan ?? 3),
    penalaranKritis: Number(r.penalaran_kritis ?? 3),
    kreativitas: Number(r.kreativitas ?? 3),
    kolaborasi: Number(r.kolaborasi ?? 3),
    kemandirian: Number(r.kemandirian ?? 3),
    kesehatan: Number(r.kesehatan ?? 3),
    komunikasi: Number(r.komunikasi ?? 3),
    catatanObservasi: String(r.catatan_observasi ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }));

  const aiAnalisis: AiAnalisisRecord[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM ai_analisis'
  ).map((r) => ({
    id: Number(r.id),
    siswaId: Number(r.siswa_id),
    semester: Number(r.semester) === 2 ? 2 : 1,
    ringkasan: String(r.ringkasan ?? ''),
    kekuatanUtama: safeParseStringArray(String(r.kekuatan_utama ?? '[]')),
    areaPenguatan: safeParseStringArray(String(r.area_penguatan ?? '[]')),
    strategiMindful: String(r.strategi_mindful ?? ''),
    strategiMeaningful: String(r.strategi_meaningful ?? ''),
    strategiJoyful: String(r.strategi_joyful ?? ''),
    catatanWaliKelas: String(r.catatan_wali_kelas ?? ''),
    rekomendasiOrangTua: String(r.rekomendasi_orang_tua ?? ''),
    createdAt: String(r.created_at ?? ''),
  }));

  const temaList: TemaTampilan[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM tema_tampilan ORDER BY is_bawaan DESC, id ASC'
  ).map((r) => ({
    id: Number(r.id),
    nama: String(r.nama ?? ''),
    kategori: String(r.kategori ?? 'Pendidikan'),
    deskripsi: String(r.deskripsi ?? ''),
    aksenUtama: String(r.aksen_utama ?? '#0F766E'),
    aksenGelap: String(r.aksen_gelap ?? '#115E59'),
    aksenLembut: String(r.aksen_lembut ?? '#F0FDFA'),
    bgTipe: r.bg_tipe === 'preset' || r.bg_tipe === 'upload' ? r.bg_tipe : 'solid',
    bgNilai: String(r.bg_nilai ?? '#F8FAFC'),
    bgOpasitas: Number(r.bg_opasitas ?? 30),
    bgBlur: Number(r.bg_blur ?? 0),
    isBawaan: Number(r.is_bawaan ?? 0) === 1,
    isAktif: Number(r.is_aktif ?? 0) === 1,
  }));

  const capaianKelas5: CapaianKompetensiTemplate[] = queryAll<Record<string, unknown>>(
    db,
    'SELECT * FROM capaian_kompetensi_kelas5 ORDER BY mapel_id ASC, agama ASC, semester ASC'
  ).map((r) => ({
    id: Number(r.id),
    mapelId: Number(r.mapel_id),
    semester: Number(r.semester) === 2 ? 2 : 1,
    agama: String(r.agama ?? ''),
    materiPokok: String(r.materi_pokok ?? ''),
    capaianTuntas: String(r.capaian_tuntas ?? ''),
    capaianPenguatan: String(r.capaian_penguatan ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }));

  const dbSizeBytes = db.export().byteLength;

  return {
    sekolah,
    siswa,
    mapel,
    programKurikulum,
    ekskulSiswa,
    capaianKelas5,
    nilai,
    deepLearning,
    aiAnalisis,
    temaList,
    dbSizeBytes,
  };
}

function safeParseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

// --- CRUD: Sekolah & Semester Aktif ---
export async function setActiveSemester(semester: SemesterNumber): Promise<void> {
  const db = await initDatabase();
  db.run('UPDATE sekolah SET semester_aktif = ?, semester = ?', [
    semester,
    getSemesterLabel(semester),
  ]);
  const raw = queryAll<Record<string, unknown>>(db, 'SELECT * FROM sekolah LIMIT 1')[0];
  if (raw) saveSekolahSnapshot(mapSekolahRow(raw));
  await persistDb();
}

export async function updateSekolah(profile: SekolahProfile): Promise<void> {
  const db = await initDatabase();
  const params = [
    profile.kopInstansi ?? '',
    profile.kopDinas ?? '',
    profile.namaSekolah,
    profile.npsn,
    profile.nss ?? '',
    profile.emailSekolah ?? '',
    profile.akreditasi ?? '',
    profile.alamat,
    profile.kelas,
    profile.fase,
    getSemesterLabel(profile.semesterAktif),
    profile.semesterAktif,
    profile.tahunAjaran,
    profile.namaWaliKelas,
    profile.nipWaliKelas,
    profile.namaKepalaSekolah,
    profile.nipKepalaSekolah,
    profile.tempatTanggalRaport,
    profile.tempatTanggalRaportSem2,
    profile.logoAplikasi ?? '',
    profile.logoKopKanan ?? '',
    normalizeUkuranKertas(profile.ukuranKertas),
    normalizeOrientasiKertas(profile.orientasiKertas),
    Math.max(5, Math.min(40, Math.round(Number(profile.marginAtas ?? 15)))),
    Math.max(5, Math.min(40, Math.round(Number(profile.marginBawah ?? 15)))),
    Math.max(5, Math.min(40, Math.round(Number(profile.marginKiri ?? 15)))),
    Math.max(5, Math.min(40, Math.round(Number(profile.marginKanan ?? 15)))),
    normalizeHexColor(profile.warnaKolomRaport, DEFAULT_SEKOLAH.warnaKolomRaport),
    profile.watermarkAktif === false ? 0 : 1,
    normalizeWatermarkTipe(profile.watermarkTipe),
    profile.watermarkTeks ?? '',
    Math.max(4, Math.min(25, Math.round(Number(profile.watermarkOpasitas ?? 8)))),
  ];
  db.run(
    `UPDATE sekolah SET
      kop_instansi = ?, kop_dinas = ?, nama_sekolah = ?, npsn = ?, nss = ?,
      email_sekolah = ?, akreditasi = ?, alamat = ?, kelas = ?, fase = ?,
      semester = ?, semester_aktif = ?, tahun_ajaran = ?, nama_wali_kelas = ?, nip_wali_kelas = ?,
      nama_kepala_sekolah = ?, nip_kepala_sekolah = ?, tempat_tanggal_raport = ?,
      tempat_tanggal_raport_sem2 = ?, logo_aplikasi = ?, logo_kop_kanan = ?,
      ukuran_kertas = ?, orientasi_kertas = ?, margin_atas = ?, margin_bawah = ?,
      margin_kiri = ?, margin_kanan = ?, warna_kolom_raport = ?,
      watermark_aktif = ?, watermark_tipe = ?, watermark_teks = ?, watermark_opasitas = ?
     WHERE id = ?`,
    [...params, profile.id]
  );
  if (db.getRowsModified() === 0) {
    db.run(
      `UPDATE sekolah SET
        kop_instansi = ?, kop_dinas = ?, nama_sekolah = ?, npsn = ?, nss = ?,
        email_sekolah = ?, akreditasi = ?, alamat = ?, kelas = ?, fase = ?,
        semester = ?, semester_aktif = ?, tahun_ajaran = ?, nama_wali_kelas = ?, nip_wali_kelas = ?,
        nama_kepala_sekolah = ?, nip_kepala_sekolah = ?, tempat_tanggal_raport = ?,
        tempat_tanggal_raport_sem2 = ?, logo_aplikasi = ?, logo_kop_kanan = ?,
        ukuran_kertas = ?, orientasi_kertas = ?, margin_atas = ?, margin_bawah = ?,
        margin_kiri = ?, margin_kanan = ?, warna_kolom_raport = ?,
        watermark_aktif = ?, watermark_tipe = ?, watermark_teks = ?, watermark_opasitas = ?`,
      params
    );
  }
  saveSekolahSnapshot(profile);
  await persistDb();
}

// --- CRUD: Siswa ---
export async function createSiswa(data: Omit<Siswa, 'id'>): Promise<number> {
  const db = await initDatabase();
  db.run(
    `INSERT INTO siswa (
      nis, nisn, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir,
      agama, nama_orang_tua, alamat, sakit, izin, alpha, ekstrakurikuler, catatan_wali_kelas, status_kenaikan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.nis,
      data.nisn,
      data.namaLengkap,
      data.jenisKelamin,
      data.tempatLahir,
      data.tanggalLahir,
      data.agama,
      data.namaOrangTua,
      data.alamat,
      data.sakit,
      data.izin,
      data.alpha,
      data.ekstrakurikuler,
      data.catatanWaliKelas,
      data.statusKenaikan || 'Naik ke Kelas VI (Enam)',
    ]
  );
  const insertedId = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
  const now = new Date().toISOString();
  db.run(`INSERT OR IGNORE INTO deep_learning (siswa_id, semester, updated_at) VALUES (?, 1, ?)`, [
    insertedId,
    now,
  ]);
  db.run(`INSERT OR IGNORE INTO deep_learning (siswa_id, semester, updated_at) VALUES (?, 2, ?)`, [
    insertedId,
    now,
  ]);
  await persistDb();
  return insertedId;
}

function syncSiswaAgamaCapaian(db: Database, siswaId: number, agama: string) {
  const targetAgama = normalizeAgamaKey(agama);
  const now = new Date().toISOString();
  const mapelAgamaRows = queryAll<{ id: number; kode: string; nama: string; kktp: number }>(
    db,
    'SELECT id, kode, nama, kktp FROM mata_pelajaran'
  ).filter((m) => isMapelAgama(m));

  for (const mapel of mapelAgamaRows) {
    const nilaiRows = queryAll<{ id: number; semester: number; nilai_akhir: number }>(
      db,
      'SELECT id, semester, nilai_akhir FROM nilai WHERE siswa_id = ? AND mapel_id = ?',
      [siswaId, mapel.id]
    );
    for (const nr of nilaiRows) {
      const sem: SemesterNumber = nr.semester === 2 ? 2 : 1;
      const tpl =
        queryAll<{
          materi_pokok: string;
          capaian_tuntas: string;
          capaian_penguatan: string;
        }>(
          db,
          `SELECT materi_pokok, capaian_tuntas, capaian_penguatan
           FROM capaian_kompetensi_kelas5
           WHERE mapel_id = ? AND semester = ? AND agama = ? LIMIT 1`,
          [mapel.id, sem, targetAgama]
        )[0] ??
        queryAll<{
          materi_pokok: string;
          capaian_tuntas: string;
          capaian_penguatan: string;
        }>(
          db,
          `SELECT materi_pokok, capaian_tuntas, capaian_penguatan
           FROM capaian_kompetensi_kelas5
           WHERE mapel_id = ? AND semester = ? LIMIT 1`,
          [mapel.id, sem]
        )[0];

      if (!tpl) continue;
      const deskripsi = formatDeskripsiCapaian(
        {
          materiPokok: tpl.materi_pokok,
          capaianTuntas: tpl.capaian_tuntas,
          capaianPenguatan: tpl.capaian_penguatan,
        },
        nr.nilai_akhir,
        mapel.kktp,
        mapel.nama
      );
      db.run('UPDATE nilai SET deskripsi_capaian = ?, updated_at = ? WHERE id = ?', [
        deskripsi,
        now,
        nr.id,
      ]);
    }
  }
}

export async function updateSiswa(data: Siswa): Promise<void> {
  const db = await initDatabase();
  const prevAgamaRow = queryAll<{ agama: string }>(db, 'SELECT agama FROM siswa WHERE id = ?', [
    data.id,
  ])[0];

  db.run(
    `UPDATE siswa SET
      nis = ?, nisn = ?, nama_lengkap = ?, jenis_kelamin = ?, tempat_lahir = ?, tanggal_lahir = ?,
      agama = ?, nama_orang_tua = ?, alamat = ?, sakit = ?, izin = ?, alpha = ?,
      ekstrakurikuler = ?, catatan_wali_kelas = ?, status_kenaikan = ?
     WHERE id = ?`,
    [
      data.nis,
      data.nisn,
      data.namaLengkap,
      data.jenisKelamin,
      data.tempatLahir,
      data.tanggalLahir,
      data.agama,
      data.namaOrangTua,
      data.alamat,
      data.sakit,
      data.izin,
      data.alpha,
      data.ekstrakurikuler,
      data.catatanWaliKelas,
      data.statusKenaikan || 'Naik ke Kelas VI (Enam)',
      data.id,
    ]
  );

  if (
    prevAgamaRow &&
    normalizeAgamaKey(prevAgamaRow.agama) !== normalizeAgamaKey(data.agama)
  ) {
    syncSiswaAgamaCapaian(db, data.id, data.agama);
  }

  await persistDb();
}

export interface AbsensiBatchItem {
  siswaId: number;
  sakit: number;
  izin: number;
  alpha: number;
}

export async function updateSiswaAbsensiBatch(items: AbsensiBatchItem[]): Promise<number> {
  if (items.length === 0) return 0;
  const db = await initDatabase();
  let updated = 0;

  db.run('BEGIN TRANSACTION;');
  try {
    for (const item of items) {
      const sakit = Math.max(0, Math.round(Number(item.sakit) || 0));
      const izin = Math.max(0, Math.round(Number(item.izin) || 0));
      const alpha = Math.max(0, Math.round(Number(item.alpha) || 0));
      db.run('UPDATE siswa SET sakit = ?, izin = ?, alpha = ? WHERE id = ?', [
        sakit,
        izin,
        alpha,
        item.siswaId,
      ]);
      updated += 1;
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }

  await persistDb();
  return updated;
}

export interface CatatanBatchItem {
  siswaId: number;
  catatanWaliKelas: string;
}

export async function updateSiswaCatatanBatch(items: CatatanBatchItem[]): Promise<number> {
  if (items.length === 0) return 0;
  const db = await initDatabase();
  let updated = 0;

  db.run('BEGIN TRANSACTION;');
  try {
    for (const item of items) {
      const catatan = String(item.catatanWaliKelas ?? '').trim();
      db.run('UPDATE siswa SET catatan_wali_kelas = ? WHERE id = ?', [catatan, item.siswaId]);
      updated += 1;
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }

  await persistDb();
  return updated;
}

export async function deleteSiswa(id: number): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM nilai WHERE siswa_id = ?', [id]);
  db.run('DELETE FROM deep_learning WHERE siswa_id = ?', [id]);
  db.run('DELETE FROM ai_analisis WHERE siswa_id = ?', [id]);
  db.run('DELETE FROM ekstrakurikuler_siswa WHERE siswa_id = ?', [id]);
  db.run('DELETE FROM siswa WHERE id = ?', [id]);
  await persistDb();
}

export type SiswaImportMode = 'upsert' | 'append' | 'replace';

export async function importSiswaBatch(
  rows: Omit<Siswa, 'id'>[],
  mode: SiswaImportMode = 'upsert'
): Promise<{ inserted: number; updated: number; total: number }> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  let inserted = 0;
  let updated = 0;

  db.run('BEGIN TRANSACTION;');
  try {
    if (mode === 'replace') {
      db.run('DELETE FROM nilai');
      db.run('DELETE FROM deep_learning');
      db.run('DELETE FROM ai_analisis');
      db.run('DELETE FROM ekstrakurikuler_siswa');
      db.run('DELETE FROM siswa');
    }

    const existing =
      mode === 'upsert'
        ? queryAll<{ id: number; nis: string; nisn: string }>(
            db,
            'SELECT id, nis, nisn FROM siswa'
          )
        : [];
    const byNisn = new Map<string, number>();
    const byNis = new Map<string, number>();
    for (const ex of existing) {
      if (ex.nisn && ex.nisn.trim()) byNisn.set(ex.nisn.trim(), ex.id);
      if (ex.nis && ex.nis.trim()) byNis.set(ex.nis.trim(), ex.id);
    }

    for (const data of rows) {
      const nisnKey = (data.nisn || '').trim();
      const nisKey = (data.nis || '').trim();
      const matchedId =
        mode === 'upsert'
          ? (nisnKey ? byNisn.get(nisnKey) : undefined) ?? (nisKey ? byNis.get(nisKey) : undefined)
          : undefined;

      if (matchedId !== undefined) {
        const prevAgamaRow = queryAll<{ agama: string }>(
          db,
          'SELECT agama FROM siswa WHERE id = ?',
          [matchedId]
        )[0];
        db.run(
          `UPDATE siswa SET
            nis = ?, nisn = ?, nama_lengkap = ?, jenis_kelamin = ?, tempat_lahir = ?, tanggal_lahir = ?,
            agama = ?, nama_orang_tua = ?, alamat = ?,
            sakit = CASE WHEN ? > 0 THEN ? ELSE sakit END,
            izin = CASE WHEN ? > 0 THEN ? ELSE izin END,
            alpha = CASE WHEN ? > 0 THEN ? ELSE alpha END,
            ekstrakurikuler = CASE WHEN ? != '' THEN ? ELSE ekstrakurikuler END,
            catatan_wali_kelas = CASE WHEN ? != '' THEN ? ELSE catatan_wali_kelas END,
            status_kenaikan = CASE WHEN ? != '' THEN ? ELSE status_kenaikan END
           WHERE id = ?`,
          [
            data.nis,
            data.nisn,
            data.namaLengkap,
            data.jenisKelamin,
            data.tempatLahir,
            data.tanggalLahir,
            data.agama,
            data.namaOrangTua,
            data.alamat,
            data.sakit,
            data.sakit,
            data.izin,
            data.izin,
            data.alpha,
            data.alpha,
            data.ekstrakurikuler || '',
            data.ekstrakurikuler || '',
            data.catatanWaliKelas || '',
            data.catatanWaliKelas || '',
            data.statusKenaikan || '',
            data.statusKenaikan || '',
            matchedId,
          ]
        );
        if (
          prevAgamaRow &&
          normalizeAgamaKey(prevAgamaRow.agama) !== normalizeAgamaKey(data.agama)
        ) {
          syncSiswaAgamaCapaian(db, matchedId, data.agama);
        }
        updated += 1;
      } else {
        db.run(
          `INSERT INTO siswa (
            nis, nisn, nama_lengkap, jenis_kelamin, tempat_lahir, tanggal_lahir,
            agama, nama_orang_tua, alamat, sakit, izin, alpha, ekstrakurikuler, catatan_wali_kelas, status_kenaikan
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            data.nis,
            data.nisn,
            data.namaLengkap,
            data.jenisKelamin,
            data.tempatLahir,
            data.tanggalLahir,
            data.agama,
            data.namaOrangTua,
            data.alamat,
            data.sakit,
            data.izin,
            data.alpha,
            data.ekstrakurikuler || 'Pramuka (Baik)',
            data.catatanWaliKelas || '',
            data.statusKenaikan || 'Naik ke Kelas VI (Enam)',
          ]
        );
        const insertedId = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
        db.run(
          `INSERT OR IGNORE INTO deep_learning (siswa_id, semester, updated_at) VALUES (?, 1, ?)`,
          [insertedId, now]
        );
        db.run(
          `INSERT OR IGNORE INTO deep_learning (siswa_id, semester, updated_at) VALUES (?, 2, ?)`,
          [insertedId, now]
        );
        if (nisnKey) byNisn.set(nisnKey, insertedId);
        if (nisKey) byNis.set(nisKey, insertedId);
        inserted += 1;
      }
    }

    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }

  await persistDb();
  return { inserted, updated, total: inserted + updated };
}

// --- CRUD: Mata Pelajaran (Intrakurikuler & CP Fase A, B, C Sem 1 & 2) ---
export async function createMapel(data: Omit<MataPelajaran, 'id'>): Promise<number> {
  const db = await initDatabase();
  const cpSem1 = data.cpFaseCSem1 || data.cpFaseC || '';
  const cpSem2 = data.cpFaseCSem2 || '';
  db.run(
    `INSERT INTO mata_pelajaran (
      kode, nama, kelompok, kktp, cp_fase_a, cp_fase_b, cp_fase_c,
      cp_fase_c_sem1, cp_fase_c_sem2, cp_fase_c_agama, tujuan_pembelajaran, urutan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.kode,
      data.nama,
      data.kelompok,
      data.kktp,
      data.cpFaseA || '',
      data.cpFaseB || '',
      cpSem1,
      cpSem1,
      cpSem2,
      data.cpFaseCAgama ? JSON.stringify(data.cpFaseCAgama) : '{}',
      JSON.stringify(data.tujuanPembelajaran),
      data.urutan,
    ]
  );
  const id = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
  ensureSeedCapaianKelas5(db);
  await persistDb();
  return id;
}

export async function updateMapel(data: MataPelajaran): Promise<void> {
  const db = await initDatabase();
  const cpSem1 = data.cpFaseCSem1 || data.cpFaseC || '';
  const cpSem2 = data.cpFaseCSem2 || '';
  db.run(
    `UPDATE mata_pelajaran SET
      kode = ?, nama = ?, kelompok = ?, kktp = ?, cp_fase_a = ?, cp_fase_b = ?, cp_fase_c = ?,
      cp_fase_c_sem1 = ?, cp_fase_c_sem2 = ?, cp_fase_c_agama = ?, tujuan_pembelajaran = ?, urutan = ?
     WHERE id = ?`,
    [
      data.kode,
      data.nama,
      data.kelompok,
      data.kktp,
      data.cpFaseA || '',
      data.cpFaseB || '',
      cpSem1,
      cpSem1,
      cpSem2,
      data.cpFaseCAgama ? JSON.stringify(data.cpFaseCAgama) : '{}',
      JSON.stringify(data.tujuanPembelajaran),
      data.urutan,
      data.id,
    ]
  );
  await persistDb();
}

export async function deleteMapel(id: number): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM capaian_kompetensi_kelas5 WHERE mapel_id = ?', [id]);
  db.run('DELETE FROM nilai WHERE mapel_id = ?', [id]);
  db.run('DELETE FROM mata_pelajaran WHERE id = ?', [id]);
  await persistDb();
}

// --- CRUD: Program Kurikulum (Kokurikuler & Ekstrakurikuler CP Fase A, B, C Sem 1 & 2) ---
export async function createProgramKurikulum(
  data: Omit<ProgramKurikulum, 'id'>
): Promise<number> {
  const db = await initDatabase();
  const cpSem1 = data.cpFaseCSem1 || data.cpFaseC || '';
  const cpSem2 = data.cpFaseCSem2 || '';
  db.run(
    `INSERT INTO program_kurikulum (
      jenis, kode, nama, dimensi_utama, cp_fase_a, cp_fase_b, cp_fase_c, cp_fase_c_sem1, cp_fase_c_sem2, urutan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.jenis,
      data.kode,
      data.nama,
      data.dimensiUtama || '',
      data.cpFaseA || '',
      data.cpFaseB || '',
      cpSem1,
      cpSem1,
      cpSem2,
      data.urutan,
    ]
  );
  const id = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
  await persistDb();
  return id;
}

export async function updateProgramKurikulum(data: ProgramKurikulum): Promise<void> {
  const db = await initDatabase();
  const cpSem1 = data.cpFaseCSem1 || data.cpFaseC || '';
  const cpSem2 = data.cpFaseCSem2 || '';
  db.run(
    `UPDATE program_kurikulum SET
      jenis = ?, kode = ?, nama = ?, dimensi_utama = ?,
      cp_fase_a = ?, cp_fase_b = ?, cp_fase_c = ?, cp_fase_c_sem1 = ?, cp_fase_c_sem2 = ?, urutan = ?
     WHERE id = ?`,
    [
      data.jenis,
      data.kode,
      data.nama,
      data.dimensiUtama || '',
      data.cpFaseA || '',
      data.cpFaseB || '',
      cpSem1,
      cpSem1,
      cpSem2,
      data.urutan,
      data.id,
    ]
  );
  await persistDb();
}

export async function deleteProgramKurikulum(id: number): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM program_kurikulum WHERE id = ?', [id]);
  await persistDb();
}

// --- CRUD: Ekstrakurikuler Siswa (Per Semester) ---
async function syncSiswaEkskulSummary(db: Database, siswaId: number, semester: SemesterNumber) {
  const rows = queryAll<{ nama_kegiatan: string; predikat: string }>(
    db,
    'SELECT nama_kegiatan, predikat FROM ekstrakurikuler_siswa WHERE siswa_id = ? AND semester = ? ORDER BY id ASC',
    [siswaId, semester]
  );
  const summary = rows.map((r) => `${r.nama_kegiatan} (${r.predikat})`).join(', ');
  db.run('UPDATE siswa SET ekstrakurikuler = ? WHERE id = ?', [summary, siswaId]);
}

export async function createEkskulSiswa(
  input: Omit<EkstrakurikulerSiswaRecord, 'id' | 'updatedAt'>
): Promise<number> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO ekstrakurikuler_siswa (
      siswa_id, semester, nama_kegiatan, predikat, keterangan, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      input.siswaId,
      input.semester,
      input.namaKegiatan,
      input.predikat,
      input.keterangan,
      now,
    ]
  );
  const id = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
  await syncSiswaEkskulSummary(db, input.siswaId, input.semester);
  await persistDb();
  return id;
}

export async function updateEkskulSiswa(
  input: Omit<EkstrakurikulerSiswaRecord, 'updatedAt'>
): Promise<void> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `UPDATE ekstrakurikuler_siswa SET
      nama_kegiatan = ?, predikat = ?, keterangan = ?, updated_at = ?
     WHERE id = ?`,
    [input.namaKegiatan, input.predikat, input.keterangan, now, input.id]
  );
  await syncSiswaEkskulSummary(db, input.siswaId, input.semester);
  await persistDb();
}

export async function deleteEkskulSiswa(
  id: number,
  siswaId: number,
  semester: SemesterNumber
): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM ekstrakurikuler_siswa WHERE id = ?', [id]);
  await syncSiswaEkskulSummary(db, siswaId, semester);
  await persistDb();
}

// --- CRUD: Nilai (Per Semester) ---
export async function upsertNilai(input: {
  siswaId: number;
  mapelId: number;
  semester: SemesterNumber;
  sumatifAkhir: number;
  deskripsiCapaian: string;
}): Promise<void> {
  const db = await initDatabase();
  const nilaiAkhir = hitungNilaiAkhir(input.sumatifAkhir);
  const now = new Date().toISOString();

  db.run(
    `INSERT INTO nilai (
      siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
      sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(siswa_id, mapel_id, semester) DO UPDATE SET
      formatif_1 = excluded.formatif_1,
      formatif_2 = excluded.formatif_2,
      formatif_3 = excluded.formatif_3,
      sumatif_lingkup = excluded.sumatif_lingkup,
      sumatif_akhir = excluded.sumatif_akhir,
      nilai_akhir = excluded.nilai_akhir,
      deskripsi_capaian = excluded.deskripsi_capaian,
      updated_at = excluded.updated_at`,
    [
      input.siswaId,
      input.mapelId,
      input.semester,
      nilaiAkhir,
      nilaiAkhir,
      nilaiAkhir,
      nilaiAkhir,
      nilaiAkhir,
      nilaiAkhir,
      input.deskripsiCapaian,
      now,
    ]
  );
  await persistDb();
}

export async function deleteNilai(
  siswaId: number,
  mapelId: number,
  semester: SemesterNumber
): Promise<void> {
  const db = await initDatabase();
  db.run('DELETE FROM nilai WHERE siswa_id = ? AND mapel_id = ? AND semester = ?', [
    siswaId,
    mapelId,
    semester,
  ]);
  await persistDb();
}

export async function importNilaiBatch(
  items: {
    siswaId: number;
    mapelId: number;
    semester: SemesterNumber;
    sumatifAkhir: number;
    deskripsiCapaian: string;
  }[]
): Promise<{ saved: number }> {
  if (items.length === 0) return { saved: 0 };
  const db = await initDatabase();
  const now = new Date().toISOString();
  let saved = 0;

  db.run('BEGIN TRANSACTION;');
  try {
    for (const item of items) {
      const nilaiAkhir = hitungNilaiAkhir(item.sumatifAkhir);
      db.run(
        `INSERT INTO nilai (
          siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
          sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(siswa_id, mapel_id, semester) DO UPDATE SET
          formatif_1 = excluded.formatif_1,
          formatif_2 = excluded.formatif_2,
          formatif_3 = excluded.formatif_3,
          sumatif_lingkup = excluded.sumatif_lingkup,
          sumatif_akhir = excluded.sumatif_akhir,
          nilai_akhir = excluded.nilai_akhir,
          deskripsi_capaian = CASE
            WHEN excluded.deskripsi_capaian != '' THEN excluded.deskripsi_capaian
            ELSE nilai.deskripsi_capaian
          END,
          updated_at = excluded.updated_at`,
        [
          item.siswaId,
          item.mapelId,
          item.semester,
          nilaiAkhir,
          nilaiAkhir,
          nilaiAkhir,
          nilaiAkhir,
          nilaiAkhir,
          nilaiAkhir,
          item.deskripsiCapaian,
          now,
        ]
      );
      saved += 1;
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }

  await persistDb();
  return { saved };
}

// --- CRUD: Capaian Kompetensi Kelas 5 (Semester 1 & Semester 2) ---
export async function upsertCapaianKelas5(
  input: Omit<CapaianKompetensiTemplate, 'id' | 'updatedAt'>
): Promise<void> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO capaian_kompetensi_kelas5 (
      mapel_id, semester, agama, materi_pokok, capaian_tuntas, capaian_penguatan, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(mapel_id, semester, agama) DO UPDATE SET
      materi_pokok = excluded.materi_pokok,
      capaian_tuntas = excluded.capaian_tuntas,
      capaian_penguatan = excluded.capaian_penguatan,
      updated_at = excluded.updated_at`,
    [
      input.mapelId,
      input.semester,
      input.agama ?? '',
      input.materiPokok,
      input.capaianTuntas,
      input.capaianPenguatan,
      now,
    ]
  );
  await persistDb();
}

export async function upsertCapaianKelas5Batch(
  items: Omit<CapaianKompetensiTemplate, 'id' | 'updatedAt'>[]
): Promise<void> {
  if (items.length === 0) return;
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run('BEGIN TRANSACTION;');
  try {
    for (const item of items) {
      db.run(
        `INSERT INTO capaian_kompetensi_kelas5 (
          mapel_id, semester, agama, materi_pokok, capaian_tuntas, capaian_penguatan, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(mapel_id, semester, agama) DO UPDATE SET
          materi_pokok = excluded.materi_pokok,
          capaian_tuntas = excluded.capaian_tuntas,
          capaian_penguatan = excluded.capaian_penguatan,
          updated_at = excluded.updated_at`,
        [
          item.mapelId,
          item.semester,
          item.agama ?? '',
          item.materiPokok,
          item.capaianTuntas,
          item.capaianPenguatan,
          now,
        ]
      );
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
  await persistDb();
}

export async function upsertCapaianSiswaBatch(
  items: {
    siswaId: number;
    mapelId: number;
    semester: SemesterNumber;
    sumatifAkhir?: number;
    deskripsiCapaian: string;
  }[]
): Promise<void> {
  if (items.length === 0) return;
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run('BEGIN TRANSACTION;');
  try {
    for (const item of items) {
      const defaultNilai = hitungNilaiAkhir(item.sumatifAkhir ?? 80);
      db.run(
        `INSERT INTO nilai (
          siswa_id, mapel_id, semester, formatif_1, formatif_2, formatif_3,
          sumatif_lingkup, sumatif_akhir, nilai_akhir, deskripsi_capaian, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(siswa_id, mapel_id, semester) DO UPDATE SET
          deskripsi_capaian = excluded.deskripsi_capaian,
          updated_at = excluded.updated_at`,
        [
          item.siswaId,
          item.mapelId,
          item.semester,
          defaultNilai,
          defaultNilai,
          defaultNilai,
          defaultNilai,
          defaultNilai,
          defaultNilai,
          item.deskripsiCapaian,
          now,
        ]
      );
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
  await persistDb();
}

// --- CRUD: Kokurikuler & Deep Learning Observasi (Per Semester) ---
export async function upsertDeepLearning(
  input: Omit<DeepLearningObservasi, 'id' | 'updatedAt'>
): Promise<void> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO deep_learning (
      siswa_id, semester, program_kokurikuler, berkesadaran, bermakna, menggembirakan,
      keimanan, kewargaan, penalaran_kritis, kreativitas,
      kolaborasi, kemandirian, kesehatan, komunikasi, catatan_observasi, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(siswa_id, semester) DO UPDATE SET
      program_kokurikuler = excluded.program_kokurikuler,
      berkesadaran = excluded.berkesadaran,
      bermakna = excluded.bermakna,
      menggembirakan = excluded.menggembirakan,
      keimanan = excluded.keimanan,
      kewargaan = excluded.kewargaan,
      penalaran_kritis = excluded.penalaran_kritis,
      kreativitas = excluded.kreativitas,
      kolaborasi = excluded.kolaborasi,
      kemandirian = excluded.kemandirian,
      kesehatan = excluded.kesehatan,
      komunikasi = excluded.komunikasi,
      catatan_observasi = excluded.catatan_observasi,
      updated_at = excluded.updated_at`,
    [
      input.siswaId,
      input.semester,
      input.programKokurikuler || '',
      input.berkesadaran,
      input.bermakna,
      input.menggembirakan,
      input.keimanan,
      input.kewargaan,
      input.penalaranKritis,
      input.kreativitas,
      input.kolaborasi,
      input.kemandirian,
      input.kesehatan,
      input.komunikasi,
      input.catatanObservasi,
      now,
    ]
  );
  await persistDb();
}

// --- CRUD: AI Analisis (Per Semester) ---
export async function saveAiAnalisis(
  input: Omit<AiAnalisisRecord, 'id' | 'createdAt'>
): Promise<void> {
  const db = await initDatabase();
  const now = new Date().toISOString();
  db.run(
    `INSERT INTO ai_analisis (
      siswa_id, semester, ringkasan, kekuatan_utama, area_penguatan,
      strategi_mindful, strategi_meaningful, strategi_joyful,
      catatan_wali_kelas, rekomendasi_orang_tua, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(siswa_id, semester) DO UPDATE SET
      ringkasan = excluded.ringkasan,
      kekuatan_utama = excluded.kekuatan_utama,
      area_penguatan = excluded.area_penguatan,
      strategi_mindful = excluded.strategi_mindful,
      strategi_meaningful = excluded.strategi_meaningful,
      strategi_joyful = excluded.strategi_joyful,
      catatan_wali_kelas = excluded.catatan_wali_kelas,
      rekomendasi_orang_tua = excluded.rekomendasi_orang_tua,
      created_at = excluded.created_at`,
    [
      input.siswaId,
      input.semester,
      input.ringkasan,
      JSON.stringify(input.kekuatanUtama),
      JSON.stringify(input.areaPenguatan),
      input.strategiMindful,
      input.strategiMeaningful,
      input.strategiJoyful,
      input.catatanWaliKelas,
      input.rekomendasiOrangTua,
      now,
    ]
  );
  await persistDb();
}

// --- CRUD: Tema & Latar Belakang ---
export async function setActiveTema(id: number): Promise<void> {
  const db = await initDatabase();
  db.run('UPDATE tema_tampilan SET is_aktif = 0');
  db.run('UPDATE tema_tampilan SET is_aktif = 1 WHERE id = ?', [id]);
  await persistDb();
}

export async function createTema(data: Omit<TemaTampilan, 'id'>): Promise<number> {
  const db = await initDatabase();
  if (data.isAktif) {
    db.run('UPDATE tema_tampilan SET is_aktif = 0');
  }
  db.run(
    `INSERT INTO tema_tampilan (
      nama, kategori, deskripsi, aksen_utama, aksen_gelap, aksen_lembut,
      bg_tipe, bg_nilai, bg_opasitas, bg_blur, is_bawaan, is_aktif
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.nama,
      data.kategori,
      data.deskripsi,
      data.aksenUtama,
      data.aksenGelap,
      data.aksenLembut,
      data.bgTipe,
      data.bgNilai,
      data.bgOpasitas,
      data.bgBlur,
      data.isBawaan ? 1 : 0,
      data.isAktif ? 1 : 0,
    ]
  );
  const id = queryAll<{ id: number }>(db, 'SELECT last_insert_rowid() as id')[0].id;
  await persistDb();
  return id;
}

export async function updateTema(data: TemaTampilan): Promise<void> {
  const db = await initDatabase();
  if (data.isAktif) {
    db.run('UPDATE tema_tampilan SET is_aktif = 0');
  }
  db.run(
    `UPDATE tema_tampilan SET
      nama = ?, kategori = ?, deskripsi = ?, aksen_utama = ?, aksen_gelap = ?, aksen_lembut = ?,
      bg_tipe = ?, bg_nilai = ?, bg_opasitas = ?, bg_blur = ?, is_aktif = ?
     WHERE id = ?`,
    [
      data.nama,
      data.kategori,
      data.deskripsi,
      data.aksenUtama,
      data.aksenGelap,
      data.aksenLembut,
      data.bgTipe,
      data.bgNilai,
      data.bgOpasitas,
      data.bgBlur,
      data.isAktif ? 1 : 0,
      data.id,
    ]
  );
  await persistDb();
}

export async function deleteTema(id: number): Promise<void> {
  const db = await initDatabase();
  const target = queryAll<{ is_aktif: number; is_bawaan: number }>(
    db,
    'SELECT is_aktif, is_bawaan FROM tema_tampilan WHERE id = ?',
    [id]
  )[0];
  if (!target || target.is_bawaan === 1) return;

  db.run('DELETE FROM tema_tampilan WHERE id = ?', [id]);
  if (target.is_aktif === 1) {
    db.run(
      'UPDATE tema_tampilan SET is_aktif = 1 WHERE id = (SELECT id FROM tema_tampilan ORDER BY id ASC LIMIT 1)'
    );
  }
  await persistDb();
}

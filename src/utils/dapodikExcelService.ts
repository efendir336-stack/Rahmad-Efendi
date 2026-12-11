import * as XLSX from 'xlsx';
import { SekolahProfile, Siswa } from '../types/raport';

export interface ParsedDapodikSiswa {
  rowNumber: number;
  rombel: string;
  data: Omit<Siswa, 'id'>;
}

export interface DapodikParseResult {
  sheetName: string;
  detectedFormat: 'dapodik-2row' | 'dapodik-1row';
  rows: ParsedDapodikSiswa[];
  rombels: string[];
  skippedRows: number;
}

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  pebruari: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  may: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  agt: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nov: '11',
  nopember: '11',
  nop: '11',
  desember: '12',
  des: '12',
  dec: '12',
};

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val) ? String(val) : String(val);
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

function cleanIdNumber(val: unknown): string {
  const s = cleanCell(val);
  if (!s || s === '-' || s.toLowerCase() === 'null') return '';
  // Hapus tanda petik pembuka khas export Excel teks ('0148291022)
  return s.replace(/^'+/, '').replace(/\.0$/, '').trim();
}

function normalizeHeaderText(val: unknown): string {
  return cleanCell(val)
    .toLowerCase()
    .replace(/[^a-z0-9\s/.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeGender(val: unknown): 'L' | 'P' {
  const s = cleanCell(val).toLowerCase();
  if (s === 'p' || s.startsWith('perempuan') || s === 'pr' || s === 'wanita' || s === 'f') {
    return 'P';
  }
  return 'L';
}

function normalizeAgama(val: unknown): string {
  const s = cleanCell(val).toLowerCase();
  if (!s) return 'Islam';
  if (s.includes('islam')) return 'Islam';
  if (s.includes('katolik') || s.includes('katholik')) return 'Katolik';
  if (s.includes('kristen') || s.includes('protestan')) return 'Kristen';
  if (s.includes('hindu')) return 'Hindu';
  if (s.includes('buddha') || s.includes('budha')) return 'Buddha';
  if (s.includes('konghucu') || s.includes('khonghucu')) return 'Konghucu';
  return cleanCell(val);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return '2014-06-01';

  // Excel serial date number (mis. 41791)
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
  }

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}`;
  }

  const raw = cleanCell(val);
  if (!raw) return '2014-06-01';

  // Format ISO: YYYY-MM-DD atau YYYY/MM/DD
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }

  // Format DD-MM-YYYY atau DD/MM/YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${pad2(Number(dmyMatch[2]))}-${pad2(Number(dmyMatch[1]))}`;
  }

  // Format Indonesia: 14 Mei 2014
  const idMatch = raw.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  if (idMatch && INDONESIAN_MONTHS[idMatch[2]]) {
    return `${idMatch[3]}-${INDONESIAN_MONTHS[idMatch[2]]}-${pad2(Number(idMatch[1]))}`;
  }

  return raw;
}

function buildFullAddress(parts: {
  alamat: string;
  rt: string;
  rw: string;
  dusun: string;
  kelurahan: string;
  kecamatan: string;
}): string {
  const segments: string[] = [];
  const base = parts.alamat.trim();
  if (base && base !== '-') segments.push(base);

  const lowerBase = base.toLowerCase();
  const rtClean = parts.rt.replace(/^0+/, '') || parts.rt;
  const rwClean = parts.rw.replace(/^0+/, '') || parts.rw;
  if ((rtClean || rwClean) && !lowerBase.includes('rt')) {
    const rtRw = [rtClean ? `RT ${parts.rt}` : '', rwClean ? `RW ${parts.rw}` : '']
      .filter(Boolean)
      .join('/');
    if (rtRw) segments.push(rtRw);
  }

  if (parts.dusun && parts.dusun !== '-' && !lowerBase.includes(parts.dusun.toLowerCase())) {
    segments.push(parts.dusun);
  }
  if (
    parts.kelurahan &&
    parts.kelurahan !== '-' &&
    !lowerBase.includes(parts.kelurahan.toLowerCase())
  ) {
    segments.push(`Kel. ${parts.kelurahan}`);
  }
  if (
    parts.kecamatan &&
    parts.kecamatan !== '-' &&
    !lowerBase.includes(parts.kecamatan.toLowerCase())
  ) {
    segments.push(`Kec. ${parts.kecamatan}`);
  }

  return segments.join(', ');
}

/**
 * Mengurai berkas Excel/CSV ekspor Daftar Peserta Didik dari Aplikasi Dapodik
 * (mendukung header 2 baris bergabungan asli Dapodik maupun tabel datar 1 baris).
 */
export async function parseDapodikExcelFile(file: File): Promise<DapodikParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });

  if (!workbook.SheetNames.length) {
    throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');
  }

  // Cari sheet pertama yang memiliki kolom khas Dapodik
  let chosenSheetName = workbook.SheetNames[0];
  let chosenMatrix: unknown[][] = [];
  let chosenMerges: XLSX.Range[] = [];
  let headerRowIdx = -1;

  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const scanLimit = Math.min(matrix.length, 20);
    for (let r = 0; r < scanLimit; r++) {
      const normalized = (matrix[r] || []).map(normalizeHeaderText);
      const hasNama = normalized.some(
        (h) =>
          h === 'nama' ||
          h === 'nama lengkap' ||
          h === 'nama peserta didik' ||
          h === 'nama siswa'
      );
      const hasDapodikKey = normalized.some(
        (h) =>
          h === 'nipd' ||
          h === 'nis' ||
          h === 'nisn' ||
          h === 'jk' ||
          h === 'jenis kelamin' ||
          h === 'tempat lahir'
      );
      if (hasNama && hasDapodikKey) {
        chosenSheetName = name;
        chosenMatrix = matrix;
        chosenMerges = ws['!merges'] ?? [];
        headerRowIdx = r;
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Header kolom Dapodik tidak ditemukan. Pastikan berkas memiliki kolom "Nama", serta "NIPD"/"NIS", "NISN", atau "JK".'
    );
  }

  const rowA = chosenMatrix[headerRowIdx] || [];
  const rowB = chosenMatrix[headerRowIdx + 1] || [];
  const maxCols = Math.max(rowA.length, rowB.length);

  // Deteksi apakah menggunakan format header 2 baris asli Dapodik
  // (mis. baris atas memiliki "Data Ayah" / "Data Ibu" / "Data Wali", baris bawah memiliki sub-header "Nama", "Tahun Lahir", "NIK", dll.)
  const rowANorm = Array.from({ length: maxCols }, (_, c) => normalizeHeaderText(rowA[c]));
  const rowBNorm = Array.from({ length: maxCols }, (_, c) => normalizeHeaderText(rowB[c]));

  const hasParentGroupInRowA = rowANorm.some(
    (h) => h.includes('data ayah') || h.includes('data ibu') || h.includes('data wali')
  );
  const hasSubHeaderInRowB = rowBNorm.some(
    (h) =>
      h === 'nama' ||
      h === 'tahun lahir' ||
      h === 'jenjang pendidikan' ||
      h === 'pekerjaan' ||
      h === 'penghasilan'
  );
  const isTwoRowDapodik = hasParentGroupInRowA && hasSubHeaderInRowB;

  // Bangun label header gabungan per kolom (memperhitungkan merged cells di rowA)
  const groupRow: string[] = Array.from({ length: maxCols }, (_, c) => rowANorm[c] || '');
  if (isTwoRowDapodik) {
    for (const m of chosenMerges) {
      if (m.s.r === headerRowIdx && m.e.c > m.s.c) {
        const label = rowANorm[m.s.c];
        if (label) {
          for (let c = m.s.c; c <= Math.min(m.e.c, maxCols - 1); c++) {
            groupRow[c] = label;
          }
        }
      }
    }
    // Fallback jika file disimpan ulang tanpa metadata merge (!merges)
    let activeParentGroup = '';
    for (let c = 0; c < maxCols; c++) {
      const cell = groupRow[c];
      if (cell.includes('data ayah') || cell.includes('data ibu') || cell.includes('data wali')) {
        activeParentGroup = cell;
      } else if (cell !== '') {
        activeParentGroup = '';
      } else if (activeParentGroup && rowBNorm[c]) {
        groupRow[c] = activeParentGroup;
      }
    }
  }

  const colHeaders: string[] = Array.from({ length: maxCols }, (_, c) => {
    const top = groupRow[c] || '';
    const sub = isTwoRowDapodik ? rowBNorm[c] || '' : '';
    if (top && sub && top !== sub) {
      return `${top} - ${sub}`;
    }
    return top || sub;
  });

  const findCol = (matcher: (h: string, idx: number) => boolean): number => {
    for (let c = 0; c < colHeaders.length; c++) {
      if (matcher(colHeaders[c], c)) return c;
    }
    return -1;
  };

  const colMap = {
    nama: findCol(
      (h) =>
        h === 'nama' ||
        h === 'nama lengkap' ||
        h === 'nama peserta didik' ||
        h === 'nama siswa'
    ),
    nipd: findCol((h) => h === 'nipd' || h === 'nis' || h === 'no induk' || h === 'nomor induk'),
    jk: findCol((h) => h === 'jk' || h === 'l/p' || h === 'jenis kelamin'),
    nisn: findCol((h) => h === 'nisn'),
    tempatLahir: findCol((h) => h === 'tempat lahir' || h === 'tmp lahir'),
    tanggalLahir: findCol((h) => h === 'tanggal lahir' || h === 'tgl lahir'),
    agama: findCol((h) => h === 'agama'),
    alamat: findCol((h) => h === 'alamat' || h === 'alamat jalan' || h === 'alamat lengkap'),
    rt: findCol((h) => h === 'rt'),
    rw: findCol((h) => h === 'rw'),
    dusun: findCol((h) => h === 'dusun' || h === 'nama dusun'),
    kelurahan: findCol((h) => h === 'kelurahan' || h === 'desa/kelurahan' || h === 'desa'),
    kecamatan: findCol((h) => h === 'kecamatan'),
    namaAyah: findCol(
      (h) =>
        h === 'data ayah - nama' ||
        h === 'nama ayah' ||
        h === 'ayah' ||
        h === 'nama ayah / orang tua'
    ),
    namaIbu: findCol((h) => h === 'data ibu - nama' || h === 'nama ibu' || h === 'ibu'),
    namaWali: findCol((h) => h === 'data wali - nama' || h === 'nama wali' || h === 'wali'),
    namaOrangTua: findCol(
      (h) =>
        h === 'nama orang tua' ||
        h === 'nama orang tua/wali' ||
        h === 'nama orang tua / wali' ||
        h === 'orang tua' ||
        h === 'orang tua/wali'
    ),
    rombel: findCol(
      (h) => h === 'rombel saat ini' || h === 'rombel' || h === 'kelas' || h === 'rombongan belajar'
    ),
    sakit: findCol((h) => h === 'sakit'),
    izin: findCol((h) => h === 'izin'),
    alpha: findCol((h) => h === 'alpha' || h === 'alpa' || h === 'tanpa keterangan'),
    ekstrakurikuler: findCol((h) => h === 'ekstrakurikuler' || h === 'ekskul'),
    statusKenaikan: findCol((h) => h === 'status kenaikan' || h === 'keputusan kenaikan'),
    catatanWaliKelas: findCol((h) => h === 'catatan wali kelas' || h === 'catatan'),
  };

  if (colMap.nama === -1) {
    throw new Error('Kolom "Nama" peserta didik tidak ditemukan di berkas Excel.');
  }

  const dataStartIdx = isTwoRowDapodik ? headerRowIdx + 2 : headerRowIdx + 1;
  const parsedRows: ParsedDapodikSiswa[] = [];
  const rombelSet = new Set<string>();
  let skippedRows = 0;

  for (let r = dataStartIdx; r < chosenMatrix.length; r++) {
    const row = chosenMatrix[r] || [];
    const nama = cleanCell(row[colMap.nama]);
    if (!nama || nama.toLowerCase() === 'nama' || nama.toLowerCase() === 'total') {
      const hasAnyValue = row.some((v) => cleanCell(v) !== '');
      if (hasAnyValue) skippedRows += 1;
      continue;
    }

    const nipdRaw = colMap.nipd >= 0 ? cleanIdNumber(row[colMap.nipd]) : '';
    const nisnRaw = colMap.nisn >= 0 ? cleanIdNumber(row[colMap.nisn]) : '';
    const nis = nipdRaw || nisnRaw || `DPD-${String(parsedRows.length + 1).padStart(3, '0')}`;

    const namaAyah = colMap.namaAyah >= 0 ? cleanCell(row[colMap.namaAyah]) : '';
    const namaIbu = colMap.namaIbu >= 0 ? cleanCell(row[colMap.namaIbu]) : '';
    const namaWali = colMap.namaWali >= 0 ? cleanCell(row[colMap.namaWali]) : '';
    const namaOrtuDirect = colMap.namaOrangTua >= 0 ? cleanCell(row[colMap.namaOrangTua]) : '';

    const namaOrangTua =
      namaOrtuDirect ||
      (namaAyah && namaAyah !== '-' ? namaAyah : '') ||
      (namaIbu && namaIbu !== '-' ? namaIbu : '') ||
      (namaWali && namaWali !== '-' ? namaWali : '') ||
      '-';

    const alamat = buildFullAddress({
      alamat: colMap.alamat >= 0 ? cleanCell(row[colMap.alamat]) : '',
      rt: colMap.rt >= 0 ? cleanCell(row[colMap.rt]) : '',
      rw: colMap.rw >= 0 ? cleanCell(row[colMap.rw]) : '',
      dusun: colMap.dusun >= 0 ? cleanCell(row[colMap.dusun]) : '',
      kelurahan: colMap.kelurahan >= 0 ? cleanCell(row[colMap.kelurahan]) : '',
      kecamatan: colMap.kecamatan >= 0 ? cleanCell(row[colMap.kecamatan]) : '',
    });

    const rombel = colMap.rombel >= 0 ? cleanCell(row[colMap.rombel]) : '';
    if (rombel) rombelSet.add(rombel);

    const parseAttendanceCount = (val: unknown): number => {
      const direct = Number(val);
      if (!Number.isNaN(direct)) return Math.max(0, Math.round(direct));
      const match = String(val ?? '').match(/\d+/);
      return match ? Math.max(0, parseInt(match[0], 10)) : 0;
    };

    const sakit = colMap.sakit >= 0 ? parseAttendanceCount(row[colMap.sakit]) : 0;
    const izin = colMap.izin >= 0 ? parseAttendanceCount(row[colMap.izin]) : 0;
    const alpha = colMap.alpha >= 0 ? parseAttendanceCount(row[colMap.alpha]) : 0;
    const ekskul = colMap.ekstrakurikuler >= 0 ? cleanCell(row[colMap.ekstrakurikuler]) : '';
    const statusKenaikan = colMap.statusKenaikan >= 0 ? cleanCell(row[colMap.statusKenaikan]) : '';
    const catatanWaliKelas =
      colMap.catatanWaliKelas >= 0 ? cleanCell(row[colMap.catatanWaliKelas]) : '';

    parsedRows.push({
      rowNumber: r + 1,
      rombel,
      data: {
        nis,
        nisn: nisnRaw,
        namaLengkap: nama,
        jenisKelamin: colMap.jk >= 0 ? normalizeGender(row[colMap.jk]) : 'L',
        tempatLahir: colMap.tempatLahir >= 0 ? cleanCell(row[colMap.tempatLahir]) : '',
        tanggalLahir:
          colMap.tanggalLahir >= 0 ? normalizeDate(row[colMap.tanggalLahir]) : '2014-06-01',
        agama: colMap.agama >= 0 ? normalizeAgama(row[colMap.agama]) : 'Islam',
        namaOrangTua,
        alamat,
        sakit,
        izin,
        alpha,
        ekstrakurikuler: ekskul,
        catatanWaliKelas,
        statusKenaikan,
      },
    });
  }

  if (parsedRows.length === 0) {
    throw new Error('Tidak ditemukan baris data peserta didik yang valid pada berkas Excel tersebut.');
  }

  return {
    sheetName: chosenSheetName,
    detectedFormat: isTwoRowDapodik ? 'dapodik-2row' : 'dapodik-1row',
    rows: parsedRows,
    rombels: Array.from(rombelSet).sort((a, b) => a.localeCompare(b, 'id')),
    skippedRows,
  };
}

/**
 * Mengekspor daftar siswa dalam format Excel standar Daftar Peserta Didik Dapodik
 * (2-baris header gabungan Dapodik sehingga kompatibel penuh untuk diimpor kembali).
 */
export function exportSiswaDapodikExcel(siswaList: Siswa[], sekolah?: SekolahProfile) {
  const wb = XLSX.utils.book_new();
  const namaSekolah = sekolah?.namaSekolah || 'SD Negeri 01 Nusantara Merdeka';
  const npsn = sekolah?.npsn || '-';
  const rombelDefault = sekolah?.kelas || 'Kelas 5';
  const tahunAjaran = sekolah?.tahunAjaran || '2025/2026';
  const tanggalUnduh = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Baris judul standar Dapodik + header 2 baris (A5:R6)
  const aoa: (string | number)[][] = [
    ['Daftar Peserta Didik'],
    [`${namaSekolah} (NPSN: ${npsn})`],
    [`Rombel: ${rombelDefault} · Tahun Ajaran ${tahunAjaran}`],
    [`Tanggal Ekspor: ${tanggalUnduh}`],
    [
      'No',
      'Nama',
      'NIPD',
      'JK',
      'NISN',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Agama',
      'Alamat',
      'Data Ayah',
      'Data Ibu',
      'Data Wali',
      'Rombel Saat Ini',
      'Sakit',
      'Izin',
      'Alpha',
      'Ekstrakurikuler',
      'Status Kenaikan',
      'Catatan Wali Kelas',
    ],
    [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'Nama',
      'Nama',
      'Nama',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  siswaList.forEach((s, idx) => {
    aoa.push([
      idx + 1,
      s.namaLengkap,
      s.nis,
      s.jenisKelamin,
      s.nisn,
      s.tempatLahir,
      s.tanggalLahir,
      s.agama,
      s.alamat,
      s.namaOrangTua,
      '',
      '',
      rombelDefault,
      s.sakit,
      s.izin,
      s.alpha,
      s.ekstrakurikuler,
      s.statusKenaikan || 'Naik ke Kelas VI (Enam)',
      s.catatanWaliKelas,
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge judul dan kolom 2-baris bergaya Dapodik
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 8 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 8 } },
    // Vertical merges untuk kolom non-orang-tua pada header baris 5–6
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18].map((col) => ({
      s: { r: 4, c: col },
      e: { r: 5, c: col },
    })),
  ];

  ws['!cols'] = [
    { wch: 5 },
    { wch: 28 },
    { wch: 14 },
    { wch: 5 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 34 },
    { wch: 24 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 7 },
    { wch: 7 },
    { wch: 7 },
    { wch: 26 },
    { wch: 24 },
    { wch: 36 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Peserta Didik');
  const safeTahun = tahunAjaran.replace(/[^a-zA-Z0-9]+/g, '-');
  XLSX.writeFile(wb, `Data_Siswa_Dapodik_Kelas5_${safeTahun}.xlsx`);
}

/**
 * Mengunduh template kosong format Excel Dapodik (Daftar Peserta Didik)
 * dilengkapi 2 baris contoh pengisian agar guru mudah menyiapkan data.
 */
export function downloadTemplateDapodikExcel(sekolah?: SekolahProfile) {
  const wb = XLSX.utils.book_new();
  const namaSekolah = sekolah?.namaSekolah || 'SD Negeri 01 Nusantara Merdeka';
  const rombelDefault = sekolah?.kelas || 'Kelas 5';

  const aoa: (string | number)[][] = [
    ['Daftar Peserta Didik'],
    [namaSekolah],
    ['Template Impor Format Aplikasi Dapodik — RaportKu 5'],
    ['Catatan: Anda juga dapat langsung mengunggah file Excel asli hasil unduhan Dapodik tanpa mengubah kolom.'],
    [
      'No',
      'Nama',
      'NIPD',
      'JK',
      'NISN',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Agama',
      'Alamat',
      'RT',
      'RW',
      'Kelurahan',
      'Kecamatan',
      'Data Ayah',
      '',
      'Data Ibu',
      '',
      'Data Wali',
      'Rombel Saat Ini',
    ],
    [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'Nama',
      'Pekerjaan',
      'Nama',
      'Pekerjaan',
      'Nama',
      '',
    ],
    [
      1,
      'Aulia Rahmadani Putri',
      '20250101',
      'P',
      '0148291011',
      'Bandung',
      '2014-05-12',
      'Islam',
      'Jl. Merdeka No. 12',
      '02',
      '05',
      'Citarum',
      'Bandung Wetan',
      'Hendra Saputra',
      'Karyawan Swasta',
      'Rina Marlina',
      'Ibu Rumah Tangga',
      '',
      rombelDefault,
    ],
    [
      2,
      'Bima Pratama Nugraha',
      '20250102',
      'L',
      '0148291012',
      'Bandung',
      '2014-08-24',
      'Islam',
      'Jl. Cendekia No. 8',
      '01',
      '03',
      'Sukajadi',
      'Sukajadi',
      'Dedi Nugraha',
      'Wiraswasta',
      'Sari Dewi',
      'Guru',
      '',
      rombelDefault,
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 12 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 12 } },
    { s: { r: 4, c: 13 }, e: { r: 4, c: 14 } }, // Data Ayah
    { s: { r: 4, c: 15 }, e: { r: 4, c: 16 } }, // Data Ibu
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18].map((col) => ({
      s: { r: 4, c: col },
      e: { r: 5, c: col },
    })),
  ];

  ws['!cols'] = [
    { wch: 5 },
    { wch: 26 },
    { wch: 13 },
    { wch: 5 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 11 },
    { wch: 26 },
    { wch: 5 },
    { wch: 5 },
    { wch: 14 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Peserta Didik');
  XLSX.writeFile(wb, 'Template_Siswa_Format_Dapodik_Kelas5.xlsx');
}

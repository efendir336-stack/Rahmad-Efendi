import * as XLSX from 'xlsx';
import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
  getSemesterLabel,
  hitungNilaiAkhir,
} from '../types/raport';

export interface ParsedNilaiCell {
  mapelId: number;
  mapelKode: string;
  score: number;
  customDeskripsi?: string;
}

export interface ParsedNilaiStudentRow {
  rowNumber: number;
  rawNis: string;
  rawNisn: string;
  rawNama: string;
  matchedSiswa: Siswa | null;
  cells: ParsedNilaiCell[];
}

export interface NilaiExcelParseResult {
  sheetName: string;
  matchedMapels: { colIndex: number; headerText: string; mapel: MataPelajaran }[];
  rows: ParsedNilaiStudentRow[];
  matchedCount: number;
  unmatchedCount: number;
  totalScoreCells: number;
  hasDeskripsiSheet: boolean;
  warnings: string[];
}

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeText(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeId(val: string): string {
  return val.replace(/^'+/, '').replace(/\s+/g, '').trim();
}

const MAPEL_ALIAS_GROUPS: Record<string, string[]> = {
  PAIBP: ['pai', 'paibp', 'pabp', 'agama', 'pendidikan agama'],
  PPKN: ['ppkn', 'pkn', 'pendidikan pancasila', 'pancasila'],
  BIND: ['bind', 'bindo', 'b indo', 'b indonesia', 'bahasa indonesia'],
  MTK: ['mtk', 'mat', 'matematika'],
  IPAS: ['ipas', 'ipa', 'ips', 'ilmu pengetahuan alam dan sosial'],
  PJOK: ['pjok', 'penjas', 'penjasorkes', 'olahraga'],
  SENI: ['seni', 'sbdp', 'seni budaya', 'seni rupa', 'seni musik'],
  BING: ['bing', 'binggris', 'b inggris', 'bahasa inggris', 'english'],
  MULOK: ['mulok', 'muatan lokal', 'bahasa sunda', 'basa sunda', 'bahasa jawa', 'bahasa daerah', 'koding'],
};

function matchHeaderToMapel(header: string, mapelList: MataPelajaran[]): MataPelajaran | null {
  const raw = cleanCell(header);
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const norm = normalizeText(raw);
  if (!norm) return null;

  // Abaikan kolom non-mapel
  if (
    ['no', 'nis', 'nipd', 'nisn', 'nama', 'nama siswa', 'nama lengkap', 'nama peserta didik', 'agama', 'jumlah', 'total', 'rata rata', 'rata2', 'peringkat', 'rank', 'sakit', 'izin', 'alpha'].includes(
      norm
    )
  ) {
    return null;
  }

  // 1. Cocokkan kode mapel persis atau di awal header (mis. "MTK" atau "MTK - Matematika" atau "Nilai MTK")
  for (const m of mapelList) {
    const kUpper = m.kode.trim().toUpperCase();
    const kNorm = normalizeText(m.kode);
    if (
      upper === kUpper ||
      norm === kNorm ||
      norm.startsWith(`${kNorm} `) ||
      norm === `nilai ${kNorm}`
    ) {
      return m;
    }
  }

  // 2. Cocokkan nama mapel persis atau substring
  for (const m of mapelList) {
    const nNorm = normalizeText(m.nama);
    if (norm === nNorm || (nNorm.length >= 4 && norm.includes(nNorm))) {
      return m;
    }
  }

  // 3. Cocokkan alias umum mata pelajaran SD
  for (const m of mapelList) {
    const kUpper = m.kode.trim().toUpperCase();
    const aliases = MAPEL_ALIAS_GROUPS[kUpper];
    if (!aliases) continue;
    if (aliases.some((alias) => norm === alias || norm.startsWith(`${alias} `) || norm === `nilai ${alias}`)) {
      return m;
    }
  }

  return null;
}

function parseScoreCell(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (Number.isNaN(raw)) return null;
    return hitungNilaiAkhir(raw);
  }
  const str = cleanCell(raw);
  if (!str || str === '-' || str === '—') return null;
  const normalized = str.replace(',', '.');
  const num = Number(normalized);
  if (Number.isNaN(num)) return null;
  return hitungNilaiAkhir(num);
}

/**
 * Mengekspor seluruh nilai kelas pada semester aktif ke file Excel (.xlsx)
 * dalam format terstruktur yang dapat langsung diedit dan diimpor kembali.
 */
export function exportNilaiKelasExcel(params: {
  namaSekolah: string;
  tahunAjaran: string;
  semester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
}) {
  const wb = XLSX.utils.book_new();
  const semLabel = getSemesterLabel(params.semester);

  // Sheet 1: Nilai Intrakurikuler (Format Matriks Siap Edit & Impor Ulang)
  const aoaNilai: (string | number)[][] = [
    [`Daftar Nilai Intrakurikuler Kelas 5 — ${semLabel}`],
    [`${params.namaSekolah} · Tahun Ajaran ${params.tahunAjaran}`],
    [
      'Petunjuk: Isi nilai angka 0–100 pada kolom kode mata pelajaran. Saat diimpor kembali, deskripsi capaian terisi otomatis sesuai nilai, KKTP, dan agama siswa.',
    ],
    [
      'No',
      'NIS',
      'NISN',
      'Nama Peserta Didik',
      'Agama',
      ...params.mapelList.map((m) => m.kode),
      'Jumlah',
      'Rata-Rata',
    ],
  ];

  params.siswaList.forEach((s, idx) => {
    let total = 0;
    let count = 0;
    const mapelScores: (number | string)[] = params.mapelList.map((m) => {
      const rec = params.nilaiList.find(
        (n) => n.siswaId === s.id && n.mapelId === m.id && n.semester === params.semester
      );
      if (rec) {
        total += rec.nilaiAkhir;
        count += 1;
        return rec.nilaiAkhir;
      }
      return '';
    });

    aoaNilai.push([
      idx + 1,
      s.nis,
      s.nisn,
      s.namaLengkap,
      s.agama,
      ...mapelScores,
      count > 0 ? total : '',
      count > 0 ? Number((total / count).toFixed(1)) : '',
    ]);
  });

  const wsNilai = XLSX.utils.aoa_to_sheet(aoaNilai);
  wsNilai['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 14 },
    { wch: 28 },
    { wch: 11 },
    ...params.mapelList.map(() => ({ wch: 10 })),
    { wch: 10 },
    { wch: 11 },
  ];
  XLSX.utils.book_append_sheet(wb, wsNilai, 'Nilai Intrakurikuler');

  // Sheet 2: Deskripsi Capaian (Opsional untuk diedit/diimpor ulang)
  const aoaDesc: (string | number)[][] = [
    [`Deskripsi Capaian Kompetensi Kelas 5 — ${semLabel}`],
    [`${params.namaSekolah} · Tahun Ajaran ${params.tahunAjaran}`],
    ['No', 'NIS', 'NISN', 'Nama Peserta Didik', 'Agama', ...params.mapelList.map((m) => m.kode)],
  ];

  params.siswaList.forEach((s, idx) => {
    const descCells = params.mapelList.map((m) => {
      const rec = params.nilaiList.find(
        (n) => n.siswaId === s.id && n.mapelId === m.id && n.semester === params.semester
      );
      return rec?.deskripsiCapaian ?? '';
    });
    aoaDesc.push([idx + 1, s.nis, s.nisn, s.namaLengkap, s.agama, ...descCells]);
  });

  const wsDesc = XLSX.utils.aoa_to_sheet(aoaDesc);
  wsDesc['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 14 },
    { wch: 26 },
    { wch: 11 },
    ...params.mapelList.map(() => ({ wch: 42 })),
  ];
  XLSX.utils.book_append_sheet(wb, wsDesc, 'Deskripsi Capaian');

  // Sheet 3: Kokurikuler (Deep Learning)
  const dlRows = params.siswaList.map((s, idx) => {
    const dl = params.deepLearningList.find(
      (d) => d.siswaId === s.id && d.semester === params.semester
    );
    return {
      No: idx + 1,
      NIS: s.nis,
      'Nama Peserta Didik': s.namaLengkap,
      'Program Kokurikuler': dl?.programKokurikuler || '-',
      Berkesadaran: dl?.berkesadaran ?? '-',
      Bermakna: dl?.bermakna ?? '-',
      Menggembirakan: dl?.menggembirakan ?? '-',
      Keimanan: dl?.keimanan ?? '-',
      Kewargaan: dl?.kewargaan ?? '-',
      'Penalaran Kritis': dl?.penalaranKritis ?? '-',
      Kreativitas: dl?.kreativitas ?? '-',
      Kolaborasi: dl?.kolaborasi ?? '-',
      Kemandirian: dl?.kemandirian ?? '-',
      Kesehatan: dl?.kesehatan ?? '-',
      Komunikasi: dl?.komunikasi ?? '-',
      'Catatan Observasi': dl?.catatanObservasi || '-',
    };
  });
  const wsDl = XLSX.utils.json_to_sheet(dlRows);
  XLSX.utils.book_append_sheet(wb, wsDl, 'Kokurikuler');

  // Sheet 4: Ekstrakurikuler
  const siswaMap = new Map(params.siswaList.map((s) => [s.id, s]));
  const ekskulRows = params.ekskulSiswaList
    .filter((e) => e.semester === params.semester)
    .map((e, idx) => ({
      No: idx + 1,
      NIS: siswaMap.get(e.siswaId)?.nis || '-',
      'Nama Peserta Didik': siswaMap.get(e.siswaId)?.namaLengkap || '-',
      'Nama Kegiatan': e.namaKegiatan,
      Predikat: e.predikat,
      Keterangan: e.keterangan,
    }));
  const wsEkskul = XLSX.utils.json_to_sheet(
    ekskulRows.length > 0
      ? ekskulRows
      : [{ No: '-', NIS: '-', 'Nama Peserta Didik': '-', 'Nama Kegiatan': '-', Predikat: '-', Keterangan: '-' }]
  );
  XLSX.utils.book_append_sheet(wb, wsEkskul, 'Ekstrakurikuler');

  const safeTahun = params.tahunAjaran.replace(/[^a-zA-Z0-9]+/g, '-');
  XLSX.writeFile(wb, `Nilai_Kelas5_Sem${params.semester}_${safeTahun}.xlsx`);
}

/**
 * Mengunduh template Excel siap isi yang sudah memuat daftar siswa aktif
 * dan kolom kode mata pelajaran Kelas 5.
 */
export function downloadTemplateNilaiExcel(params: {
  namaSekolah: string;
  tahunAjaran: string;
  semester: SemesterNumber;
  siswaList: Siswa[];
  mapelList: MataPelajaran[];
}) {
  const wb = XLSX.utils.book_new();
  const semLabel = getSemesterLabel(params.semester);

  const aoa: (string | number)[][] = [
    [`Template Impor Nilai Kelas 5 — ${semLabel}`],
    [`${params.namaSekolah} · Tahun Ajaran ${params.tahunAjaran}`],
    [
      'Petunjuk: Isi nilai angka (0–100) di kolom mata pelajaran. Biarkan kosong jika belum dinilai. Deskripsi capaian terisi otomatis sesuai agama & nilai siswa.',
    ],
    ['No', 'NIS', 'NISN', 'Nama Peserta Didik', 'Agama', ...params.mapelList.map((m) => m.kode)],
  ];

  params.siswaList.forEach((s, idx) => {
    aoa.push([
      idx + 1,
      s.nis,
      s.nisn,
      s.namaLengkap,
      s.agama,
      ...params.mapelList.map(() => ''),
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 14 },
    { wch: 28 },
    { wch: 11 },
    ...params.mapelList.map(() => ({ wch: 10 })),
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Nilai Intrakurikuler');

  // Referensi Kode Mapel
  const refRows = params.mapelList.map((m, idx) => ({
    No: idx + 1,
    Kode: m.kode,
    'Nama Mata Pelajaran': m.nama,
    KKTP: m.kktp,
    Kelompok: m.kelompok,
  }));
  const wsRef = XLSX.utils.json_to_sheet(refRows);
  XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi Kode Mapel');

  XLSX.writeFile(wb, `Template_Impor_Nilai_Kelas5_Sem${params.semester}.xlsx`);
}

function findHeaderRowAndColumns(
  grid: unknown[][],
  mapelList: MataPelajaran[]
): {
  headerRowIdx: number;
  colNis: number;
  colNisn: number;
  colNama: number;
  matchedMapels: { colIndex: number; headerText: string; mapel: MataPelajaran }[];
} | null {
  const maxScan = Math.min(grid.length, 20);
  let best: {
    headerRowIdx: number;
    colNis: number;
    colNisn: number;
    colNama: number;
    matchedMapels: { colIndex: number; headerText: string; mapel: MataPelajaran }[];
  } | null = null;

  for (let r = 0; r < maxScan; r += 1) {
    const row = grid[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    let colNis = -1;
    let colNisn = -1;
    let colNama = -1;
    const matchedMapels: { colIndex: number; headerText: string; mapel: MataPelajaran }[] = [];
    const seenMapelIds = new Set<number>();

    row.forEach((cell, cIdx) => {
      const text = cleanCell(cell);
      const norm = normalizeText(text);
      if (!norm) return;

      if (colNisn < 0 && (norm === 'nisn' || norm.includes('nisn'))) {
        colNisn = cIdx;
        return;
      }
      if (colNis < 0 && (norm === 'nis' || norm === 'nipd' || norm === 'no induk')) {
        colNis = cIdx;
        return;
      }
      if (
        colNama < 0 &&
        (norm === 'nama' ||
          norm === 'nama siswa' ||
          norm === 'nama lengkap' ||
          norm === 'nama peserta didik')
      ) {
        colNama = cIdx;
        return;
      }

      const mapel = matchHeaderToMapel(text, mapelList);
      if (mapel && !seenMapelIds.has(mapel.id)) {
        seenMapelIds.add(mapel.id);
        matchedMapels.push({ colIndex: cIdx, headerText: text, mapel });
      }
    });

    const hasStudentKey = colNis >= 0 || colNisn >= 0 || colNama >= 0;
    if (hasStudentKey && matchedMapels.length > 0) {
      if (!best || matchedMapels.length > best.matchedMapels.length) {
        best = { headerRowIdx: r, colNis, colNisn, colNama, matchedMapels };
      }
    }
  }

  return best;
}

/**
 * Membaca file Excel (.xlsx/.xls/.csv) untuk mengimpor nilai siswa ke semester aktif.
 * Mendukung file hasil Ekspor Nilai Excel maupun leger/template kustom guru.
 */
export async function parseNilaiExcelFile(
  file: File,
  siswaList: Siswa[],
  mapelList: MataPelajaran[]
): Promise<NilaiExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki sheet data.');
  }

  // Cari sheet nilai utama
  const preferredSheet =
    workbook.SheetNames.find((name) => /nilai|intrakurikuler|leger/i.test(name)) ??
    workbook.SheetNames[0];

  const sheet = workbook.Sheets[preferredSheet];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  const headerInfo = findHeaderRowAndColumns(grid, mapelList);
  if (!headerInfo) {
    throw new Error(
      'Header kolom siswa (NIS/NISN/Nama) dan kode mata pelajaran (mis. PAIBP, PPKN, BIND, MTK) tidak ditemukan di file Excel.'
    );
  }

  // Indeks siswa untuk pencocokan cepat
  const byNisn = new Map<string, Siswa>();
  const byNis = new Map<string, Siswa>();
  const byNama = new Map<string, Siswa>();
  siswaList.forEach((s) => {
    const nisnKey = normalizeId(s.nisn);
    const nisKey = normalizeId(s.nis);
    const namaKey = normalizeText(s.namaLengkap);
    if (nisnKey) byNisn.set(nisnKey, s);
    if (nisKey) byNis.set(nisKey, s);
    if (namaKey) byNama.set(namaKey, s);
  });

  // Cek apakah ada sheet Deskripsi Capaian opsional
  const descSheetName = workbook.SheetNames.find((name) => /deskripsi|capaian/i.test(name));
  const customDescMap = new Map<string, string>(); // `${siswaId}-${mapelId}` -> text
  let hasDeskripsiSheet = false;

  if (descSheetName && descSheetName !== preferredSheet) {
    const descGrid = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[descSheetName], {
      header: 1,
      defval: '',
      blankrows: false,
    });
    const descHeader = findHeaderRowAndColumns(descGrid, mapelList);
    if (descHeader) {
      hasDeskripsiSheet = true;
      for (let r = descHeader.headerRowIdx + 1; r < descGrid.length; r += 1) {
        const row = descGrid[r];
        if (!Array.isArray(row)) continue;
        const rNisn = descHeader.colNisn >= 0 ? normalizeId(cleanCell(row[descHeader.colNisn])) : '';
        const rNis = descHeader.colNis >= 0 ? normalizeId(cleanCell(row[descHeader.colNis])) : '';
        const rNama = descHeader.colNama >= 0 ? normalizeText(cleanCell(row[descHeader.colNama])) : '';
        const matched =
          (rNisn ? byNisn.get(rNisn) : undefined) ??
          (rNis ? byNis.get(rNis) : undefined) ??
          (rNama ? byNama.get(rNama) : undefined);
        if (!matched) continue;
        descHeader.matchedMapels.forEach(({ colIndex, mapel }) => {
          const text = cleanCell(row[colIndex]);
          if (text) {
            customDescMap.set(`${matched.id}-${mapel.id}`, text);
          }
        });
      }
    }
  }

  const rows: ParsedNilaiStudentRow[] = [];
  const warnings: string[] = [];
  let matchedCount = 0;
  let unmatchedCount = 0;
  let totalScoreCells = 0;

  for (let r = headerInfo.headerRowIdx + 1; r < grid.length; r += 1) {
    const row = grid[r];
    if (!Array.isArray(row)) continue;

    const rawNis = headerInfo.colNis >= 0 ? cleanCell(row[headerInfo.colNis]) : '';
    const rawNisn = headerInfo.colNisn >= 0 ? cleanCell(row[headerInfo.colNisn]) : '';
    const rawNama = headerInfo.colNama >= 0 ? cleanCell(row[headerInfo.colNama]) : '';

    if (!rawNis && !rawNisn && !rawNama) continue;

    // Abaikan baris sub-header/ringkasan di bagian bawah tabel jika ada
    const normNama = normalizeText(rawNama);
    if (
      normNama === 'jumlah' ||
      normNama === 'total' ||
      normNama === 'rata rata' ||
      normNama === 'rata rata kelas'
    ) {
      continue;
    }

    const nisnKey = normalizeId(rawNisn);
    const nisKey = normalizeId(rawNis);
    const matchedSiswa =
      (nisnKey ? byNisn.get(nisnKey) : undefined) ??
      (nisKey ? byNis.get(nisKey) : undefined) ??
      (normNama ? byNama.get(normNama) : undefined) ??
      null;

    const cells: ParsedNilaiCell[] = [];
    headerInfo.matchedMapels.forEach(({ colIndex, mapel }) => {
      const score = parseScoreCell(row[colIndex]);
      if (score === null) return;
      const customDeskripsi = matchedSiswa
        ? customDescMap.get(`${matchedSiswa.id}-${mapel.id}`)
        : undefined;
      cells.push({
        mapelId: mapel.id,
        mapelKode: mapel.kode,
        score,
        customDeskripsi,
      });
    });

    if (matchedSiswa) {
      matchedCount += 1;
      totalScoreCells += cells.length;
    } else {
      unmatchedCount += 1;
    }

    rows.push({
      rowNumber: r + 1,
      rawNis,
      rawNisn,
      rawNama,
      matchedSiswa,
      cells,
    });
  }

  if (rows.length === 0) {
    throw new Error('Tidak ditemukan baris data siswa pada sheet nilai Excel.');
  }

  if (unmatchedCount > 0) {
    warnings.push(
      `${unmatchedCount} baris siswa di Excel tidak cocok dengan daftar siswa di Profil Siswa dan akan dilewati.`
    );
  }

  return {
    sheetName: preferredSheet,
    matchedMapels: headerInfo.matchedMapels,
    rows,
    matchedCount,
    unmatchedCount,
    totalScoreCells,
    hasDeskripsiSheet,
    warnings,
  };
}

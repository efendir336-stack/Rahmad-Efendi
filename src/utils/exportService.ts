import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AiAnalisisRecord,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  PAPER_SPECS,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  Siswa,
  getPredikatKetercapaian,
} from '../types/raport';
import {
  StudentRankingSummary,
  computeComprehensiveRankings,
} from './rankingService';

interface RaportBundle {
  sekolah: SekolahProfile;
  siswa: Siswa;
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  deepLearning?: DeepLearningObservasi;
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  aiAnalisis?: AiAnalisisRecord;
  rankingSummary?: StudentRankingSummary;
  allSiswa?: Siswa[];
  allNilai?: NilaiRecord[];
  allDeepLearning?: DeepLearningObservasi[];
  allEkskulSiswa?: EkstrakurikulerSiswaRecord[];
  programKurikulum?: ProgramKurikulum[];
}

function createRaportPdfDocument(sekolah: SekolahProfile): jsPDF {
  const spec = PAPER_SPECS[sekolah.ukuranKertas] ?? PAPER_SPECS.A4;
  const orientation = sekolah.orientasiKertas === 'landscape' ? 'landscape' : 'portrait';
  return new jsPDF({
    orientation,
    unit: 'mm',
    format: [spec.widthMm, spec.heightMm],
  });
}

function appendStudentRaportPages(doc: jsPDF, bundle: RaportBundle, isFirstStudent: boolean) {
  if (!isFirstStudent) {
    doc.addPage();
  }

  const { sekolah, siswa, mapel, nilai, deepLearning, ekskulSiswa, aiAnalisis } = bundle;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginTop = Math.max(5, Math.min(40, sekolah.marginAtas ?? 15));
  const marginBottom = Math.max(5, Math.min(40, sekolah.marginBawah ?? 15));
  const marginLeft = Math.max(5, Math.min(40, sekolah.marginKiri ?? 15));
  const marginRight = Math.max(5, Math.min(40, sekolah.marginKanan ?? 15));
  const tableMargin = {
    top: marginTop,
    right: marginRight,
    bottom: marginBottom,
    left: marginLeft,
  };
  const headerTop = Math.max(6, marginTop - 4);

  // Header Lembaga (Logo Kiri & Kanan)
  if (sekolah.logoAplikasi && sekolah.logoAplikasi.startsWith('data:image/')) {
    try {
      const format = sekolah.logoAplikasi.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(sekolah.logoAplikasi, format, marginLeft, headerTop, 14, 14);
    } catch {
      // Abaikan bila format logo kiri tidak didukung jsPDF
    }
  }

  if (sekolah.logoKopKanan && sekolah.logoKopKanan.startsWith('data:image/')) {
    try {
      const format = sekolah.logoKopKanan.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(sekolah.logoKopKanan, format, pageWidth - marginRight - 14, headerTop, 14, 14);
    } catch {
      // Abaikan bila format logo kanan tidak didukung jsPDF
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN HASIL BELAJAR (RAPORT)', pageWidth / 2, headerTop + 7, { align: 'center' });

  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    'KURIKULUM MERDEKA — PENDEKATAN PEMBELAJARAN MENDALAM (DEEP LEARNING)',
    pageWidth / 2,
    headerTop + 13,
    { align: 'center' }
  );

  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.6);
  doc.line(marginLeft, headerTop + 16.5, pageWidth - marginRight, headerTop + 16.5);

  // Identitas Siswa & Sekolah (2 kolom)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  const usableWidth = pageWidth - marginLeft - marginRight;
  const leftColX = marginLeft;
  const rightColX = marginLeft + usableWidth / 2 + 4;
  let y = headerTop + 23;
  const lineStep = 5.2;

  const leftInfo: [string, string][] = [
    ['Nama Peserta Didik', siswa.namaLengkap],
    ['NIS / NISN', `${siswa.nis} / ${siswa.nisn}`],
    ['Nama Sekolah', sekolah.namaSekolah],
    ['Alamat Sekolah', sekolah.alamat.slice(0, 48)],
  ];

  const rightInfo: [string, string][] = [
    ['Kelas / Fase', `${sekolah.kelas} / ${sekolah.fase}`],
    ['Semester', sekolah.semester],
    ['Tahun Ajaran', sekolah.tahunAjaran],
    ['Nama Orang Tua/Wali', siswa.namaOrangTua],
  ];

  leftInfo.forEach(([label, val], idx) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, leftColX, y + idx * lineStep);
    doc.text(':', leftColX + 34, y + idx * lineStep);
    doc.setFont('helvetica', 'bold');
    doc.text(val, leftColX + 37, y + idx * lineStep);
  });

  rightInfo.forEach(([label, val], idx) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, rightColX, y + idx * lineStep);
    doc.text(':', rightColX + 34, y + idx * lineStep);
    doc.setFont('helvetica', 'bold');
    doc.text(val, rightColX + 37, y + idx * lineStep);
  });

  y += leftInfo.length * lineStep + 4;

  // Bagian A: Intrakurikuler
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('A. Intrakurikuler (Capaian Kompetensi Mata Pelajaran)', marginLeft, y);

  const showRanking = sekolah.tampilkanRanking !== false && Boolean(bundle.rankingSummary);
  const rankSum = bundle.rankingSummary;

  const nilaiMap = new Map(nilai.filter((n) => n.siswaId === siswa.id).map((n) => [n.mapelId, n]));
  const mapelRows = mapel.map((m, idx) => {
    const rec = nilaiMap.get(m.id);
    const nilaiAkhir = rec ? rec.nilaiAkhir : 0;
    const predikat = rec ? getPredikatKetercapaian(nilaiAkhir, m.kktp).label : 'Belum Dinilai';
    const mapelRank = rankSum?.rankPerMapel[m.id];
    const baseRow = [
      String(idx + 1),
      `${m.nama}\n(${m.kelompok} · KKTP ${m.kktp})`,
      rec ? String(nilaiAkhir) : '-',
    ];
    if (showRanking) {
      baseRow.push(mapelRank ? `#${mapelRank.rank}/${mapelRank.totalPeserta}` : '-');
    }
    baseRow.push(predikat, rec?.deskripsiCapaian || 'Belum ada deskripsi capaian kompetensi.');
    return baseRow;
  });

  autoTable(doc, {
    startY: y + 3,
    margin: tableMargin,
    head: [
      showRanking
        ? ['No', 'Mata Pelajaran', 'Nilai', 'Rank', 'Status', 'Capaian Kompetensi']
        : ['No', 'Mata Pelajaran', 'Nilai', 'Status', 'Capaian Kompetensi'],
    ],
    body: mapelRows,
    styles: {
      fontSize: 8.2,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: showRanking
      ? {
          0: { cellWidth: 9, halign: 'center' },
          1: { cellWidth: 40 },
          2: { cellWidth: 13, halign: 'center', fontStyle: 'bold' },
          3: { cellWidth: 15, halign: 'center', fontStyle: 'bold' },
          4: { cellWidth: 22, halign: 'center' },
          5: { cellWidth: 'auto' },
        }
      : {
          0: { cellWidth: 9, halign: 'center' },
          1: { cellWidth: 44 },
          2: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
          3: { cellWidth: 24, halign: 'center' },
          4: { cellWidth: 'auto' },
        },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 7;

  // Check page break
  if (finalY > pageHeight - marginBottom - 56) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian B: Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('B. Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan)', marginLeft, finalY);

  const dl = deepLearning;
  const fmtSkala = (v?: number) => {
    const entry = SKALA_DEEP_LEARNING[v ?? 3] || SKALA_DEEP_LEARNING[3];
    return `${entry.kode} (${entry.label})`;
  };

  const kokurikulerBody: (string | { content: string; colSpan: number; styles?: Record<string, unknown> })[][] = [];
  if (dl?.programKokurikuler) {
    kokurikulerBody.push([
      {
        content: `Program Kokurikuler: ${dl.programKokurikuler}`,
        colSpan: 4,
        styles: { fontStyle: 'bold', fillColor: [248, 250, 252] },
      },
    ]);
  }
  kokurikulerBody.push(
    ['Berkesadaran (Mindful)', fmtSkala(dl?.berkesadaran), 'Keimanan & Ketakwaan', fmtSkala(dl?.keimanan)],
    ['Bermakna (Meaningful)', fmtSkala(dl?.bermakna), 'Kewargaan', fmtSkala(dl?.kewargaan)],
    ['Menggembirakan (Joyful)', fmtSkala(dl?.menggembirakan), 'Penalaran Kritis', fmtSkala(dl?.penalaranKritis)],
    ['Kreativitas', fmtSkala(dl?.kreativitas), 'Kolaborasi', fmtSkala(dl?.kolaborasi)],
    ['Kemandirian', fmtSkala(dl?.kemandirian), 'Kesehatan & Komunikasi', `${fmtSkala(dl?.kesehatan)} / ${fmtSkala(dl?.komunikasi)}`]
  );
  if (dl?.catatanObservasi) {
    kokurikulerBody.push([
      {
        content: `Catatan Capaian Kokurikuler: ${dl.catatanObservasi}`,
        colSpan: 4,
        styles: { fillColor: [255, 255, 255] },
      },
    ]);
  }

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    head: [['Prinsip / Dimensi', 'Capaian', 'Dimensi Profil Lulusan', 'Capaian']],
    body: kokurikulerBody,
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  if (finalY > pageHeight - marginBottom - 50) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian C: Ekstrakurikuler
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('C. Ekstrakurikuler', marginLeft, finalY);

  const ekskulRows =
    ekskulSiswa && ekskulSiswa.length > 0
      ? ekskulSiswa.map((ek, idx) => [
          String(idx + 1),
          ek.namaKegiatan,
          ek.predikat,
          ek.keterangan || '-',
        ])
      : [['1', siswa.ekstrakurikuler || '-', '-', 'Mengikuti kegiatan pembinaan ekstrakurikuler sekolah.']];

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan / Capaian']],
    body: ekskulRows,
    styles: {
      fontSize: 8.1,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  if (finalY > pageHeight - marginBottom - 46) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian D: Ketidakhadiran & Catatan Wali Kelas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('D. Ketidakhadiran & Catatan Wali Kelas', marginLeft, finalY);

  const catatanFinal =
    siswa.catatanWaliKelas || aiAnalisis?.catatanWaliKelas || 'Terus pertahankan semangat belajar yang baik.';

  const summaryBody: string[][] = [
    [
      'Ketidakhadiran',
      `Sakit: ${siswa.sakit} hari  |  Izin: ${siswa.izin} hari  |  Tanpa Keterangan: ${siswa.alpha} hari`,
    ],
    ['Catatan Wali Kelas', catatanFinal],
  ];

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    body: summaryBody,
    styles: {
      fontSize: 8.3,
      cellPadding: 2.8,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  // Rekap Peringkat Prestasi Semua Item (A, B, C & Kehadiran) bila diaktifkan
  if (showRanking && rankSum) {
    if (finalY > pageHeight - marginBottom - 44) {
      doc.addPage();
      finalY = marginTop + 5;
    }

    autoTable(doc, {
      startY: finalY,
      margin: tableMargin,
      head: [
        [
          'Peringkat Gabungan (A+B+C)',
          'A. Intrakurikuler',
          'B. Kokurikuler',
          'C. Ekstrakurikuler',
          'Kehadiran',
        ],
      ],
      body: [
        [
          `#${rankSum.rankKeseluruhan} / ${rankSum.totalSiswa} (Skor ${rankSum.skorGabungan.toFixed(1)})`,
          `#${rankSum.rankIntrakurikuler} / ${rankSum.totalSiswa} (Rata ${rankSum.rataNilai.toFixed(1)})`,
          `#${rankSum.rankKokurikuler} / ${rankSum.totalSiswa} (${rankSum.kokurikulerSkor}/44)`,
          `#${rankSum.rankEkstrakurikuler} / ${rankSum.totalSiswa}`,
          `#${rankSum.rankKehadiran} / ${rankSum.totalSiswa}`,
        ],
      ],
      styles: {
        fontSize: 8,
        cellPadding: 2.5,
        halign: 'center',
        fontStyle: 'bold',
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        fillColor: [248, 250, 252],
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.8,
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    finalY = (doc as any).lastAutoTable.finalY + 6;
  }

  // Keputusan Kenaikan Kelas (Khusus Semester 2 / Genap)
  if (sekolah.semesterAktif === 2) {
    if (finalY > pageHeight - marginBottom - 44) {
      doc.addPage();
      finalY = marginTop + 5;
    }

    autoTable(doc, {
      startY: finalY,
      margin: tableMargin,
      body: [
        [
          'Keputusan Kenaikan Kelas',
          `Berdasarkan pencapaian seluruh kompetensi pada Semester 1 dan Semester 2 Tahun Ajaran ${sekolah.tahunAjaran}, peserta didik dinyatakan: ${siswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}`,
        ],
      ],
      styles: {
        fontSize: 8.5,
        cellPadding: 3,
        textColor: [15, 23, 42],
        lineColor: [15, 118, 110],
        lineWidth: 0.35,
        fillColor: [240, 253, 250],
      },
      columnStyles: {
        0: { cellWidth: 46, fontStyle: 'bold', textColor: [15, 118, 110] },
        1: { cellWidth: 'auto', fontStyle: 'bold' },
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    finalY = (doc as any).lastAutoTable.finalY + 9;
  } else {
    finalY += 3;
  }

  if (finalY > pageHeight - marginBottom - 62) {
    doc.addPage();
    finalY = marginTop + 6;
  }

  // Tanda Tangan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  const col1 = marginLeft + 4;
  const col2 = pageWidth - marginRight - 58;

  doc.text('Mengetahui,', col1, finalY);
  doc.text('Orang Tua / Wali,', col1, finalY + 5);

  doc.text(sekolah.tempatTanggalRaport, col2, finalY);
  doc.text('Wali Kelas V,', col2, finalY + 5);

  doc.setFont('helvetica', 'bold');
  doc.text(siswa.namaOrangTua || '( .............................. )', col1, finalY + 26);
  doc.text(sekolah.namaWaliKelas, col2, finalY + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`NIP. ${sekolah.nipWaliKelas}`, col2, finalY + 30.5);

  // Kepala Sekolah di tengah bawah
  let ksY = finalY + 36;
  if (ksY + 24 > pageHeight - marginBottom) {
    doc.addPage();
    ksY = marginTop + 8;
  }
  doc.setFontSize(9);
  doc.text('Mengetahui, Kepala Sekolah', pageWidth / 2, ksY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaKepalaSekolah, pageWidth / 2, ksY + 19, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah}`, pageWidth / 2, ksY + 23.5, { align: 'center' });
}

export function exportRaportSinglePdf(bundle: RaportBundle) {
  let rankingSummary = bundle.rankingSummary;
  if (!rankingSummary) {
    const comp = computeComprehensiveRankings({
      siswaList: bundle.allSiswa && bundle.allSiswa.length > 0 ? bundle.allSiswa : [bundle.siswa],
      mapelList: bundle.mapel,
      nilaiList: bundle.allNilai ?? bundle.nilai,
      deepLearningList:
        bundle.allDeepLearning ?? (bundle.deepLearning ? [bundle.deepLearning] : []),
      ekskulSiswaList: bundle.allEkskulSiswa ?? bundle.ekskulSiswa ?? [],
      programList: bundle.programKurikulum ?? [],
    });
    rankingSummary = comp.bySiswaId.get(bundle.siswa.id);
  }
  const doc = createRaportPdfDocument(bundle.sekolah);
  appendStudentRaportPages(doc, { ...bundle, rankingSummary }, true);
  const safeName = bundle.siswa.namaLengkap.replace(/[^a-zA-Z0-9]+/g, '_');
  const semTag = `Sem${bundle.sekolah.semesterAktif || 1}`;
  const paperTag = bundle.sekolah.ukuranKertas || 'A4';
  doc.save(`Raport_Kelas5_${semTag}_${paperTag}_${safeName}.pdf`);
}

export function exportRaportBatchPdf(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  deepLearning: DeepLearningObservasi[];
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  programKurikulum?: ProgramKurikulum[];
  aiAnalisis: AiAnalisisRecord[];
}) {
  const rankings = computeComprehensiveRankings({
    siswaList: params.siswaList,
    mapelList: params.mapel,
    nilaiList: params.nilai,
    deepLearningList: params.deepLearning,
    ekskulSiswaList: params.ekskulSiswa ?? [],
    programList: params.programKurikulum ?? [],
  });
  const doc = createRaportPdfDocument(params.sekolah);
  params.siswaList.forEach((siswa, index) => {
    appendStudentRaportPages(
      doc,
      {
        sekolah: params.sekolah,
        siswa,
        mapel: params.mapel,
        nilai: params.nilai,
        deepLearning: params.deepLearning.find((d) => d.siswaId === siswa.id),
        ekskulSiswa: params.ekskulSiswa?.filter((e) => e.siswaId === siswa.id),
        aiAnalisis: params.aiAnalisis.find((a) => a.siswaId === siswa.id),
        rankingSummary: rankings.bySiswaId.get(siswa.id),
      },
      index === 0
    );
  });
  const semTag = `Sem${params.sekolah.semesterAktif || 1}`;
  const paperTag = params.sekolah.ukuranKertas || 'A4';
  doc.save(
    `Raport_Semua_Siswa_Kelas5_${semTag}_${paperTag}_${params.sekolah.tahunAjaran.replace('/', '-')}.pdf`
  );
}

export function exportLegerExcel(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  programKurikulum?: ProgramKurikulum[];
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  nilai: NilaiRecord[];
  allNilai?: NilaiRecord[];
  deepLearning: DeepLearningObservasi[];
  aiAnalisis: AiAnalisisRecord[];
}) {
  const wb = XLSX.utils.book_new();
  const rankings = computeComprehensiveRankings({
    siswaList: params.siswaList,
    mapelList: params.mapel,
    nilaiList: params.nilai,
    deepLearningList: params.deepLearning,
    ekskulSiswaList: params.ekskulSiswa ?? [],
    programList: params.programKurikulum ?? [],
  });

  // Sheet 1: A. Intrakurikuler (Leger Nilai + Ranking)
  const legerRows = params.siswaList.map((s, idx) => {
    const rSum = rankings.bySiswaId.get(s.id);
    const row: Record<string, string | number> = {
      No: idx + 1,
      NIS: s.nis,
      NISN: s.nisn,
      'Nama Peserta Didik': s.namaLengkap,
      'L/P': s.jenisKelamin,
    };
    let total = 0;
    let count = 0;
    params.mapel.forEach((m) => {
      const rec = params.nilai.find((n) => n.siswaId === s.id && n.mapelId === m.id);
      row[m.kode] = rec ? rec.nilaiAkhir : '-';
      if (rec) {
        total += rec.nilaiAkhir;
        count += 1;
      }
    });
    row['Jumlah'] = total;
    row['Rata-Rata'] = count > 0 ? Number((total / count).toFixed(2)) : 0;
    row['Rank Intrakurikuler'] = rSum ? rSum.rankIntrakurikuler : '-';
    row['Rank Gabungan (A+B+C)'] = rSum ? rSum.rankKeseluruhan : '-';
    row['Sakit'] = s.sakit;
    row['Izin'] = s.izin;
    row['Alpha'] = s.alpha;
    return row;
  });

  const wsLeger = XLSX.utils.json_to_sheet(legerRows);
  XLSX.utils.book_append_sheet(wb, wsLeger, 'A. Intrakurikuler');

  // Sheet 2: B. Kokurikuler (+ Skor & Rank)
  const dlRows = params.siswaList.map((s, idx) => {
    const dl = params.deepLearning.find((d) => d.siswaId === s.id);
    const rSum = rankings.bySiswaId.get(s.id);
    return {
      No: idx + 1,
      'Nama Siswa': s.namaLengkap,
      'Program Kokurikuler': dl?.programKokurikuler || '-',
      Berkesadaran: dl ? SKALA_DEEP_LEARNING[dl.berkesadaran]?.kode : '-',
      Bermakna: dl ? SKALA_DEEP_LEARNING[dl.bermakna]?.kode : '-',
      Menggembirakan: dl ? SKALA_DEEP_LEARNING[dl.menggembirakan]?.kode : '-',
      Keimanan: dl ? SKALA_DEEP_LEARNING[dl.keimanan]?.kode : '-',
      Kewargaan: dl ? SKALA_DEEP_LEARNING[dl.kewargaan]?.kode : '-',
      'Penalaran Kritis': dl ? SKALA_DEEP_LEARNING[dl.penalaranKritis]?.kode : '-',
      Kreativitas: dl ? SKALA_DEEP_LEARNING[dl.kreativitas]?.kode : '-',
      Kolaborasi: dl ? SKALA_DEEP_LEARNING[dl.kolaborasi]?.kode : '-',
      Kemandirian: dl ? SKALA_DEEP_LEARNING[dl.kemandirian]?.kode : '-',
      Kesehatan: dl ? SKALA_DEEP_LEARNING[dl.kesehatan]?.kode : '-',
      Komunikasi: dl ? SKALA_DEEP_LEARNING[dl.komunikasi]?.kode : '-',
      'Skor Koku (Maks 44)': rSum ? rSum.kokurikulerSkor : '-',
      'Rank Kokurikuler': rSum ? rSum.rankKokurikuler : '-',
      'Catatan Kokurikuler': dl?.catatanObservasi || '-',
    };
  });
  const wsDL = XLSX.utils.json_to_sheet(dlRows);
  XLSX.utils.book_append_sheet(wb, wsDL, 'B. Kokurikuler');

  // Sheet 3: C. Ekstrakurikuler Siswa (+ Rank)
  const siswaMap = new Map(params.siswaList.map((s) => [s.id, s]));
  const ekskulExportRows =
    params.ekskulSiswa && params.ekskulSiswa.length > 0
      ? params.ekskulSiswa.map((e, idx) => {
          const rSum = rankings.bySiswaId.get(e.siswaId);
          const eksRank = rankings.ekskulRankByName.get(e.namaKegiatan.trim().toLowerCase());
          return {
            No: idx + 1,
            NIS: siswaMap.get(e.siswaId)?.nis || '-',
            'Nama Peserta Didik': siswaMap.get(e.siswaId)?.namaLengkap || '-',
            'Kegiatan Ekstrakurikuler': e.namaKegiatan,
            Predikat: e.predikat,
            'Rank Ekskul Siswa': rSum ? rSum.rankEkstrakurikuler : '-',
            'Rank Kegiatan Kelas': eksRank ? eksRank.rank : '-',
            'Keterangan / Capaian': e.keterangan,
          };
        })
      : params.siswaList.map((s, idx) => {
          const rSum = rankings.bySiswaId.get(s.id);
          return {
            No: idx + 1,
            NIS: s.nis,
            'Nama Peserta Didik': s.namaLengkap,
            'Kegiatan Ekstrakurikuler': s.ekstrakurikuler || '-',
            Predikat: '-',
            'Rank Ekskul Siswa': rSum ? rSum.rankEkstrakurikuler : '-',
            'Rank Kegiatan Kelas': '-',
            'Keterangan / Capaian': '-',
          };
        });
  const wsEkskul = XLSX.utils.json_to_sheet(ekskulExportRows);
  XLSX.utils.book_append_sheet(wb, wsEkskul, 'C. Ekstrakurikuler');

  // Sheet 4: Peringkat Semua Item (Gabungan, Pilar A-B-C, Kehadiran, dan Per Mapel)
  const rankingSheetRows = rankings.siswaListSortedKeseluruhan.map((r) => {
    const row: Record<string, string | number> = {
      'Rank Gabungan (A+B+C)': r.rankKeseluruhan,
      'Skor Gabungan': r.skorGabungan,
      NIS: r.siswa.nis,
      'Nama Peserta Didik': r.siswa.namaLengkap,
      'Rank Intrakurikuler': r.rankIntrakurikuler,
      'Jumlah Nilai Intra': r.jumlahNilai,
      'Rata-Rata Intra': r.rataNilai,
      'Rank Kokurikuler': r.rankKokurikuler,
      'Skor Koku (Maks 44)': r.kokurikulerSkor,
      'Rank Ekstrakurikuler': r.rankEkstrakurikuler,
      'Skor Ekskul': r.ekskulSkor,
      'Rank Kehadiran': r.rankKehadiran,
      'Total Absen (S+I+A)': r.totalAbsen,
    };
    params.mapel.forEach((m) => {
      const mr = r.rankPerMapel[m.id];
      row[`Rank ${m.kode}`] = mr ? mr.rank : '-';
    });
    return row;
  });
  const wsRanking = XLSX.utils.json_to_sheet(rankingSheetRows);
  XLSX.utils.book_append_sheet(wb, wsRanking, 'Peringkat Semua Item');

  // Sheet 5: CP Fase A-B-C (Intrakurikuler)
  const mapelRows = params.mapel.map((m, idx) => {
    const mr = rankings.mapelRankById.get(m.id);
    return {
      No: idx + 1,
      Kode: m.kode,
      'Nama Mata Pelajaran': m.nama,
      Kelompok: m.kelompok,
      KKTP: m.kktp,
      'Rank Mapel Kelas': mr ? mr.rank : '-',
      'Rata-Rata Kelas': mr ? mr.rataRata : '-',
      'CP Fase A (Kls I-II)': m.cpFaseA,
      'CP Fase B (Kls III-IV)': m.cpFaseB,
      'CP Fase C (Kls V-VI)': m.cpFaseC,
      'Tujuan Pembelajaran': m.tujuanPembelajaran.join(' | '),
    };
  });
  const wsMapel = XLSX.utils.json_to_sheet(mapelRows);
  XLSX.utils.book_append_sheet(wb, wsMapel, 'CP Fase A-B-C Mapel');

  // Sheet 6: CP Kokurikuler & Ekstrakurikuler
  if (params.programKurikulum && params.programKurikulum.length > 0) {
    const progRows = params.programKurikulum.map((p, idx) => ({
      No: idx + 1,
      Pilar: p.jenis,
      Kode: p.kode,
      'Nama Program / Kegiatan': p.nama,
      'Dimensi Profil Lulusan': p.dimensiUtama,
      'CP Fase A (Kls I-II)': p.cpFaseA,
      'CP Fase B (Kls III-IV)': p.cpFaseB,
      'CP Fase C (Kls V-VI)': p.cpFaseC,
    }));
    const wsProg = XLSX.utils.json_to_sheet(progRows);
    XLSX.utils.book_append_sheet(wb, wsProg, 'CP Koku & Ekskul');
  }

  // Sheet 7: Profil Siswa
  const siswaRows = params.siswaList.map((s, idx) => ({
    No: idx + 1,
    NIS: s.nis,
    NISN: s.nisn,
    'Nama Lengkap': s.namaLengkap,
    'Jenis Kelamin': s.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan',
    'Tempat Lahir': s.tempatLahir,
    'Tanggal Lahir': s.tanggalLahir,
    Agama: s.agama,
    'Nama Orang Tua/Wali': s.namaOrangTua,
    Alamat: s.alamat,
    Ekstrakurikuler: s.ekstrakurikuler,
    'Status Kenaikan': s.statusKenaikan || 'Naik ke Kelas VI (Enam)',
    'Catatan Wali Kelas': s.catatanWaliKelas,
  }));
  const wsSiswa = XLSX.utils.json_to_sheet(siswaRows);
  XLSX.utils.book_append_sheet(wb, wsSiswa, 'Data Siswa');

  // Sheet 8: Rekap Perbandingan Semester 1 & Semester 2 (+ Peringkat Sem 1, Sem 2, Tahunan)
  if (params.allNilai && params.allNilai.length > 0) {
    const s1Comp = computeComprehensiveRankings({
      siswaList: params.siswaList,
      mapelList: params.mapel,
      nilaiList: params.allNilai.filter((n) => n.semester === 1),
      deepLearningList: [],
      ekskulSiswaList: [],
    });
    const s2Comp = computeComprehensiveRankings({
      siswaList: params.siswaList,
      mapelList: params.mapel,
      nilaiList: params.allNilai.filter((n) => n.semester === 2),
      deepLearningList: [],
      ekskulSiswaList: [],
    });

    const annualDraft = params.siswaList.map((s) => {
      const s1 = params.allNilai!.filter((n) => n.siswaId === s.id && n.semester === 1);
      const s2 = params.allNilai!.filter((n) => n.siswaId === s.id && n.semester === 2);
      const avg1 = s1.length > 0 ? s1.reduce((acc, n) => acc + n.nilaiAkhir, 0) / s1.length : null;
      const avg2 = s2.length > 0 ? s2.reduce((acc, n) => acc + n.nilaiAkhir, 0) / s2.length : null;
      const avgTahunan =
        avg1 !== null && avg2 !== null
          ? Number(((avg1 + avg2) / 2).toFixed(2))
          : avg2 !== null
          ? Number(avg2.toFixed(2))
          : avg1 !== null
          ? Number(avg1.toFixed(2))
          : 0;
      return { s, avg1, avg2, avgTahunan };
    });

    const annualSorted = [...annualDraft].sort((a, b) => b.avgTahunan - a.avgTahunan);
    const annualRankById = new Map<number, number>();
    let prevAvg = -1;
    let curRank = 0;
    annualSorted.forEach((item, idx) => {
      if (item.avgTahunan !== prevAvg) {
        curRank = idx + 1;
        prevAvg = item.avgTahunan;
      }
      annualRankById.set(item.s.id, curRank);
    });

    const rekapRows = annualDraft.map(({ s, avg1, avg2, avgTahunan }, idx) => {
      const delta = avg1 !== null && avg2 !== null ? Number((avg2 - avg1).toFixed(2)) : '-';
      const r1 = s1Comp.bySiswaId.get(s.id)?.rankIntrakurikuler;
      const r2 = s2Comp.bySiswaId.get(s.id)?.rankIntrakurikuler;
      return {
        No: idx + 1,
        NIS: s.nis,
        'Nama Peserta Didik': s.namaLengkap,
        'Rata-Rata Sem 1': avg1 !== null ? Number(avg1.toFixed(2)) : '-',
        'Rank Sem 1': avg1 !== null && r1 ? r1 : '-',
        'Rata-Rata Sem 2': avg2 !== null ? Number(avg2.toFixed(2)) : '-',
        'Rank Sem 2': avg2 !== null && r2 ? r2 : '-',
        'Perkembangan (+/-)': delta,
        'Rata-Rata Tahunan': avgTahunan,
        'Rank Tahunan': annualRankById.get(s.id) ?? '-',
        'Status Kenaikan': s.statusKenaikan || 'Naik ke Kelas VI (Enam)',
      };
    });
    const wsRekap = XLSX.utils.json_to_sheet(rekapRows);
    XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Sem 1 & 2');
  }

  const semTag = `Sem${params.sekolah.semesterAktif || 1}`;
  XLSX.writeFile(
    wb,
    `Leger_Raport_Kelas5_${semTag}_${params.sekolah.tahunAjaran.replace('/', '-')}.xlsx`
  );
}

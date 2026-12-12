import jsPDF, { GState } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AGAMA_LIST,
  AiAnalisisRecord,
  CapaianKompetensiTemplate,
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  PAPER_SPECS,
  ProgramKurikulum,
  SKALA_DEEP_LEARNING,
  SekolahProfile,
  Siswa,
  getContrastTextColor,
  getCpFaseCForSemester,
  getPredikatKetercapaian,
  getSemesterLabel,
  getSoftTintHex,
  hexToRgbTuple,
  isMapelAgama,
  normalizeHexColor,
  normalizeWatermarkTipe,
} from '../types/raport';

import { computeRaportRankMap, type RaportRankInfo } from './rankUtils';

export { computeRaportRankMap, type RaportRankInfo };

interface RaportBundle {
  sekolah: SekolahProfile;
  siswa: Siswa;
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  deepLearning?: DeepLearningObservasi;
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  aiAnalisis?: AiAnalisisRecord;
  rankInfo?: RaportRankInfo;
  allSiswa?: Siswa[];
  allNilai?: NilaiRecord[];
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

const resolvedImageCache = new Map<string, string>();

async function resolveImageDataUrl(src?: string): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) return src;
  const cached = resolvedImageCache.get(src);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.max(1, img.naturalWidth || img.width);
        const h = Math.max(1, img.naturalHeight || img.height);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png');
        resolvedImageCache.set(src, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

interface ResolvedKopLogos {
  leftLogoDataUrl: string | null;
  rightLogoDataUrl: string | null;
}

function drawRaportWatermarkOnPages(
  doc: jsPDF,
  startPage: number,
  endPage: number,
  sekolah: SekolahProfile,
  leftLogoDataUrl: string | null
) {
  if (sekolah.watermarkAktif === false) return;

  const wmType = normalizeWatermarkTipe(sekolah.watermarkTipe);
  const opacity = Math.max(0.04, Math.min(0.25, (Number(sekolah.watermarkOpasitas) || 8) / 100));
  const wmText = (
    sekolah.watermarkTeks?.trim() ||
    sekolah.namaSekolah ||
    'RAPORT RESMI'
  ).toUpperCase();

  for (let p = startPage; p <= endPage; p++) {
    doc.setPage(p);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const cx = pw / 2;
    const cy = ph / 2;

    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity }));

    if ((wmType === 'logo' || wmType === 'logo_dan_teks') && leftLogoDataUrl) {
      try {
        const format = leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
        const logoW = 68;
        const logoH = 82;
        doc.addImage(leftLogoDataUrl, format, cx - logoW / 2, cy - logoH / 2, logoW, logoH);
      } catch {
        // Abaikan bila logo tidak valid untuk jsPDF
      }
    }

    if (wmType === 'teks' || wmType === 'logo_dan_teks') {
      const fontSizeMain = wmText.length > 26 ? 19 : 23;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSizeMain);
      doc.setTextColor(15, 23, 42);
      doc.text(wmText, cx, cy, { align: 'center', angle: 28 });

      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text('DOKUMEN RESMI • KURIKULUM MERDEKA', cx + 4, cy + 10, {
        align: 'center',
        angle: 28,
      });
    }

    doc.restoreGraphicsState();
    doc.setGState(new GState({ opacity: 1 }));
  }

  doc.setPage(endPage);
}

function appendStudentRaportPages(
  doc: jsPDF,
  bundle: RaportBundle,
  isFirstStudent: boolean,
  logos: ResolvedKopLogos
) {
  if (!isFirstStudent) {
    doc.addPage();
  }

  const startPage = doc.getNumberOfPages();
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
  const usableWidth = pageWidth - marginLeft - marginRight;
  const centerX = pageWidth / 2;

  const colHex = normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E');
  const headerFill = hexToRgbTuple(colHex);
  const headerText = hexToRgbTuple(getContrastTextColor(colHex));
  const softFill = hexToRgbTuple(getSoftTintHex(colHex, 0.08));
  const gridLineColor: [number, number, number] = [15, 23, 42];
  const bodyTextColor: [number, number, number] = [2, 6, 23];

  // Kop Surat Resmi Sekolah (Logo Kiri & Kanan + Teks Serif Klasik)
  if (logos.leftLogoDataUrl) {
    try {
      const format = logos.leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(logos.leftLogoDataUrl, format, marginLeft + 1, headerTop + 1, 16, 20.5);
    } catch {
      // Abaikan bila format logo kiri tidak didukung jsPDF
    }
  }

  if (logos.rightLogoDataUrl) {
    try {
      const format = logos.rightLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(
        logos.rightLogoDataUrl,
        format,
        pageWidth - marginRight - 19,
        headerTop + 1.5,
        18.5,
        19
      );
    } catch {
      // Abaikan bila format logo kanan tidak didukung jsPDF
    }
  }

  let kopY = headerTop + 4.5;
  doc.setTextColor(15, 23, 42);

  if (sekolah.kopInstansi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text(sekolah.kopInstansi.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 4.3;
  }

  if (sekolah.kopDinas?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text(sekolah.kopDinas.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 5.4;
  }

  doc.setFont('times', 'bold');
  doc.setFontSize(14.5);
  doc.text((sekolah.namaSekolah || '').toUpperCase(), centerX, kopY, { align: 'center' });
  kopY += 4.2;

  if (sekolah.alamat?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(8);
    const addrLines = doc.splitTextToSize(
      sekolah.alamat.trim(),
      Math.max(70, usableWidth - 44)
    ) as string[];
    doc.text(addrLines, centerX, kopY, { align: 'center' });
    kopY += addrLines.length * 3.4;
  }

  const contactParts: string[] = [];
  if (sekolah.npsn?.trim()) contactParts.push(`NPSN : ${sekolah.npsn.trim()}`);
  if (sekolah.emailSekolah?.trim()) contactParts.push(`Email : ${sekolah.emailSekolah.trim()}`);
  if (sekolah.nss?.trim()) contactParts.push(`NSS : ${sekolah.nss.trim()}`);
  if (contactParts.length > 0) {
    doc.setFont('times', 'normal');
    doc.setFontSize(8.2);
    doc.text(contactParts.join('   '), centerX, kopY, { align: 'center' });
    kopY += 3.8;
  }

  if (sekolah.akreditasi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(8.8);
    doc.text(`TERAKREDITASI : ${sekolah.akreditasi.trim().toUpperCase()}`, centerX, kopY, {
      align: 'center',
    });
    kopY += 2.6;
  }

  const ruleY = Math.max(kopY, headerTop + 23.5);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.85);
  doc.line(marginLeft, ruleY, pageWidth - marginRight, ruleY);
  doc.setLineWidth(0.28);
  doc.line(marginLeft, ruleY + 1.1, pageWidth - marginRight, ruleY + 1.1);

  // Judul Laporan Hasil Belajar
  const titleY = ruleY + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN HASIL BELAJAR (RAPORT)', centerX, titleY, { align: 'center' });

  doc.setFontSize(8.5);
  doc.setTextColor(headerFill[0], headerFill[1], headerFill[2]);
  doc.text(
    'KURIKULUM MERDEKA — PENDEKATAN PEMBELAJARAN MENDALAM (DEEP LEARNING)',
    centerX,
    titleY + 4.3,
    { align: 'center' }
  );

  // Identitas Siswa & Sekolah (2 kolom)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);

  const leftColX = marginLeft;
  const rightColX = marginLeft + usableWidth / 2 + 4;
  let y = titleY + 10.5;
  const lineStep = 5.2;

  const leftInfo: [string, string][] = [
    ['Nama Peserta Didik', siswa.namaLengkap],
    ['NIS / NISN', `${siswa.nis} / ${siswa.nisn}`],
    ['Nama Sekolah', sekolah.namaSekolah],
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

  y += Math.max(leftInfo.length, rightInfo.length) * lineStep + 4;

  // Bagian A: Intrakurikuler
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
  doc.text('A. Intrakurikuler (Capaian Kompetensi Mata Pelajaran)', marginLeft, y);

  const nilaiMap = new Map(nilai.filter((n) => n.siswaId === siswa.id).map((n) => [n.mapelId, n]));
  let jumlahNilai = 0;
  let mapelDinilai = 0;

  const mapelRows: (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] =
    mapel.map((m, idx) => {
      const rec = nilaiMap.get(m.id);
      const nilaiAkhir = rec ? rec.nilaiAkhir : 0;
      if (rec) {
        jumlahNilai += nilaiAkhir;
        mapelDinilai += 1;
      }
      const predikat = rec ? getPredikatKetercapaian(nilaiAkhir, m.kktp).label : 'Belum Dinilai';
      return [
        String(idx + 1),
        `${m.nama}\n(${m.kelompok} · KKTP ${m.kktp})`,
        rec ? String(nilaiAkhir) : '-',
        predikat,
        rec?.deskripsiCapaian || 'Belum ada deskripsi capaian kompetensi.',
      ];
    });

  const rataNilai = mapelDinilai > 0 ? jumlahNilai / mapelDinilai : 0;
  mapelRows.push(
    [
      {
        content: 'Jumlah Nilai',
        colSpan: 2,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: softFill, textColor: bodyTextColor },
      },
      {
        content: String(jumlahNilai),
        styles: { halign: 'center', fontStyle: 'bold', fillColor: softFill, textColor: bodyTextColor },
      },
      {
        content: `Dari ${mapelDinilai} mata pelajaran yang telah dinilai`,
        colSpan: 2,
        styles: { fillColor: softFill, textColor: bodyTextColor },
      },
    ],
    [
      {
        content: 'Rata-Rata Nilai',
        colSpan: 2,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: softFill, textColor: bodyTextColor },
      },
      {
        content: rataNilai.toFixed(1),
        styles: { halign: 'center', fontStyle: 'bold', fillColor: softFill, textColor: bodyTextColor },
      },
      {
        content: 'Rata-rata pencapaian kompetensi Intrakurikuler',
        colSpan: 2,
        styles: { fillColor: softFill, textColor: bodyTextColor },
      },
    ]
  );

  autoTable(doc, {
    startY: y + 3,
    margin: tableMargin,
    rowPageBreak: 'avoid',
    head: [['No', 'Mata Pelajaran', 'Nilai', 'Status', 'Capaian Kompetensi']],
    body: mapelRows,
    styles: {
      fontSize: 8.4,
      cellPadding: 2.5,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.35,
      valign: 'top',
    },
    headStyles: {
      fillColor: headerFill,
      textColor: headerText,
      lineColor: gridLineColor,
      lineWidth: 0.38,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: Math.round(usableWidth * 0.25) },
      2: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 7;

  // Check page break untuk Bagian B agar utuh dalam 1 halaman
  if (finalY > pageHeight - marginBottom - 68) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian B: Kokurikuler (Pembelajaran Mendalam & 8 Dimensi Profil Lulusan)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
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
        styles: { fontStyle: 'bold', fillColor: softFill, textColor: bodyTextColor },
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
        styles: { fillColor: [255, 255, 255], textColor: bodyTextColor },
      },
    ]);
  }

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    rowPageBreak: 'avoid',
    head: [['Prinsip / Dimensi', 'Capaian', 'Dimensi Profil Lulusan', 'Capaian']],
    body: kokurikulerBody,
    styles: {
      fontSize: 8.2,
      cellPadding: 2.3,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.35,
    },
    headStyles: {
      fillColor: headerFill,
      textColor: headerText,
      lineColor: gridLineColor,
      lineWidth: 0.38,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: usableWidth * 0.27, fontStyle: 'bold' },
      1: { cellWidth: usableWidth * 0.23 },
      2: { cellWidth: usableWidth * 0.27, fontStyle: 'bold' },
      3: { cellWidth: usableWidth * 0.23 },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  const ekskulRows =
    ekskulSiswa && ekskulSiswa.length > 0
      ? ekskulSiswa.map((ek, idx) => [
          String(idx + 1),
          ek.namaKegiatan,
          ek.predikat,
          ek.keterangan || '-',
        ])
      : siswa.ekstrakurikuler && siswa.ekstrakurikuler.trim().length > 0
      ? [['1', siswa.ekstrakurikuler, '-', 'Mengikuti kegiatan pembinaan ekstrakurikuler sekolah.']]
      : [['1', '-', '-', 'Belum ada kegiatan ekstrakurikuler tercatat.']];

  const estEkskulHeight = 20 + Math.min(ekskulRows.length, 4) * 11;
  if (finalY > pageHeight - marginBottom - estEkskulHeight) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian C: Ekstrakurikuler
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
  doc.text('C. Ekstrakurikuler', marginLeft, finalY);

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    rowPageBreak: 'avoid',
    head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan / Capaian']],
    body: ekskulRows,
    styles: {
      fontSize: 8.3,
      cellPadding: 2.4,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.35,
      valign: 'top',
    },
    headStyles: {
      fillColor: headerFill,
      textColor: headerText,
      lineColor: gridLineColor,
      lineWidth: 0.38,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: Math.round(usableWidth * 0.25), fontStyle: 'bold' },
      2: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  if (finalY > pageHeight - marginBottom - 54) {
    doc.addPage();
    finalY = marginTop + 3;
  }

  // Bagian D: Ketidakhadiran & Catatan Wali Kelas
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
  doc.text('D. Ketidakhadiran & Catatan Wali Kelas', marginLeft, finalY);

  const catatanFinal =
    siswa.catatanWaliKelas || aiAnalisis?.catatanWaliKelas || 'Terus pertahankan semangat belajar yang baik.';

  const summaryBody: string[][] = [
    [
      'Ketidakhadiran',
      `Sakit: ${siswa.sakit} hari   |   Izin: ${siswa.izin} hari   |   Tanpa Keterangan (Alpha): ${siswa.alpha} hari`,
    ],
    ['Catatan Wali Kelas', catatanFinal],
  ];

  autoTable(doc, {
    startY: finalY + 3,
    margin: tableMargin,
    rowPageBreak: 'avoid',
    head: [['Aspek Evaluasi', 'Keterangan / Catatan']],
    body: summaryBody,
    styles: {
      fontSize: 8.4,
      cellPadding: 2.8,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.35,
    },
    headStyles: {
      fillColor: headerFill,
      textColor: headerText,
      lineColor: gridLineColor,
      lineWidth: 0.38,
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: Math.round(usableWidth * 0.3), fontStyle: 'bold', fillColor: softFill },
      1: { cellWidth: 'auto' },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finalY = (doc as any).lastAutoTable.finalY + 7;

  // Bagian E: Peringkat Kelas (Akhir Item Raport)
  if (bundle.rankInfo) {
    if (finalY > pageHeight - marginBottom - 36) {
      doc.addPage();
      finalY = marginTop + 3;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
    doc.text('E. Peringkat Kelas', marginLeft, finalY);

    autoTable(doc, {
      startY: finalY + 3,
      margin: tableMargin,
      rowPageBreak: 'avoid',
      head: [['Peringkat Peserta Didik', 'Capaian Kolektif Kelas']],
      body: [
        [
          `Peringkat #${bundle.rankInfo.rank} dari ${bundle.rankInfo.totalSiswa} siswa`,
          `Jumlah Nilai: ${bundle.rankInfo.jumlahNilai}   |   Rata-Rata: ${bundle.rankInfo.rataNilai.toFixed(1)}`,
        ],
      ],
      styles: {
        fontSize: 8.5,
        cellPadding: 2.8,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.35,
        fillColor: softFill,
      },
      headStyles: {
        fillColor: headerFill,
        textColor: headerText,
        lineColor: gridLineColor,
        lineWidth: 0.38,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: Math.round(usableWidth * 0.34), fontStyle: 'bold' },
        1: { cellWidth: 'auto', fontStyle: 'bold' },
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    finalY = (doc as any).lastAutoTable.finalY + 7;
  }

  // Bagian F: Keputusan Kenaikan Kelas (Khusus Semester 2 / Genap)
  if (sekolah.semesterAktif === 2) {
    if (finalY > pageHeight - marginBottom - 44) {
      doc.addPage();
      finalY = marginTop + 5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);
    doc.text(
      bundle.rankInfo ? 'F. Keputusan Kenaikan Kelas' : 'E. Keputusan Kenaikan Kelas',
      marginLeft,
      finalY
    );

    autoTable(doc, {
      startY: finalY + 3,
      margin: tableMargin,
      rowPageBreak: 'avoid',
      head: [['Keputusan Akhir Tahun', 'Penetapan Kenaikan Kelas']],
      body: [
        [
          'Status Peserta Didik',
          `Berdasarkan pencapaian seluruh kompetensi pada Semester 1 dan Semester 2 Tahun Ajaran ${sekolah.tahunAjaran}, peserta didik dinyatakan: ${siswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}`,
        ],
      ],
      styles: {
        fontSize: 8.5,
        cellPadding: 3,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.35,
        fillColor: softFill,
      },
      headStyles: {
        fillColor: headerFill,
        textColor: headerText,
        lineColor: gridLineColor,
        lineWidth: 0.38,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: Math.round(usableWidth * 0.32), fontStyle: 'bold' },
        1: { cellWidth: 'auto', fontStyle: 'bold' },
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    finalY = (doc as any).lastAutoTable.finalY + 9;
  } else {
    finalY += 3;
  }

  // Pastikan seluruh blok tanda tangan (Orang Tua, Wali Kelas, Kepala Sekolah) utuh di 1 halaman
  if (finalY > pageHeight - marginBottom - 66) {
    doc.addPage();
    finalY = marginTop + 6;
  }

  // Tanda Tangan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);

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
  doc.setFontSize(8.4);
  doc.text(`NIP. ${sekolah.nipWaliKelas}`, col2, finalY + 30.5);

  // Kepala Sekolah di tengah bawah
  const ksY = finalY + 38;
  doc.setFontSize(9);
  doc.text('Mengetahui, Kepala Sekolah', pageWidth / 2, ksY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaKepalaSekolah, pageWidth / 2, ksY + 19, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah}`, pageWidth / 2, ksY + 23.5, { align: 'center' });

  drawRaportWatermarkOnPages(
    doc,
    startPage,
    doc.getNumberOfPages(),
    sekolah,
    logos.leftLogoDataUrl
  );
}

export async function exportRaportSinglePdf(bundle: RaportBundle): Promise<void> {
  let rankInfo = bundle.rankInfo;
  if (!rankInfo) {
    const rankMap = computeRaportRankMap(
      bundle.allSiswa && bundle.allSiswa.length > 0 ? bundle.allSiswa : [bundle.siswa],
      bundle.mapel,
      bundle.allNilai ?? bundle.nilai
    );
    rankInfo = rankMap.get(bundle.siswa.id);
  }
  const [leftLogoDataUrl, rightLogoDataUrl] = await Promise.all([
    resolveImageDataUrl(bundle.sekolah.logoAplikasi),
    resolveImageDataUrl(bundle.sekolah.logoKopKanan),
  ]);
  const doc = createRaportPdfDocument(bundle.sekolah);
  appendStudentRaportPages(
    doc,
    { ...bundle, rankInfo },
    true,
    { leftLogoDataUrl, rightLogoDataUrl }
  );
  const safeName = bundle.siswa.namaLengkap.replace(/[^a-zA-Z0-9]+/g, '_');
  const semTag = `Sem${bundle.sekolah.semesterAktif || 1}`;
  const paperTag = bundle.sekolah.ukuranKertas || 'A4';
  doc.save(`Raport_Kelas5_${semTag}_${paperTag}_${safeName}.pdf`);
}

export async function exportRaportBatchPdf(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  deepLearning: DeepLearningObservasi[];
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  aiAnalisis: AiAnalisisRecord[];
}): Promise<void> {
  const rankMap = computeRaportRankMap(params.siswaList, params.mapel, params.nilai);
  const [leftLogoDataUrl, rightLogoDataUrl] = await Promise.all([
    resolveImageDataUrl(params.sekolah.logoAplikasi),
    resolveImageDataUrl(params.sekolah.logoKopKanan),
  ]);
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
        rankInfo: rankMap.get(siswa.id),
      },
      index === 0,
      { leftLogoDataUrl, rightLogoDataUrl }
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
  const rankMap = computeRaportRankMap(params.siswaList, params.mapel, params.nilai);

  // Sheet 1: A. Intrakurikuler (Leger Nilai)
  const legerRows = params.siswaList.map((s, idx) => {
    const rInfo = rankMap.get(s.id);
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
    row['Sakit'] = s.sakit;
    row['Izin'] = s.izin;
    row['Alpha'] = s.alpha;
    row['Peringkat'] = rInfo ? rInfo.rank : '-';
    return row;
  });

  const wsLeger = XLSX.utils.json_to_sheet(legerRows);
  XLSX.utils.book_append_sheet(wb, wsLeger, 'A. Intrakurikuler');

  // Sheet 2: B. Kokurikuler
  const dlRows = params.siswaList.map((s, idx) => {
    const dl = params.deepLearning.find((d) => d.siswaId === s.id);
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
      'Catatan Kokurikuler': dl?.catatanObservasi || '-',
    };
  });
  const wsDL = XLSX.utils.json_to_sheet(dlRows);
  XLSX.utils.book_append_sheet(wb, wsDL, 'B. Kokurikuler');

  // Sheet 3: C. Ekstrakurikuler Siswa
  const siswaMap = new Map(params.siswaList.map((s) => [s.id, s]));
  const ekskulExportRows =
    params.ekskulSiswa && params.ekskulSiswa.length > 0
      ? params.ekskulSiswa.map((e, idx) => ({
          No: idx + 1,
          NIS: siswaMap.get(e.siswaId)?.nis || '-',
          'Nama Peserta Didik': siswaMap.get(e.siswaId)?.namaLengkap || '-',
          'Kegiatan Ekstrakurikuler': e.namaKegiatan,
          Predikat: e.predikat,
          'Keterangan / Capaian': e.keterangan,
        }))
      : params.siswaList.map((s, idx) => ({
          No: idx + 1,
          NIS: s.nis,
          'Nama Peserta Didik': s.namaLengkap,
          'Kegiatan Ekstrakurikuler': s.ekstrakurikuler || '-',
          Predikat: '-',
          'Keterangan / Capaian': '-',
        }));
  const wsEkskul = XLSX.utils.json_to_sheet(ekskulExportRows);
  XLSX.utils.book_append_sheet(wb, wsEkskul, 'C. Ekstrakurikuler');

  // Sheet 4: CP Fase C Kelas 5 (Intrakurikuler)
  const mapelRows = params.mapel.map((m, idx) => {
    const isAgama = isMapelAgama(m);
    const cpSem1 = isAgama
      ? AGAMA_LIST.map((ag) => `[${ag}] ${getCpFaseCForSemester(m, 1, ag)}`).join(' | ')
      : getCpFaseCForSemester(m, 1);
    const cpSem2 = isAgama
      ? AGAMA_LIST.map((ag) => `[${ag}] ${getCpFaseCForSemester(m, 2, ag)}`).join(' | ')
      : getCpFaseCForSemester(m, 2);
    return {
      No: idx + 1,
      Kode: m.kode,
      'Nama Mata Pelajaran': m.nama,
      Kelompok: m.kelompok,
      KKTP: m.kktp,
      'CP Fase C Sem 1 (Ganjil)': cpSem1,
      'CP Fase C Sem 2 (Genap)': cpSem2,
      'Tujuan Pembelajaran': m.tujuanPembelajaran.join(' | '),
    };
  });
  const wsMapel = XLSX.utils.json_to_sheet(mapelRows);
  XLSX.utils.book_append_sheet(wb, wsMapel, 'CP Kelas 5 Mapel');

  // Sheet 6: CP Kokurikuler & Ekstrakurikuler Kelas 5
  if (params.programKurikulum && params.programKurikulum.length > 0) {
    const progRows = params.programKurikulum.map((p, idx) => ({
      No: idx + 1,
      Pilar: p.jenis,
      Kode: p.kode,
      'Nama Program / Kegiatan': p.nama,
      'Dimensi Profil Lulusan': p.dimensiUtama,
      'CP Fase C Sem 1 (Ganjil)': getCpFaseCForSemester(p, 1),
      'CP Fase C Sem 2 (Genap)': getCpFaseCForSemester(p, 2),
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

  // Sheet 8: Rekap Perbandingan Semester 1 & Semester 2
  if (params.allNilai && params.allNilai.length > 0) {
    const rekapRows = params.siswaList.map((s, idx) => {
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
      const delta = avg1 !== null && avg2 !== null ? Number((avg2 - avg1).toFixed(2)) : '-';
      return {
        No: idx + 1,
        NIS: s.nis,
        'Nama Peserta Didik': s.namaLengkap,
        'Rata-Rata Sem 1': avg1 !== null ? Number(avg1.toFixed(2)) : '-',
        'Rata-Rata Sem 2': avg2 !== null ? Number(avg2.toFixed(2)) : '-',
        'Perkembangan (+/-)': delta,
        'Rata-Rata Tahunan': avgTahunan,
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

export function exportCapaianKelas5Excel(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  capaianTemplates: CapaianKompetensiTemplate[];
  allNilai: NilaiRecord[];
}) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Bank Template Capaian Kompetensi Kelas 5 (Sem 1 & 2, termasuk 6 Agama)
  const bankRows: Record<string, string | number>[] = [];
  params.mapel.forEach((m, mIdx) => {
    const agamaKeys = isMapelAgama(m) ? [...AGAMA_LIST] : [''];
    agamaKeys.forEach((ag) => {
      ([1, 2] as const).forEach((sem) => {
        const tpl = params.capaianTemplates.find(
          (t) => t.mapelId === m.id && t.semester === sem && (t.agama ?? '') === ag
        );
        bankRows.push({
          No: mIdx + 1,
          Kode: m.kode,
          'Mata Pelajaran': m.nama,
          'Agama / Sasaran': ag || 'Umum',
          Kelompok: m.kelompok,
          KKTP: m.kktp,
          Semester: getSemesterLabel(sem),
          'Materi Pokok Kelas 5': tpl?.materiPokok || '-',
          'Capaian Kompetensi Tuntas': tpl?.capaianTuntas || '-',
          'Capaian Perlu Penguatan': tpl?.capaianPenguatan || '-',
        });
      });
    });
  });
  const wsBank = XLSX.utils.json_to_sheet(bankRows);
  XLSX.utils.book_append_sheet(wb, wsBank, 'Bank Capaian Kls 5 S1-S2');

  // Helper untuk Rekap Capaian Siswa per Semester
  const buildSiswaSemRows = (semester: 1 | 2) =>
    params.siswaList.map((s, idx) => {
      const row: Record<string, string | number> = {
        No: idx + 1,
        NIS: s.nis,
        NISN: s.nisn,
        'Nama Peserta Didik': s.namaLengkap,
        Agama: s.agama,
      };
      params.mapel.forEach((m) => {
        const rec = params.allNilai.find(
          (n) => n.siswaId === s.id && n.mapelId === m.id && n.semester === semester
        );
        row[`${m.kode} Nilai`] = rec ? rec.nilaiAkhir : '-';
        row[`${m.kode} Capaian`] = rec?.deskripsiCapaian || '-';
      });
      return row;
    });

  const wsSem1 = XLSX.utils.json_to_sheet(buildSiswaSemRows(1));
  XLSX.utils.book_append_sheet(wb, wsSem1, 'Capaian Siswa Sem 1');

  const wsSem2 = XLSX.utils.json_to_sheet(buildSiswaSemRows(2));
  XLSX.utils.book_append_sheet(wb, wsSem2, 'Capaian Siswa Sem 2');

  XLSX.writeFile(
    wb,
    `Capaian_Kompetensi_Kelas5_Sem1_Sem2_${params.sekolah.tahunAjaran.replace('/', '-')}.xlsx`
  );
}

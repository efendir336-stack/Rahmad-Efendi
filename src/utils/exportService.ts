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
import {
  type CertificateFont,
  type CertificateFrame,
  type CertificateTheme,
  type CertificateTitleOption,
  resolveCertificateFontMeta,
  resolveCertificateThemeColors,
} from './certificateStyles';

export {
  computeRaportRankMap,
  type RaportRankInfo,
  type CertificateTheme,
  type CertificateFont,
  type CertificateFrame,
  type CertificateTitleOption,
};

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

// CertificateTheme re-exported from ./certificateStyles

const PERINGKAT_ROMAN_LABEL: Record<number, string> = {
  1: 'JUARA I',
  2: 'JUARA II',
  3: 'JUARA III',
  4: 'HARAPAN I',
  5: 'HARAPAN II',
};

export async function exportRekapNilaiPeringkatPdf(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  sortBy?: 'rank' | 'absen';
}): Promise<void> {
  const { sekolah, siswaList, mapel, nilai, sortBy = 'rank' } = params;
  const spec = PAPER_SPECS[sekolah.ukuranKertas] ?? PAPER_SPECS.A4;
  // Rekap tabel keseluruhan siswa selalu menggunakan orientasi lanskap agar semua kolom mapel terbaca rapi
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [spec.widthMm, spec.heightMm],
  });

  const [leftLogoDataUrl, rightLogoDataUrl] = await Promise.all([
    resolveImageDataUrl(sekolah.logoAplikasi),
    resolveImageDataUrl(sekolah.logoKopKanan),
  ]);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginTop = Math.max(8, Math.min(30, sekolah.marginAtas ?? 12));
  const marginBottom = Math.max(8, Math.min(30, sekolah.marginBawah ?? 12));
  const marginLeft = Math.max(8, Math.min(30, sekolah.marginKiri ?? 12));
  const marginRight = Math.max(8, Math.min(30, sekolah.marginKanan ?? 12));
  const usableWidth = pageWidth - marginLeft - marginRight;
  const centerX = pageWidth / 2;
  const headerTop = Math.max(6, marginTop - 3);

  const colHex = normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E');
  const headerFill = hexToRgbTuple(colHex);
  const headerText = hexToRgbTuple(getContrastTextColor(colHex));
  const softFill = hexToRgbTuple(getSoftTintHex(colHex, 0.1));
  const gridLineColor: [number, number, number] = [15, 23, 42];
  const bodyTextColor: [number, number, number] = [2, 6, 23];

  // Kop Surat Sekolah
  if (leftLogoDataUrl) {
    try {
      const format = leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(leftLogoDataUrl, format, marginLeft + 2, headerTop, 15, 19);
    } catch {
      // Abaikan logo tidak valid
    }
  }
  if (rightLogoDataUrl) {
    try {
      const format = rightLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(rightLogoDataUrl, format, pageWidth - marginRight - 18, headerTop + 0.5, 17, 17.5);
    } catch {
      // Abaikan logo tidak valid
    }
  }

  let kopY = headerTop + 4;
  doc.setTextColor(15, 23, 42);
  if (sekolah.kopInstansi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.text(sekolah.kopInstansi.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 4;
  }
  if (sekolah.kopDinas?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.text(sekolah.kopDinas.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 4.8;
  }
  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.text((sekolah.namaSekolah || '').toUpperCase(), centerX, kopY, { align: 'center' });
  kopY += 3.8;
  if (sekolah.alamat?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(7.8);
    doc.text(sekolah.alamat.trim(), centerX, kopY, { align: 'center' });
    kopY += 3.4;
  }
  const contactParts: string[] = [];
  if (sekolah.npsn?.trim()) contactParts.push(`NPSN : ${sekolah.npsn.trim()}`);
  if (sekolah.emailSekolah?.trim()) contactParts.push(`Email : ${sekolah.emailSekolah.trim()}`);
  if (sekolah.nss?.trim()) contactParts.push(`NSS : ${sekolah.nss.trim()}`);
  if (contactParts.length > 0) {
    doc.setFont('times', 'normal');
    doc.setFontSize(7.8);
    doc.text(contactParts.join('   '), centerX, kopY, { align: 'center' });
    kopY += 3.4;
  }
  if (sekolah.akreditasi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(8.2);
    doc.text(`TERAKREDITASI : ${sekolah.akreditasi.trim().toUpperCase()}`, centerX, kopY, {
      align: 'center',
    });
    kopY += 2.4;
  }

  const ruleY = Math.max(kopY, headerTop + 20.5);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(marginLeft, ruleY, pageWidth - marginRight, ruleY);
  doc.setLineWidth(0.25);
  doc.line(marginLeft, ruleY + 1, pageWidth - marginRight, ruleY + 1);

  const titleY = ruleY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('DAFTAR REKAPITULASI NILAI & PERINGKAT PESERTA DIDIK', centerX, titleY, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(headerFill[0], headerFill[1], headerFill[2]);
  doc.text(
    `${sekolah.kelas} · ${sekolah.fase} · ${sekolah.semester} · Tahun Ajaran ${sekolah.tahunAjaran}`,
    centerX,
    titleY + 4.2,
    { align: 'center' }
  );

  const rankMap = computeRaportRankMap(siswaList, mapel, nilai);
  const nilaiLookup = new Map<string, number>();
  nilai.forEach((n) => nilaiLookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir));

  const orderedSiswa =
    sortBy === 'rank'
      ? [...siswaList].sort((a, b) => {
          const ra = rankMap.get(a.id);
          const rb = rankMap.get(b.id);
          const rankDiff = (ra?.rank ?? 999) - (rb?.rank ?? 999);
          if (rankDiff !== 0) return rankDiff;
          return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
        })
      : siswaList;

  const mapelTotals = new Array<number>(mapel.length).fill(0);
  const mapelCounts = new Array<number>(mapel.length).fill(0);
  let sumAllTotals = 0;
  let sumAllAvg = 0;
  let countedSiswa = 0;

  const bodyRows = orderedSiswa.map((s, idx) => {
    const rInfo = rankMap.get(s.id);
    const scores = mapel.map((m, mIdx) => {
      const val = nilaiLookup.get(`${s.id}-${m.id}`);
      if (val !== undefined) {
        mapelTotals[mIdx] += val;
        mapelCounts[mIdx] += 1;
        return String(val);
      }
      return '-';
    });
    const jumlah = rInfo?.jumlahNilai ?? 0;
    const rata = rInfo?.rataNilai ?? 0;
    if (rInfo && rInfo.mapelDinilai > 0) {
      sumAllTotals += jumlah;
      sumAllAvg += rata;
      countedSiswa += 1;
    }
    return [
      String(idx + 1),
      s.nis,
      s.namaLengkap,
      ...scores,
      String(jumlah),
      rata.toFixed(2),
      rInfo && rInfo.mapelDinilai > 0 ? `#${rInfo.rank}` : '-',
    ];
  });

  const footRow = [
    '',
    '',
    'Rata-Rata Kelas',
    ...mapel.map((_, mIdx) =>
      mapelCounts[mIdx] > 0 ? (mapelTotals[mIdx] / mapelCounts[mIdx]).toFixed(1) : '-'
    ),
    countedSiswa > 0 ? (sumAllTotals / countedSiswa).toFixed(1) : '-',
    countedSiswa > 0 ? (sumAllAvg / countedSiswa).toFixed(2) : '-',
    '',
  ];

  const fixedColsWidth = 9 + 18 + 46 + 15 + 16 + 17;
  const remainingMapelWidth = Math.max(60, usableWidth - fixedColsWidth);
  const perMapelWidth = mapel.length > 0 ? Math.max(10, remainingMapelWidth / mapel.length) : 14;
  const namaColIdx = 2;
  const jumlahColIdx = 3 + mapel.length;
  const rataColIdx = jumlahColIdx + 1;
  const rankColIdx = rataColIdx + 1;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const columnStyles: Record<number, any> = {
    0: { cellWidth: 9, halign: 'center' },
    1: { cellWidth: 18, halign: 'center' },
    [namaColIdx]: { cellWidth: 46, halign: 'left', fontStyle: 'bold' },
    [jumlahColIdx]: { cellWidth: 15, halign: 'right', fontStyle: 'bold' },
    [rataColIdx]: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
    [rankColIdx]: { cellWidth: 17, halign: 'center', fontStyle: 'bold' },
  };
  mapel.forEach((_, mIdx) => {
    columnStyles[3 + mIdx] = { cellWidth: perMapelWidth, halign: 'center' };
  });

  autoTable(doc, {
    startY: titleY + 7.5,
    margin: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
    head: [['No', 'NIS', 'Nama Peserta Didik', ...mapel.map((m) => m.kode), 'Jumlah', 'Rata2', 'Peringkat']],
    body: bodyRows,
    foot: [footRow],
    showFoot: 'lastPage',
    styles: {
      fontSize: mapel.length > 9 ? 7.3 : 7.8,
      cellPadding: 1.6,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: headerFill,
      textColor: headerText,
      lineColor: gridLineColor,
      lineWidth: 0.3,
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: softFill,
      textColor: bodyTextColor,
      lineColor: gridLineColor,
      lineWidth: 0.3,
      fontStyle: 'bold',
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'body') {
        const s = orderedSiswa[data.row.index];
        const r = s ? rankMap.get(s.id)?.rank : undefined;
        if (r !== undefined && r >= 1 && r <= 5) {
          data.cell.styles.fillColor = softFill;
        }
        if (data.column.index === rankColIdx && r !== undefined && r <= 5) {
          data.cell.styles.textColor = headerFill;
        }
      }
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 8;
  if (finalY > pageHeight - marginBottom - 36) {
    doc.addPage();
    finalY = marginTop + 6;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);

  const leftSigX = marginLeft + 14;
  const rightSigX = pageWidth - marginRight - 64;

  doc.text('Mengetahui,', leftSigX, finalY);
  doc.text('Kepala Sekolah,', leftSigX, finalY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaKepalaSekolah, leftSigX, finalY + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah}`, leftSigX, finalY + 26.2);

  doc.setFontSize(8.8);
  doc.text(sekolah.tempatTanggalRaport, rightSigX, finalY);
  doc.text('Wali Kelas V,', rightSigX, finalY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaWaliKelas, rightSigX, finalY + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${sekolah.nipWaliKelas}`, rightSigX, finalY + 26.2);

  drawRaportWatermarkOnPages(doc, 1, doc.getNumberOfPages(), sekolah, leftLogoDataUrl);

  const semTag = `Sem${sekolah.semesterAktif || 1}`;
  doc.save(
    `Rekap_Nilai_Peringkat_Kelas5_${semTag}_${sekolah.tahunAjaran.replace('/', '-')}.pdf`
  );
}

export async function exportRekapNilaiKeseluruhanPdf(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  allNilai?: NilaiRecord[];
  mode?: 'semester' | 'tahunan';
  sortBy?: 'absen' | 'nama';
}): Promise<void> {
  const {
    sekolah,
    siswaList,
    mapel,
    nilai,
    allNilai,
    mode = 'semester',
    sortBy = 'absen',
  } = params;
  const spec = PAPER_SPECS[sekolah.ukuranKertas] ?? PAPER_SPECS.A4;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [spec.widthMm, spec.heightMm],
  });

  const [leftLogoDataUrl, rightLogoDataUrl] = await Promise.all([
    resolveImageDataUrl(sekolah.logoAplikasi),
    resolveImageDataUrl(sekolah.logoKopKanan),
  ]);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginTop = Math.max(8, Math.min(30, sekolah.marginAtas ?? 12));
  const marginBottom = Math.max(8, Math.min(30, sekolah.marginBawah ?? 12));
  const marginLeft = Math.max(8, Math.min(30, sekolah.marginKiri ?? 12));
  const marginRight = Math.max(8, Math.min(30, sekolah.marginKanan ?? 12));
  const usableWidth = pageWidth - marginLeft - marginRight;
  const centerX = pageWidth / 2;
  const headerTop = Math.max(6, marginTop - 3);

  const colHex = normalizeHexColor(sekolah.warnaKolomRaport, '#0F766E');
  const headerFill = hexToRgbTuple(colHex);
  const headerText = hexToRgbTuple(getContrastTextColor(colHex));
  const softFill = hexToRgbTuple(getSoftTintHex(colHex, 0.1));
  const gridLineColor: [number, number, number] = [15, 23, 42];
  const bodyTextColor: [number, number, number] = [2, 6, 23];

  // Kop Surat Sekolah
  if (leftLogoDataUrl) {
    try {
      const format = leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(leftLogoDataUrl, format, marginLeft + 2, headerTop, 15, 19);
    } catch {
      // Abaikan logo tidak valid
    }
  }
  if (rightLogoDataUrl) {
    try {
      const format = rightLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(rightLogoDataUrl, format, pageWidth - marginRight - 18, headerTop + 0.5, 17, 17.5);
    } catch {
      // Abaikan logo tidak valid
    }
  }

  let kopY = headerTop + 4;
  doc.setTextColor(15, 23, 42);
  if (sekolah.kopInstansi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.text(sekolah.kopInstansi.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 4;
  }
  if (sekolah.kopDinas?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10);
    doc.text(sekolah.kopDinas.trim().toUpperCase(), centerX, kopY, { align: 'center' });
    kopY += 4.8;
  }
  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.text((sekolah.namaSekolah || '').toUpperCase(), centerX, kopY, { align: 'center' });
  kopY += 3.8;
  if (sekolah.alamat?.trim()) {
    doc.setFont('times', 'italic');
    doc.setFontSize(7.8);
    doc.text(sekolah.alamat.trim(), centerX, kopY, { align: 'center' });
    kopY += 3.4;
  }
  const contactParts: string[] = [];
  if (sekolah.npsn?.trim()) contactParts.push(`NPSN : ${sekolah.npsn.trim()}`);
  if (sekolah.emailSekolah?.trim()) contactParts.push(`Email : ${sekolah.emailSekolah.trim()}`);
  if (sekolah.nss?.trim()) contactParts.push(`NSS : ${sekolah.nss.trim()}`);
  if (contactParts.length > 0) {
    doc.setFont('times', 'normal');
    doc.setFontSize(7.8);
    doc.text(contactParts.join('   '), centerX, kopY, { align: 'center' });
    kopY += 3.4;
  }
  if (sekolah.akreditasi?.trim()) {
    doc.setFont('times', 'bold');
    doc.setFontSize(8.2);
    doc.text(`TERAKREDITASI : ${sekolah.akreditasi.trim().toUpperCase()}`, centerX, kopY, {
      align: 'center',
    });
    kopY += 2.4;
  }

  const ruleY = Math.max(kopY, headerTop + 20.5);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(marginLeft, ruleY, pageWidth - marginRight, ruleY);
  doc.setLineWidth(0.25);
  doc.line(marginLeft, ruleY + 1, pageWidth - marginRight, ruleY + 1);

  const titleY = ruleY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    mode === 'tahunan'
      ? 'REKAPITULASI NILAI KESELURUHAN SISWA (SEMESTER 1 & SEMESTER 2)'
      : 'LEGER & REKAPITULASI NILAI KESELURUHAN PESERTA DIDIK',
    centerX,
    titleY,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(headerFill[0], headerFill[1], headerFill[2]);
  doc.text(
    mode === 'tahunan'
      ? `${sekolah.kelas} · ${sekolah.fase} · Tahun Ajaran ${sekolah.tahunAjaran}`
      : `${sekolah.kelas} · ${sekolah.fase} · ${sekolah.semester} · Tahun Ajaran ${sekolah.tahunAjaran}`,
    centerX,
    titleY + 4.2,
    { align: 'center' }
  );

  const orderedSiswa =
    sortBy === 'nama'
      ? [...siswaList].sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, 'id'))
      : siswaList;

  if (mode === 'tahunan' && allNilai && allNilai.length > 0) {
    const s1Lookup = new Map<string, number>();
    const s2Lookup = new Map<string, number>();
    allNilai.forEach((n) => {
      if (n.semester === 1) s1Lookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir);
      if (n.semester === 2) s2Lookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir);
    });

    let sumAvg1 = 0;
    let cntAvg1 = 0;
    let sumAvg2 = 0;
    let cntAvg2 = 0;
    let sumAvgYear = 0;
    let cntAvgYear = 0;

    const bodyRows = orderedSiswa.map((s, idx) => {
      let j1 = 0;
      let c1 = 0;
      let j2 = 0;
      let c2 = 0;
      mapel.forEach((m) => {
        const v1 = s1Lookup.get(`${s.id}-${m.id}`);
        if (v1 !== undefined) {
          j1 += v1;
          c1 += 1;
        }
        const v2 = s2Lookup.get(`${s.id}-${m.id}`);
        if (v2 !== undefined) {
          j2 += v2;
          c2 += 1;
        }
      });
      const r1 = c1 > 0 ? j1 / c1 : null;
      const r2 = c2 > 0 ? j2 / c2 : null;
      const rYear =
        r1 !== null && r2 !== null
          ? (r1 + r2) / 2
          : r2 !== null
          ? r2
          : r1 !== null
          ? r1
          : null;
      const delta = r1 !== null && r2 !== null ? r2 - r1 : null;

      if (r1 !== null) {
        sumAvg1 += r1;
        cntAvg1 += 1;
      }
      if (r2 !== null) {
        sumAvg2 += r2;
        cntAvg2 += 1;
      }
      if (rYear !== null) {
        sumAvgYear += rYear;
        cntAvgYear += 1;
      }

      return [
        String(idx + 1),
        s.nis,
        s.namaLengkap,
        s.jenisKelamin,
        r1 !== null ? String(j1) : '-',
        r1 !== null ? r1.toFixed(2) : '-',
        r2 !== null ? String(j2) : '-',
        r2 !== null ? r2.toFixed(2) : '-',
        delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : '-',
        rYear !== null ? rYear.toFixed(2) : '-',
        `${s.sakit}/${s.izin}/${s.alpha}`,
        s.statusKenaikan || 'Naik ke Kelas VI',
      ];
    });

    const footRow = [
      '',
      '',
      'Rata-Rata Kelas',
      '',
      '',
      cntAvg1 > 0 ? (sumAvg1 / cntAvg1).toFixed(2) : '-',
      '',
      cntAvg2 > 0 ? (sumAvg2 / cntAvg2).toFixed(2) : '-',
      '',
      cntAvgYear > 0 ? (sumAvgYear / cntAvgYear).toFixed(2) : '-',
      '',
      '',
    ];

    autoTable(doc, {
      startY: titleY + 7.5,
      margin: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
      head: [
        [
          'No',
          'NIS',
          'Nama Peserta Didik',
          'L/P',
          'Jml S1',
          'Rata S1',
          'Jml S2',
          'Rata S2',
          'Selisih',
          'Rata Tahunan',
          'S/I/A',
          'Keterangan',
        ],
      ],
      body: bodyRows,
      foot: [footRow],
      showFoot: 'lastPage',
      styles: {
        fontSize: 7.7,
        cellPadding: 1.7,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.25,
        valign: 'middle',
      },
      headStyles: {
        fillColor: headerFill,
        textColor: headerText,
        lineColor: gridLineColor,
        lineWidth: 0.3,
        fontStyle: 'bold',
        halign: 'center',
      },
      footStyles: {
        fillColor: softFill,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.3,
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 18, halign: 'center' },
        2: { cellWidth: 46, halign: 'left', fontStyle: 'bold' },
        3: { cellWidth: 10, halign: 'center' },
        4: { cellWidth: 15, halign: 'right' },
        5: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
        6: { cellWidth: 15, halign: 'right' },
        7: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
        8: { cellWidth: 16, halign: 'center' },
        9: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
        10: { cellWidth: 16, halign: 'center' },
        11: { cellWidth: 'auto', halign: 'left' },
      },
    });
  } else {
    const nilaiLookup = new Map<string, number>();
    nilai.forEach((n) => nilaiLookup.set(`${n.siswaId}-${n.mapelId}`, n.nilaiAkhir));

    const mapelTotals = new Array<number>(mapel.length).fill(0);
    const mapelCounts = new Array<number>(mapel.length).fill(0);
    const mapelMax = new Array<number>(mapel.length).fill(-Infinity);
    const mapelMin = new Array<number>(mapel.length).fill(Infinity);

    let sumTotals = 0;
    let sumAvgs = 0;
    let countedSiswa = 0;
    let maxTotal = -Infinity;
    let minTotal = Infinity;
    let maxAvg = -Infinity;
    let minAvg = Infinity;
    let sumSakit = 0;
    let sumIzin = 0;
    let sumAlpha = 0;

    const bodyRows = orderedSiswa.map((s, idx) => {
      let total = 0;
      let count = 0;
      const scores = mapel.map((m, mIdx) => {
        const val = nilaiLookup.get(`${s.id}-${m.id}`);
        if (val !== undefined) {
          total += val;
          count += 1;
          mapelTotals[mIdx] += val;
          mapelCounts[mIdx] += 1;
          if (val > mapelMax[mIdx]) mapelMax[mIdx] = val;
          if (val < mapelMin[mIdx]) mapelMin[mIdx] = val;
          return String(val);
        }
        return '-';
      });
      const avg = count > 0 ? total / count : 0;
      if (count > 0) {
        sumTotals += total;
        sumAvgs += avg;
        countedSiswa += 1;
        if (total > maxTotal) maxTotal = total;
        if (total < minTotal) minTotal = total;
        if (avg > maxAvg) maxAvg = avg;
        if (avg < minAvg) minAvg = avg;
      }
      sumSakit += s.sakit;
      sumIzin += s.izin;
      sumAlpha += s.alpha;

      return [
        String(idx + 1),
        s.nis,
        s.namaLengkap,
        s.jenisKelamin,
        ...scores,
        String(total),
        avg.toFixed(2),
        String(s.sakit),
        String(s.izin),
        String(s.alpha),
      ];
    });

    const avgRow = [
      '',
      '',
      'Rata-Rata Kelas',
      '',
      ...mapel.map((_, mIdx) =>
        mapelCounts[mIdx] > 0 ? (mapelTotals[mIdx] / mapelCounts[mIdx]).toFixed(1) : '-'
      ),
      countedSiswa > 0 ? (sumTotals / countedSiswa).toFixed(1) : '-',
      countedSiswa > 0 ? (sumAvgs / countedSiswa).toFixed(2) : '-',
      String(sumSakit),
      String(sumIzin),
      String(sumAlpha),
    ];

    const maxRow = [
      '',
      '',
      'Nilai Tertinggi',
      '',
      ...mapel.map((_, mIdx) => (mapelMax[mIdx] > -Infinity ? String(mapelMax[mIdx]) : '-')),
      maxTotal > -Infinity ? String(maxTotal) : '-',
      maxAvg > -Infinity ? maxAvg.toFixed(2) : '-',
      '',
      '',
      '',
    ];

    const minRow = [
      '',
      '',
      'Nilai Terendah',
      '',
      ...mapel.map((_, mIdx) => (mapelMin[mIdx] < Infinity ? String(mapelMin[mIdx]) : '-')),
      minTotal < Infinity ? String(minTotal) : '-',
      minAvg < Infinity ? minAvg.toFixed(2) : '-',
      '',
      '',
      '',
    ];

    const fixedColsWidth = 9 + 17 + 44 + 9 + 14 + 15 + 8 + 8 + 8;
    const remainingMapelWidth = Math.max(54, usableWidth - fixedColsWidth);
    const perMapelWidth = mapel.length > 0 ? Math.max(9.5, remainingMapelWidth / mapel.length) : 13;
    const jumlahColIdx = 4 + mapel.length;
    const rataColIdx = jumlahColIdx + 1;
    const sColIdx = rataColIdx + 1;
    const iColIdx = sColIdx + 1;
    const aColIdx = iColIdx + 1;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const columnStyles: Record<number, any> = {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 17, halign: 'center' },
      2: { cellWidth: 44, halign: 'left', fontStyle: 'bold' },
      3: { cellWidth: 9, halign: 'center' },
      [jumlahColIdx]: { cellWidth: 14, halign: 'right', fontStyle: 'bold' },
      [rataColIdx]: { cellWidth: 15, halign: 'right', fontStyle: 'bold' },
      [sColIdx]: { cellWidth: 8, halign: 'center' },
      [iColIdx]: { cellWidth: 8, halign: 'center' },
      [aColIdx]: { cellWidth: 8, halign: 'center' },
    };
    mapel.forEach((_, mIdx) => {
      columnStyles[4 + mIdx] = { cellWidth: perMapelWidth, halign: 'center' };
    });

    autoTable(doc, {
      startY: titleY + 7.5,
      margin: { top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft },
      head: [
        [
          'No',
          'NIS',
          'Nama Peserta Didik',
          'L/P',
          ...mapel.map((m) => m.kode),
          'Jumlah',
          'Rata2',
          'S',
          'I',
          'A',
        ],
      ],
      body: bodyRows,
      foot: [avgRow, maxRow, minRow],
      showFoot: 'lastPage',
      styles: {
        fontSize: mapel.length > 9 ? 7.1 : 7.6,
        cellPadding: 1.5,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.25,
        valign: 'middle',
      },
      headStyles: {
        fillColor: headerFill,
        textColor: headerText,
        lineColor: gridLineColor,
        lineWidth: 0.3,
        fontStyle: 'bold',
        halign: 'center',
      },
      footStyles: {
        fillColor: softFill,
        textColor: bodyTextColor,
        lineColor: gridLineColor,
        lineWidth: 0.3,
        fontStyle: 'bold',
      },
      columnStyles,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 8;
  if (finalY > pageHeight - marginBottom - 36) {
    doc.addPage();
    finalY = marginTop + 6;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(bodyTextColor[0], bodyTextColor[1], bodyTextColor[2]);

  const leftSigX = marginLeft + 14;
  const rightSigX = pageWidth - marginRight - 64;

  doc.text('Mengetahui,', leftSigX, finalY);
  doc.text('Kepala Sekolah,', leftSigX, finalY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaKepalaSekolah, leftSigX, finalY + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${sekolah.nipKepalaSekolah}`, leftSigX, finalY + 26.2);

  doc.setFontSize(8.8);
  doc.text(sekolah.tempatTanggalRaport, rightSigX, finalY);
  doc.text('Wali Kelas V,', rightSigX, finalY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(sekolah.namaWaliKelas, rightSigX, finalY + 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${sekolah.nipWaliKelas}`, rightSigX, finalY + 26.2);

  drawRaportWatermarkOnPages(doc, 1, doc.getNumberOfPages(), sekolah, leftLogoDataUrl);

  const semTag = mode === 'tahunan' ? 'Sem1_Sem2' : `Sem${sekolah.semesterAktif || 1}`;
  doc.save(
    `Rekap_Nilai_Keseluruhan_Siswa_Kelas5_${semTag}_${sekolah.tahunAjaran.replace('/', '-')}.pdf`
  );
}

function tintWithWhite(rgb: [number, number, number], strength = 0.22): [number, number, number] {
  return [
    Math.round(255 - (255 - rgb[0]) * strength),
    Math.round(255 - (255 - rgb[1]) * strength),
    Math.round(255 - (255 - rgb[2]) * strength),
  ];
}

function drawPdfPetal(
  doc: jsPDF,
  cx: number,
  cy: number,
  len: number,
  width: number,
  angleRad: number,
  fillRgb: [number, number, number],
  strokeRgb: [number, number, number],
  lineW = 0.28
) {
  const ca = Math.cos(angleRad);
  const sa = Math.sin(angleRad);
  const px = -sa;
  const py = ca;

  const tx = cx + ca * len;
  const ty = cy + sa * len;

  const c1x = cx + ca * (len * 0.42) + px * width;
  const c1y = cy + sa * (len * 0.42) + py * width;
  const c2x = cx + ca * (len * 0.92) + px * (width * 0.65);
  const c2y = cy + sa * (len * 0.92) + py * (width * 0.65);

  const c3x = cx + ca * (len * 0.92) - px * (width * 0.65);
  const c3y = cy + sa * (len * 0.92) - py * (width * 0.65);
  const c4x = cx + ca * (len * 0.42) - px * width;
  const c4y = cy + sa * (len * 0.42) - py * width;

  doc.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
  doc.setDrawColor(strokeRgb[0], strokeRgb[1], strokeRgb[2]);
  doc.setLineWidth(lineW);
  doc.moveTo(cx, cy);
  doc.curveTo(c1x, c1y, c2x, c2y, tx, ty);
  doc.curveTo(c3x, c3y, c4x, c4y, cx, cy);
  doc.close();
  doc.fillStroke();
}

function drawPdfLeaf(
  doc: jsPDF,
  x: number,
  y: number,
  len: number,
  width: number,
  angleRad: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
) {
  const leafFill = tintWithWhite(accentRgb, 0.25);
  drawPdfPetal(doc, x, y, len, width, angleRad, leafFill, primaryRgb, 0.26);
  doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.setLineWidth(0.18);
  doc.line(
    x,
    y,
    x + Math.cos(angleRad) * len * 0.8,
    y + Math.sin(angleRad) * len * 0.8
  );
}

function drawPdfRoseBloom(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
) {
  const outerFill = tintWithWhite(accentRgb, 0.18);
  const innerFill = tintWithWhite(primaryRgb, 0.18);
  for (let i = 0; i < 8; i++) {
    drawPdfPetal(doc, cx, cy, r, r * 0.44, (i * Math.PI) / 4, outerFill, primaryRgb, 0.28);
  }
  for (let i = 0; i < 6; i++) {
    drawPdfPetal(
      doc,
      cx,
      cy,
      r * 0.68,
      r * 0.3,
      (i * Math.PI) / 3 + Math.PI / 6,
      innerFill,
      accentRgb,
      0.24
    );
  }
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.setLineWidth(0.26);
  doc.circle(cx, cy, r * 0.24, 'FD');
  doc.setFillColor(255, 255, 255);
  doc.circle(cx, cy, r * 0.09, 'F');
}

function drawPdfSakura(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  rotRad: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
) {
  const petalFill = tintWithWhite(accentRgb, 0.22);
  for (let i = 0; i < 5; i++) {
    drawPdfPetal(
      doc,
      cx,
      cy,
      r,
      r * 0.4,
      rotRad + (i * Math.PI * 2) / 5,
      petalFill,
      primaryRgb,
      0.25
    );
  }
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.circle(cx, cy, r * 0.18, 'F');
  doc.setFillColor(255, 255, 255);
  doc.circle(cx, cy, r * 0.08, 'F');
}

function drawPdfLotus(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  baseAngleRad: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
) {
  const outerFill = tintWithWhite(accentRgb, 0.22);
  const centerFill = tintWithWhite(primaryRgb, 0.2);
  [-0.85, 0.85].forEach((offset) => {
    drawPdfPetal(doc, cx, cy, r * 0.72, r * 0.22, baseAngleRad + offset, outerFill, primaryRgb, 0.24);
  });
  [-0.45, 0.45].forEach((offset) => {
    drawPdfPetal(doc, cx, cy, r * 0.86, r * 0.26, baseAngleRad + offset, outerFill, primaryRgb, 0.26);
  });
  drawPdfPetal(doc, cx, cy, r, r * 0.3, baseAngleRad, centerFill, primaryRgb, 0.3);
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.setLineWidth(0.24);
  doc.circle(cx, cy, r * 0.14, 'FD');
}

function drawPdfCertificateFrame(
  doc: jsPDF,
  frame: CertificateFrame,
  pw: number,
  ph: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
) {
  const setPrimary = () => doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  const setAccent = () => doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  const fillPrimary = () => doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  const fillAccent = () => doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);

  const corners: Array<{ x: number; y: number; sx: number; sy: number }> = [
    { x: 0, y: 0, sx: 1, sy: 1 },
    { x: pw, y: 0, sx: -1, sy: 1 },
    { x: 0, y: ph, sx: 1, sy: -1 },
    { x: pw, y: ph, sx: -1, sy: -1 },
  ];

  const cornerAngle = (sx: number, sy: number, baseAngle: number) => {
    const dx = Math.cos(baseAngle) * sx;
    const dy = Math.sin(baseAngle) * sy;
    return Math.atan2(dy, dx);
  };

  if (frame === 'taman-bunga') {
    setPrimary();
    doc.setLineWidth(1.25);
    doc.roundedRect(7, 7, pw - 14, ph - 14, 3, 3);
    setAccent();
    doc.setLineWidth(0.5);
    doc.roundedRect(10.5, 10.5, pw - 21, ph - 21, 2, 2);
    setPrimary();
    doc.setLineWidth(0.25);
    doc.roundedRect(13, 13, pw - 26, ph - 26, 1.5, 1.5);

    corners.forEach(({ x, y, sx, sy }) => {
      setPrimary();
      doc.setLineWidth(0.5);
      doc.moveTo(x + sx * 11, y + sy * 11);
      doc.curveTo(x + sx * 19, y + sy * 8, x + sx * 28, y + sy * 7.5, x + sx * 38, y + sy * 8.5);
      doc.stroke();
      doc.moveTo(x + sx * 11, y + sy * 11);
      doc.curveTo(x + sx * 8, y + sy * 19, x + sx * 7.5, y + sy * 28, x + sx * 8.5, y + sy * 38);
      doc.stroke();

      drawPdfLeaf(doc, x + sx * 20, y + sy * 9, 6.2, 1.8, cornerAngle(sx, sy, -0.25), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 29, y + sy * 8.5, 5.5, 1.6, cornerAngle(sx, sy, 0.2), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 9, y + sy * 20, 6.2, 1.8, cornerAngle(sx, sy, 1.82), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 8.5, y + sy * 29, 5.5, 1.6, cornerAngle(sx, sy, 1.37), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 14, y + sy * 14, 5.8, 1.8, cornerAngle(sx, sy, 0.78), primaryRgb, accentRgb);

      drawPdfSakura(doc, x + sx * 24, y + sy * 9.5, 2.8, 0.3, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 9.5, y + sy * 24, 2.8, 0.8, primaryRgb, accentRgb);
      drawPdfRoseBloom(doc, x + sx * 10.5, y + sy * 10.5, 5.8, primaryRgb, accentRgb);
    });

    [10.5, ph - 10.5].forEach((cy) => {
      drawPdfLeaf(doc, pw / 2 - 6, cy, 8, 2, Math.PI, primaryRgb, accentRgb);
      drawPdfLeaf(doc, pw / 2 + 6, cy, 8, 2, 0, primaryRgb, accentRgb);
      drawPdfSakura(doc, pw / 2, cy, 3.8, 0, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'sulur-mawar') {
    setPrimary();
    doc.setLineWidth(1.15);
    doc.rect(7.5, 7.5, pw - 15, ph - 15);
    setAccent();
    doc.setLineWidth(0.45);
    doc.rect(11, 11, pw - 22, ph - 22);

    [7.5, pw - 7.5].forEach((xPos) => {
      drawPdfRoseBloom(doc, xPos, ph / 2, 3.8, primaryRgb, accentRgb);
    });

    corners.forEach(({ x, y, sx, sy }) => {
      setPrimary();
      doc.setLineWidth(0.55);
      doc.moveTo(x + sx * 9, y + sy * 9);
      doc.curveTo(x + sx * 18, y + sy * 6.5, x + sx * 27, y + sy * 14, x + sx * 37, y + sy * 8.5);
      doc.stroke();
      doc.moveTo(x + sx * 9, y + sy * 9);
      doc.curveTo(x + sx * 6.5, y + sy * 18, x + sx * 14, y + sy * 27, x + sx * 8.5, y + sy * 37);
      doc.stroke();

      drawPdfLeaf(doc, x + sx * 19, y + sy * 9, 5.8, 1.7, cornerAngle(sx, sy, -0.35), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 28, y + sy * 10, 5.2, 1.5, cornerAngle(sx, sy, 0.25), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 9, y + sy * 19, 5.8, 1.7, cornerAngle(sx, sy, 1.92), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 10, y + sy * 28, 5.2, 1.5, cornerAngle(sx, sy, 1.32), primaryRgb, accentRgb);

      drawPdfRoseBloom(doc, x + sx * 11, y + sy * 11, 5.5, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 25, y + sy * 9.5, 2.7, 0.4, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 9.5, y + sy * 25, 2.7, 0.9, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'bunga-sakura') {
    setPrimary();
    doc.setLineWidth(0.85);
    doc.roundedRect(8, 8, pw - 16, ph - 16, 5, 5);
    setAccent();
    doc.setLineWidth(0.4);
    doc.setLineDashPattern([2, 1.4], 0);
    doc.roundedRect(11.5, 11.5, pw - 23, ph - 23, 3.5, 3.5);
    doc.setLineDashPattern([], 0);

    corners.forEach(({ x, y, sx, sy }) => {
      setPrimary();
      doc.setLineWidth(0.55);
      doc.moveTo(x + sx * 8.5, y + sy * 8.5);
      doc.curveTo(x + sx * 20, y + sy * 8, x + sx * 29, y + sy * 9, x + sx * 36, y + sy * 10);
      doc.stroke();
      doc.moveTo(x + sx * 8.5, y + sy * 8.5);
      doc.curveTo(x + sx * 8, y + sy * 20, x + sx * 9, y + sy * 29, x + sx * 10, y + sy * 36);
      doc.stroke();

      drawPdfLeaf(doc, x + sx * 18, y + sy * 9, 5.2, 1.5, cornerAngle(sx, sy, -0.25), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 9, y + sy * 18, 5.2, 1.5, cornerAngle(sx, sy, 1.82), primaryRgb, accentRgb);

      drawPdfSakura(doc, x + sx * 11, y + sy * 11, 5.4, 0.2, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 22, y + sy * 9.5, 3.5, 0.6, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 9.5, y + sy * 22, 3.5, 0.9, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 32, y + sy * 10, 2.5, 0.3, primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 10, y + sy * 32, 2.5, 1.1, primaryRgb, accentRgb);
    });

    [8.5, ph - 8.5].forEach((cy) => {
      drawPdfSakura(doc, pw / 2 - 9.5, cy, 2.7, 0.3, primaryRgb, accentRgb);
      drawPdfSakura(doc, pw / 2, cy, 4, 0, primaryRgb, accentRgb);
      drawPdfSakura(doc, pw / 2 + 9.5, cy, 2.7, 0.7, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'ukir-teratai') {
    setPrimary();
    doc.setLineWidth(1.25);
    doc.rect(7.5, 7.5, pw - 15, ph - 15);
    setAccent();
    doc.setLineWidth(0.45);
    doc.rect(11, 11, pw - 22, ph - 22);
    setPrimary();
    doc.setLineWidth(0.3);
    doc.rect(13.5, 13.5, pw - 27, ph - 27);

    [
      { cx: 15.5, cy: 15.5, ang: Math.PI / 4 },
      { cx: pw - 15.5, cy: 15.5, ang: (3 * Math.PI) / 4 },
      { cx: 15.5, cy: ph - 15.5, ang: -Math.PI / 4 },
      { cx: pw - 15.5, cy: ph - 15.5, ang: (-3 * Math.PI) / 4 },
    ].forEach(({ cx, cy, ang }) => {
      drawPdfLotus(doc, cx, cy, 12.5, ang, primaryRgb, accentRgb);
    });

    drawPdfLotus(doc, pw / 2, 13.5, 10, Math.PI / 2, primaryRgb, accentRgb);
    drawPdfLotus(doc, pw / 2, ph - 13.5, 10, -Math.PI / 2, primaryRgb, accentRgb);
    drawPdfLotus(doc, 12, ph / 2, 8.2, 0, primaryRgb, accentRgb);
    drawPdfLotus(doc, pw - 12, ph / 2, 8.2, Math.PI, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'karangan-daun') {
    setPrimary();
    doc.setLineWidth(1.1);
    doc.roundedRect(8, 8, pw - 16, ph - 16, 4, 4);
    setAccent();
    doc.setLineWidth(0.45);
    doc.roundedRect(11.5, 11.5, pw - 23, ph - 23, 2.5, 2.5);

    corners.forEach(({ x, y, sx, sy }) => {
      setPrimary();
      doc.setLineWidth(0.45);
      doc.line(x + sx * 10, y + sy * 9.5, x + sx * 38, y + sy * 9);
      doc.line(x + sx * 9.5, y + sy * 10, x + sx * 9, y + sy * 38);
      [16, 22.5, 29, 35].forEach((d) => {
        drawPdfLeaf(doc, x + sx * d, y + sy * 9, 5, 1.4, cornerAngle(sx, sy, -0.52), primaryRgb, accentRgb);
        drawPdfLeaf(doc, x + sx * d, y + sy * 9.5, 4.8, 1.3, cornerAngle(sx, sy, 0.48), primaryRgb, accentRgb);
        drawPdfLeaf(doc, x + sx * 9, y + sy * d, 5, 1.4, cornerAngle(sx, sy, 2.09), primaryRgb, accentRgb);
        drawPdfLeaf(doc, x + sx * 9.5, y + sy * d, 4.8, 1.3, cornerAngle(sx, sy, 1.09), primaryRgb, accentRgb);
      });
      drawPdfRoseBloom(doc, x + sx * 10.5, y + sy * 10.5, 5.2, primaryRgb, accentRgb);
    });

    [-1, 1].forEach((dir) => {
      [8, 14, 20].forEach((dx) => {
        drawPdfLeaf(
          doc,
          pw / 2 + dir * dx,
          ph - 11.5 - dx * 0.14,
          5.5,
          1.5,
          dir > 0 ? -0.65 : Math.PI + 0.65,
          primaryRgb,
          accentRgb
        );
      });
    });
    drawPdfSakura(doc, pw / 2, ph - 11.5, 3.6, 0, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'mahkota-flora') {
    setPrimary();
    doc.setLineWidth(1.3);
    doc.roundedRect(6.5, 6.5, pw - 13, ph - 13, 4.5, 4.5);
    setAccent();
    doc.setLineWidth(0.65);
    doc.setLineDashPattern([0.8, 2.4], 0);
    doc.roundedRect(10, 10, pw - 20, ph - 20, 3, 3);
    doc.setLineDashPattern([], 0);
    setPrimary();
    doc.setLineWidth(0.35);
    doc.roundedRect(13, 13, pw - 26, ph - 26, 2, 2);

    corners.forEach(({ x, y, sx, sy }) => {
      drawPdfLeaf(doc, x + sx * 18, y + sy * 11, 7.5, 2.1, cornerAngle(sx, sy, -0.22), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 11, y + sy * 18, 7.5, 2.1, cornerAngle(sx, sy, 1.79), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 15, y + sy * 15, 7, 2.1, cornerAngle(sx, sy, 0.78), primaryRgb, accentRgb);
      drawPdfRoseBloom(doc, x + sx * 12, y + sy * 12, 6.8, primaryRgb, accentRgb);
    });

    drawPdfLeaf(doc, pw / 2 - 10, 10, 7.5, 1.9, Math.PI - 0.15, primaryRgb, accentRgb);
    drawPdfLeaf(doc, pw / 2 + 10, 10, 7.5, 1.9, 0.15, primaryRgb, accentRgb);
    drawPdfSakura(doc, pw / 2 - 15, 10.5, 3, -0.2, primaryRgb, accentRgb);
    drawPdfSakura(doc, pw / 2 + 15, 10.5, 3, 0.2, primaryRgb, accentRgb);
    drawPdfRoseBloom(doc, pw / 2, 9.5, 4.8, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'klasik-ganda') {
    setPrimary();
    doc.setLineWidth(1.3);
    doc.rect(8, 8, pw - 16, ph - 16);
    setAccent();
    doc.setLineWidth(0.45);
    doc.rect(11.5, 11.5, pw - 23, ph - 23);
    corners.forEach(({ x, y, sx, sy }) => {
      setPrimary();
      doc.setLineWidth(0.6);
      doc.moveTo(x + sx * 14, y + sy * 28);
      doc.curveTo(x + sx * 14, y + sy * 15, x + sx * 15, y + sy * 14, x + sx * 28, y + sy * 14);
      doc.stroke();
      drawPdfSakura(doc, x + sx * 12, y + sy * 12, 4.4, 0.78, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'ukir-batik') {
    setPrimary();
    doc.setLineWidth(1.25);
    doc.rect(8, 8, pw - 16, ph - 16);
    setAccent();
    doc.setLineWidth(0.5);
    doc.setLineDashPattern([3, 1.4], 0);
    doc.rect(11.5, 11.5, pw - 23, ph - 23);
    doc.setLineDashPattern([], 0);
    setPrimary();
    doc.setLineWidth(0.35);
    doc.rect(14, 14, pw - 28, ph - 28);

    const kawungFill = tintWithWhite(accentRgb, 0.25);
    [
      [11.5, 11.5],
      [pw - 11.5, 11.5],
      [11.5, ph - 11.5],
      [pw - 11.5, ph - 11.5],
    ].forEach(([cx, cy]) => {
      for (let i = 0; i < 4; i++) {
        drawPdfPetal(doc, cx, cy, 6.2, 2.3, (i * Math.PI) / 2, kawungFill, primaryRgb, 0.28);
      }
      fillAccent();
      setPrimary();
      doc.circle(cx, cy, 1.4, 'FD');
    });
    drawPdfLotus(doc, pw / 2, 11, 7.5, Math.PI / 2, primaryRgb, accentRgb);
    drawPdfLotus(doc, pw / 2, ph - 11, 7.5, -Math.PI / 2, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'bingkai-medali') {
    setPrimary();
    doc.setLineWidth(1.3);
    doc.rect(8.5, 8.5, pw - 17, ph - 17);
    setAccent();
    doc.setLineWidth(0.5);
    doc.rect(12, 12, pw - 24, ph - 24);
    corners.forEach(({ x, y, sx, sy }) => {
      drawPdfLeaf(doc, x + sx * 17, y + sy * 12, 7, 1.9, cornerAngle(sx, sy, -0.2), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 12, y + sy * 17, 7, 1.9, cornerAngle(sx, sy, 1.77), primaryRgb, accentRgb);
      doc.setFillColor(255, 255, 255);
      setPrimary();
      doc.setLineWidth(0.5);
      doc.circle(x + sx * 12, y + sy * 12, 5, 'FD');
      drawPdfSakura(doc, x + sx * 12, y + sy * 12, 3.8, 0, primaryRgb, accentRgb);
    });
    drawPdfRoseBloom(doc, pw / 2, 9.5, 4.3, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'sudut-lengkung') {
    setPrimary();
    doc.setLineWidth(1.25);
    doc.roundedRect(8, 8, pw - 16, ph - 16, 8, 8);
    setAccent();
    doc.setLineWidth(0.45);
    doc.roundedRect(11.5, 11.5, pw - 23, ph - 23, 5.5, 5.5);
    corners.forEach(({ x, y, sx, sy }) => {
      drawPdfLeaf(doc, x + sx * 20, y + sy * 13.5, 5.8, 1.7, cornerAngle(sx, sy, -0.25), primaryRgb, accentRgb);
      drawPdfLeaf(doc, x + sx * 13.5, y + sy * 20, 5.8, 1.7, cornerAngle(sx, sy, 1.82), primaryRgb, accentRgb);
      drawPdfSakura(doc, x + sx * 16.5, y + sy * 16.5, 3.6, 0.78, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'pita-sudut') {
    setPrimary();
    doc.setLineWidth(0.9);
    doc.rect(8, 8, pw - 16, ph - 16);
    setAccent();
    doc.setLineWidth(0.4);
    doc.rect(11.5, 11.5, pw - 23, ph - 23);
    fillPrimary();
    doc.triangle(8, 8, 27, 8, 8, 27, 'F');
    doc.triangle(pw - 8, ph - 8, pw - 27, ph - 8, pw - 8, ph - 27, 'F');
    fillAccent();
    doc.triangle(8, 8, 19, 8, 8, 19, 'F');
    doc.triangle(pw - 8, ph - 8, pw - 19, ph - 8, pw - 8, ph - 19, 'F');
    doc.triangle(pw - 8, 8, pw - 23, 8, pw - 8, 23, 'F');
    doc.triangle(8, ph - 8, 23, ph - 8, 8, ph - 23, 'F');
    drawPdfRoseBloom(doc, 13.5, 13.5, 3.6, primaryRgb, accentRgb);
    drawPdfRoseBloom(doc, pw - 13.5, ph - 13.5, 3.6, primaryRgb, accentRgb);
    drawPdfSakura(doc, pw - 13.5, 13.5, 3, 0.2, primaryRgb, accentRgb);
    drawPdfSakura(doc, 13.5, ph - 13.5, 3, 0.6, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'art-deco') {
    setPrimary();
    doc.setLineWidth(1.15);
    doc.rect(8, 8, pw - 16, ph - 16);
    setAccent();
    doc.setLineWidth(0.4);
    doc.rect(11.5, 11.5, pw - 23, ph - 23);
    setPrimary();
    doc.setLineWidth(0.35);
    doc.rect(14.5, 14.5, pw - 29, ph - 29);
    [
      { cx: 14, cy: 14, ang: Math.PI / 4 },
      { cx: pw - 14, cy: 14, ang: (3 * Math.PI) / 4 },
      { cx: 14, cy: ph - 14, ang: -Math.PI / 4 },
      { cx: pw - 14, cy: ph - 14, ang: (-3 * Math.PI) / 4 },
    ].forEach(({ cx, cy, ang }) => {
      drawPdfLotus(doc, cx, cy, 9.2, ang, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'garis-tri-lapis') {
    setPrimary();
    doc.setLineWidth(1.4);
    doc.rect(7.5, 7.5, pw - 15, ph - 15);
    setAccent();
    doc.setLineWidth(0.55);
    doc.rect(11, 11, pw - 22, ph - 22);
    setPrimary();
    doc.setLineWidth(0.32);
    doc.rect(14, 14, pw - 28, ph - 28);
    [
      [14, 14],
      [pw - 14, 14],
      [14, ph - 14],
      [pw - 14, ph - 14],
    ].forEach(([cx, cy], idx) => {
      drawPdfSakura(doc, cx, cy, 3.8, idx * 0.25, primaryRgb, accentRgb);
    });
    return;
  }

  if (frame === 'minimalis-eksekutif') {
    setAccent();
    doc.setLineWidth(0.4);
    doc.rect(9, 9, pw - 18, ph - 18);
    fillPrimary();
    doc.rect(9, 8.5, pw - 18, 3, 'F');
    doc.rect(9, ph - 11.5, pw - 18, 3, 'F');
    setAccent();
    doc.setLineWidth(0.45);
    doc.line(15, 14, pw - 15, 14);
    doc.line(15, ph - 14, pw - 15, ph - 14);
    drawPdfSakura(doc, pw / 2, 14, 3.1, 0, primaryRgb, accentRgb);
    drawPdfSakura(doc, pw / 2, ph - 14, 3.1, 0, primaryRgb, accentRgb);
    return;
  }

  if (frame === 'pilar-garuda') {
    setPrimary();
    doc.setLineWidth(0.75);
    doc.rect(9, 9, pw - 18, ph - 18);
    fillPrimary();
    doc.rect(9, 9, 4.8, ph - 18, 'F');
    doc.rect(pw - 13.8, 9, 4.8, ph - 18, 'F');
    setAccent();
    doc.setLineWidth(0.55);
    doc.line(15.6, 12, 15.6, ph - 12);
    doc.line(pw - 15.6, 12, pw - 15.6, ph - 12);
    doc.line(15.6, 12.5, pw - 15.6, 12.5);
    doc.line(15.6, ph - 12.5, pw - 15.6, ph - 12.5);
    drawPdfLotus(doc, pw / 2, 12.5, 7.6, Math.PI / 2, primaryRgb, accentRgb);
    drawPdfLotus(doc, pw / 2, ph - 12.5, 7.6, -Math.PI / 2, primaryRgb, accentRgb);
    return;
  }

  // mozaik-titik
  setPrimary();
  doc.setLineWidth(1.1);
  doc.rect(8, 8, pw - 16, ph - 16);
  setAccent();
  doc.setLineWidth(0.7);
  doc.setLineDashPattern([1, 2.2], 0);
  doc.rect(11.5, 11.5, pw - 23, ph - 23);
  doc.setLineDashPattern([], 0);
  setPrimary();
  doc.setLineWidth(0.35);
  doc.rect(14.5, 14.5, pw - 29, ph - 29);
  [
    [14.5, 14.5],
    [pw - 14.5, 14.5],
    [14.5, ph - 14.5],
    [pw - 14.5, ph - 14.5],
  ].forEach(([cx, cy]) => {
    drawPdfRoseBloom(doc, cx, cy, 4.4, primaryRgb, accentRgb);
  });
}

export async function exportSertifikatPeringkatPdf(params: {
  sekolah: SekolahProfile;
  siswaList: Siswa[];
  mapel: MataPelajaran[];
  nilai: NilaiRecord[];
  theme?: CertificateTheme;
  font?: CertificateFont;
  frame?: CertificateFrame;
  titleText?: CertificateTitleOption;
  onlyRank?: number;
}): Promise<void> {
  const {
    sekolah,
    siswaList,
    mapel,
    nilai,
    theme = 'gold',
    font = 'classic-serif',
    frame = 'taman-bunga',
    titleText = 'SERTIFIKAT PENGHARGAAN',
    onlyRank,
  } = params;
  const rankMap = computeRaportRankMap(siswaList, mapel, nilai);

  const rankedTop5 = siswaList
    .map((s) => ({ siswa: s, rankInfo: rankMap.get(s.id) }))
    .filter(
      (item): item is { siswa: Siswa; rankInfo: RaportRankInfo } =>
        Boolean(
          item.rankInfo &&
            item.rankInfo.mapelDinilai > 0 &&
            item.rankInfo.rank >= 1 &&
            item.rankInfo.rank <= 5
        )
    )
    .sort((a, b) => a.rankInfo.rank - b.rankInfo.rank)
    .filter((item) => (onlyRank !== undefined ? item.rankInfo.rank === onlyRank : true))
    .slice(0, 5);

  if (rankedTop5.length === 0) return;

  const spec = PAPER_SPECS[sekolah.ukuranKertas] ?? PAPER_SPECS.A4;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [spec.widthMm, spec.heightMm],
  });

  const [leftLogoDataUrl, rightLogoDataUrl] = await Promise.all([
    resolveImageDataUrl(sekolah.logoAplikasi),
    resolveImageDataUrl(sekolah.logoKopKanan),
  ]);

  const { primaryRgb, accentRgb, softRgb } = resolveCertificateThemeColors(
    theme,
    sekolah.warnaKolomRaport
  );
  const fontMeta = resolveCertificateFontMeta(font);

  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const cx = pw / 2;
  const semNum = sekolah.semesterAktif === 2 ? 2 : 1;
  const cleanYear = sekolah.tahunAjaran.replace(/\s+/g, '');

  rankedTop5.forEach((entry, idx) => {
    if (idx > 0) doc.addPage();
    const { siswa, rankInfo } = entry;

    // Subtle Logo Watermark in center if enabled
    if (sekolah.watermarkAktif !== false && leftLogoDataUrl) {
      try {
        doc.saveGraphicsState();
        doc.setGState(new GState({ opacity: 0.05 }));
        const format = leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
        doc.addImage(leftLogoDataUrl, format, cx - 34, ph / 2 - 38, 68, 80);
        doc.restoreGraphicsState();
        doc.setGState(new GState({ opacity: 1 }));
      } catch {
        // Abaikan
      }
    }

    // Selected Ornamental Frame
    drawPdfCertificateFrame(doc, frame, pw, ph, primaryRgb, accentRgb);

    // Header Logos & Institution
    if (leftLogoDataUrl) {
      try {
        const format = leftLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
        doc.addImage(leftLogoDataUrl, format, 25, 19, 17, 21.5);
      } catch {
        // Abaikan
      }
    }
    if (rightLogoDataUrl) {
      try {
        const format = rightLogoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
        doc.addImage(rightLogoDataUrl, format, pw - 43, 19.5, 19, 19.5);
      } catch {
        // Abaikan
      }
    }

    let hy = 24;
    doc.setTextColor(15, 23, 42);
    if (sekolah.kopInstansi?.trim()) {
      doc.setFont(fontMeta.pdfBodyFont, 'bold');
      doc.setFontSize(9.8);
      doc.text(sekolah.kopInstansi.trim().toUpperCase(), cx, hy, { align: 'center' });
      hy += 4.2;
    }
    if (sekolah.kopDinas?.trim()) {
      doc.setFont(fontMeta.pdfBodyFont, 'bold');
      doc.setFontSize(9.8);
      doc.text(sekolah.kopDinas.trim().toUpperCase(), cx, hy, { align: 'center' });
      hy += 4.8;
    }
    doc.setFont(fontMeta.pdfTitleFont, 'bold');
    doc.setFontSize(13.5);
    doc.text((sekolah.namaSekolah || '').toUpperCase(), cx, hy, { align: 'center' });
    hy += 4.2;

    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.5);
    doc.line(48, Math.max(hy + 2, 42), pw - 48, Math.max(hy + 2, 42));

    // Certificate Title
    const titleStartY = Math.max(hy + 12, 52);
    doc.setFont(fontMeta.pdfTitleFont, fontMeta.pdfTitleStyle);
    doc.setFontSize(titleText.length > 24 ? 22 : 25.5);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.text(titleText, cx, titleStartY, { align: 'center' });

    doc.setFont(fontMeta.pdfBodyFont, 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Nomor: 00${rankInfo.rank}/PRG/KLS-V/S${semNum}/${cleanYear}`,
      cx,
      titleStartY + 6.5,
      { align: 'center' }
    );

    // Recipient
    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Diberikan dengan bangga kepada:', cx, titleStartY + 17, { align: 'center' });

    doc.setFont(fontMeta.pdfNameFont, fontMeta.pdfNameStyle);
    doc.setFontSize(fontMeta.nameIsScript ? 26 : 22.5);
    doc.setTextColor(15, 23, 42);
    doc.text(siswa.namaLengkap, cx, titleStartY + 28, { align: 'center' });

    // Subtle underline under student name
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.45);
    doc.line(cx - 58, titleStartY + 30.8, cx + 58, titleStartY + 30.8);

    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `NIS / NISN: ${siswa.nis} / ${siswa.nisn}   ·   ${sekolah.kelas} (${sekolah.fase})`,
      cx,
      titleStartY + 36.8,
      { align: 'center' }
    );

    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Atas prestasi akademik gemilang yang diraih pada ${sekolah.semester} Tahun Ajaran ${sekolah.tahunAjaran} sebagai:`,
      cx,
      titleStartY + 45,
      { align: 'center' }
    );

    // Highlighted Rank Box
    const boxW = 138;
    const boxH = 18;
    const boxX = cx - boxW / 2;
    const boxY = titleStartY + 49;
    doc.setFillColor(softRgb[0], softRgb[1], softRgb[2]);
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.7);
    doc.roundedRect(boxX, boxY, boxW, boxH, 3, 3, 'FD');

    const romanBadge = PERINGKAT_ROMAN_LABEL[rankInfo.rank] || `PERINGKAT ${rankInfo.rank}`;
    doc.setFont(fontMeta.pdfTitleFont, 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.text(
      `PERINGKAT ${rankInfo.rank} (${romanBadge})`,
      cx,
      boxY + 8.5,
      { align: 'center' }
    );

    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Dari ${rankInfo.totalSiswa} Peserta Didik   ·   Jumlah Nilai: ${rankInfo.jumlahNilai}   ·   Rata-Rata: ${rankInfo.rataNilai.toFixed(2)}`,
      cx,
      boxY + 14.5,
      { align: 'center' }
    );

    doc.setFont('times', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Semoga prestasi ini menjadi motivasi untuk terus belajar, berkarakter mulia, dan menginspirasi sesama.',
      cx,
      boxY + 26,
      { align: 'center' }
    );

    // Signatures at bottom
    const sigY = ph - 47;
    const leftSigX = 50;
    const rightSigX = pw - 102;

    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);

    doc.text('Mengetahui,', leftSigX, sigY);
    doc.text('Wali Kelas V,', leftSigX, sigY + 4.8);
    doc.setFont(fontMeta.pdfBodyFont, 'bold');
    doc.text(sekolah.namaWaliKelas, leftSigX, sigY + 22);
    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(8.5);
    doc.text(`NIP. ${sekolah.nipWaliKelas}`, leftSigX, sigY + 26.5);

    doc.setFontSize(9.5);
    doc.text(sekolah.tempatTanggalRaport, rightSigX, sigY);
    doc.text('Kepala Sekolah,', rightSigX, sigY + 4.8);
    doc.setFont(fontMeta.pdfBodyFont, 'bold');
    doc.text(sekolah.namaKepalaSekolah, rightSigX, sigY + 22);
    doc.setFont(fontMeta.pdfBodyFont, 'normal');
    doc.setFontSize(8.5);
    doc.text(`NIP. ${sekolah.nipKepalaSekolah}`, rightSigX, sigY + 26.5);
  });

  const fileSuffix = onlyRank !== undefined ? `Peringkat_${onlyRank}` : 'Peringkat_1-5';
  doc.save(
    `Sertifikat_${fileSuffix}_Kelas5_Sem${semNum}_${sekolah.tahunAjaran.replace('/', '-')}.pdf`
  );
}


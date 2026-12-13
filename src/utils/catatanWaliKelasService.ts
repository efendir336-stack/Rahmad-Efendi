import {
  DeepLearningObservasi,
  EkstrakurikulerSiswaRecord,
  MataPelajaran,
  NilaiRecord,
  SemesterNumber,
  Siswa,
} from '../types/raport';
import { computeRaportRankMap, RaportRankInfo } from './rankUtils';

export type CatatanToneStyle = 'hangat_lengkap' | 'ringkas_padat' | 'motivasi_mendalam';
export type CatatanNameMode = 'panggilan' | 'lengkap';

export interface CatatanGeneratorOptions {
  tone?: CatatanToneStyle;
  nameMode?: CatatanNameMode;
  variationSeed?: number;
}

export interface StudentCatatanContext {
  siswa: Siswa;
  activeSemester: SemesterNumber;
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearning?: DeepLearningObservasi;
  ekskulSiswa?: EkstrakurikulerSiswaRecord[];
  rankInfo?: RaportRankInfo;
  studentIndex?: number;
}

export function extractStudentDisplayName(fullName: string, mode: CatatanNameMode = 'panggilan'): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Ananda';
  if (mode === 'lengkap') return cleaned;

  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0];

  const firstLower = parts[0].toLowerCase().replace(/\./g, '');
  const commonPrefixes = new Set(['m', 'muh', 'moh', 'muhammad', 'mohamad', 'ahmad', 'siti', 'nur', 'noor', 'la', 'wa', 'i', 'ni']);
  if (commonPrefixes.has(firstLower) && parts[1] && parts[1].length > 2) {
    return parts[1];
  }
  return parts[0];
}

const DIMENSI_LABELS: {
  key: keyof Pick<
    DeepLearningObservasi,
    | 'keimanan'
    | 'kewargaan'
    | 'penalaranKritis'
    | 'kreativitas'
    | 'kolaborasi'
    | 'kemandirian'
    | 'kesehatan'
    | 'komunikasi'
  >;
  phrase: string;
}[] = [
  { key: 'keimanan', phrase: 'keimanan, akhlak mulia, dan ketakwaan' },
  { key: 'kewargaan', phrase: 'sikap kewargaan dan kepedulian sosial' },
  { key: 'penalaranKritis', phrase: 'kemampuan bernalar kritis dalam pemecahan masalah' },
  { key: 'kreativitas', phrase: 'kreativitas dalam menghasilkan gagasan dan karya' },
  { key: 'kolaborasi', phrase: 'kemampuan bekerja sama dalam tim' },
  { key: 'kemandirian', phrase: 'kemandirian dan tanggung jawab belajar' },
  { key: 'kesehatan', phrase: 'kesadaran hidup sehat dan kebugaran diri' },
  { key: 'komunikasi', phrase: 'keterampilan berkomunikasi secara santun dan jelas' },
];

function shortMapelName(nama: string): string {
  const n = nama.trim();
  if (/pendidikan agama/i.test(n)) return 'Pendidikan Agama & Budi Pekerti';
  if (/pendidikan pancasila/i.test(n)) return 'Pendidikan Pancasila';
  if (/ilmu pengetahuan alam/i.test(n) || /ipas/i.test(n)) return 'IPAS';
  if (/pendidikan jasmani/i.test(n) || /pjok/i.test(n)) return 'PJOK';
  if (/seni budaya/i.test(n)) return 'Seni & Budaya';
  return n;
}

export function generateSmartCatatanWaliKelas(
  ctx: StudentCatatanContext,
  options: CatatanGeneratorOptions = {}
): string {
  const tone: CatatanToneStyle = options.tone ?? 'hangat_lengkap';
  const nameMode: CatatanNameMode = options.nameMode ?? 'panggilan';
  const seed = Math.abs((options.variationSeed ?? 0) + (ctx.studentIndex ?? ctx.siswa.id));

  const namaSiswa = extractStudentDisplayName(ctx.siswa.namaLengkap, nameMode);

  // 1. Evaluasi Nilai Intrakurikuler
  const scoreMap = new Map<number, NilaiRecord>();
  ctx.nilaiList
    .filter((n) => n.siswaId === ctx.siswa.id)
    .forEach((n) => scoreMap.set(n.mapelId, n));

  const scoredMapels = ctx.mapelList
    .map((m) => {
      const rec = scoreMap.get(m.id);
      if (!rec) return null;
      return {
        mapel: m,
        nilai: rec.nilaiAkhir,
        kktp: m.kktp,
        selisihKktp: rec.nilaiAkhir - m.kktp,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const avgScore =
    scoredMapels.length > 0
      ? scoredMapels.reduce((acc, item) => acc + item.nilai, 0) / scoredMapels.length
      : 0;

  const sortedDesc = [...scoredMapels].sort((a, b) => b.nilai - a.nilai);
  const topSubjects = sortedDesc.slice(0, 2).map((x) => shortMapelName(x.mapel.nama));
  const belowKktp = [...scoredMapels]
    .filter((x) => x.nilai < x.kktp)
    .sort((a, b) => a.selisihKktp - b.selisihKktp);
  const lowestTuntas = sortedDesc.length > 2 ? sortedDesc[sortedDesc.length - 1] : undefined;

  // 2. Progres Semester 1 -> Semester 2 (bila Semester 2)
  let deltaSem: number | null = null;
  if (ctx.activeSemester === 2 && ctx.allNilaiList) {
    const sem1Scores = ctx.allNilaiList.filter(
      (n) => n.siswaId === ctx.siswa.id && n.semester === 1
    );
    if (sem1Scores.length > 0 && scoredMapels.length > 0) {
      const avgSem1 = sem1Scores.reduce((acc, r) => acc + r.nilaiAkhir, 0) / sem1Scores.length;
      deltaSem = Number((avgScore - avgSem1).toFixed(1));
    }
  }

  // 3. Evaluasi Deep Learning & 8 Dimensi Profil Lulusan
  const dl = ctx.deepLearning;
  const dimScores = dl
    ? DIMENSI_LABELS.map((d) => ({ phrase: d.phrase, val: Number(dl[d.key] ?? 3) })).sort(
        (a, b) => b.val - a.val
      )
    : [];
  const topDimPhrase =
    dimScores[0]?.phrase ?? 'kemandirian serta rasa ingin tahu dalam kegiatan belajar';
  const secondDimPhrase =
    dimScores[1] && dimScores[1].val >= 3 ? dimScores[1].phrase : undefined;

  // 4. Evaluasi Ekstrakurikuler
  const ekskulNames =
    ctx.ekskulSiswa && ctx.ekskulSiswa.length > 0
      ? ctx.ekskulSiswa.map((e) => e.namaKegiatan)
      : ctx.siswa.ekstrakurikuler
      ? ctx.siswa.ekstrakurikuler
          .split(',')
          .map((item) => item.replace(/\([^)]*\)/g, '').trim())
          .filter(Boolean)
      : [];
  const mainEkskul = ekskulNames[0];

  // 5. Evaluasi Kehadiran (S/I/A)
  const { sakit, izin, alpha } = ctx.siswa;
  const totalAbsen = sakit + izin + alpha;

  // Susun Kalimat 1: Apresiasi Personal dengan Menyebut Nama Siswa + Capaian Akademik/Karakter
  let sentence1 = '';
  if (scoredMapels.length === 0) {
    const openings = [
      `Selama ${ctx.activeSemester === 2 ? 'Semester 2' : 'Semester 1'}, ${namaSiswa} mengikuti pembelajaran di kelas dengan sikap yang sopan dan kooperatif.`,
      `${namaSiswa} menunjukkan antusiasme yang baik serta mampu beradaptasi dengan teman sebaya selama kegiatan belajar di Kelas V.`,
    ];
    sentence1 = openings[seed % openings.length];
  } else if (avgScore >= 88) {
    const mapelText =
      topSubjects.length === 2 ? `${topSubjects[0]} dan ${topSubjects[1]}` : topSubjects[0];
    const rankPraise =
      ctx.rankInfo && ctx.rankInfo.rank <= 3
        ? ` (meraih peringkat #${ctx.rankInfo.rank} kelas)`
        : '';
    const templates = [
      `Sepanjang semester ini, ${namaSiswa} menunjukkan prestasi akademik yang sangat membanggakan${rankPraise}, terutama pada mata pelajaran ${mapelText}.`,
      `${namaSiswa} belajar dengan sangat tekun dan konsisten sehingga berhasil menonjol pada mata pelajaran ${mapelText}${rankPraise}.`,
      `Capaian belajar ${namaSiswa} patut diapresiasi karena mampu menguasai materi ${mapelText} dengan pemahaman yang mendalam${rankPraise}.`,
    ];
    sentence1 = templates[seed % templates.length];
  } else if (avgScore >= 78) {
    const mapelText = topSubjects[0] || 'berbagai mata pelajaran';
    const templates = [
      `Selama mengikuti pembelajaran, ${namaSiswa} menunjukkan perkembangan yang baik dengan capaian menonjol pada mata pelajaran ${mapelText}.`,
      `${namaSiswa} memiliki semangat belajar yang positif dan mampu memahami materi ${mapelText} secara bermakna.`,
      `Perkembangan akademik ${namaSiswa} berjalan stabil dan tuntas, terutama terlihat menonjol pada mata pelajaran ${mapelText}.`,
    ];
    sentence1 = templates[seed % templates.length];
  } else {
    const mapelText = topSubjects[0] || 'kegiatan praktik kelas';
    const templates = [
      `${namaSiswa} menunjukkan usaha belajar yang patut dihargai dan memiliki potensi baik pada mata pelajaran ${mapelText}.`,
      `Selama semester ini, ${namaSiswa} terus berproses aktif di kelas dan menunjukkan ketertarikan yang baik dalam pembelajaran ${mapelText}.`,
    ];
    sentence1 = templates[seed % templates.length];
  }

  // Susun Kalimat 2: Karakter Profil Lulusan / Ekstrakurikuler / Progres Semester
  let sentence2 = '';
  if (deltaSem !== null && deltaSem >= 1.5 && tone !== 'ringkas_padat') {
    sentence2 = `${namaSiswa} juga mencatat peningkatan rata-rata nilai sebesar +${deltaSem.toFixed(
      1
    )} poin dibanding Semester 1 serta menunjukkan ${topDimPhrase}.`;
  } else if (mainEkskul && tone !== 'ringkas_padat') {
    const ekskulTemplates = [
      `Di luar kelas, ${namaSiswa} aktif mengikuti ekstrakurikuler ${mainEkskul} serta menampilkan ${topDimPhrase}.`,
      `Selain itu, ${namaSiswa} memperlihatkan ${topDimPhrase}${
        secondDimPhrase ? ` sekaligus aktif pada kegiatan ${mainEkskul}` : ''
      }.`,
    ];
    sentence2 = ekskulTemplates[(seed + 1) % ekskulTemplates.length];
  } else {
    sentence2 = `Dari sisi sikap belajar, ${namaSiswa} menonjol dalam ${topDimPhrase}${
      secondDimPhrase && tone === 'motivasi_mendalam' ? ` dan ${secondDimPhrase}` : ''
    }.`;
  }

  // Susun Kalimat 3: Area Penguatan / Kehadiran & Motivasi Penutup (Menyebut Nama atau Sapaan Hangat)
  let sentence3 = '';
  if (belowKktp.length > 0) {
    const needHelpNames = belowKktp
      .slice(0, 2)
      .map((x) => shortMapelName(x.mapel.nama))
      .join(' dan ');
    const absenHint =
      alpha >= 2
        ? ' serta menjaga konsistensi kehadiran di sekolah'
        : '';
    sentence3 = `Ke depannya, ${namaSiswa} perlu pendampingan latihan bertahap pada mata pelajaran ${needHelpNames}${absenHint} agar potensinya berkembang semakin optimal.`;
  } else if (alpha >= 2) {
    sentence3 = `Dengan menjaga kehadiran yang lebih tertib tanpa keterangan alpa, ${namaSiswa} akan mampu meraih hasil belajar yang jauh lebih maksimal.`;
  } else if (sakit >= 3 && totalAbsen === sakit) {
    sentence3 = `Semoga ${namaSiswa} senantiasa diberikan kesehatan yang prima agar dapat mengikuti setiap aktivitas pembelajaran dengan penuh keceriaan.`;
  } else if (totalAbsen === 0 && tone !== 'ringkas_padat') {
    if (ctx.activeSemester === 2) {
      const naik =
        ctx.siswa.statusKenaikan && /tinggal/i.test(ctx.siswa.statusKenaikan)
          ? `Mari terus mendampingi ${namaSiswa} agar semakin siap dan percaya diri pada jenjang belajar berikutnya.`
          : `Pertahankan kedisiplinan kehadiran 100% ini sebagai bekal prestasi ${namaSiswa} menuju Kelas VI.`;
      sentence3 = naik;
    } else {
      sentence3 = `Kedisiplinan ${namaSiswa} dengan kehadiran penuh tanpa absen menjadi teladan baik yang perlu terus dipertahankan di Semester 2.`;
    }
  } else if (ctx.activeSemester === 2) {
    const sem2Notes = [
      `Terus pertahankan semangat belajar dan rasa ingin tahu ${namaSiswa} sebagai bekal mantap melangkah ke Kelas VI.`,
      `Semoga ${namaSiswa} semakin percaya diri, mandiri, dan berprestasi di jenjang Kelas VI mendatang.`,
    ];
    sentence3 = sem2Notes[seed % sem2Notes.length];
  } else if (lowestTuntas && lowestTuntas.nilai < 82) {
    sentence3 = `Latihan rutin bersama guru dan orang tua pada materi ${shortMapelName(
      lowestTuntas.mapel.nama
    )} akan membuat capaian ${namaSiswa} semakin merata di Semester 2.`;
  } else {
    const closingNotes = [
      `Terus pertahankan motivasi belajar dan sikap positif ${namaSiswa} agar semakin gemilang pada semester berikutnya.`,
      `Dukungan hangat keluarga di rumah akan membantu ${namaSiswa} terus tumbuh menjadi pembelajar yang percaya diri dan berkarakter.`,
    ];
    sentence3 = closingNotes[seed % closingNotes.length];
  }

  if (tone === 'ringkas_padat') {
    return `${sentence1} ${sentence3}`.replace(/\s+/g, ' ').trim();
  }

  return `${sentence1} ${sentence2} ${sentence3}`.replace(/\s+/g, ' ').trim();
}

export function generateBulkCatatanWaliKelas(params: {
  siswaList: Siswa[];
  activeSemester: SemesterNumber;
  mapelList: MataPelajaran[];
  nilaiList: NilaiRecord[];
  allNilaiList?: NilaiRecord[];
  deepLearningList: DeepLearningObservasi[];
  ekskulSiswaList: EkstrakurikulerSiswaRecord[];
  options?: CatatanGeneratorOptions;
}): { siswaId: number; catatanWaliKelas: string }[] {
  const rankMap = computeRaportRankMap(params.siswaList, params.mapelList, params.nilaiList);

  return params.siswaList.map((siswa, idx) => {
    const dl = params.deepLearningList.find((d) => d.siswaId === siswa.id);
    const ekskul = params.ekskulSiswaList.filter((e) => e.siswaId === siswa.id);
    const catatanWaliKelas = generateSmartCatatanWaliKelas(
      {
        siswa,
        activeSemester: params.activeSemester,
        mapelList: params.mapelList,
        nilaiList: params.nilaiList,
        allNilaiList: params.allNilaiList,
        deepLearning: dl,
        ekskulSiswa: ekskul,
        rankInfo: rankMap.get(siswa.id),
        studentIndex: idx,
      },
      params.options
    );
    return {
      siswaId: siswa.id,
      catatanWaliKelas,
    };
  });
}

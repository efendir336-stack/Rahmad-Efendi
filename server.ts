import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseAiJson<T extends Record<string, unknown>>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('AI tidak mengembalikan respons JSON.');
  }
  const parsed: unknown = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Format respons AI tidak valid.');
  }
  return parsed as T;
}

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';


function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum tersedia di lingkungan server. Pastikan kunci API dikonfigurasi di Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Kunci API Gemini belum aktif atau tidak valid. Silakan periksa kunci API Anda di menu Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Kuota permintaan Gemini AI sedang penuh sementara. Silakan tunggu beberapa detik lalu coba lagi.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'Model Gemini AI tidak tersedia sementara. Silakan coba kembali.',
    };
  }
  return {
    status: 500,
    message: raw || 'Gagal memproses permintaan Gemini AI.',
  };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxRetries = 2
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const isTransient =
        msg.includes('429') ||
        msg.includes('500') ||
        msg.includes('502') ||
        msg.includes('503') ||
        msg.includes('unavailable') ||
        msg.includes('timeout') ||
        msg.includes('econnreset') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 650 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Format data JSON tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'raportku-5-api' });
  });


  app.get('/api/ai/status', (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/analyze-student', async (req, res) => {
    try {
      const { siswa, nilaiList, nilaiSemester1, activeSemester, deepLearning, sekolah } = req.body ?? {};
      if (!siswa || !Array.isArray(nilaiList)) {
        res.status(400).json({ error: 'Data siswa dan daftar nilai diperlukan untuk analisis.' });
        return;
      }

      const ai = getAiClient();

      const nilaiSummary = nilaiList
        .map(
          (item: {
            mapelNama: string;
            kktp: number;
            nilaiAkhir: number;
            sumatifAkhir?: number;
            deskripsiCapaian: string;
          }) =>
            `- ${item.mapelNama}: Nilai Akhir (Sumatif Akhir) ${item.nilaiAkhir} (KKTP ${item.kktp}). Catatan: ${item.deskripsiCapaian || 'Belum ada'}`
        )
        .join('\n');

      const sem1Comparison =
        activeSemester === 2 && Array.isArray(nilaiSemester1) && nilaiSemester1.length > 0
          ? `\nPerbandingan Capaian Semester 1 (sebagai acuan progres menuju Semester 2 & kesiapan Kelas 6):\n${nilaiSemester1
              .map(
                (item: { mapelNama: string; nilaiAkhir: number }) =>
                  `- ${item.mapelNama}: Nilai Sem 1 = ${item.nilaiAkhir}`
              )
              .join('\n')}\nKeputusan Kenaikan Kelas: ${siswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}\n`
          : '';

      const dlSummary = deepLearning
        ? `Prinsip Pembelajaran Mendalam (skala 1-4):
- Berkesadaran (Mindful): ${deepLearning.berkesadaran}/4
- Bermakna (Meaningful): ${deepLearning.bermakna}/4
- Menggembirakan (Joyful): ${deepLearning.menggembirakan}/4
8 Dimensi Profil Lulusan (skala 1-4):
- Keimanan & Ketakwaan: ${deepLearning.keimanan}/4
- Kewargaan: ${deepLearning.kewargaan}/4
- Penalaran Kritis: ${deepLearning.penalaranKritis}/4
- Kreativitas: ${deepLearning.kreativitas}/4
- Kolaborasi: ${deepLearning.kolaborasi}/4
- Kemandirian: ${deepLearning.kemandirian}/4
- Kesehatan: ${deepLearning.kesehatan}/4
- Komunikasi: ${deepLearning.komunikasi}/4
Catatan Observasi Guru: ${deepLearning.catatanObservasi || '-'}`
        : 'Belum ada data observasi Deep Learning.';

      const prompt = `Analisis perkembangan belajar siswa SD Kelas 5 Kurikulum Merdeka dengan pendekatan Pembelajaran Mendalam (Deep Learning).

Identitas:
- Nama Siswa: ${siswa.namaLengkap}
- NIS/NISN: ${siswa.nis} / ${siswa.nisn}
- Sekolah: ${sekolah?.namaSekolah || 'SD Negeri'} (${sekolah?.semester || 'Semester 1'}, ${sekolah?.tahunAjaran || '2025/2026'})
- Ketidakhadiran: Sakit ${siswa.sakit ?? 0} hari, Izin ${siswa.izin ?? 0} hari, Tanpa Keterangan ${siswa.alpha ?? 0} hari
- Ekstrakurikuler: ${siswa.ekstrakurikuler || '-'}

Capaian Nilai Mata Pelajaran (${sekolah?.semester || 'Semester Aktif'}):
${nilaiSummary}
${sem1Comparison}
Data Observasi Pembelajaran Mendalam (Deep Learning):
${dlSummary}

Buat analisis pedagogis berbahasa Indonesia baku yang hangat, konstruktif, spesifik berdasarkan angka dan dimensi siswa${activeSemester === 2 ? ' (sertakan apresiasi progres dari Semester 1 ke Semester 2 serta kesiapan menuju Kelas 6)' : ''}, serta siap digunakan oleh wali kelas SD Kelas 5 dan orang tua.`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Anda adalah konsultan pedagogi Sekolah Dasar Indonesia yang ahli dalam Kurikulum Merdeka Fase C (Kelas 5) dan kerangka Pembelajaran Mendalam (Deep Learning: Berkesadaran, Bermakna, Menggembirakan serta 8 Dimensi Profil Lulusan). Gunakan bahasa Indonesia yang santun, empatik, konkret, dan menghindari klise umum.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ringkasan: {
                type: Type.STRING,
                description: 'Ringkasan komprehensif perkembangan akademik dan karakter siswa dalam 2-3 kalimat.',
              },
              kekuatanUtama: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 poin kekuatan akademik atau dimensi profil lulusan yang paling menonjol.',
              },
              areaPenguatan: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 poin area kompetensi atau kebiasaan belajar yang perlu pendampingan.',
              },
              strategiMindful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Berkesadaran (Mindful) konkret untuk guru di kelas.',
              },
              strategiMeaningful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Bermakna (Meaningful) kontekstual untuk siswa ini.',
              },
              strategiJoyful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Menggembirakan (Joyful) untuk menjaga motivasi siswa.',
              },
              catatanWaliKelas: {
                type: Type.STRING,
                description:
                  'Paragraf catatan wali kelas siap cetak di raport (2-3 kalimat, wajib menyebut nama panggilan siswa secara natural, personal, dan memotivasi).',
              },
              rekomendasiOrangTua: {
                type: Type.STRING,
                description: 'Saran konkret pendampingan belajar di rumah untuk orang tua/wali dalam 2-3 kalimat.',
              },
            },
            required: [
              'ringkasan',
              'kekuatanUtama',
              'areaPenguatan',
              'strategiMindful',
              'strategiMeaningful',
              'strategiJoyful',
              'catatanWaliKelas',
              'rekomendasiOrangTua',
            ],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Analyze JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Analyze Student Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-deskripsi', async (req, res) => {
    try {
      const { namaSiswa, namaMapel, nilaiAkhir, kktp, fase, cpFase, semester, tujuanPembelajaran } =
        req.body ?? {};
      if (!namaSiswa || !namaMapel || typeof nilaiAkhir !== 'number') {
        res.status(400).json({ error: 'Parameter namaSiswa, namaMapel, dan nilaiAkhir diperlukan.' });
        return;
      }

      const ai = getAiClient();
      const tpText = Array.isArray(tujuanPembelajaran) && tujuanPembelajaran.length > 0
        ? tujuanPembelajaran.map((tp: string, idx: number) => `${idx + 1}. ${tp}`).join('\n')
        : 'Capaian pembelajaran Kurikulum Merdeka SD.';

      const prompt = `Buatkan deskripsi capaian kompetensi raport Kurikulum Merdeka SD (${fase || 'Fase C (Kelas V–VI)'}) pendekatan Pembelajaran Mendalam.
- Nama Siswa: ${namaSiswa}
- Semester: ${semester || 'Semester 1 (Ganjil)'}
- Mata Pelajaran (Intrakurikuler): ${namaMapel}
- Nilai Akhir: ${nilaiAkhir} (KKTP: ${kktp ?? 75})${cpFase ? `\n- Capaian Pembelajaran (CP ${fase || 'Fase C'}): ${cpFase}` : ''}
- Tujuan Pembelajaran:
${tpText}

Tulis 1 paragraf deskripsi singkat (2 kalimat): kalimat pertama mengapresiasi kompetensi tertinggi yang sudah dikuasai secara bermakna, kalimat kedua menjelaskan kompetensi yang masih perlu pendampingan/penguatan secara positif. Gunakan nama panggilan siswa secara natural.`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'Anda adalah wali kelas SD Kelas 5 berpengalaman di Indonesia. Tulis deskripsi capaian kompetensi raport Kurikulum Merdeka yang ringkas, positif, spesifik sesuai Tujuan Pembelajaran, tanpa markdown atau tanda kutip.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deskripsi: {
                type: Type.STRING,
                description: 'Deskripsi capaian kompetensi siap cetak di raport (2 kalimat ringkas).',
              },
            },
            required: ['deskripsi'],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Deskripsi JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Generate Deskripsi Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-catatan-batch', async (req, res) => {
    try {
      const { students, semesterLabel, tone } = req.body ?? {};
      if (!Array.isArray(students) || students.length === 0) {
        res.status(400).json({ error: 'Daftar data siswa diperlukan untuk menyusun catatan AI.' });
        return;
      }

      const ai = getAiClient();
      const toneGuide =
        tone === 'ringkas_padat'
          ? 'ringkas dan padat (maksimal 2 kalimat)'
          : tone === 'motivasi_mendalam'
          ? 'hangat dengan fokus penguatan karakter Profil Lulusan dan motivasi belajar (3 kalimat)'
          : 'hangat, apresiatif, spesifik sesuai capaian akademik & kehadiran (2-3 kalimat)';

      const studentProfiles = students
        .slice(0, 60)
        .map(
          (st: {
            siswaId: number;
            namaSiswa: string;
            rataNilai: number;
            mapelUnggul: string[];
            mapelPenguatan: string[];
            sakit: number;
            izin: number;
            alpha: number;
            ekstrakurikuler?: string;
            dimensiUnggul?: string;
          }) =>
            `- ID=${st.siswaId} | Nama: ${st.namaSiswa} | Rata-rata: ${st.rataNilai} | Unggul: ${
              st.mapelUnggul?.join(', ') || '-'
            } | Perlu Penguatan: ${st.mapelPenguatan?.join(', ') || 'Semua Tuntas'} | Ekskul: ${
              st.ekstrakurikuler || '-'
            } | Dimensi Menonjol: ${st.dimensiUnggul || '-'} | Absensi: S=${st.sakit}, I=${
              st.izin
            }, A=${st.alpha}`
        )
        .join('\n');

      const prompt = `Buatkan catatan wali kelas raport Kurikulum Merdeka SD Kelas 5 (${
        semesterLabel || 'Semester Aktif'
      }) untuk seluruh siswa berikut dengan gaya bahasa ${toneGuide}.

Ketentuan WAJIB:
1. Setiap catatan HARUS menyebut nama siswa secara natural di dalam kalimat.
2. Sesuaikan isi catatan secara spesifik dengan capaian nilai, mata pelajaran unggul/perlu penguatan, dimensi karakter, ekstrakurikuler, dan absensi (S/I/A) masing-masing siswa.
3. Buat kalimat bervariasi antar siswa agar tidak terasa seperti salin-tempel.

Daftar Siswa:
${studentProfiles}`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'Anda adalah wali kelas V SD di Indonesia yang sangat peduli pada setiap peserta didik. Tulis catatan raport yang santun, tulus, menyebut nama siswa, tanpa tanda kutip atau markdown.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    siswaId: { type: Type.INTEGER },
                    catatanWaliKelas: { type: Type.STRING },
                  },
                  required: ['siswaId', 'catatanWaliKelas'],
                },
              },
            },
            required: ['items'],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Batch Catatan JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Batch Catatan Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Build produksi belum tersedia. Jalankan npm run build terlebih dahulu.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RaportKu 5 server berjalan di http://localhost:${PORT}`);
  });
}

const isDirectRun =
  process.env.VERCEL !== '1' &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

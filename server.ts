import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key Gemini tidak valid atau belum memiliki izin. Periksa pengaturan di panel Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Kuota Gemini API sedang penuh. Silakan coba lagi sebentar lagi atau periksa kuota di Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: `Gagal menjalankan analisa Gemini AI: ${raw}`,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/gemini/swot-rival', async (req, res) => {
  try {
    const {
      rivalName,
      clubOrRegion,
      weightClass,
      stance,
      fightingStyle,
      threatLevel,
      youtubeUrl,
      scoutingNotes,
      matchedStudent,
      liveMatchSummary,
    } = req.body ?? {};

    if (!rivalName || typeof rivalName !== 'string') {
      res.status(400).json({ error: 'Nama rival wajib diisi untuk analisa SWOT.' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = [
      'Lakukan analisa Sport Intelligence & SWOT mendalam dalam Bahasa Indonesia untuk atlet lawan (rival) Taekwondo Kyorugi berikut:',
      `Nama Rival: ${rivalName}`,
      `Kontingen / Dojang: ${clubOrRegion || 'Tidak disebutkan'}`,
      `Kelas Berat: ${weightClass || 'Tidak disebutkan'}`,
      `Stance Dominan: ${stance || 'Orthodox (Kiri Depan)'}`,
      `Gaya Bertarung: ${fightingStyle || 'Tidak disebutkan'}`,
      `Tingkat Ancaman: ${threatLevel || 'Sedang'}`,
      youtubeUrl ? `Tautan Video Pertandingan YouTube: ${youtubeUrl}` : '',
      scoutingNotes ? `Catatan Scouting Pelatih & Observasi Video: ${scoutingNotes}` : 'Catatan Scouting: Belum ada catatan tambahan, analisa berdasarkan profil gaya bertarung dan stance.',
      matchedStudent
        ? `Atlet Dojang Kita yang Dipasangkan: ${matchedStudent.fullName} (Sabuk: ${matchedStudent.beltRank}, Kelas: ${matchedStudent.weightClass}, Tinggi: ${matchedStudent.heightCm || '-'}cm, Berat: ${matchedStudent.weightKg || '-'}kg).`
        : '',
      liveMatchSummary ? `Statistik Pertandingan Terkini: ${liveMatchSummary}` : '',
      '',
      'Berikan analisa yang konkret menggunakan terminologi teknis Taekwondo World Taekwondo (seperti cut kick / yeop chagi, dollyo chagi, dwit chagi, clinch, cancel, gam-jeom management, jarak tengah/dekat, timing counter).',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'Anda adalah analis Sport Intelligence & pelatih kepala Taekwondo Kyorugi tingkat internasional (World Taekwondo). Susun analisa SWOT rival yang tajam, taktis, praktis, dan terukur dalam Bahasa Indonesia. Setiap poin maksimal 180 karakter agar ringkas dan mudah dibaca pelatih di pinggir matras.',
      generation_config: { thinking_level: 'medium' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            strengths: {
              type: 'array',
              items: { type: 'string' },
              description: '3-5 kekuatan utama rival secara teknis dan taktis.',
            },
            weaknesses: {
              type: 'array',
              items: { type: 'string' },
              description: '3-5 celah atau kelemahan rival yang bisa dieksploitasi.',
            },
            opportunities: {
              type: 'array',
              items: { type: 'string' },
              description: '3-4 peluang taktis bagi atlet dojang kita untuk mencetak poin.',
            },
            threats: {
              type: 'array',
              items: { type: 'string' },
              description: '3-4 skenario berbahaya atau jebakan rival yang harus diwaspadai.',
            },
            tacticalGameplan: {
              type: 'string',
              description: 'Rencana strategi bertanding per ronde (Ronde 1, Ronde 2, Ronde 3) yang konkret (maks 1800 karakter).',
            },
            recommendedDrills: {
              type: 'array',
              items: { type: 'string' },
              description: '4-6 menu drill latihan spesifik untuk mempersiapkan atlet menghadapi rival ini.',
            },
          },
          required: [
            'strengths',
            'weaknesses',
            'opportunities',
            'threats',
            'tacticalGameplan',
            'recommendedDrills',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini AI tidak mengembalikan teks analisa.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json(parsed);
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/gemini/swot-athlete', async (req, res) => {
  try {
    const { student, trainingLogs, matchHistory, existingNotes } = req.body ?? {};
    if (!student?.fullName) {
      res.status(400).json({ error: 'Data atlet wajib diisi untuk analisa SWOT.' });
      return;
    }

    const ai = getGeminiClient();

    const logsSummary = Array.isArray(trainingLogs) && trainingLogs.length > 0
      ? trainingLogs
          .slice(0, 8)
          .map(
            (l: Record<string, unknown>) =>
              `- ${l.date}: ${l.sessionTitle} | Teknik ${l.techniqueScore}, Stamina ${l.staminaScore}, Kecepatan ${l.speedScore}, Disiplin ${l.disciplineScore}. Catatan: ${l.coachNotes || '-'}`,
          )
          .join('\n')
      : 'Belum ada log nilai latihan tercatat.';

    const matchesSummary = Array.isArray(matchHistory) && matchHistory.length > 0
      ? matchHistory
          .slice(0, 8)
          .map(
            (m: Record<string, unknown>) =>
              `- ${m.date} ${m.tournamentName}: ${m.result} (${m.scoreSummary}) vs ${m.opponentName}, Pencapaian: ${m.achievement}`,
          )
          .join('\n')
      : 'Belum ada riwayat pertandingan tercatat.';

    const prompt = [
      'Susun analisa SWOT dan rencana pembinaan jangka pendek (4 minggu) dalam Bahasa Indonesia untuk atlet Taekwondo dojang kami:',
      `Nama Atlet: ${student.fullName}`,
      `Sabuk: ${student.beltRank} | Kategori: ${student.category} | Kelas: ${student.weightClass}`,
      `Postur: Tinggi ${student.heightCm || '-'} cm, Berat ${student.weightKg || '-'} kg`,
      '',
      'Catatan Hasil Latihan Terbaru:',
      logsSummary,
      '',
      'Riwayat Tanding & Pencapaian:',
      matchesSummary,
      existingNotes ? `\nCatatan Tambahan Pelatih: ${existingNotes}` : '',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'Anda adalah direktur kepelatihan Taekwondo profesional. Buat analisa SWOT atlet yang objektif, konstruktif, dan berorientasi peningkatan performa di dojang dalam Bahasa Indonesia. Setiap poin maksimal 180 karakter.',
      generation_config: { thinking_level: 'medium' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            strengths: { type: 'array', items: { type: 'string' } },
            weaknesses: { type: 'array', items: { type: 'string' } },
            opportunities: { type: 'array', items: { type: 'string' } },
            threats: { type: 'array', items: { type: 'string' } },
            actionPlan: {
              type: 'string',
              description: 'Rencana program latihan 4 minggu yang spesifik dan terukur (maks 1200 karakter).',
            },
          },
          required: ['strengths', 'weaknesses', 'opportunities', 'threats', 'actionPlan'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini AI tidak mengembalikan hasil analisa atlet.' });
      return;
    }

    res.json(JSON.parse(rawText));
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`DojangKoryo server running on http://0.0.0.0:${port}`);
  });
}

startServer();

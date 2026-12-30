import { getStudentRegistrationNumber, getTodayISO } from './formatters';

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return y;

  let line = '';
  let linesDrawn = 0;
  let cursorY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        let clipped = line;
        while (ctx.measureText(`${clipped}…`).width > maxWidth && clipped.length > 3) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(`${clipped}…`, x, cursorY);
        return cursorY + lineHeight;
      }
      ctx.fillText(line, x, cursorY);
      cursorY += lineHeight;
      line = words[i];
    } else {
      line = testLine;
    }
  }

  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

function triggerPngDownload(canvas: HTMLCanvasElement, filename: string) {
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface TacticalBriefPngInput {
  dojangName: string;
  headCoach: string;
  logoUrl?: string;
  athlete: {
    id: string;
    registrationNumber?: string;
    joinDate?: string;
    fullName: string;
    beltRank: string;
    weightClass: string;
    weightKg?: number;
    heightCm?: number;
    winRateLabel: string;
    avgScoreLabel: string;
    attendanceLabel: string;
  };
  rival: {
    name: string;
    clubOrRegion: string;
    weightClass: string;
    stance: string;
    fightingStyle: string;
    threatLevel: string;
  };
  h2hSummary: string;
  liveStatsSummary?: string;
  athleteStrengths: string[];
  rivalWeaknesses: string[];
  rivalThreats: string[];
  gameplan: string;
  drills: string[];
  themeColors?: {
    primary: string;
    secondary: string;
    dark: string;
  };
}

export async function downloadTacticalBriefPng(input: TacticalBriefPngInput): Promise<void> {
  const primaryColor = input.themeColors?.primary || '#1D4ED8';
  const secondaryColor = input.themeColors?.secondary || '#DC2626';
  const darkColor = input.themeColors?.dark || '#0F172A';

  const W = 1280;
  const H = 880;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Top Header Band harmonized with logo
  ctx.fillStyle = darkColor;
  ctx.fillRect(0, 0, W, 112);

  // Brand Accent Strip (Logo Primary & Secondary split)
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 112, W / 2, 5);
  ctx.fillStyle = secondaryColor;
  ctx.fillRect(W / 2, 112, W / 2, 5);

  // Logo or Monogram
  const logoImg = input.logoUrl ? await loadImageSafe(input.logoUrl) : null;
  if (logoImg) {
    drawRoundedRect(ctx, 48, 24, 64, 64, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.save();
    drawRoundedRect(ctx, 52, 28, 56, 56, 8);
    ctx.clip();
    ctx.drawImage(logoImg, 52, 28, 56, 56);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 48, 24, 64, 64, 12);
    ctx.fillStyle = primaryColor;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const initials =
      input.dojangName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'DK';
    ctx.fillText(initials, 80, 65);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px "DM Sans", sans-serif';
  ctx.fillText('TACTICAL MATCHUP BRIEF  ·  SPORT INTELLIGENCE', 132, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.dojangName, 132, 79);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText(`Pelatih: ${input.headCoach}`, W - 48, 50);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(`Tanggal: ${getTodayISO()}`, W - 48, 76);
  ctx.textAlign = 'left';

  // Matchup Cards Row (Chung vs Hong)
  const cardY = 142;
  const cardH = 196;
  const colW = 576;

  // Chung Card (Atlet Dojang)
  drawRoundedRect(ctx, 48, cardY, colW, cardH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1D4ED8';
  ctx.font = '700 13px "DM Sans", sans-serif';
  ctx.fillText('CHUNG (ATLET DOJANG)', 72, cardY + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.athlete.fullName.slice(0, 32), 72, cardY + 66);

  const regNo = getStudentRegistrationNumber(input.athlete);
  const posture = [
    input.athlete.heightCm ? `${input.athlete.heightCm} cm` : null,
    input.athlete.weightKg ? `${input.athlete.weightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(' / ');

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText(
    `${regNo}  ·  ${input.athlete.weightClass}${posture ? `  ·  ${posture}` : ''}`,
    72,
    cardY + 94,
  );
  ctx.fillText(`Sabuk: ${input.athlete.beltRank}`, 72, cardY + 118);

  // Sub-metrics row inside Chung card
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(72, cardY + 136);
  ctx.lineTo(48 + colW - 24, cardY + 136);
  ctx.stroke();

  const chungStats = [
    { label: 'WIN RATE', val: input.athlete.winRateLabel },
    { label: 'SKOR LATIHAN', val: input.athlete.avgScoreLabel },
    { label: 'KEHADIRAN', val: input.athlete.attendanceLabel },
  ];
  chungStats.forEach((st, idx) => {
    const sx = 72 + idx * 176;
    ctx.fillStyle = '#64748B';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.fillText(st.label, sx, cardY + 158);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(st.val, sx, cardY + 180);
  });

  // Hong Card (Rival)
  const rightX = 656;
  drawRoundedRect(ctx, rightX, cardY, colW, cardH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#FECACA';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#DC2626';
  ctx.font = '700 13px "DM Sans", sans-serif';
  ctx.fillText(`HONG (RIVAL  ·  ANCAMAN ${input.rival.threatLevel.toUpperCase()})`, rightX + 24, cardY + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.rival.name.slice(0, 32), rightX + 24, cardY + 66);

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText(
    `${input.rival.clubOrRegion}  ·  ${input.rival.weightClass}  ·  ${input.rival.stance}`,
    rightX + 24,
    cardY + 94,
  );
  drawWrappedText(
    ctx,
    `Gaya Bertarung: ${input.rival.fightingStyle}`,
    rightX + 24,
    cardY + 120,
    colW - 48,
    20,
    2,
  );

  // H2H Strip
  const h2hY = 358;
  drawRoundedRect(ctx, 48, h2hY, W - 96, 62, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "DM Sans", sans-serif';
  ctx.fillText('HEAD-TO-HEAD & LIVE STATS:', 72, h2hY + 26);

  ctx.fillStyle = '#334155';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  const combinedH2H = input.liveStatsSummary
    ? `${input.h2hSummary}   |   ${input.liveStatsSummary}`
    : input.h2hSummary;
  drawWrappedText(ctx, combinedH2H, 72, h2hY + 48, W - 144, 18, 1);

  // Tactical Matrix Row (2 Columns)
  const tacY = 440;
  const tacH = 216;

  // Left: Peluang Serang (Celah Rival & Kekuatan Kita)
  drawRoundedRect(ctx, 48, tacY, colW, tacH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CELAH RIVAL & PELUANG SERANG', 72, tacY + 32);

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  let leftCursor = tacY + 58;
  const attackBullets = [
    ...input.rivalWeaknesses.slice(0, 3).map((w) => `• Celah Rival: ${w}`),
    ...input.athleteStrengths.slice(0, 2).map((s) => `• Keunggulan Kita: ${s}`),
  ];
  if (attackBullets.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.fillText('Jalankan Analisa SWOT AI atau lengkapi SWOT atlet untuk pemetaan celah.', 72, leftCursor);
  } else {
    for (const line of attackBullets.slice(0, 4)) {
      leftCursor = drawWrappedText(ctx, line, 72, leftCursor, colW - 48, 19, 2) + 4;
    }
  }

  // Right: Ancaman Rival & Drill Anti-Rival
  drawRoundedRect(ctx, rightX, tacY, colW, tacH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#B45309';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DRILL ANTI-RIVAL & PERINGATAN TAKTIS', rightX + 24, tacY + 32);

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  let rightCursor = tacY + 58;
  const defenseBullets = [
    ...input.drills.slice(0, 3).map((d, idx) => `${idx + 1}. ${d}`),
    ...input.rivalThreats.slice(0, 1).map((t) => `! Waspada: ${t}`),
  ];
  if (defenseBullets.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.fillText('Belum ada daftar drill anti-rival. Gunakan Gemini AI SWOT di tab Scouting.', rightX + 24, rightCursor);
  } else {
    for (const line of defenseBullets.slice(0, 4)) {
      rightCursor = drawWrappedText(ctx, line, rightX + 24, rightCursor, colW - 48, 19, 2) + 4;
    }
  }

  // Gameplan Footer Box
  const gpY = 676;
  const gpH = 160;
  drawRoundedRect(ctx, 48, gpY, W - 96, gpH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GAMEPLAN PERTANDINGAN PER RONDE', 72, gpY + 32);

  ctx.fillStyle = '#334155';
  ctx.font = '400 14px "DM Sans", sans-serif';
  const gpText =
    input.gameplan.trim() ||
    'Belum ada gameplan per ronde. Buka tab Scouting & SWOT AI untuk menghasilkan rencana taktis otomatis.';
  drawWrappedText(ctx, gpText, 72, gpY + 58, W - 144, 22, 4);

  const safeSlug = `${input.athlete.fullName}_vs_${input.rival.name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .slice(0, 60);
  triggerPngDownload(canvas, `brief_taktis_${safeSlug}.png`);
}

export interface AthleteProgressPngInput {
  dojangName: string;
  headCoach: string;
  logoUrl?: string;
  athlete: {
    id: string;
    registrationNumber?: string;
    joinDate?: string;
    fullName: string;
    beltRank: string;
    category: string;
    weightClass: string;
    weightKg?: number;
    heightCm?: number;
  };
  avgOverall: number;
  trendDelta: number | null;
  attendanceRateLabel: string;
  matchRecordLabel: string;
  medalLabel: string;
  radarScores: { label: string; score: number }[];
  timelinePoints: { date: string; avg: number }[];
  topStrengths: string[];
  topWeaknesses: string[];
  actionPlan: string;
  themeColors?: {
    primary: string;
    secondary: string;
    dark: string;
  };
}

export async function downloadAthleteProgressPng(input: AthleteProgressPngInput): Promise<void> {
  const primaryColor = input.themeColors?.primary || '#1D4ED8';
  const secondaryColor = input.themeColors?.secondary || '#DC2626';
  const darkColor = input.themeColors?.dark || '#0F172A';

  const W = 1280;
  const H = 860;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Header harmonized with logo
  ctx.fillStyle = darkColor;
  ctx.fillRect(0, 0, W, 112);
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 112, W * 0.65, 5);
  ctx.fillStyle = secondaryColor;
  ctx.fillRect(W * 0.65, 112, W * 0.35, 5);

  const logoImg = input.logoUrl ? await loadImageSafe(input.logoUrl) : null;
  if (logoImg) {
    drawRoundedRect(ctx, 48, 24, 64, 64, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.save();
    drawRoundedRect(ctx, 52, 28, 56, 56, 8);
    ctx.clip();
    ctx.drawImage(logoImg, 52, 28, 56, 56);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 48, 24, 64, 64, 12);
    ctx.fillStyle = primaryColor;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const initials =
      input.dojangName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'DK';
    ctx.fillText(initials, 80, 65);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px "DM Sans", sans-serif';
  ctx.fillText('LAPORAN TREN PERFORMA & EVALUASI ATLET', 132, 46);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.dojangName, 132, 79);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText(`Pelatih: ${input.headCoach}`, W - 48, 50);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(`Tanggal: ${getTodayISO()}`, W - 48, 76);
  ctx.textAlign = 'left';

  // Athlete Identity Band
  drawRoundedRect(ctx, 48, 140, W - 96, 86, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  const regNo = getStudentRegistrationNumber(input.athlete);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.athlete.fullName, 72, 178);

  const posture = [
    input.athlete.heightCm ? `${input.athlete.heightCm} cm` : null,
    input.athlete.weightKg ? `${input.athlete.weightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(' / ');

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px "DM Sans", sans-serif';
  ctx.fillText(
    `${regNo}  ·  ${input.athlete.beltRank}  ·  ${input.athlete.category}  ·  ${input.athlete.weightClass}${posture ? `  ·  ${posture}` : ''}`,
    72,
    206,
  );

  // 4 KPI Cards
  const kpiY = 246;
  const kpiW = 282;
  const kpiH = 98;
  const deltaText =
    input.trendDelta === null
      ? 'Sesi perdana'
      : input.trendDelta > 0
      ? `+${input.trendDelta.toFixed(1)} vs sesi lalu`
      : input.trendDelta < 0
      ? `${input.trendDelta.toFixed(1)} vs sesi lalu`
      : 'Stabil vs sesi lalu';

  const kpis = [
    {
      label: 'RATA-RATA SKOR LATIHAN',
      value: input.avgOverall > 0 ? `${input.avgOverall.toFixed(1)} / 100` : '-',
      sub: deltaText,
      color: input.trendDelta !== null && input.trendDelta >= 0 ? '#047857' : '#334155',
    },
    {
      label: 'RASIO KEHADIRAN',
      value: input.attendanceRateLabel,
      sub: 'Absensi latihan tercatat',
      color: '#1D4ED8',
    },
    {
      label: 'REKOR TANDING',
      value: input.matchRecordLabel,
      sub: 'Arsip kejuaraan resmi',
      color: '#0F172A',
    },
    {
      label: 'PEROLEHAN MEDALI',
      value: input.medalLabel,
      sub: 'Prestasi podium tercatat',
      color: '#B45309',
    },
  ];

  kpis.forEach((k, idx) => {
    const x = 48 + idx * (kpiW + 18.6);
    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.fillText(k.label, x + 20, kpiY + 28);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(k.value, x + 20, kpiY + 60);

    ctx.fillStyle = k.color;
    ctx.font = '500 12px "DM Sans", sans-serif';
    ctx.fillText(k.sub, x + 20, kpiY + 82);
  });

  // Middle Row: Trend Chart (Left) + 4 Metric Breakdown Bars (Right)
  const midY = 364;
  const midH = 236;
  const leftW = 736;
  const rightW = 428;
  const rightX = 48 + leftW + 20;

  // Trend Chart Box
  drawRoundedRect(ctx, 48, midY, leftW, midH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TREN RATA-RATA SKOR LATIHAN KRONOLOGIS', 72, midY + 32);

  const pts = input.timelinePoints.slice(-8);
  if (pts.length > 0) {
    const gx = 92;
    const gy = midY + 56;
    const gw = leftW - 76;
    const gh = 136;

    // Horizontal grid lines (40, 60, 80, 100)
    [40, 60, 80, 100].forEach((val) => {
      const py = gy + gh - ((val - 40) / 60) * gh;
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, py);
      ctx.lineTo(gx + gw, py);
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), gx - 10, py + 4);
      ctx.textAlign = 'left';
    });

    const stepX = pts.length > 1 ? gw / (pts.length - 1) : gw / 2;
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const px = pts.length > 1 ? gx + idx * stepX : gx + gw / 2;
      const clamped = Math.max(40, Math.min(100, pt.avg));
      const py = gy + gh - ((clamped - 40) / 60) * gh;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    pts.forEach((pt, idx) => {
      const px = pts.length > 1 ? gx + idx * stepX : gx + gw / 2;
      const clamped = Math.max(40, Math.min(100, pt.avg));
      const py = gy + gh - ((clamped - 40) / 60) * gh;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pt.avg.toFixed(0), px, py - 10);

      ctx.fillStyle = '#64748B';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(pt.date.slice(5), px, gy + gh + 20);
      ctx.textAlign = 'left';
    });
  } else {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.fillText('Belum ada data skor latihan untuk grafik tren.', 72, midY + 120);
  }

  // Metric Breakdown Box
  drawRoundedRect(ctx, rightX, midY, rightW, midH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RATA-RATA 4 ASPEK PENILAIAN', rightX + 24, midY + 32);

  input.radarScores.forEach((item, idx) => {
    const by = midY + 60 + idx * 42;
    ctx.fillStyle = '#334155';
    ctx.font = '600 13px "DM Sans", sans-serif';
    ctx.fillText(item.label, rightX + 24, by + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`${item.score}/100`, rightX + rightW - 24, by + 12);
    ctx.textAlign = 'left';

    const barW = rightW - 48;
    drawRoundedRect(ctx, rightX + 24, by + 20, barW, 10, 5);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();

    const fillW = Math.max(8, (Math.min(100, Math.max(0, item.score)) / 100) * barW);
    drawRoundedRect(ctx, rightX + 24, by + 20, fillW, 10, 5);
    ctx.fillStyle = primaryColor;
    ctx.fill();
  });

  // Bottom Row: SWOT Highlights & Action Plan
  const botY = 620;
  const botH = 198;
  drawRoundedRect(ctx, 48, botY, W - 96, botH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KEKUATAN UTAMA', 72, botY + 32);

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  let sy = botY + 56;
  const strengthsList = input.topStrengths.slice(0, 3);
  if (strengthsList.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.fillText('Belum diisi di matriks SWOT.', 72, sy);
  } else {
    for (const s of strengthsList) {
      sy = drawWrappedText(ctx, `• ${s}`, 72, sy, 360, 18, 2) + 4;
    }
  }

  ctx.fillStyle = '#DC2626';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('FOKUS PERBAIKAN', 456, botY + 32);

  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "DM Sans", sans-serif';
  let wy = botY + 56;
  const weaknessList = input.topWeaknesses.slice(0, 3);
  if (weaknessList.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.fillText('Belum diisi di matriks SWOT.', 456, wy);
  } else {
    for (const w of weaknessList) {
      wy = drawWrappedText(ctx, `• ${w}`, 456, wy, 360, 18, 2) + 4;
    }
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('RENCANA AKSI 4 MINGGU', 840, botY + 32);

  ctx.fillStyle = '#334155';
  ctx.font = '400 13px "DM Sans", sans-serif';
  drawWrappedText(
    ctx,
    input.actionPlan.trim() || 'Belum ada rencana aksi tercatat.',
    840,
    botY + 56,
    364,
    20,
    6,
  );

  const safeSlug = input.athlete.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .slice(0, 50);
  triggerPngDownload(canvas, `progres_atlet_${safeSlug}.png`);
}

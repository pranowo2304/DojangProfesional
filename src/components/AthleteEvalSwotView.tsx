import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ClipboardList,
  Download,
  MessageCircle,
  Plus,
  Save,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AthleteSwot,
  AthleteSwotAIResponse,
  AttendanceRecord,
  DojangSettings,
  MatchHistoryRecord,
  Student,
  TrainingLog,
  WhatsAppLog,
} from '../types/dojang';
import {
  buildWhatsAppUrl,
  getStudentRegistrationNumber,
  getTodayISO,
} from '../lib/formatters';
import { downloadAthleteProgressPng } from '../lib/analyticsExport';
import { DEFAULT_LOGO_THEME, LogoThemePalette } from '../lib/logoPalette';

interface AthleteEvalSwotViewProps {
  settings: DojangSettings | null;
  logoTheme?: LogoThemePalette;
  students: Student[];
  trainingLogs: TrainingLog[];
  athleteSwots: AthleteSwot[];
  matchHistory: MatchHistoryRecord[];
  attendance: AttendanceRecord[];
  onAddTrainingLog: (
    input: Omit<TrainingLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onSaveAthleteSwot: (
    input: Omit<AthleteSwot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onLogWhatsApp: (
    input: Omit<WhatsAppLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

type TrendSeriesKey = 'rataRata' | 'teknik' | 'stamina' | 'kecepatan' | 'disiplin';

export const AthleteEvalSwotView: React.FC<AthleteEvalSwotViewProps> = ({
  settings,
  logoTheme = DEFAULT_LOGO_THEME,
  students,
  trainingLogs,
  athleteSwots,
  matchHistory,
  attendance,
  onAddTrainingLog,
  onSaveAthleteSwot,
  onLogWhatsApp,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [athleteSearch, setAthleteSearch] = useState<string>('');
  const trendSeriesMeta = useMemo(
    () => [
      { key: 'rataRata' as TrendSeriesKey, label: 'Rata-rata', color: logoTheme.dark },
      { key: 'teknik' as TrendSeriesKey, label: 'Teknik', color: logoTheme.primary },
      { key: 'stamina' as TrendSeriesKey, label: 'Stamina', color: '#047857' },
      { key: 'kecepatan' as TrendSeriesKey, label: 'Kecepatan', color: logoTheme.secondary },
      { key: 'disiplin' as TrendSeriesKey, label: 'Disiplin', color: '#b45309' },
    ],
    [logoTheme.dark, logoTheme.primary, logoTheme.secondary],
  );
  const [visibleSeries, setVisibleSeries] = useState<Record<TrendSeriesKey, boolean>>({
    rataRata: true,
    teknik: true,
    stamina: true,
    kecepatan: false,
    disiplin: false,
  });

  const filteredStudents = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        getStudentRegistrationNumber(s).toLowerCase().includes(q),
    );
  }, [students, athleteSearch]);

  const effectiveStudentId = useMemo(() => {
    if (filteredStudents.length === 0) return '';
    if (filteredStudents.some((s) => s.id === selectedStudentId)) {
      return selectedStudentId;
    }
    return filteredStudents[0].id;
  }, [filteredStudents, selectedStudentId]);

  const selectedStudent = filteredStudents.find((s) => s.id === effectiveStudentId) || null;

  // Training Log Form
  const [logDate, setLogDate] = useState(getTodayISO());
  const [sessionTitle, setSessionTitle] = useState('');
  const [techniqueScore, setTechniqueScore] = useState(85);
  const [staminaScore, setStaminaScore] = useState(82);
  const [speedScore, setSpeedScore] = useState(86);
  const [disciplineScore, setDisciplineScore] = useState(90);
  const [coachNotes, setCoachNotes] = useState('');
  const [savingLog, setSavingLog] = useState(false);

  // SWOT Editor State
  const [strengthsText, setStrengthsText] = useState('');
  const [weaknessesText, setWeaknessesText] = useState('');
  const [opportunitiesText, setOpportunitiesText] = useState('');
  const [threatsText, setThreatsText] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [swotSource, setSwotSource] = useState<'manual' | 'gemini_ai'>('manual');
  const [savingSwot, setSavingSwot] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const studentLogs = useMemo(
    () => trainingLogs.filter((l) => l.studentId === effectiveStudentId),
    [trainingLogs, effectiveStudentId],
  );

  const chronologicalLogs = useMemo(
    () =>
      [...studentLogs].sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.id.localeCompare(b.id);
      }),
    [studentLogs],
  );

  const studentMatches = useMemo(
    () => matchHistory.filter((m) => m.studentId === effectiveStudentId),
    [matchHistory, effectiveStudentId],
  );

  const studentAttendance = useMemo(
    () => attendance.filter((a) => a.studentId === effectiveStudentId),
    [attendance, effectiveStudentId],
  );

  const existingSwot = useMemo(
    () => athleteSwots.find((s) => s.studentId === effectiveStudentId) || null,
    [athleteSwots, effectiveStudentId],
  );

  useEffect(() => {
    if (existingSwot) {
      setStrengthsText(existingSwot.strengths.join('\n'));
      setWeaknessesText(existingSwot.weaknesses.join('\n'));
      setOpportunitiesText(existingSwot.opportunities.join('\n'));
      setThreatsText(existingSwot.threats.join('\n'));
      setActionPlan(existingSwot.actionPlan || '');
      setSwotSource(existingSwot.source);
    } else {
      setStrengthsText('');
      setWeaknessesText('');
      setOpportunitiesText('');
      setThreatsText('');
      setActionPlan('');
      setSwotSource('manual');
    }
    setAiError(null);
  }, [existingSwot, effectiveStudentId]);

  const radarData = useMemo(() => {
    if (studentLogs.length === 0) {
      return [
        { metric: 'Teknik', score: 0 },
        { metric: 'Stamina', score: 0 },
        { metric: 'Kecepatan', score: 0 },
        { metric: 'Disiplin', score: 0 },
      ];
    }
    const avg = (key: 'techniqueScore' | 'staminaScore' | 'speedScore' | 'disciplineScore') =>
      Math.round(studentLogs.reduce((acc, l) => acc + l[key], 0) / studentLogs.length);
    return [
      { metric: 'Teknik', score: avg('techniqueScore') },
      { metric: 'Stamina', score: avg('staminaScore') },
      { metric: 'Kecepatan', score: avg('speedScore') },
      { metric: 'Disiplin', score: avg('disciplineScore') },
    ];
  }, [studentLogs]);

  // Chronological trend points & deltas
  const trendAnalytics = useMemo(() => {
    const timeline = chronologicalLogs.map((l) => {
      const avg = Number(
        ((l.techniqueScore + l.staminaScore + l.speedScore + l.disciplineScore) / 4).toFixed(1),
      );
      return {
        date: l.date,
        shortDate: l.date.slice(5),
        sessionTitle: l.sessionTitle,
        teknik: l.techniqueScore,
        stamina: l.staminaScore,
        kecepatan: l.speedScore,
        disiplin: l.disciplineScore,
        rataRata: avg,
      };
    });

    const latest = timeline.length > 0 ? timeline[timeline.length - 1] : null;
    const prev = timeline.length > 1 ? timeline[timeline.length - 2] : null;

    const overallAvg =
      timeline.length > 0
        ? Number(
            (timeline.reduce((acc, p) => acc + p.rataRata, 0) / timeline.length).toFixed(1),
          )
        : 0;

    const overallDelta =
      latest && prev ? Number((latest.rataRata - prev.rataRata).toFixed(1)) : null;

    const metricDeltas = {
      teknik: latest && prev ? latest.teknik - prev.teknik : null,
      stamina: latest && prev ? latest.stamina - prev.stamina : null,
      kecepatan: latest && prev ? latest.kecepatan - prev.kecepatan : null,
      disiplin: latest && prev ? latest.disiplin - prev.disiplin : null,
    };

    const presentCount = studentAttendance.filter((a) => a.status === 'Hadir').length;
    const attendanceRate =
      studentAttendance.length > 0
        ? Math.round((presentCount / studentAttendance.length) * 100)
        : null;

    const wins = studentMatches.filter((m) => m.result === 'Menang').length;
    const losses = studentMatches.filter((m) => m.result === 'Kalah').length;
    const winRate =
      studentMatches.length > 0 ? Math.round((wins / studentMatches.length) * 100) : null;

    const gold = studentMatches.filter((m) => m.achievement === 'Medali Emas').length;
    const silver = studentMatches.filter((m) => m.achievement === 'Medali Perak').length;
    const bronze = studentMatches.filter((m) => m.achievement === 'Medali Perunggu').length;
    const totalMedals = gold + silver + bronze;

    return {
      timeline,
      latest,
      overallAvg,
      overallDelta,
      metricDeltas,
      presentCount,
      totalAttendance: studentAttendance.length,
      attendanceRate,
      wins,
      losses,
      winRate,
      gold,
      silver,
      bronze,
      totalMedals,
    };
  }, [chronologicalLogs, studentAttendance, studentMatches]);

  const toggleSeries = (key: TrendSeriesKey) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!Object.values(next).some(Boolean)) {
        return prev;
      }
      return next;
    });
  };

  const dojangName = settings?.dojangName || 'Dojang Koryo Nusantara';
  const headCoach = settings?.headCoach || 'Sabeum Pelatih';

  const progressWhatsAppMessage = useMemo(() => {
    if (!selectedStudent) return '';
    const regNo = getStudentRegistrationNumber(selectedStudent);
    const deltaStr =
      trendAnalytics.overallDelta === null
        ? 'Sesi perdana'
        : trendAnalytics.overallDelta > 0
        ? `naik +${trendAnalytics.overallDelta} poin`
        : trendAnalytics.overallDelta < 0
        ? `turun ${trendAnalytics.overallDelta} poin`
        : 'stabil';

    const lines = [
      `Halo ${selectedStudent.guardianName ? `Bapak/Ibu ${selectedStudent.guardianName} (Wali ${selectedStudent.fullName})` : selectedStudent.fullName},`,
      `Berikut *Ringkasan Tren Performa Atlet* dari ${dojangName}:`,
      '',
      `*Atlet*: ${selectedStudent.fullName} (${regNo})`,
      `*Sabuk / Kelas*: ${selectedStudent.beltRank} · ${selectedStudent.weightClass}`,
      `*Rata-rata Skor Latihan*: ${trendAnalytics.overallAvg > 0 ? `${trendAnalytics.overallAvg}/100 (${deltaStr})` : 'Belum ada catatan'}`,
      `*Rincian*: Teknik ${radarData[0].score} · Stamina ${radarData[1].score} · Kecepatan ${radarData[2].score} · Disiplin ${radarData[3].score}`,
      `*Kehadiran Tercatat*: ${trendAnalytics.attendanceRate !== null ? `${trendAnalytics.attendanceRate}% (${trendAnalytics.presentCount}/${trendAnalytics.totalAttendance} sesi)` : '-'}`,
      `*Rekor Tanding*: ${studentMatches.length > 0 ? `${trendAnalytics.wins}M - ${trendAnalytics.losses}K (Win Rate ${trendAnalytics.winRate}%)` : 'Belum ada laga'}`,
    ];
    if (actionPlan.trim()) {
      lines.push('', '*Fokus Program Pembinaan:*', actionPlan.trim().slice(0, 340));
    }
    lines.push('', `Salam olahraga — ${headCoach}`);
    return lines.join('\n');
  }, [
    selectedStudent,
    trendAnalytics,
    radarData,
    studentMatches.length,
    actionPlan,
    dojangName,
    headCoach,
  ]);

  const handleDownloadProgressPng = async () => {
    if (!selectedStudent) return;
    setExportingPng(true);
    try {
      const splitLines = (txt: string) =>
        txt
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

      const medalParts = [
        trendAnalytics.gold > 0 ? `${trendAnalytics.gold}E` : null,
        trendAnalytics.silver > 0 ? `${trendAnalytics.silver}P` : null,
        trendAnalytics.bronze > 0 ? `${trendAnalytics.bronze}Pr` : null,
      ].filter(Boolean);

      await downloadAthleteProgressPng({
        dojangName,
        headCoach,
        logoUrl: settings?.logoUrl,
        athlete: {
          id: selectedStudent.id,
          registrationNumber: selectedStudent.registrationNumber,
          joinDate: selectedStudent.joinDate,
          fullName: selectedStudent.fullName,
          beltRank: selectedStudent.beltRank,
          category: selectedStudent.category,
          weightClass: selectedStudent.weightClass,
          weightKg: selectedStudent.weightKg,
          heightCm: selectedStudent.heightCm,
        },
        avgOverall: trendAnalytics.overallAvg,
        trendDelta: trendAnalytics.overallDelta,
        attendanceRateLabel:
          trendAnalytics.attendanceRate !== null ? `${trendAnalytics.attendanceRate}%` : '-',
        matchRecordLabel:
          studentMatches.length > 0
            ? `${trendAnalytics.wins}M - ${trendAnalytics.losses}K`
            : '0 Laga',
        medalLabel: medalParts.length > 0 ? medalParts.join(' · ') : '0 Medali',
        radarScores: radarData.map((r) => ({ label: r.metric, score: r.score })),
        timelinePoints: trendAnalytics.timeline.map((t) => ({
          date: t.date,
          avg: t.rataRata,
        })),
        topStrengths: splitLines(strengthsText),
        topWeaknesses: splitLines(weaknessesText),
        actionPlan,
        themeColors: {
          primary: logoTheme.primary,
          secondary: logoTheme.secondary,
          dark: logoTheme.dark,
        },
      });
      setSavedToast('Ringkasan Tren Performa PNG berhasil diunduh.');
      setTimeout(() => setSavedToast(null), 3000);
    } finally {
      setExportingPng(false);
    }
  };

  const handleLogWhatsAppProgress = async () => {
    if (!selectedStudent || !progressWhatsAppMessage) return;
    await onLogWhatsApp({
      recipientName: selectedStudent.fullName,
      phone: selectedStudent.whatsapp,
      category: 'Info Kejuaraan',
      messagePreview: progressWhatsAppMessage.slice(0, 320),
      sentDate: getTodayISO(),
    });
    setSavedToast('Log pengiriman ringkasan progres WhatsApp tercatat.');
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSubmitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !sessionTitle.trim()) return;
    setSavingLog(true);
    try {
      await onAddTrainingLog({
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        date: logDate,
        sessionTitle: sessionTitle.trim(),
        techniqueScore,
        staminaScore,
        speedScore,
        disciplineScore,
        coachNotes: coachNotes.trim() || undefined,
      });
      setSessionTitle('');
      setCoachNotes('');
      setSavedToast('Catatan hasil latihan tersimpan.');
      setTimeout(() => setSavedToast(null), 3000);
    } finally {
      setSavingLog(false);
    }
  };

  const handleSaveSwot = async (
    override?: {
      strengths: string[];
      weaknesses: string[];
      opportunities: string[];
      threats: string[];
      actionPlan: string;
      source: 'manual' | 'gemini_ai';
    },
  ) => {
    if (!selectedStudent) return;
    setSavingSwot(true);
    try {
      const splitLines = (txt: string) =>
        txt
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

      await onSaveAthleteSwot({
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        strengths: override ? override.strengths : splitLines(strengthsText),
        weaknesses: override ? override.weaknesses : splitLines(weaknessesText),
        opportunities: override ? override.opportunities : splitLines(opportunitiesText),
        threats: override ? override.threats : splitLines(threatsText),
        actionPlan: override ? override.actionPlan : actionPlan.trim(),
        source: override ? override.source : swotSource,
      });
      setSavedToast('Analisa SWOT atlet berhasil disimpan.');
      setTimeout(() => setSavedToast(null), 3000);
    } finally {
      setSavingSwot(false);
    }
  };

  const handleGenerateAISwot = async () => {
    if (!selectedStudent) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/gemini/swot-athlete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student: selectedStudent,
          trainingLogs: studentLogs,
          matchHistory: studentMatches,
          existingNotes: actionPlan,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menjalankan analisa SWOT Gemini AI.');
      }
      const parsed = data as AthleteSwotAIResponse;
      setStrengthsText((parsed.strengths || []).join('\n'));
      setWeaknessesText((parsed.weaknesses || []).join('\n'));
      setOpportunitiesText((parsed.opportunities || []).join('\n'));
      setThreatsText((parsed.threats || []).join('\n'));
      setActionPlan(parsed.actionPlan || '');
      setSwotSource('gemini_ai');

      await handleSaveSwot({
        strengths: parsed.strengths || [],
        weaknesses: parsed.weaknesses || [],
        opportunities: parsed.opportunities || [],
        threats: parsed.threats || [],
        actionPlan: parsed.actionPlan || '',
        source: 'gemini_ai',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi layanan Gemini AI.');
    } finally {
      setAiLoading(false);
    }
  };

  if (students.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl py-16 text-center px-6">
        <ClipboardList className="w-6 h-6 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-700">Belum ada atlet terdaftar</p>
        <p className="text-xs text-slate-500 mt-1">
          Daftarkan siswa terlebih dahulu pada modul Registrasi &amp; Siswa untuk mencatat hasil latihan dan analisa SWOT.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Athlete Selector, Search Bar & Progress Export Actions */}
      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              list="athlete-eval-list"
              value={athleteSearch}
              onChange={(e) => setAthleteSearch(e.target.value)}
              placeholder="Cari nama atlet dojang..."
              aria-label="Cari nama atlet dojang"
              className="w-full pl-9 pr-8 py-2 bg-white border border-blue-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
            {athleteSearch && (
              <button
                type="button"
                onClick={() => setAthleteSearch('')}
                aria-label="Hapus pencarian atlet"
                className="p-1 text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <datalist id="athlete-eval-list">
              {students.map((s) => (
                <option key={s.id} value={s.fullName} />
              ))}
            </datalist>
          </div>

          <select
            value={effectiveStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            aria-label="Pilih atlet dojang"
            disabled={filteredStudents.length === 0}
            className="px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm font-medium text-slate-900 min-w-[240px] disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-blue-600"
          >
            {filteredStudents.length === 0 ? (
              <option value="">Atlet tidak ditemukan</option>
            ) : (
              filteredStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.beltRank} ({s.weightClass})
                </option>
              ))
            )}
          </select>

          {selectedStudent && (
            <span className="text-xs font-medium text-slate-600">
              {selectedStudent.category} · {studentLogs.length} catatan latihan · {studentMatches.length} laga
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {savedToast && (
            <span className="text-xs font-medium text-emerald-700 mr-1">{savedToast}</span>
          )}
          {selectedStudent && (
            <>
              <button
                type="button"
                onClick={handleDownloadProgressPng}
                disabled={exportingPng}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {exportingPng ? 'Menyiapkan PNG...' : 'Unduh Progres (PNG)'}
              </button>
              <a
                href={buildWhatsAppUrl(selectedStudent.whatsapp, progressWhatsAppMessage)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleLogWhatsAppProgress}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Kirim Progres WA
              </a>
            </>
          )}
        </div>
      </div>

      {!selectedStudent ? (
        <div className="bg-white border border-slate-300 rounded-xl py-16 text-center px-6 space-y-2 shadow-xs">
          <ClipboardList className="w-6 h-6 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">
            Tidak ditemukan atlet dojang dengan nama &ldquo;{athleteSearch.trim()}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setAthleteSearch('')}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Reset Pencarian
          </button>
        </div>
      ) : (
        <>
          {/* Athlete Readiness & Trend KPI Strip — Color-Differentiated Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-5 shadow-xs">
              <p className="text-xs font-semibold text-blue-900/80">Rata-rata Skor Latihan</p>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {trendAnalytics.overallAvg > 0 ? trendAnalytics.overallAvg.toFixed(1) : '-'}
                </span>
                {trendAnalytics.overallDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-semibold ${
                      trendAnalytics.overallDelta > 0
                        ? 'text-emerald-700'
                        : trendAnalytics.overallDelta < 0
                        ? 'text-red-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {trendAnalytics.overallDelta > 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : trendAnalytics.overallDelta < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5" />
                    ) : null}
                    {trendAnalytics.overallDelta > 0
                      ? `+${trendAnalytics.overallDelta}`
                      : trendAnalytics.overallDelta === 0
                      ? 'Stabil'
                      : trendAnalytics.overallDelta}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {trendAnalytics.overallDelta !== null
                  ? 'Perubahan vs sesi latihan sebelumnya'
                  : `Dari ${studentLogs.length} sesi tercatat`}
              </p>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-5 shadow-xs">
              <p className="text-xs font-semibold text-emerald-900/80">Rasio Kehadiran Latihan</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {trendAnalytics.attendanceRate !== null
                  ? `${trendAnalytics.attendanceRate}%`
                  : '-'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {trendAnalytics.totalAttendance > 0
                  ? `${trendAnalytics.presentCount} hadir dari ${trendAnalytics.totalAttendance} absensi`
                  : 'Belum ada data absensi tercatat'}
              </p>
            </div>

            <div className="bg-slate-100/85 border border-slate-300 rounded-xl p-5 shadow-xs">
              <p className="text-xs font-semibold text-slate-700">Rekor Tanding &amp; Win Rate</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {studentMatches.length > 0
                  ? `${trendAnalytics.wins}M - ${trendAnalytics.losses}K`
                  : '0 Laga'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {trendAnalytics.winRate !== null
                  ? `Win Rate ${trendAnalytics.winRate}% dari ${studentMatches.length} pertandingan`
                  : 'Belum ada riwayat kejuaraan'}
              </p>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 shadow-xs">
              <p className="text-xs font-semibold text-amber-900/80">Perolehan Medali</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                {trendAnalytics.totalMedals} Medali
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {trendAnalytics.totalMedals > 0
                  ? `${trendAnalytics.gold} Emas · ${trendAnalytics.silver} Perak · ${trendAnalytics.bronze} Perunggu`
                  : 'Target podium kejuaraan berikutnya'}
              </p>
            </div>
          </div>

          {/* Chronological Athlete Performance Trend Chart */}
          <div className="bg-white border border-slate-300/90 rounded-xl shadow-xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Tren Perkembangan Skor Latihan — {selectedStudent.fullName}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Grafik kronologis progres sesi ke sesi untuk memantau konsistensi fisik, teknik, kecepatan, dan disiplin atlet.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {trendSeriesMeta.map((series) => {
                  const active = visibleSeries[series.key];
                  return (
                    <button
                      key={series.key}
                      type="button"
                      onClick={() => toggleSeries(series.key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: active ? '#ffffff' : series.color }}
                      />
                      {series.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-6 space-y-5">
              {trendAnalytics.timeline.length > 0 ? (
                <>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={trendAnalytics.timeline}
                        margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="shortDate"
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={{ stroke: '#e2e8f0' }}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[40, 100]}
                          tick={{ fontSize: 11, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderColor: '#e2e8f0',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                          labelFormatter={(_, payload) => {
                            const item = payload?.[0]?.payload as
                              | { date?: string; sessionTitle?: string }
                              | undefined;
                            if (!item) return '';
                            return `${item.date} — ${item.sessionTitle || ''}`;
                          }}
                          formatter={(value, name) => [
                            Number(value ?? 0),
                            trendSeriesMeta.find((s) => s.key === name)?.label || String(name),
                          ]}
                        />
                        {trendSeriesMeta.map((series) =>
                          visibleSeries[series.key] ? (
                            <Line
                              key={series.key}
                              type="monotone"
                              dataKey={series.key}
                              stroke={series.color}
                              strokeWidth={series.key === 'rataRata' ? 2.8 : 2}
                              dot={{ r: 3.5, strokeWidth: 2, fill: '#ffffff' }}
                              activeDot={{ r: 5 }}
                            />
                          ) : null,
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Latest vs Previous Session Aspect Deltas */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
                    {[
                      {
                        label: 'Teknik Terbaru',
                        val: trendAnalytics.latest?.teknik ?? 0,
                        delta: trendAnalytics.metricDeltas.teknik,
                      },
                      {
                        label: 'Stamina Terbaru',
                        val: trendAnalytics.latest?.stamina ?? 0,
                        delta: trendAnalytics.metricDeltas.stamina,
                      },
                      {
                        label: 'Kecepatan Terbaru',
                        val: trendAnalytics.latest?.kecepatan ?? 0,
                        delta: trendAnalytics.metricDeltas.kecepatan,
                      },
                      {
                        label: 'Disiplin Terbaru',
                        val: trendAnalytics.latest?.disiplin ?? 0,
                        delta: trendAnalytics.metricDeltas.disiplin,
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="flex items-baseline justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5"
                      >
                        <span className="text-xs font-medium text-slate-600">{item.label}</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                            {item.val}
                          </span>
                          {item.delta !== null && (
                            <span
                              className={`font-mono tabular-nums text-[11px] font-semibold ${
                                item.delta > 0
                                  ? 'text-emerald-700'
                                  : item.delta < 0
                                  ? 'text-red-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {item.delta > 0 ? `+${item.delta}` : item.delta}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada riwayat skor latihan untuk membentuk grafik tren. Input nilai sesi pertama pada formulir di bawah.
                </div>
              )}
            </div>
          </div>

          {/* Radar Overview (Distinct Box) + Add Training Evaluation Log (Distinct Tinted Form Box) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-white border border-slate-300/90 rounded-xl shadow-xs overflow-hidden flex flex-col">
              <div className="bg-blue-50/70 border-b border-blue-200/80 px-6 py-4">
                <h3 className="text-base font-bold text-slate-900">Profil Radar Performa Latihan</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Rata-rata skor evaluasi latihan {selectedStudent?.fullName}
                </p>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex-1 min-h-[240px]">
                  <ResponsiveContainer width="100%" height={240}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#e2e8f0" />
                      <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: '#334155' }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <Radar
                        dataKey="score"
                        stroke={logoTheme.primary}
                        fill={logoTheme.primary}
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-4 gap-2 pt-4 mt-2 border-t border-slate-100 text-center">
                  {radarData.map((d) => (
                    <div
                      key={d.metric}
                      className="bg-slate-50 border border-slate-200 rounded-lg py-2 px-1"
                    >
                      <p className="text-[11px] font-medium text-slate-600">{d.metric}</p>
                      <p className="font-mono tabular-nums text-sm font-bold text-slate-900 mt-0.5">
                        {d.score}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmitLog}
              className="lg:col-span-7 bg-slate-50/90 border border-slate-300 rounded-xl shadow-xs overflow-hidden flex flex-col"
            >
              <div className="bg-white border-b border-slate-200 px-6 py-4">
                <h3 className="text-base font-bold text-slate-900">Catat Hasil Latihan Atlet</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Input nilai sesi hari ini untuk melacak progres teknik, stamina, kecepatan, dan disiplin.
                </p>
              </div>

              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
                      <input
                        type="date"
                        required
                        value={logDate}
                        onChange={(e) => setLogDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Materi / Sesi Latihan *</label>
                      <input
                        type="text"
                        required
                        value={sessionTitle}
                        onChange={(e) => setSessionTitle(e.target.value)}
                        placeholder="Contoh: Sparring Taktik Ronde 3 & Kecepatan Kaki Depan"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Teknik', val: techniqueScore, set: setTechniqueScore },
                      { label: 'Stamina', val: staminaScore, set: setStaminaScore },
                      { label: 'Kecepatan', val: speedScore, set: setSpeedScore },
                      { label: 'Disiplin', val: disciplineScore, set: setDisciplineScore },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="bg-white border border-slate-200 rounded-lg p-3"
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-slate-700">{item.label}</span>
                          <span className="font-mono tabular-nums font-bold text-blue-700">{item.val}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={item.val}
                          onChange={(e) => item.set(Number(e.target.value))}
                          className="w-full accent-blue-700"
                        />
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan Evaluasi Pelatih</label>
                    <textarea
                      rows={2}
                      value={coachNotes}
                      onChange={(e) => setCoachNotes(e.target.value)}
                      placeholder="Catat poin kuat, koreksi postur, atau target sesi berikutnya..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingLog}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {savingLog ? 'Menyimpan...' : 'Simpan Catatan Latihan'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Athlete SWOT Matrix — Color-Coded Quadrant Containers */}
          <div className="bg-white border border-slate-300/90 rounded-xl shadow-xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Analisa SWOT Atlet — {selectedStudent?.fullName}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Isi manual (1 poin per baris) atau buat otomatis berbasis data latihan &amp; riwayat tanding menggunakan Gemini AI.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleGenerateAISwot}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Menganalisa Gemini AI...' : 'Analisa SWOT dengan Gemini AI'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSwot()}
                  disabled={savingSwot}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingSwot ? 'Menyimpan...' : 'Simpan SWOT'}
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {aiError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {aiError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Strengths Box */}
                <div className="bg-emerald-50/75 border border-emerald-200 rounded-xl p-4 space-y-2">
                  <label className="block text-xs font-bold text-emerald-900">
                    Strengths (Kekuatan Internal)
                  </label>
                  <textarea
                    rows={4}
                    value={strengthsText}
                    onChange={(e) => {
                      setStrengthsText(e.target.value);
                      setSwotSource('manual');
                    }}
                    placeholder="Contoh: Kecepatan tendangan kaki depan unggul..."
                    className="w-full px-3 py-2 bg-white border border-emerald-200 rounded-lg text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                {/* Weaknesses Box */}
                <div className="bg-red-50/75 border border-red-200 rounded-xl p-4 space-y-2">
                  <label className="block text-xs font-bold text-red-900">
                    Weaknesses (Kelemahan Internal)
                  </label>
                  <textarea
                    rows={4}
                    value={weaknessesText}
                    onChange={(e) => {
                      setWeaknessesText(e.target.value);
                      setSwotSource('manual');
                    }}
                    placeholder="Contoh: Guard sisi kiri turun setelah tendangan memutar..."
                    className="w-full px-3 py-2 bg-white border border-red-200 rounded-lg text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-red-600"
                  />
                </div>

                {/* Opportunities Box */}
                <div className="bg-blue-50/75 border border-blue-200 rounded-xl p-4 space-y-2">
                  <label className="block text-xs font-bold text-blue-900">
                    Opportunities (Peluang Prestasi)
                  </label>
                  <textarea
                    rows={4}
                    value={opportunitiesText}
                    onChange={(e) => {
                      setOpportunitiesText(e.target.value);
                      setSwotSource('manual');
                    }}
                    placeholder="Contoh: Potensi medali emas Kejurnas Junior kelas U-58kg..."
                    className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                {/* Threats Box */}
                <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-2">
                  <label className="block text-xs font-bold text-amber-900">
                    Threats (Ancaman &amp; Risiko)
                  </label>
                  <textarea
                    rows={4}
                    value={threatsText}
                    onChange={(e) => {
                      setThreatsText(e.target.value);
                      setSwotSource('manual');
                    }}
                    placeholder="Contoh: Risiko cedera hamstring bila pemulihan kurang..."
                    className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-amber-600"
                  />
                </div>
              </div>

              {/* Action Plan Box */}
              <div className="bg-slate-100/80 border border-slate-300/90 rounded-xl p-4 space-y-2">
                <label className="block text-xs font-bold text-slate-900">
                  Rencana Aksi &amp; Program Pembinaan 4 Minggu
                </label>
                <textarea
                  rows={3}
                  value={actionPlan}
                  onChange={(e) => setActionPlan(e.target.value)}
                  placeholder="Susun target mingguan latihan teknik, fisik, dan sparring..."
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm leading-relaxed text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Historical Training Logs Table */}
          <div className="bg-white border border-slate-300/90 rounded-xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Riwayat Catatan Hasil Latihan ({studentLogs.length})
              </h3>
            </div>
            {studentLogs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Sesi Latihan</th>
                      <th className="py-3 px-4 text-right">Teknik</th>
                      <th className="py-3 px-4 text-right">Stamina</th>
                      <th className="py-3 px-4 text-right">Kecepatan</th>
                      <th className="py-3 px-4 text-right">Disiplin</th>
                      <th className="py-3 px-4">Catatan Pelatih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {studentLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {l.date}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{l.sessionTitle}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {l.techniqueScore}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {l.staminaScore}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {l.speedScore}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {l.disciplineScore}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{l.coachNotes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500">
                Belum ada catatan nilai latihan untuk atlet ini.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

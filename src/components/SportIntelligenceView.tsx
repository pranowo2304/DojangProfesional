import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Crosshair,
  Download,
  ExternalLink,
  MessageCircle,
  Pencil,
  Plus,
  Radio,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  AthleteSwot,
  AttendanceRecord,
  DojangSettings,
  LiveMatch,
  MatchHistoryRecord,
  Rival,
  RIVAL_STANCES,
  RivalSwotAIResponse,
  Student,
  THREAT_LEVELS,
  TrainingLog,
  WEIGHT_CLASSES,
  WhatsAppLog,
} from '../types/dojang';
import {
  buildWhatsAppUrl,
  extractYouTubeEmbedUrl,
  getStudentRegistrationNumber,
  getTodayISO,
} from '../lib/formatters';
import { downloadTacticalBriefPng } from '../lib/analyticsExport';
import { DEFAULT_LOGO_THEME, LogoThemePalette } from '../lib/logoPalette';

interface SportIntelligenceViewProps {
  settings: DojangSettings | null;
  logoTheme?: LogoThemePalette;
  students: Student[];
  rivals: Rival[];
  liveMatches: LiveMatch[];
  trainingLogs: TrainingLog[];
  matchHistory: MatchHistoryRecord[];
  athleteSwots: AthleteSwot[];
  attendance: AttendanceRecord[];
  onAddRival: (
    input: Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string | undefined>;
  onUpdateRival: (
    id: string,
    updates: Partial<Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteRival: (id: string) => Promise<void>;
  onStartLiveMatchFromRival: (rival: Rival) => Promise<void>;
  onLogWhatsApp: (
    input: Omit<WhatsAppLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

export const SportIntelligenceView: React.FC<SportIntelligenceViewProps> = ({
  settings,
  logoTheme = DEFAULT_LOGO_THEME,
  students,
  rivals,
  liveMatches,
  trainingLogs,
  matchHistory,
  athleteSwots,
  attendance,
  onAddRival,
  onUpdateRival,
  onDeleteRival,
  onStartLiveMatchFromRival,
  onLogWhatsApp,
}) => {
  const [selectedRivalId, setSelectedRivalId] = useState<string>(rivals[0]?.id || '');
  const [athleteSearch, setAthleteSearch] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'scouting' | 'h2h'>('scouting');
  const [compareStudentOverrideId, setCompareStudentOverrideId] = useState<string>('');
  const [activeVideoSlot, setActiveVideoSlot] = useState<'primary' | 'secondary'>('primary');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRivalId, setEditingRivalId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [briefToast, setBriefToast] = useState<string | null>(null);

  // Add Rival Form
  const [name, setName] = useState('');
  const [clubOrRegion, setClubOrRegion] = useState('');
  const [weightClass, setWeightClass] = useState<string>('Under 58kg');
  const [stance, setStance] = useState<(typeof RIVAL_STANCES)[number]>('Orthodox (Kiri Depan)');
  const [fightingStyle, setFightingStyle] = useState('');
  const [matchedStudentId, setMatchedStudentId] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [secondaryYoutubeUrl, setSecondaryYoutubeUrl] = useState('');
  const [scoutingNotes, setScoutingNotes] = useState('');
  const [threatLevel, setThreatLevel] = useState<(typeof THREAT_LEVELS)[number]>('Tinggi');

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      map.set(s.id, s);
    }
    return map;
  }, [students]);

  const filteredRivals = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    if (!q) return rivals;
    return rivals.filter((riv) => {
      const linkedStu = riv.matchedStudentId ? studentById.get(riv.matchedStudentId) : undefined;
      const linkedName = (linkedStu?.fullName || '').toLowerCase();
      const matchedName = (riv.matchedStudentName || '').toLowerCase();
      const regNo = linkedStu ? getStudentRegistrationNumber(linkedStu).toLowerCase() : '';
      return linkedName.includes(q) || matchedName.includes(q) || regNo.includes(q);
    });
  }, [rivals, athleteSearch, studentById]);

  const effectiveRivalId = selectedRivalId || filteredRivals[0]?.id || '';
  const selectedRival = useMemo(
    () =>
      filteredRivals.find((r) => r.id === effectiveRivalId) ||
      filteredRivals[0] ||
      null,
    [filteredRivals, effectiveRivalId],
  );

  // Active Dojang Athlete for Head-to-Head Comparison
  const comparedStudent = useMemo(() => {
    if (students.length === 0) return null;
    if (compareStudentOverrideId && studentById.has(compareStudentOverrideId)) {
      return studentById.get(compareStudentOverrideId) || null;
    }
    if (selectedRival?.matchedStudentId && studentById.has(selectedRival.matchedStudentId)) {
      return studentById.get(selectedRival.matchedStudentId) || null;
    }
    if (selectedRival) {
      const sameWeight = students.find((s) => s.weightClass === selectedRival.weightClass);
      if (sameWeight) return sameWeight;
    }
    return students[0] || null;
  }, [students, compareStudentOverrideId, studentById, selectedRival]);

  // Head-to-Head Analytics Computations (100% real data)
  const h2hAnalytics = useMemo(() => {
    if (!selectedRival || !comparedStudent) return null;

    const rivalNameLower = selectedRival.name.trim().toLowerCase();
    const stuMatchesAll = matchHistory.filter((m) => m.studentId === comparedStudent.id);
    const stuWins = stuMatchesAll.filter((m) => m.result === 'Menang').length;
    const stuLosses = stuMatchesAll.filter((m) => m.result === 'Kalah').length;
    const winRate = stuMatchesAll.length > 0 ? Math.round((stuWins / stuMatchesAll.length) * 100) : null;
    const medals = stuMatchesAll.filter(
      (m) =>
        m.achievement === 'Medali Emas' ||
        m.achievement === 'Medali Perak' ||
        m.achievement === 'Medali Perunggu',
    ).length;

    // Direct H2H from matchHistory
    const directHistory = stuMatchesAll.filter((m) =>
      m.opponentName.toLowerCase().includes(rivalNameLower),
    );
    const h2hWins = directHistory.filter((m) => m.result === 'Menang').length;
    const h2hLosses = directHistory.filter((m) => m.result === 'Kalah').length;

    // Related liveMatches (first exact matchup, fallback to any bout vs this rival)
    const exactLiveMatches = liveMatches.filter(
      (lm) =>
        lm.hongName.toLowerCase().includes(rivalNameLower) &&
        (lm.studentId === comparedStudent.id ||
          lm.chungName.toLowerCase().includes(comparedStudent.fullName.toLowerCase())),
    );
    const anyRivalLiveMatches = liveMatches.filter((lm) =>
      lm.hongName.toLowerCase().includes(rivalNameLower),
    );
    const scopedLiveMatches = exactLiveMatches.length > 0 ? exactLiveMatches : anyRivalLiveMatches;
    const isExactLiveScope = exactLiveMatches.length > 0;

    let chungScore = 0;
    let hongScore = 0;
    let chungBody = 0;
    let hongBody = 0;
    let chungHead = 0;
    let hongHead = 0;
    let chungPunch = 0;
    let hongPunch = 0;
    let chungGamJeom = 0;
    let hongGamJeom = 0;
    let chungAttempts = 0;
    let hongAttempts = 0;

    for (const lm of scopedLiveMatches) {
      chungScore += lm.chungScore || 0;
      hongScore += lm.hongScore || 0;
      chungBody += lm.chungBodyKicks || 0;
      hongBody += lm.hongBodyKicks || 0;
      chungHead += lm.chungHeadKicks || 0;
      hongHead += lm.hongHeadKicks || 0;
      chungPunch += lm.chungPunches || 0;
      hongPunch += lm.hongPunches || 0;
      chungGamJeom += lm.chungGamJeom || 0;
      hongGamJeom += lm.hongGamJeom || 0;
      chungAttempts += lm.chungAttempts || 0;
      hongAttempts += lm.hongAttempts || 0;
    }

    const chungHits = chungBody + chungHead + chungPunch;
    const hongHits = hongBody + hongHead + hongPunch;
    const chungAccuracy = chungAttempts > 0 ? Math.round((chungHits / chungAttempts) * 100) : null;
    const hongAccuracy = hongAttempts > 0 ? Math.round((hongHits / hongAttempts) * 100) : null;

    const liveComparisonChart = [
      { metric: 'Total Skor', atlet: chungScore, rival: hongScore },
      { metric: 'Body Kick', atlet: chungBody, rival: hongBody },
      { metric: 'Head Kick', atlet: chungHead, rival: hongHead },
      { metric: 'Pukulan', atlet: chungPunch, rival: hongPunch },
      { metric: 'Gam-jeom', atlet: chungGamJeom, rival: hongGamJeom },
    ];

    // Athlete training readiness & attendance
    const stuLogs = trainingLogs.filter((l) => l.studentId === comparedStudent.id);
    const avgOf = (key: 'techniqueScore' | 'staminaScore' | 'speedScore' | 'disciplineScore') =>
      stuLogs.length > 0
        ? Math.round(stuLogs.reduce((acc, item) => acc + item[key], 0) / stuLogs.length)
        : 0;

    const readinessBars = [
      { metric: 'Teknik', score: avgOf('techniqueScore') },
      { metric: 'Stamina', score: avgOf('staminaScore') },
      { metric: 'Kecepatan', score: avgOf('speedScore') },
      { metric: 'Disiplin', score: avgOf('disciplineScore') },
    ];
    const avgTrainingOverall =
      stuLogs.length > 0
        ? Number(
            (
              (avgOf('techniqueScore') +
                avgOf('staminaScore') +
                avgOf('speedScore') +
                avgOf('disciplineScore')) /
              4
            ).toFixed(1),
          )
        : null;

    const stuAttendance = attendance.filter((a) => a.studentId === comparedStudent.id);
    const presentCount = stuAttendance.filter((a) => a.status === 'Hadir').length;
    const attendanceRate =
      stuAttendance.length > 0 ? Math.round((presentCount / stuAttendance.length) * 100) : null;

    const studentSwot = athleteSwots.find((sw) => sw.studentId === comparedStudent.id) || null;
    const weightClassMatch =
      comparedStudent.weightClass.trim().toLowerCase() ===
      selectedRival.weightClass.trim().toLowerCase();

    return {
      stuMatchesAllCount: stuMatchesAll.length,
      stuWins,
      stuLosses,
      winRate,
      medals,
      directHistory,
      h2hWins,
      h2hLosses,
      scopedLiveMatches,
      isExactLiveScope,
      chungScore,
      hongScore,
      chungAccuracy,
      hongAccuracy,
      liveComparisonChart,
      stuLogsCount: stuLogs.length,
      readinessBars,
      avgTrainingOverall,
      attendanceCount: stuAttendance.length,
      presentCount,
      attendanceRate,
      studentSwot,
      weightClassMatch,
    };
  }, [selectedRival, comparedStudent, matchHistory, liveMatches, trainingLogs, attendance, athleteSwots]);

  const activeYoutubeRaw =
    activeVideoSlot === 'secondary' && selectedRival?.secondaryYoutubeUrl
      ? selectedRival.secondaryYoutubeUrl
      : selectedRival?.youtubeUrl;

  const embedUrl = extractYouTubeEmbedUrl(activeYoutubeRaw);

  const handleSelectRival = (id: string) => {
    setSelectedRivalId(id);
    setCompareStudentOverrideId('');
    setActiveVideoSlot('primary');
    setNotesDraft(null);
    setAiError(null);
  };

  const resetRivalForm = () => {
    setEditingRivalId(null);
    setName('');
    setClubOrRegion('');
    setWeightClass('Under 58kg');
    setStance('Orthodox (Kiri Depan)');
    setFightingStyle('');
    setMatchedStudentId('');
    setYoutubeUrl('');
    setSecondaryYoutubeUrl('');
    setScoutingNotes('');
    setThreatLevel('Tinggi');
  };

  const startEditRival = (riv: Rival) => {
    setEditingRivalId(riv.id);
    setName(riv.name);
    setClubOrRegion(riv.clubOrRegion);
    setWeightClass(riv.weightClass);
    setStance(riv.stance);
    setFightingStyle(riv.fightingStyle);
    setMatchedStudentId(riv.matchedStudentId || '');
    setYoutubeUrl(riv.youtubeUrl || '');
    setSecondaryYoutubeUrl(riv.secondaryYoutubeUrl || '');
    setScoutingNotes(riv.scoutingNotes || '');
    setThreatLevel(riv.threatLevel);
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRivalFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !fightingStyle.trim()) return;
    const matchedStu = students.find((s) => s.id === matchedStudentId);

    setSubmitting(true);
    try {
      if (editingRivalId) {
        await onUpdateRival(editingRivalId, {
          name: name.trim(),
          clubOrRegion: clubOrRegion.trim() || 'Kontingen Lawan',
          weightClass,
          stance,
          fightingStyle: fightingStyle.trim(),
          matchedStudentId: matchedStu?.id || '',
          matchedStudentName: matchedStu?.fullName || '',
          youtubeUrl: youtubeUrl.trim(),
          secondaryYoutubeUrl: secondaryYoutubeUrl.trim(),
          scoutingNotes: scoutingNotes.trim(),
          threatLevel,
        });
        setNotesDraft(null);
      } else {
        const createdId = await onAddRival({
          name: name.trim(),
          clubOrRegion: clubOrRegion.trim() || 'Kontingen Lawan',
          weightClass,
          stance,
          fightingStyle: fightingStyle.trim(),
          matchedStudentId: matchedStu?.id,
          matchedStudentName: matchedStu?.fullName,
          youtubeUrl: youtubeUrl.trim() || undefined,
          secondaryYoutubeUrl: secondaryYoutubeUrl.trim() || undefined,
          scoutingNotes: scoutingNotes.trim() || undefined,
          threatLevel,
        });
        if (createdId) {
          handleSelectRival(createdId);
        }
      }
      resetRivalForm();
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedRival || notesDraft === null) return;
    setSavingNotes(true);
    try {
      await onUpdateRival(selectedRival.id, { scoutingNotes: notesDraft });
      setNotesDraft(null);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRunGeminiSwot = async () => {
    if (!selectedRival) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const matchedStudent = students.find((s) => s.id === selectedRival.matchedStudentId) || null;
      const relatedLive = liveMatches.find((m) =>
        m.hongName.toLowerCase().includes(selectedRival.name.toLowerCase()),
      );
      const liveMatchSummary = relatedLive
        ? `Skor Live Terakhir (${relatedLive.tournamentName}): ${relatedLive.chungName} ${relatedLive.chungScore} vs ${relatedLive.hongName} ${relatedLive.hongScore}. Rival Head Kicks: ${relatedLive.hongHeadKicks || 0}, Body Kicks: ${relatedLive.hongBodyKicks || 0}, Gam-jeom: ${relatedLive.hongGamJeom || 0}.`
        : '';

      const res = await fetch('/api/gemini/swot-rival', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rivalName: selectedRival.name,
          clubOrRegion: selectedRival.clubOrRegion,
          weightClass: selectedRival.weightClass,
          stance: selectedRival.stance,
          fightingStyle: selectedRival.fightingStyle,
          threatLevel: selectedRival.threatLevel,
          youtubeUrl: selectedRival.youtubeUrl,
          scoutingNotes: notesDraft !== null ? notesDraft : selectedRival.scoutingNotes,
          matchedStudent,
          liveMatchSummary,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menjalankan analisa SWOT Gemini AI.');
      }

      const aiResult = data as RivalSwotAIResponse;
      await onUpdateRival(selectedRival.id, {
        scoutingNotes: notesDraft !== null ? notesDraft : selectedRival.scoutingNotes,
        aiSwotStrengths: aiResult.strengths || [],
        aiSwotWeaknesses: aiResult.weaknesses || [],
        aiSwotOpportunities: aiResult.opportunities || [],
        aiSwotThreats: aiResult.threats || [],
        aiGameplan: aiResult.tacticalGameplan || '',
        aiRecommendedDrills: aiResult.recommendedDrills || [],
      });
      setNotesDraft(null);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisa rival.');
    } finally {
      setAiLoading(false);
    }
  };

  const dojangName = settings?.dojangName || 'Dojang Koryo Nusantara';
  const headCoach = settings?.headCoach || 'Sabeum Pelatih';

  const whatsappBriefMessage = useMemo(() => {
    if (!selectedRival || !comparedStudent || !h2hAnalytics) return '';
    const h2hText =
      h2hAnalytics.directHistory.length > 0
        ? `${h2hAnalytics.h2hWins} Menang - ${h2hAnalytics.h2hLosses} Kalah`
        : 'Belum ada pertemuan langsung tercatat';
    const weaknesses = (selectedRival.aiSwotWeaknesses || []).slice(0, 3);
    const drills = (selectedRival.aiRecommendedDrills || []).slice(0, 3);

    const lines = [
      `Halo ${comparedStudent.fullName},`,
      `Berikut *Brief Taktis Head-to-Head* dari ${dojangName}:`,
      '',
      `*Rival*: ${selectedRival.name} (${selectedRival.clubOrRegion})`,
      `*Kelas / Stance*: ${selectedRival.weightClass} · ${selectedRival.stance}`,
      `*Gaya Bertarung*: ${selectedRival.fightingStyle}`,
      `*Rekor H2H*: ${h2hText}`,
    ];
    if (weaknesses.length > 0) {
      lines.push('', '*Celah Rival yang Harus Dieksploitasi:*');
      weaknesses.forEach((w) => lines.push(`- ${w}`));
    }
    if (selectedRival.aiGameplan) {
      lines.push('', '*Gameplan Utama:*', selectedRival.aiGameplan.slice(0, 380));
    }
    if (drills.length > 0) {
      lines.push('', '*Fokus Drill Persiapan:*');
      drills.forEach((d, idx) => lines.push(`${idx + 1}. ${d}`));
    }
    lines.push('', `Tetap disiplin di matras! — ${headCoach}`);
    return lines.join('\n');
  }, [selectedRival, comparedStudent, h2hAnalytics, dojangName, headCoach]);

  const handleDownloadBriefPng = async () => {
    if (!selectedRival || !comparedStudent || !h2hAnalytics) return;
    setExportingPng(true);
    try {
      const h2hSummary =
        h2hAnalytics.directHistory.length > 0
          ? `Rekor H2H Resmi: ${h2hAnalytics.h2hWins}M - ${h2hAnalytics.h2hLosses}K (${h2hAnalytics.directHistory.length} laga)`
          : 'Rekor H2H Resmi: Belum ada pertemuan langsung tercatat';
      const liveStatsSummary =
        h2hAnalytics.scopedLiveMatches.length > 0
          ? `Live Tracker (${h2hAnalytics.scopedLiveMatches.length} laga): Chung ${h2hAnalytics.chungScore} vs Hong ${h2hAnalytics.hongScore}${
              h2hAnalytics.chungAccuracy !== null ? ` · Akurasi ${h2hAnalytics.chungAccuracy}% vs ${h2hAnalytics.hongAccuracy ?? 0}%` : ''
            }`
          : undefined;

      await downloadTacticalBriefPng({
        dojangName,
        headCoach,
        logoUrl: settings?.logoUrl,
        athlete: {
          id: comparedStudent.id,
          registrationNumber: comparedStudent.registrationNumber,
          joinDate: comparedStudent.joinDate,
          fullName: comparedStudent.fullName,
          beltRank: comparedStudent.beltRank,
          weightClass: comparedStudent.weightClass,
          weightKg: comparedStudent.weightKg,
          heightCm: comparedStudent.heightCm,
          winRateLabel:
            h2hAnalytics.winRate !== null
              ? `${h2hAnalytics.winRate}% (${h2hAnalytics.stuWins}M-${h2hAnalytics.stuLosses}K)`
              : 'Belum ada laga',
          avgScoreLabel:
            h2hAnalytics.avgTrainingOverall !== null
              ? `${h2hAnalytics.avgTrainingOverall}/100`
              : '-',
          attendanceLabel:
            h2hAnalytics.attendanceRate !== null ? `${h2hAnalytics.attendanceRate}%` : '-',
        },
        rival: {
          name: selectedRival.name,
          clubOrRegion: selectedRival.clubOrRegion,
          weightClass: selectedRival.weightClass,
          stance: selectedRival.stance,
          fightingStyle: selectedRival.fightingStyle,
          threatLevel: selectedRival.threatLevel,
        },
        h2hSummary,
        liveStatsSummary,
        athleteStrengths: h2hAnalytics.studentSwot?.strengths || [],
        rivalWeaknesses: selectedRival.aiSwotWeaknesses || [],
        rivalThreats: selectedRival.aiSwotThreats || [],
        gameplan: selectedRival.aiGameplan || '',
        drills: selectedRival.aiRecommendedDrills || [],
        themeColors: {
          primary: logoTheme.primary,
          secondary: logoTheme.secondary,
          dark: logoTheme.dark,
        },
      });
      setBriefToast('Kartu Brief Taktis PNG berhasil diunduh.');
      setTimeout(() => setBriefToast(null), 3000);
    } finally {
      setExportingPng(false);
    }
  };

  const handleLogWhatsAppBrief = async () => {
    if (!comparedStudent || !whatsappBriefMessage) return;
    await onLogWhatsApp({
      recipientName: comparedStudent.fullName,
      phone: comparedStudent.whatsapp,
      category: 'Info Kejuaraan',
      messagePreview: whatsappBriefMessage.slice(0, 320),
      sentDate: getTodayISO(),
    });
    setBriefToast('Log pengiriman Brief Taktis WhatsApp tercatat.');
    setTimeout(() => setBriefToast(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="bg-white border-2 border-slate-300 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            list="sport-intel-athletes"
            value={athleteSearch}
            onChange={(e) => setAthleteSearch(e.target.value)}
            placeholder="Cari nama atlet dojang..."
            aria-label="Cari rival berdasarkan nama atlet dojang"
            className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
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
          <datalist id="sport-intel-athletes">
            {students.map((s) => (
              <option key={s.id} value={s.fullName} />
            ))}
          </datalist>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showAddForm) {
              resetRivalForm();
              setShowAddForm(false);
            } else {
              resetRivalForm();
              setShowAddForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? 'Tutup Form Rival' : 'Tambah Profil Rival'}
        </button>
      </div>

      {/* Add / Edit Rival Form */}
      {showAddForm && (
        <form
          onSubmit={handleRivalFormSubmit}
          className="bg-white border-2 border-indigo-400 rounded-xl overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 bg-indigo-50/80 border-b border-indigo-200">
            <h3 className="text-base font-bold text-indigo-950">
              {editingRivalId
                ? 'Edit Profil Rival & Tautan Video YouTube'
                : 'Tambah Data Rival & Tautan Video YouTube'}
            </h3>
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Atlet Rival *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Reza Fahlevi"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Dojang / Provinsi / Kontingen *</label>
                <input
                  type="text"
                  required
                  value={clubOrRegion}
                  onChange={(e) => setClubOrRegion(e.target.value)}
                  placeholder="Contoh: Pelatda Jawa Tengah"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas Berat</label>
                <select
                  value={weightClass}
                  onChange={(e) => setWeightClass(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {WEIGHT_CLASSES.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Stance Dominan</label>
                <select
                  value={stance}
                  onChange={(e) => setStance(e.target.value as (typeof RIVAL_STANCES)[number])}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {RIVAL_STANCES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Gaya Bertarung *</label>
                <input
                  type="text"
                  required
                  value={fightingStyle}
                  onChange={(e) => setFightingStyle(e.target.value)}
                  placeholder="Contoh: Counter-Fighter & Turning Back Kick"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Tingkat Ancaman</label>
                <select
                  value={threatLevel}
                  onChange={(e) => setThreatLevel(e.target.value as (typeof THREAT_LEVELS)[number])}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {THREAT_LEVELS.map((tl) => (
                    <option key={tl} value={tl}>
                      {tl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Pasangkan dengan Atlet Dojang</label>
                <select
                  value={matchedStudentId}
                  onChange={(e) => setMatchedStudentId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="">-- Opsional --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.weightClass})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">URL Video YouTube Utama</label>
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">URL Video YouTube Ke-2 (Opsional)</label>
                <input
                  type="url"
                  value={secondaryYoutubeUrl}
                  onChange={(e) => setSecondaryYoutubeUrl(e.target.value)}
                  placeholder="https://youtu.be/..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Catatan Observasi Scouting &amp; Timestamp Video
              </label>
              <textarea
                rows={3}
                value={scoutingNotes}
                onChange={(e) => setScoutingNotes(e.target.value)}
                placeholder="Contoh: 01:12 sering memakai cut kick kaki depan, guard kanan turun setelah meleset, dominan di ronde 2..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  resetRivalForm();
                  setShowAddForm(false);
                }}
                className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                {submitting
                  ? 'Menyimpan...'
                  : editingRivalId
                  ? 'Simpan Perubahan'
                  : 'Simpan Profil Rival'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Split Console: Rival List + Scouting & Head-to-Head */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rival Directory */}
        <div className="lg:col-span-4 bg-white border-2 border-indigo-400 rounded-xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-indigo-50/85 border-b border-indigo-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-indigo-950">
              Daftar Rival Terpantau ({filteredRivals.length})
            </h3>
            {athleteSearch.trim() && (
              <span className="text-[11px] text-indigo-800 font-semibold truncate">
                Atlet: {athleteSearch.trim()}
              </span>
            )}
          </div>
          {filteredRivals.length > 0 ? (
            <div className="divide-y divide-indigo-100">
              {filteredRivals.map((riv) => {
                const isSelected = riv.id === selectedRival?.id;
                const threatColor =
                  riv.threatLevel === 'Kritis'
                    ? 'text-red-700'
                    : riv.threatLevel === 'Tinggi'
                    ? 'text-amber-700'
                    : 'text-slate-600';

                return (
                  <button
                    key={riv.id}
                    type="button"
                    onClick={() => handleSelectRival(riv.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-100/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{riv.name}</p>
                      <span className={`text-xs font-semibold shrink-0 ${threatColor}`}>
                        {riv.threatLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {riv.clubOrRegion} · {riv.weightClass}
                    </p>
                    <p className="text-xs text-slate-700 mt-1 truncate">{riv.fightingStyle}</p>
                    {riv.matchedStudentName && (
                      <p className="text-[11px] text-indigo-800 font-semibold mt-1.5">
                        Matchup vs {riv.matchedStudentName}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-12 px-5 text-center text-xs text-slate-500 space-y-2">
              <p>
                {athleteSearch.trim()
                  ? `Tidak ada rival yang dipasangkan dengan atlet dojang "${athleteSearch.trim()}".`
                  : 'Belum ada rival terdaftar. Klik "Tambah Profil Rival" untuk memulai scouting.'}
              </p>
              {athleteSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setAthleteSearch('')}
                  className="text-xs font-medium text-indigo-700 hover:underline cursor-pointer"
                >
                  Reset Pencarian
                </button>
              )}
            </div>
          )}
        </div>

        {/* Selected Rival Detail Console */}
        <div className="lg:col-span-8 space-y-6">
          {selectedRival ? (
            <>
              {/* Rival Summary Header + View Tabs */}
              <div className="bg-white border-2 border-[#2563EB] rounded-xl overflow-hidden shadow-xs">
                <div className="px-6 py-5 bg-sky-50/75 border-b border-sky-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{selectedRival.clubOrRegion}</span>
                      <span>·</span>
                      <span>{selectedRival.weightClass}</span>
                      <span>·</span>
                      <span>{selectedRival.stance}</span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          selectedRival.threatLevel === 'Kritis' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        Ancaman {selectedRival.threatLevel}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-950 mt-1">{selectedRival.name}</h2>
                    <p className="text-sm text-slate-700 mt-0.5">{selectedRival.fightingStyle}</p>
                    {selectedRival.matchedStudentName && (
                      <p className="text-xs font-semibold text-[#1D4ED8] mt-1">
                        Dipasangkan melawan atlet dojang: {selectedRival.matchedStudentName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => startEditRival(selectedRival)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 border border-slate-300 text-slate-700 hover:text-blue-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Rival
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLiveMatchFromRival(selectedRival)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Radio className="w-3.5 h-3.5 text-red-600" />
                      Mulai Live Tracker
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRival(selectedRival.id);
                        setSelectedRivalId('');
                      }}
                      className="p-2 bg-white/80 hover:bg-white border border-slate-200 text-slate-500 hover:text-red-600 rounded-lg cursor-pointer"
                      aria-label="Hapus rival"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  {/* Mode Switcher: Scouting Video/SWOT vs Head-to-Head Matchup */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setDetailTab('scouting')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          detailTab === 'scouting'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Video className="w-3.5 h-3.5" />
                        Scouting &amp; SWOT AI
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailTab('h2h')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          detailTab === 'h2h'
                            ? 'bg-white text-blue-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Analitik Head-to-Head
                      </button>
                    </div>

                    {briefToast && (
                      <span className="text-xs font-medium text-emerald-700">{briefToast}</span>
                    )}
                  </div>

                  {/* TAB 1: Scouting Video + Notes */}
                  {detailTab === 'scouting' && (
                    <div className="space-y-5">
                      {/* YouTube Video Embed Block */}
                      <div className="p-4 rounded-xl border-2 border-rose-400 bg-rose-50/30 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs font-bold text-rose-950">
                            <Video className="w-4 h-4 text-rose-600" />
                            <span>Video Pertandingan Rival (YouTube Embed)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {selectedRival.secondaryYoutubeUrl && (
                              <div className="flex items-center gap-1 p-0.5 bg-white border border-rose-200 rounded-md">
                                <button
                                  type="button"
                                  onClick={() => setActiveVideoSlot('primary')}
                                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                                    activeVideoSlot === 'primary'
                                      ? 'bg-rose-600 text-white shadow-xs'
                                      : 'text-slate-700 hover:text-slate-900'
                                  }`}
                                >
                                  Video 1
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveVideoSlot('secondary')}
                                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                                    activeVideoSlot === 'secondary'
                                      ? 'bg-rose-600 text-white shadow-xs'
                                      : 'text-slate-700 hover:text-slate-900'
                                  }`}
                                >
                                  Video 2
                                </button>
                              </div>
                            )}
                            {activeYoutubeRaw && (
                              <a
                                href={activeYoutubeRaw}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                              >
                                Buka YouTube
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        {embedUrl ? (
                          <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-950 border border-rose-200">
                            <iframe
                              src={embedUrl}
                              title={`Video Pertandingan ${selectedRival.name}`}
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : (
                          <div className="aspect-video w-full rounded-lg bg-white border border-dashed border-rose-300 flex flex-col items-center justify-center p-6 text-center">
                            <Video className="w-7 h-7 text-rose-300 mb-2" />
                            <p className="text-sm font-medium text-slate-700">Belum ada tautan YouTube valid</p>
                            <p className="text-xs text-slate-500 mt-1 max-w-md">
                              Tempel tautan YouTube pertandingan lawan (format youtube.com/watch?v=... atau youtu.be/...) agar dapat diputar langsung di sini.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Coach Video Scouting Notes Block */}
                      <div className="p-4 rounded-xl border-2 border-amber-400 bg-amber-50/40 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-amber-950">
                            Catatan Scouting Video Pelatih (Masukan untuk Gemini AI)
                          </label>
                          {notesDraft !== null && (
                            <button
                              type="button"
                              onClick={handleSaveNotes}
                              disabled={savingNotes}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 hover:text-amber-700 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              {savingNotes ? 'Menyimpan...' : 'Simpan Catatan'}
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          value={notesDraft !== null ? notesDraft : selectedRival.scoutingNotes || ''}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          placeholder="Catat kebiasaan lawan dari video YouTube (mis. tendangan favorit, celah guard, pola ronde ke-3)..."
                          className="w-full px-3 py-2 bg-white border border-amber-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* TAB 2: Head-to-Head Matchup Controls + Brief Export */}
                  {detailTab === 'h2h' && (
                    <div className="space-y-5">
                      {comparedStudent && h2hAnalytics ? (
                        <>
                          {/* Matchup Simulator Selector + Export Actions */}
                          <div className="p-4 rounded-xl border-2 border-sky-300 bg-sky-50/45 flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div className="flex-1 min-w-[220px]">
                              <label className="block text-xs font-semibold text-sky-950 mb-1.5">
                                Bandingkan dengan Atlet Dojang (Simulasi Matchup)
                              </label>
                              <select
                                value={comparedStudent.id}
                                onChange={(e) => setCompareStudentOverrideId(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-sky-300 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:border-blue-600"
                              >
                                {students.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.fullName} — {s.weightClass} ({s.beltRank})
                                    {s.id === selectedRival.matchedStudentId ? ' [Matchup Utama]' : ''}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <button
                                type="button"
                                onClick={handleDownloadBriefPng}
                                disabled={exportingPng}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                {exportingPng ? 'Menyiapkan PNG...' : 'Unduh Brief Taktis (PNG)'}
                              </button>
                              <a
                                href={buildWhatsAppUrl(comparedStudent.whatsapp, whatsappBriefMessage)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={handleLogWhatsAppBrief}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Kirim Brief ke WA Atlet
                              </a>
                            </div>
                          </div>

                          {/* Chung vs Hong Comparison Matrix */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Chung — Atlet Dojang */}
                            <div className="p-4 rounded-xl bg-blue-50/55 border-2 border-[#2563EB] space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold tracking-wide text-[#1E40AF] uppercase">
                                  Chung · Atlet Dojang
                                </span>
                                <span className="font-mono tabular-nums text-[11px] text-slate-600 font-medium">
                                  {getStudentRegistrationNumber(comparedStudent)}
                                </span>
                              </div>
                              <div>
                                <p className="text-base font-bold text-slate-900">
                                  {comparedStudent.fullName}
                                </p>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {comparedStudent.beltRank} · {comparedStudent.category}
                                </p>
                              </div>
                              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2.5 border-t border-blue-200 text-xs">
                                <div>
                                  <dt className="text-slate-600">Kelas Berat</dt>
                                  <dd className="font-semibold text-slate-900 mt-0.5">
                                    {comparedStudent.weightClass}
                                    <span
                                      className={`block text-[11px] font-medium ${
                                        h2hAnalytics.weightClassMatch
                                          ? 'text-emerald-700'
                                          : 'text-amber-700'
                                      }`}
                                    >
                                      {h2hAnalytics.weightClassMatch
                                        ? 'Sesuai kelas rival'
                                        : 'Beda kelas berat'}
                                    </span>
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-slate-600">Postur Fisik</dt>
                                  <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                                    {comparedStudent.heightCm ? `${comparedStudent.heightCm} cm` : '-'} /{' '}
                                    {comparedStudent.weightKg ? `${comparedStudent.weightKg} kg` : '-'}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-slate-600">Win Rate &amp; Medali</dt>
                                  <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                                    {h2hAnalytics.winRate !== null
                                      ? `${h2hAnalytics.winRate}% (${h2hAnalytics.stuWins}M-${h2hAnalytics.stuLosses}K)`
                                      : 'Belum ada laga'}
                                    <span className="block font-sans text-[11px] text-slate-600 font-normal">
                                      {h2hAnalytics.medals} podium medali
                                    </span>
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-slate-600">Kesiapan Latihan</dt>
                                  <dd className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                                    {h2hAnalytics.avgTrainingOverall !== null
                                      ? `${h2hAnalytics.avgTrainingOverall} / 100`
                                      : '-'}
                                    <span className="block font-sans text-[11px] text-slate-600 font-normal">
                                      Kehadiran:{' '}
                                      {h2hAnalytics.attendanceRate !== null
                                        ? `${h2hAnalytics.attendanceRate}%`
                                        : '-'}
                                    </span>
                                  </dd>
                                </div>
                              </dl>
                            </div>

                            {/* Hong — Rival */}
                            <div className="p-4 rounded-xl bg-red-50/50 border-2 border-red-400 space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold tracking-wide text-red-700 uppercase">
                                  Hong · Profil Rival
                                </span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    selectedRival.threatLevel === 'Kritis'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  Ancaman {selectedRival.threatLevel}
                                </span>
                              </div>
                              <div>
                                <p className="text-base font-bold text-slate-900">
                                  {selectedRival.name}
                                </p>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {selectedRival.clubOrRegion}
                                </p>
                              </div>
                              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2.5 border-t border-red-200 text-xs">
                                <div>
                                  <dt className="text-slate-600">Kelas Berat</dt>
                                  <dd className="font-semibold text-slate-900 mt-0.5">
                                    {selectedRival.weightClass}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-slate-600">Stance Dominan</dt>
                                  <dd className="font-semibold text-slate-900 mt-0.5">
                                    {selectedRival.stance}
                                  </dd>
                                </div>
                                <div className="col-span-2">
                                  <dt className="text-slate-600">Gaya Bertarung Utama</dt>
                                  <dd className="font-medium text-slate-900 mt-0.5">
                                    {selectedRival.fightingStyle}
                                  </dd>
                                </div>
                                <div className="col-span-2">
                                  <dt className="text-slate-600">Rekor Pertemuan Langsung (H2H)</dt>
                                  <dd className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                                    {h2hAnalytics.directHistory.length > 0
                                      ? `${comparedStudent.fullName.split(' ')[0]} ${h2hAnalytics.h2hWins} — ${h2hAnalytics.h2hLosses} ${selectedRival.name.split(' ')[0]} (${h2hAnalytics.directHistory.length} laga resmi)`
                                      : '0 — 0 (Belum ada pertemuan resmi tercatat)'}
                                  </dd>
                                </div>
                              </dl>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="py-10 text-center text-xs text-slate-500">
                          Tambahkan siswa terlebih dahulu pada modul Registrasi &amp; Siswa untuk menjalankan analitik Head-to-Head.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* TAB 1 SECOND CARD: Gemini AI SWOT Analysis Panel */}
              {detailTab === 'scouting' && (
                <div className="bg-white border-2 border-purple-400 rounded-xl overflow-hidden shadow-xs">
                  <div className="px-6 py-4 bg-purple-50/80 border-b border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-purple-950">
                        Analisa SWOT Rival &amp; Gameplan Taktis (Gemini AI)
                      </h3>
                      <p className="text-xs text-purple-900/75 mt-0.5">
                        Menghasilkan pemetaan SWOT, strategi per ronde, dan menu drill persiapan otomatis dari data scouting.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRunGeminiSwot}
                      disabled={aiLoading}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      {aiLoading ? 'Menganalisa dengan Gemini AI...' : 'Analisa SWOT Rival (Gemini AI)'}
                    </button>
                  </div>

                  <div className="p-6 space-y-5">
                    {aiError && (
                      <div className="p-3.5 bg-red-50 border-2 border-red-300 rounded-lg text-xs text-red-700">
                        {aiError}
                      </div>
                    )}

                    {(selectedRival.aiSwotStrengths?.length || 0) > 0 ? (
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-emerald-50/60 border-2 border-emerald-400">
                            <p className="text-xs font-bold text-emerald-900 mb-2">
                              Strengths (Kekuatan Rival)
                            </p>
                            <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                              {(selectedRival.aiSwotStrengths || []).map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-4 rounded-xl bg-red-50/60 border-2 border-red-400">
                            <p className="text-xs font-bold text-red-900 mb-2">
                              Weaknesses (Celah &amp; Kelemahan Rival)
                            </p>
                            <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                              {(selectedRival.aiSwotWeaknesses || []).map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-4 rounded-xl bg-sky-50/70 border-2 border-sky-400">
                            <p className="text-xs font-bold text-sky-950 mb-2">
                              Opportunities (Peluang Poin Atlet Kita)
                            </p>
                            <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                              {(selectedRival.aiSwotOpportunities || []).map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-4 rounded-xl bg-amber-50/65 border-2 border-amber-400">
                            <p className="text-xs font-bold text-amber-950 mb-2">
                              Threats (Ancaman &amp; Jebakan Rival)
                            </p>
                            <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                              {(selectedRival.aiSwotThreats || []).map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {selectedRival.aiGameplan && (
                          <div className="p-4 rounded-xl bg-indigo-50/55 border-2 border-indigo-400">
                            <p className="text-xs font-bold text-indigo-950 mb-2">
                              Strategi Bertanding (Gameplan per Ronde)
                            </p>
                            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                              {selectedRival.aiGameplan}
                            </p>
                          </div>
                        )}

                        {(selectedRival.aiRecommendedDrills?.length || 0) > 0 && (
                          <div className="p-4 rounded-xl bg-teal-50/55 border-2 border-teal-400">
                            <p className="text-xs font-bold text-teal-950 mb-2">
                              Rekomendasi Drill Latihan Anti-Rival
                            </p>
                            <ol className="space-y-1.5 text-xs text-slate-800">
                              {(selectedRival.aiRecommendedDrills || []).map((d, idx) => (
                                <li key={idx} className="flex items-start gap-2.5">
                                  <span className="font-mono tabular-nums text-teal-800 font-bold">
                                    {String(idx + 1).padStart(2, '0')}.
                                  </span>
                                  <span>{d}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-sm text-slate-500">
                        Belum ada analisa SWOT Gemini AI untuk rival ini. Klik tombol &ldquo;Analisa SWOT Rival (Gemini AI)&rdquo; di atas.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2 SECOND & THIRD CARDS: Live Kyorugi Chart + Tactical Counter Matrix + Direct H2H Table */}
              {detailTab === 'h2h' && comparedStudent && h2hAnalytics && (
                <>
                  {/* Live Kyorugi Head-to-Head Metrics Chart */}
                  <div className="bg-white border-2 border-teal-400 rounded-xl overflow-hidden shadow-xs">
                    <div className="px-6 py-4 bg-teal-50/75 border-b border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-teal-950">
                          Komparasi Statistik Kyorugi &amp; Kesiapan Pertandingan
                        </h3>
                        <p className="text-xs text-teal-900/75 mt-0.5">
                          {h2hAnalytics.scopedLiveMatches.length > 0
                            ? h2hAnalytics.isExactLiveScope
                              ? `Agregasi ${h2hAnalytics.scopedLiveMatches.length} laga Live Tracker antara ${comparedStudent.fullName} vs ${selectedRival.name}`
                              : `Agregasi ${h2hAnalytics.scopedLiveMatches.length} laga Live Tracker yang melibatkan rival ${selectedRival.name}`
                            : 'Belum ada data Live Match Tracker melawan rival ini — menampilkan profil kesiapan latihan atlet dojang.'}
                        </p>
                      </div>
                      {h2hAnalytics.scopedLiveMatches.length > 0 && (
                        <div className="flex items-center gap-4 text-xs shrink-0">
                          <div>
                            <span className="text-slate-600">Akurasi Chung: </span>
                            <span className="font-mono tabular-nums font-bold text-blue-700">
                              {h2hAnalytics.chungAccuracy !== null
                                ? `${h2hAnalytics.chungAccuracy}%`
                                : '-'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-600">Akurasi Hong: </span>
                            <span className="font-mono tabular-nums font-bold text-red-700">
                              {h2hAnalytics.hongAccuracy !== null
                                ? `${h2hAnalytics.hongAccuracy}%`
                                : '-'}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-6">
                      {h2hAnalytics.scopedLiveMatches.length > 0 ? (
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={h2hAnalytics.liveComparisonChart}
                              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                              <XAxis
                                dataKey="metric"
                                tick={{ fontSize: 12, fill: '#475569' }}
                                axisLine={{ stroke: '#e2e8f0' }}
                                tickLine={false}
                              />
                              <YAxis
                                allowDecimals={false}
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
                                formatter={(value, seriesName) => [
                                  Number(value ?? 0),
                                  seriesName === 'atlet'
                                    ? `Chung (${comparedStudent.fullName.split(' ')[0]})`
                                    : `Hong (${selectedRival.name.split(' ')[0]})`,
                                ]}
                              />
                              <Legend
                                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                                formatter={(val) =>
                                  val === 'atlet'
                                    ? `Chung · ${comparedStudent.fullName}`
                                    : `Hong · ${selectedRival.name}`
                                }
                              />
                              <Bar dataKey="atlet" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                              <Bar dataKey="rival" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {h2hAnalytics.readinessBars.map((bar) => (
                              <div
                                key={bar.metric}
                                className="p-3 rounded-lg bg-slate-50 border border-teal-200 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-slate-700">{bar.metric}</span>
                                  <span className="font-mono tabular-nums font-bold text-slate-900">
                                    {bar.score}
                                  </span>
                                </div>
                                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-teal-600 rounded-full"
                                    style={{ width: `${Math.min(100, Math.max(0, bar.score))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-teal-100">
                            <p className="text-xs text-slate-600">
                              Rekam simulasi atau pertandingan resmi di Live Match Tracker agar komparasi pukulan &amp; tendangan Head-to-Head muncul otomatis.
                            </p>
                            <button
                              type="button"
                              onClick={() => onStartLiveMatchFromRival(selectedRival)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              <Radio className="w-3.5 h-3.5 text-red-400" />
                              Catat Laga Live Sekarang
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tactical Counter Matrix: SWOT Atlet Kita vs SWOT Rival */}
                  <div className="bg-white border-2 border-amber-400 rounded-xl overflow-hidden shadow-xs">
                    <div className="px-6 py-4 bg-amber-50/75 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-amber-950">
                          Matriks Adu Taktis: {comparedStudent.fullName.split(' ')[0]} vs{' '}
                          {selectedRival.name.split(' ')[0]}
                        </h3>
                        <p className="text-xs text-amber-900/80 mt-0.5">
                          Menyilangkan SWOT internal atlet dojang dengan hasil scouting &amp; SWOT Gemini AI rival.
                        </p>
                      </div>
                      {(selectedRival.aiSwotWeaknesses?.length || 0) === 0 && (
                        <button
                          type="button"
                          onClick={() => setDetailTab('scouting')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Buat SWOT Rival dengan AI
                        </button>
                      )}
                    </div>

                    <div className="p-6 space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Attacking Edge */}
                        <div className="p-4 rounded-xl bg-emerald-50/50 border-2 border-emerald-400 space-y-4">
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                            <Crosshair className="w-4 h-4" />
                            <span>Peluang Serang &amp; Keunggulan Matchup</span>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <p className="text-[11px] font-semibold text-emerald-900/80 uppercase tracking-wide mb-1.5">
                                Kekuatan {comparedStudent.fullName.split(' ')[0]}
                              </p>
                              {(h2hAnalytics.studentSwot?.strengths?.length || 0) > 0 ? (
                                <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                                  {(h2hAnalytics.studentSwot?.strengths || []).map((item, idx) => (
                                    <li key={idx}>{item}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Belum ada data SWOT atlet ini di modul Hasil Latihan &amp; SWOT.
                                </p>
                              )}
                            </div>
                            <div className="pt-3 border-t border-emerald-200">
                              <p className="text-[11px] font-semibold text-emerald-900/80 uppercase tracking-wide mb-1.5">
                                Celah Rival ({selectedRival.name.split(' ')[0]})
                              </p>
                              {(selectedRival.aiSwotWeaknesses?.length || 0) > 0 ? (
                                <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                                  {(selectedRival.aiSwotWeaknesses || []).map((item, idx) => (
                                    <li key={idx}>{item}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Jalankan Analisa SWOT Gemini AI untuk memetakan celah rival.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Defensive Watchouts */}
                        <div className="p-4 rounded-xl bg-rose-50/50 border-2 border-rose-400 space-y-4">
                          <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                            <ShieldAlert className="w-4 h-4" />
                            <span>Area Waspada &amp; Antisipasi Ancaman</span>
                          </div>
                          <div className="space-y-3">
                            <div>
                              <p className="text-[11px] font-semibold text-rose-900/80 uppercase tracking-wide mb-1.5">
                                Kelemahan {comparedStudent.fullName.split(' ')[0]} yang Perlu Dijaga
                              </p>
                              {(h2hAnalytics.studentSwot?.weaknesses?.length || 0) > 0 ? (
                                <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                                  {(h2hAnalytics.studentSwot?.weaknesses || []).map((item, idx) => (
                                    <li key={idx}>{item}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Belum ada catatan kelemahan di SWOT atlet.
                                </p>
                              )}
                            </div>
                            <div className="pt-3 border-t border-rose-200">
                              <p className="text-[11px] font-semibold text-rose-900/80 uppercase tracking-wide mb-1.5">
                                Senjata &amp; Ancaman Rival
                              </p>
                              {((selectedRival.aiSwotStrengths?.length || 0) > 0 ||
                                (selectedRival.aiSwotThreats?.length || 0) > 0) ? (
                                <ul className="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-4">
                                  {[
                                    ...(selectedRival.aiSwotStrengths || []),
                                    ...(selectedRival.aiSwotThreats || []),
                                  ]
                                    .slice(0, 5)
                                    .map((item, idx) => (
                                      <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                              ) : (
                                <p className="text-xs text-slate-500">
                                  Belum ada pemetaan senjata &amp; ancaman rival dari AI.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {selectedRival.aiGameplan && (
                        <div className="p-4 rounded-xl bg-indigo-50/55 border-2 border-indigo-400">
                          <p className="text-xs font-bold text-indigo-950 mb-1.5">
                            Ringkasan Gameplan Pertandingan
                          </p>
                          <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                            {selectedRival.aiGameplan}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct H2H Match History Table */}
                  <div className="bg-white border-2 border-violet-400 rounded-xl overflow-hidden shadow-xs">
                    <div className="px-5 py-4 bg-violet-50/80 border-b border-violet-200 flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-violet-950">
                        Riwayat Pertemuan Langsung ({h2hAnalytics.directHistory.length})
                      </h3>
                      <span className="text-xs font-medium text-violet-900/80">
                        {comparedStudent.fullName} vs {selectedRival.name}
                      </span>
                    </div>
                    {h2hAnalytics.directHistory.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-violet-200 bg-violet-50/40 text-xs font-semibold text-violet-950">
                              <th className="py-3 px-4">Tanggal</th>
                              <th className="py-3 px-4">Kejuaraan</th>
                              <th className="py-3 px-4">Skor</th>
                              <th className="py-3 px-4">Hasil</th>
                              <th className="py-3 px-4">Catatan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-violet-100 text-xs">
                            {h2hAnalytics.directHistory.map((m) => (
                              <tr key={m.id} className="hover:bg-violet-50/40">
                                <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                  {m.date}
                                </td>
                                <td className="py-3 px-4 font-medium text-slate-900">
                                  {m.tournamentName}
                                </td>
                                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                  {m.scoreSummary}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span
                                    className={`font-semibold ${
                                      m.result === 'Menang' ? 'text-emerald-700' : 'text-red-700'
                                    }`}
                                  >
                                    {m.result}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-slate-600 max-w-xs">
                                  {m.notes || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="py-8 px-5 text-center text-xs text-slate-500">
                        Belum ada arsip pertandingan resmi antara {comparedStudent.fullName} dan{' '}
                        {selectedRival.name} di modul Riwayat Tanding.
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="bg-white border-2 border-slate-300 rounded-xl py-16 text-center px-6 space-y-2">
              <Crosshair className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                {athleteSearch.trim()
                  ? `Tidak ada data rival untuk atlet "${athleteSearch.trim()}"`
                  : 'Pilih atau tambahkan rival untuk memulai Sport Intelligence'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

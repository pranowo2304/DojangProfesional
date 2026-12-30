import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENT_OPTIONS,
  LiveMatch,
  MatchHistoryRecord,
  Rival,
  Student,
  WEIGHT_CLASSES,
} from '../types/dojang';
import { getTodayISO } from '../lib/formatters';

interface LiveMatchTrackerViewProps {
  students: Student[];
  rivals: Rival[];
  liveMatches: LiveMatch[];
  onCreateLiveMatch: (input: {
    tournamentName: string;
    studentId?: string;
    chungName: string;
    hongName: string;
    weightClass: string;
  }) => Promise<string>;
  onUpdateLiveMatch: (
    id: string,
    updates: Partial<Omit<LiveMatch, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteLiveMatch: (id: string) => Promise<void>;
  onSaveToMatchHistory: (
    input: Omit<MatchHistoryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

export const LiveMatchTrackerView: React.FC<LiveMatchTrackerViewProps> = ({
  students,
  rivals,
  liveMatches,
  onCreateLiveMatch,
  onUpdateLiveMatch,
  onDeleteLiveMatch,
  onSaveToMatchHistory,
}) => {
  const [selectedMatchId, setSelectedMatchId] = useState<string>(liveMatches[0]?.id || '');
  const [showNewForm, setShowNewForm] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);
  const [savingHistory, setSavingHistory] = useState(false);
  const [achievementChoice, setAchievementChoice] =
    useState<(typeof ACHIEVEMENT_OPTIONS)[number]>('Medali Emas');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Create form state
  const [tournamentName, setTournamentName] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [chungName, setChungName] = useState('');
  const [hongName, setHongName] = useState('');
  const [weightClass, setWeightClass] = useState<string>('Under 58kg');

  const activeMatch = useMemo(
    () => liveMatches.find((m) => m.id === (selectedMatchId || liveMatches[0]?.id)) || null,
    [liveMatches, selectedMatchId],
  );

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const formattedClock = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60,
  ).padStart(2, '0')}`;

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournamentName.trim() || !chungName.trim() || !hongName.trim()) return;
    const id = await onCreateLiveMatch({
      tournamentName: tournamentName.trim(),
      studentId: selectedStudentId || undefined,
      chungName: chungName.trim(),
      hongName: hongName.trim(),
      weightClass,
    });
    if (id) {
      setSelectedMatchId(id);
      setSecondsLeft(120);
      setTimerRunning(false);
    }
    setTournamentName('');
    setChungName('');
    setHongName('');
    setShowNewForm(false);
  };

  const applyAction = async (
    corner: 'chung' | 'hong',
    action: 'punch' | 'body' | 'turn_body' | 'head' | 'turn_head' | 'miss' | 'gamjeom',
  ) => {
    if (!activeMatch || activeMatch.status === 'finished') return;
    const updates: Partial<Omit<LiveMatch, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};
    const labelName = corner === 'chung' ? `Chung (${activeMatch.chungName.split(' ')[0]})` : `Hong (${activeMatch.hongName.split(' ')[0]})`;
    let desc = '';

    if (corner === 'chung') {
      if (action === 'punch') {
        updates.chungScore = activeMatch.chungScore + 1;
        updates.chungPunches = (activeMatch.chungPunches || 0) + 1;
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Punch (+1)';
      } else if (action === 'body') {
        updates.chungScore = activeMatch.chungScore + 2;
        updates.chungBodyKicks = (activeMatch.chungBodyKicks || 0) + 1;
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Body Kick (+2)';
      } else if (action === 'turn_body') {
        updates.chungScore = activeMatch.chungScore + 4;
        updates.chungBodyKicks = (activeMatch.chungBodyKicks || 0) + 1;
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Turning Body Kick (+4)';
      } else if (action === 'head') {
        updates.chungScore = activeMatch.chungScore + 3;
        updates.chungHeadKicks = (activeMatch.chungHeadKicks || 0) + 1;
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Head Kick (+3)';
      } else if (action === 'turn_head') {
        updates.chungScore = activeMatch.chungScore + 5;
        updates.chungHeadKicks = (activeMatch.chungHeadKicks || 0) + 1;
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Turning Head Kick (+5)';
      } else if (action === 'miss') {
        updates.chungAttempts = (activeMatch.chungAttempts || 0) + 1;
        desc = 'Serangan meleset (Attempt)';
      } else if (action === 'gamjeom') {
        updates.chungGamJeom = (activeMatch.chungGamJeom || 0) + 1;
        updates.hongScore = activeMatch.hongScore + 1;
        desc = 'Gam-jeom (+1 Hong)';
      }
    } else {
      if (action === 'punch') {
        updates.hongScore = activeMatch.hongScore + 1;
        updates.hongPunches = (activeMatch.hongPunches || 0) + 1;
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Punch (+1)';
      } else if (action === 'body') {
        updates.hongScore = activeMatch.hongScore + 2;
        updates.hongBodyKicks = (activeMatch.hongBodyKicks || 0) + 1;
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Body Kick (+2)';
      } else if (action === 'turn_body') {
        updates.hongScore = activeMatch.hongScore + 4;
        updates.hongBodyKicks = (activeMatch.hongBodyKicks || 0) + 1;
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Turning Body Kick (+4)';
      } else if (action === 'head') {
        updates.hongScore = activeMatch.hongScore + 3;
        updates.hongHeadKicks = (activeMatch.hongHeadKicks || 0) + 1;
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Head Kick (+3)';
      } else if (action === 'turn_head') {
        updates.hongScore = activeMatch.hongScore + 5;
        updates.hongHeadKicks = (activeMatch.hongHeadKicks || 0) + 1;
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Turning Head Kick (+5)';
      } else if (action === 'miss') {
        updates.hongAttempts = (activeMatch.hongAttempts || 0) + 1;
        desc = 'Serangan meleset (Attempt)';
      } else if (action === 'gamjeom') {
        updates.hongGamJeom = (activeMatch.hongGamJeom || 0) + 1;
        updates.chungScore = activeMatch.chungScore + 1;
        desc = 'Gam-jeom (+1 Chung)';
      }
    }

    const logEntry = `R${activeMatch.round} ${formattedClock} — ${labelName}: ${desc}`;
    updates.eventLog = [logEntry, ...(activeMatch.eventLog || [])].slice(0, 50);

    await onUpdateLiveMatch(activeMatch.id, updates);
  };

  const handleCompleteRound = async () => {
    if (!activeMatch || activeMatch.status === 'finished') return;
    const chungWins = activeMatch.chungScore >= activeMatch.hongScore;
    const nextChungRounds = (activeMatch.chungRoundsWon || 0) + (chungWins ? 1 : 0);
    const nextHongRounds = (activeMatch.hongRoundsWon || 0) + (chungWins ? 0 : 1);
    const isFinished = nextChungRounds >= 2 || nextHongRounds >= 2 || activeMatch.round >= 3;

    await onUpdateLiveMatch(activeMatch.id, {
      chungRoundsWon: nextChungRounds,
      hongRoundsWon: nextHongRounds,
      round: isFinished ? activeMatch.round : activeMatch.round + 1,
      status: isFinished ? 'finished' : 'active',
      eventLog: [
        `Akhir Ronde ${activeMatch.round}: ${chungWins ? 'Chung' : 'Hong'} menang ronde (${activeMatch.chungScore}-${activeMatch.hongScore})`,
        ...(activeMatch.eventLog || []),
      ].slice(0, 50),
    });
    setTimerRunning(false);
    setSecondsLeft(120);
  };

  const handleArchiveToHistory = async () => {
    if (!activeMatch) return;
    const stu =
      students.find((s) => s.id === activeMatch.studentId) ||
      students.find((s) =>
        activeMatch.chungName.toLowerCase().includes(s.fullName.toLowerCase()),
      ) ||
      students[0];
    if (!stu) return;

    setSavingHistory(true);
    try {
      const won =
        (activeMatch.chungRoundsWon || 0) > (activeMatch.hongRoundsWon || 0) ||
        activeMatch.chungScore >= activeMatch.hongScore;
      if (activeMatch.status !== 'finished') {
        await onUpdateLiveMatch(activeMatch.id, { status: 'finished' });
      }
      await onSaveToMatchHistory({
        studentId: stu.id,
        studentName: stu.fullName,
        tournamentName: activeMatch.tournamentName,
        date: getTodayISO(),
        division: activeMatch.weightClass || stu.weightClass,
        opponentName: activeMatch.hongName,
        scoreSummary: `${activeMatch.chungScore}-${activeMatch.hongScore} (Ronde ${activeMatch.chungRoundsWon || 0}-${activeMatch.hongRoundsWon || 0})`,
        result: won ? 'Menang' : 'Kalah',
        achievement: achievementChoice,
        notes: `Statistik Live: Head Kick ${activeMatch.chungHeadKicks || 0}, Body Kick ${activeMatch.chungBodyKicks || 0}, Gam-jeom ${activeMatch.chungGamJeom || 0}.`,
      });
      setSavedNotice('Hasil pertandingan berhasil disimpan ke Riwayat Tanding Atlet.');
      setTimeout(() => setSavedNotice(null), 4000);
    } finally {
      setSavingHistory(false);
    }
  };

  const comparisonData = useMemo(() => {
    if (!activeMatch) return [];
    return [
      { metric: 'Head Kick', Chung: activeMatch.chungHeadKicks || 0, Hong: activeMatch.hongHeadKicks || 0 },
      { metric: 'Body Kick', Chung: activeMatch.chungBodyKicks || 0, Hong: activeMatch.hongBodyKicks || 0 },
      { metric: 'Punch', Chung: activeMatch.chungPunches || 0, Hong: activeMatch.hongPunches || 0 },
      { metric: 'Gam-jeom', Chung: activeMatch.chungGamJeom || 0, Hong: activeMatch.hongGamJeom || 0 },
    ];
  }, [activeMatch]);

  const chungLanded =
    (activeMatch?.chungHeadKicks || 0) +
    (activeMatch?.chungBodyKicks || 0) +
    (activeMatch?.chungPunches || 0);
  const hongLanded =
    (activeMatch?.hongHeadKicks || 0) +
    (activeMatch?.hongBodyKicks || 0) +
    (activeMatch?.hongPunches || 0);

  const chungAcc =
    activeMatch && (activeMatch.chungAttempts || 0) > 0
      ? Math.round((chungLanded / (activeMatch.chungAttempts || 1)) * 100)
      : 0;
  const hongAcc =
    activeMatch && (activeMatch.hongAttempts || 0) > 0
      ? Math.round((hongLanded / (activeMatch.hongAttempts || 1)) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Match Selector & New Match */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activeMatch?.id || ''}
            onChange={(e) => {
              setSelectedMatchId(e.target.value);
              setTimerRunning(false);
              setSecondsLeft(120);
            }}
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 min-w-[260px]"
          >
            {liveMatches.length === 0 && <option value="">Belum ada laga real-time</option>}
            {liveMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.tournamentName} ({m.chungScore}-{m.hongScore})
              </option>
            ))}
          </select>
          {activeMatch && (
            <span className="text-xs text-slate-500">
              Tersinkron real-time via Firestore · Status:{' '}
              <strong className={activeMatch.status === 'active' ? 'text-emerald-700' : 'text-slate-700'}>
                {activeMatch.status === 'active' ? 'Berlangsung' : 'Selesai'}
              </strong>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showNewForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showNewForm ? 'Tutup Form' : 'Buat Sesi Laga Real-Time'}
        </button>
      </div>

      {showNewForm && (
        <form onSubmit={handleCreateMatch} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Mulai Papan Skor &amp; Statistik Pertandingan Live</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Kejuaraan / Babak *</label>
              <input
                type="text"
                required
                value={tournamentName}
                onChange={(e) => setTournamentName(e.target.value)}
                placeholder="Contoh: Kejurnas Junior 2026 — Final U-58kg"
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
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Atlet Dojang (Chung / Biru)</label>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  setSelectedStudentId(e.target.value);
                  const stu = students.find((s) => s.id === e.target.value);
                  if (stu) {
                    setChungName(stu.fullName);
                    setWeightClass(stu.weightClass);
                  }
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm mb-2"
              >
                <option value="">-- Pilih Atlet Dojang --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.weightClass})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={chungName}
                onChange={(e) => setChungName(e.target.value)}
                placeholder="Nama sudut Chung (Biru)"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Lawan / Rival (Hong / Merah)</label>
              <select
                onChange={(e) => {
                  const riv = rivals.find((r) => r.id === e.target.value);
                  if (riv) setHongName(`${riv.name} (${riv.clubOrRegion})`);
                }}
                defaultValue=""
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm mb-2"
              >
                <option value="">-- Opsional: Pilih dari Database Rival --</option>
                {rivals.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.clubOrRegion} ({r.weightClass})
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={hongName}
                onChange={(e) => setHongName(e.target.value)}
                placeholder="Nama sudut Hong (Merah)"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              Mulai Papan Skor Live
            </button>
          </div>
        </form>
      )}

      {savedNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-lg">
          {savedNotice}
        </div>
      )}

      {activeMatch ? (
        <div className="space-y-6">
          {/* Official Scoreboard Console */}
          <div className="kyorugi-official-colors bg-slate-900 text-white rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <p className="text-xs text-slate-400">
                  {activeMatch.weightClass || 'Kyorugi'} · Best of 3 World Taekwondo Format
                </p>
                <h2 className="text-lg font-bold mt-0.5">{activeMatch.tournamentName}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLiveMatch(activeMatch.id);
                    setSelectedMatchId('');
                  }}
                  className="p-2 text-slate-400 hover:text-red-400 rounded-lg cursor-pointer"
                  aria-label="Hapus sesi laga"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* CHUNG (Blue) */}
              <div className="md:col-span-4 bg-blue-950/60 border border-blue-800/70 rounded-xl p-5 text-center">
                <p className="text-xs font-semibold text-blue-300">CHUNG (BIRU)</p>
                <p className="text-sm font-bold text-white truncate mt-1">{activeMatch.chungName}</p>
                <p className="font-mono tabular-nums text-6xl font-bold text-white my-4">
                  {activeMatch.chungScore}
                </p>
                <div className="flex items-center justify-center gap-4 text-xs font-mono tabular-nums text-blue-200">
                  <span>Ronde: {activeMatch.chungRoundsWon || 0}</span>
                  <span>·</span>
                  <span>Gam-jeom: {activeMatch.chungGamJeom || 0}</span>
                  <span>·</span>
                  <span>Akurasi: {chungAcc}%</span>
                </div>
              </div>

              {/* Center Clock & Round Control */}
              <div className="md:col-span-4 flex flex-col items-center justify-center text-center space-y-4">
                <p className="text-xs font-semibold text-slate-400">RONDE {activeMatch.round}</p>
                <p className="font-mono tabular-nums text-5xl font-bold tracking-tight text-white">
                  {formattedClock}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeMatch.status === 'finished'}
                    onClick={() => setTimerRunning((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-slate-900 hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Jeda' : 'Mulai'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(120);
                    }}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg cursor-pointer"
                    aria-label="Reset timer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                {activeMatch.status !== 'finished' && (
                  <button
                    type="button"
                    onClick={handleCompleteRound}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Tutup Ronde {activeMatch.round}
                  </button>
                )}
              </div>

              {/* HONG (Red) */}
              <div className="md:col-span-4 bg-red-950/60 border border-red-800/70 rounded-xl p-5 text-center">
                <p className="text-xs font-semibold text-red-300">HONG (MERAH)</p>
                <p className="text-sm font-bold text-white truncate mt-1">{activeMatch.hongName}</p>
                <p className="font-mono tabular-nums text-6xl font-bold text-white my-4">
                  {activeMatch.hongScore}
                </p>
                <div className="flex items-center justify-center gap-4 text-xs font-mono tabular-nums text-red-200">
                  <span>Ronde: {activeMatch.hongRoundsWon || 0}</span>
                  <span>·</span>
                  <span>Gam-jeom: {activeMatch.hongGamJeom || 0}</span>
                  <span>·</span>
                  <span>Akurasi: {hongAcc}%</span>
                </div>
              </div>
            </div>

            {/* Scoring Action Pads */}
            {activeMatch.status !== 'finished' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-blue-300 mb-2.5">Input Statistik Chung (Biru)</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {[
                      { key: 'punch', label: '+1 Punch' },
                      { key: 'body', label: '+2 Body' },
                      { key: 'head', label: '+3 Head' },
                      { key: 'turn_body', label: '+4 Turn Body' },
                      { key: 'turn_head', label: '+5 Turn Head' },
                      { key: 'miss', label: 'Miss / Att' },
                      { key: 'gamjeom', label: 'Gam-jeom' },
                    ].map((btn) => (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => applyAction('chung', btn.key as Parameters<typeof applyAction>[1])}
                        className="px-2.5 py-2.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-red-300 mb-2.5">Input Statistik Hong (Merah)</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {[
                      { key: 'punch', label: '+1 Punch' },
                      { key: 'body', label: '+2 Body' },
                      { key: 'head', label: '+3 Head' },
                      { key: 'turn_body', label: '+4 Turn Body' },
                      { key: 'turn_head', label: '+5 Turn Head' },
                      { key: 'miss', label: 'Miss / Att' },
                      { key: 'gamjeom', label: 'Gam-jeom' },
                    ].map((btn) => (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => applyAction('hong', btn.key as Parameters<typeof applyAction>[1])}
                        className="px-2.5 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Archive to Match History Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-slate-900">Arsipkan ke Riwayat Tanding &amp; Pencapaian Atlet</p>
                <p className="text-xs text-slate-500">
                  Simpan skor akhir dan medali langsung ke profil atlet dojang setelah laga selesai.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <select
                value={achievementChoice}
                onChange={(e) =>
                  setAchievementChoice(e.target.value as (typeof ACHIEVEMENT_OPTIONS)[number])
                }
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
              >
                {ACHIEVEMENT_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={savingHistory}
                onClick={handleArchiveToHistory}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
              >
                {savingHistory ? 'Menyimpan...' : 'Simpan ke Riwayat'}
              </button>
            </div>
          </div>

          {/* Real-Time Performance Charts & Play-by-Play */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4">
                Perbandingan Statistik Serangan Real-Time (Chung vs Hong)
              </h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="Chung" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Hong" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4">Log Kejadian Pertandingan</h3>
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {(activeMatch.eventLog || []).map((entry, idx) => (
                  <div
                    key={idx}
                    className="text-xs text-slate-700 py-2 border-b border-slate-100 last:border-b-0 font-mono"
                  >
                    {entry}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center px-6">
          <p className="text-sm font-medium text-slate-700">Belum ada papan skor pertandingan real-time</p>
          <p className="text-xs text-slate-500 mt-1">
            Klik &ldquo;Buat Sesi Laga Real-Time&rdquo; untuk melacak poin, akurasi tendangan, dan gam-jeom secara langsung.
          </p>
        </div>
      )}
    </div>
  );
};

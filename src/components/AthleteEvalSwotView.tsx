import React, { useEffect, useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import { Sparkles, Save, Plus, ClipboardList, Search, X } from 'lucide-react';
import {
  AthleteSwot,
  AthleteSwotAIResponse,
  MatchHistoryRecord,
  Student,
  TrainingLog,
} from '../types/dojang';
import { getStudentRegistrationNumber, getTodayISO } from '../lib/formatters';

interface AthleteEvalSwotViewProps {
  students: Student[];
  trainingLogs: TrainingLog[];
  athleteSwots: AthleteSwot[];
  matchHistory: MatchHistoryRecord[];
  onAddTrainingLog: (
    input: Omit<TrainingLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onSaveAthleteSwot: (
    input: Omit<AthleteSwot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

export const AthleteEvalSwotView: React.FC<AthleteEvalSwotViewProps> = ({
  students,
  trainingLogs,
  athleteSwots,
  matchHistory,
  onAddTrainingLog,
  onSaveAthleteSwot,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [athleteSearch, setAthleteSearch] = useState<string>('');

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

  const studentLogs = useMemo(
    () => trainingLogs.filter((l) => l.studentId === effectiveStudentId),
    [trainingLogs, effectiveStudentId],
  );

  const studentMatches = useMemo(
    () => matchHistory.filter((m) => m.studentId === effectiveStudentId),
    [matchHistory, effectiveStudentId],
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
      {/* Athlete Selector & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              list="athlete-eval-list"
              value={athleteSearch}
              onChange={(e) => setAthleteSearch(e.target.value)}
              placeholder="Cari nama atlet dojang..."
              aria-label="Cari nama atlet dojang"
              className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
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
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-900 min-w-[240px] disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-blue-600"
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
            <span className="text-xs text-slate-500">
              {selectedStudent.category} · {studentLogs.length} catatan latihan · {studentMatches.length} laga
            </span>
          )}
        </div>

        {savedToast && (
          <span className="text-xs font-medium text-emerald-700">{savedToast}</span>
        )}
      </div>

      {!selectedStudent ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 text-center px-6 space-y-2">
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

      {/* Top Row: Radar Overview + Add Training Evaluation Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h3 className="text-base font-bold text-slate-900">Profil Radar Performa Latihan</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Rata-rata skor evaluasi latihan {selectedStudent?.fullName}
          </p>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: '#334155' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Radar
                  dataKey="score"
                  stroke="#1d4ed8"
                  fill="#1d4ed8"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-4 gap-2 pt-4 border-t border-slate-100 text-center">
            {radarData.map((d) => (
              <div key={d.metric}>
                <p className="text-[11px] text-slate-500">{d.metric}</p>
                <p className="font-mono tabular-nums text-sm font-bold text-slate-900 mt-0.5">{d.score}</p>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmitLog}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900">Catat Hasil Latihan Atlet</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Input nilai sesi hari ini untuk melacak progres teknik, stamina, kecepatan, dan disiplin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal</label>
              <input
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Materi / Sesi Latihan *</label>
              <input
                type="text"
                required
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Contoh: Sparring Taktik Ronde 3 & Kecepatan Kaki Depan"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Teknik', val: techniqueScore, set: setTechniqueScore },
              { label: 'Stamina', val: staminaScore, set: setStaminaScore },
              { label: 'Kecepatan', val: speedScore, set: setSpeedScore },
              { label: 'Disiplin', val: disciplineScore, set: setDisciplineScore },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">{item.label}</span>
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
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Catatan Evaluasi Pelatih</label>
            <textarea
              rows={2}
              value={coachNotes}
              onChange={(e) => setCoachNotes(e.target.value)}
              placeholder="Catat poin kuat, koreksi postur, atau target sesi berikutnya..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingLog}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingLog ? 'Menyimpan...' : 'Simpan Catatan Latihan'}
            </button>
          </div>
        </form>
      </div>

      {/* Athlete SWOT Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Analisa SWOT Atlet — {selectedStudent?.fullName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Isi manual (1 poin per baris) atau buat otomatis berbasis data latihan &amp; riwayat tanding menggunakan Gemini AI.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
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

        {aiError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {aiError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-emerald-800 mb-1.5">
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
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-red-800 mb-1.5">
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
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-red-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-blue-800 mb-1.5">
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
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-amber-800 mb-1.5">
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
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-amber-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1.5">
            Rencana Aksi &amp; Program Pembinaan 4 Minggu
          </label>
          <textarea
            rows={3}
            value={actionPlan}
            onChange={(e) => setActionPlan(e.target.value)}
            placeholder="Susun target mingguan latihan teknik, fisik, dan sparring..."
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed"
          />
        </div>
      </div>

      {/* Historical Training Logs Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">
            Riwayat Catatan Hasil Latihan ({studentLogs.length})
          </h3>
        </div>
        {studentLogs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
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
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600">{l.date}</td>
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

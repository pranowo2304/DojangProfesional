import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Dumbbell,
  Edit3,
  Eye,
  Plus,
  Search,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { formatDateID, getTodayISO } from '../lib/formatters';
import {
  PHYSICAL_TEST_AXES,
  PhysicalTest,
  PhysicalTestScoreKey,
  Student,
} from '../types/dojang';

interface Props {
  students: Student[];
  physicalTests: PhysicalTest[];
  defaultCoachName: string;
  onAddPhysicalTest: (
    input: Omit<PhysicalTest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdatePhysicalTest: (
    id: string,
    updates: Partial<
      Omit<PhysicalTest, 'id' | 'ownerId' | 'studentId' | 'studentName' | 'createdAt' | 'updatedAt'>
    >,
  ) => Promise<void>;
  onDeletePhysicalTest: (id: string) => Promise<void>;
}

type CompareMode = 'none' | 'previous' | 'dojang_avg';
type HistoryScope = 'athlete' | 'all_dojang';

interface FormScores {
  enduranceScore: number;
  speedScore: number;
  strengthScore: number;
  agilityScore: number;
  flexibilityScore: number;
  powerScore: number;
}

const DEFAULT_SCORES: FormScores = {
  enduranceScore: 78,
  speedScore: 80,
  strengthScore: 75,
  agilityScore: 80,
  flexibilityScore: 76,
  powerScore: 79,
};

function computeTestAverage(test: Pick<PhysicalTest, PhysicalTestScoreKey>): number {
  const sum =
    test.enduranceScore +
    test.speedScore +
    test.strengthScore +
    test.agilityScore +
    test.flexibilityScore +
    test.powerScore;
  return Number((sum / 6).toFixed(1));
}

function getFitnessGrade(score: number): { label: string; className: string } {
  if (score >= 85) {
    return {
      label: 'Sangat Baik',
      className: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    };
  }
  if (score >= 75) {
    return {
      label: 'Baik',
      className: 'bg-blue-100 text-blue-900 border border-blue-300',
    };
  }
  if (score >= 60) {
    return {
      label: 'Cukup',
      className: 'bg-amber-100 text-amber-900 border border-amber-300',
    };
  }
  return {
    label: 'Perlu Latihan',
    className: 'bg-rose-100 text-rose-900 border border-rose-300',
  };
}

export const PhysicalTestView: React.FC<Props> = ({
  students,
  physicalTests,
  defaultCoachName,
  onAddPhysicalTest,
  onUpdatePhysicalTest,
  onDeletePhysicalTest,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [athleteSearch, setAthleteSearch] = useState('');
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [compareMode, setCompareMode] = useState<CompareMode>('previous');
  const [historyScope, setHistoryScope] = useState<HistoryScope>('athlete');

  // Form state
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [testDate, setTestDate] = useState(getTodayISO());
  const [testTitle, setTestTitle] = useState('Tes Fisik Berkala Dojang');
  const [evaluatorName, setEvaluatorName] = useState(defaultCoachName || 'Pelatih Kepala');
  const [scores, setScores] = useState<FormScores>(DEFAULT_SCORES);
  const [coachNotes, setCoachNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    } else if (selectedStudentId && students.length > 0 && !students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  useEffect(() => {
    if (defaultCoachName && !editingTestId) {
      setEvaluatorName(defaultCoachName);
    }
  }, [defaultCoachName, editingTestId]);

  const filteredStudents = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.beltRank.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.weightClass.toLowerCase().includes(q),
    );
  }, [students, athleteSearch]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId],
  );

  // Tests for the selected athlete sorted newest first
  const athleteTests = useMemo(
    () =>
      physicalTests
        .filter((t) => t.studentId === selectedStudentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [physicalTests, selectedStudentId],
  );

  // Keep selectedTestId synced to athlete's latest test when switching athletes
  useEffect(() => {
    if (athleteTests.length === 0) {
      setSelectedTestId('');
      return;
    }
    if (!athleteTests.some((t) => t.id === selectedTestId)) {
      setSelectedTestId(athleteTests[0].id);
    }
  }, [athleteTests, selectedTestId]);

  const activeTest = useMemo(
    () => athleteTests.find((t) => t.id === selectedTestId) || athleteTests[0] || null,
    [athleteTests, selectedTestId],
  );

  // Previous test chronologically right before activeTest
  const previousTest = useMemo(() => {
    if (!activeTest || athleteTests.length < 2) return null;
    const idx = athleteTests.findIndex((t) => t.id === activeTest.id);
    if (idx === -1 || idx + 1 >= athleteTests.length) return null;
    return athleteTests[idx + 1];
  }, [athleteTests, activeTest]);

  // Latest physical test per athlete across the dojang
  const latestTestByStudent = useMemo(() => {
    const map = new Map<string, PhysicalTest>();
    const sorted = [...physicalTests].sort((a, b) => b.date.localeCompare(a.date));
    for (const item of sorted) {
      if (!map.has(item.studentId)) {
        map.set(item.studentId, item);
      }
    }
    return map;
  }, [physicalTests]);

  // Dojang average scores based on each athlete's latest test
  const dojangAverageScores = useMemo<FormScores | null>(() => {
    const latestList = Array.from(latestTestByStudent.values());
    if (latestList.length === 0) return null;
    const total = latestList.reduce(
      (acc, t) => ({
        enduranceScore: acc.enduranceScore + t.enduranceScore,
        speedScore: acc.speedScore + t.speedScore,
        strengthScore: acc.strengthScore + t.strengthScore,
        agilityScore: acc.agilityScore + t.agilityScore,
        flexibilityScore: acc.flexibilityScore + t.flexibilityScore,
        powerScore: acc.powerScore + t.powerScore,
      }),
      {
        enduranceScore: 0,
        speedScore: 0,
        strengthScore: 0,
        agilityScore: 0,
        flexibilityScore: 0,
        powerScore: 0,
      },
    );
    const n = latestList.length;
    return {
      enduranceScore: Math.round(total.enduranceScore / n),
      speedScore: Math.round(total.speedScore / n),
      strengthScore: Math.round(total.strengthScore / n),
      agilityScore: Math.round(total.agilityScore / n),
      flexibilityScore: Math.round(total.flexibilityScore / n),
      powerScore: Math.round(total.powerScore / n),
    };
  }, [latestTestByStudent]);

  // Main RadarChart data
  const mainRadarData = useMemo(() => {
    if (!activeTest) return [];
    return PHYSICAL_TEST_AXES.map((axis) => {
      const currentVal = activeTest[axis.key];
      const prevVal = previousTest ? previousTest[axis.key] : undefined;
      const avgVal = dojangAverageScores ? dojangAverageScores[axis.key] : undefined;
      return {
        aspect: axis.label,
        key: axis.key,
        current: currentVal,
        comparison:
          compareMode === 'previous'
            ? prevVal
            : compareMode === 'dojang_avg'
              ? avgVal
              : undefined,
        fullMark: 100,
      };
    });
  }, [activeTest, previousTest, dojangAverageScores, compareMode]);

  // Live preview RadarChart data for the input form
  const formPreviewRadarData = useMemo(
    () =>
      PHYSICAL_TEST_AXES.map((axis) => ({
        aspect: axis.shortLabel,
        skor: scores[axis.key],
        fullMark: 100,
      })),
    [scores],
  );

  // KPI metrics for active test
  const kpiStats = useMemo(() => {
    if (!activeTest) return null;
    const avg = computeTestAverage(activeTest);
    const prevAvg = previousTest ? computeTestAverage(previousTest) : null;
    const deltaAvg = prevAvg !== null ? Number((avg - prevAvg).toFixed(1)) : null;

    const ranked = PHYSICAL_TEST_AXES.map((axis) => ({
      ...axis,
      score: activeTest[axis.key],
    })).sort((a, b) => b.score - a.score);

    return {
      avg,
      deltaAvg,
      strongest: ranked[0],
      weakest: ranked[ranked.length - 1],
      grade: getFitnessGrade(avg),
    };
  }, [activeTest, previousTest]);

  const formAverage = useMemo(() => computeTestAverage(scores), [scores]);

  const handleScoreChange = (key: PhysicalTestScoreKey, rawValue: number) => {
    const clamped = Math.max(0, Math.min(100, Number.isNaN(rawValue) ? 0 : Math.round(rawValue)));
    setScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const resetForm = () => {
    setEditingTestId(null);
    setTestDate(getTodayISO());
    setTestTitle('Tes Fisik Berkala Dojang');
    setEvaluatorName(defaultCoachName || 'Pelatih Kepala');
    setScores(DEFAULT_SCORES);
    setCoachNotes('');
  };

  const startEditTest = (test: PhysicalTest) => {
    setSelectedStudentId(test.studentId);
    setSelectedTestId(test.id);
    setEditingTestId(test.id);
    setTestDate(test.date);
    setTestTitle(test.testTitle);
    setEvaluatorName(test.evaluatorName || defaultCoachName || '');
    setScores({
      enduranceScore: test.enduranceScore,
      speedScore: test.speedScore,
      strengthScore: test.strengthScore,
      agilityScore: test.agilityScore,
      flexibilityScore: test.flexibilityScore,
      powerScore: test.powerScore,
    });
    setCoachNotes(test.coachNotes || '');
    setFeedbackMsg(null);
    const formEl = document.getElementById('physical-test-form-card');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !testTitle.trim()) return;
    setSaving(true);
    setFeedbackMsg(null);
    try {
      if (editingTestId) {
        await onUpdatePhysicalTest(editingTestId, {
          date: testDate,
          testTitle: testTitle.trim(),
          evaluatorName: evaluatorName.trim(),
          ...scores,
          coachNotes: coachNotes.trim(),
        });
        setFeedbackMsg(`Hasil tes fisik "${testTitle.trim()}" berhasil diperbarui.`);
        resetForm();
      } else {
        await onAddPhysicalTest({
          studentId: selectedStudent.id,
          studentName: selectedStudent.fullName,
          date: testDate,
          testTitle: testTitle.trim(),
          evaluatorName: evaluatorName.trim(),
          ...scores,
          coachNotes: coachNotes.trim(),
        });
        setFeedbackMsg(`Hasil tes fisik baru untuk ${selectedStudent.fullName} berhasil disimpan.`);
        resetForm();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    await onDeletePhysicalTest(id);
    if (editingTestId === id) {
      resetForm();
    }
    setConfirmDeleteId(null);
    setFeedbackMsg('Data tes fisik telah dihapus.');
  };

  const testedAthleteCount = latestTestByStudent.size;

  const comparisonLabel =
    compareMode === 'previous'
      ? previousTest
        ? `Tes Sebelumnya (${formatDateID(previousTest.date)})`
        : 'Tes Sebelumnya'
      : compareMode === 'dojang_avg'
        ? 'Rata-rata Dojang'
        : '';

  const showComparisonSeries =
    (compareMode === 'previous' && Boolean(previousTest)) ||
    (compareMode === 'dojang_avg' && Boolean(dojangAverageScores));

  return (
    <div className="space-y-6">
      {/* Top Athlete Selector & Search Block */}
      <div className="rounded-xl border-2 border-[#93C5FD] bg-[#EFF6FF] p-5 shadow-md">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E3A8A] text-white shadow-sm">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Tes Fisik &amp; Profil Sarang Laba-Laba Atlet
                </h2>
                <p className="text-xs text-slate-600">
                  Ukur 6 komponen biomotor Taekwondo (Daya Tahan, Kecepatan, Kekuatan, Kelincahan, Kelenturan, Daya Ledak) secara berkala.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs">
              <span className="text-slate-500">Atlet Sudah Dites: </span>
              <span className="font-mono tabular-nums font-bold text-[#1D4ED8]">
                {testedAthleteCount} / {students.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                const el = document.getElementById('physical-test-form-card');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#1D4ED8] hover:shadow-md"
            >
              <Plus className="h-4 w-4" />
              Catat Tes Fisik Baru
            </button>
          </div>
        </div>

        {/* Search & Select Athlete Controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={athleteSearch}
              onChange={(e) => setAthleteSearch(e.target.value)}
              placeholder="Cari nama atlet, sabuk, atau kelas berat..."
              className="w-full rounded-lg border border-blue-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {athleteSearch && (
              <button
                type="button"
                onClick={() => setAthleteSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Hapus pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                setEditingTestId(null);
              }}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {filteredStudents.length === 0 ? (
                <option value="">Tidak ada atlet yang cocok</option>
              ) : (
                filteredStudents.map((s) => {
                  const hasTest = latestTestByStudent.has(s.id);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.fullName} — {s.beltRank} {hasTest ? '(Sudah Tes)' : '(Belum Tes)'}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedTestId}
              onChange={(e) => setSelectedTestId(e.target.value)}
              disabled={athleteTests.length === 0}
              className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2.5 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {athleteTests.length === 0 ? (
                <option value="">Belum ada data tes</option>
              ) : (
                athleteTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {formatDateID(t.date)} — {t.testTitle}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Selected Athlete Profile Strip */}
        {selectedStudent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-white px-4 py-3 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
                <span className="font-bold text-slate-900 text-sm">{selectedStudent.fullName}</span>
              </div>
              <span>
                <span className="text-slate-500">Sabuk:</span>{' '}
                <strong className="text-slate-900">{selectedStudent.beltRank}</strong>
              </span>
              <span>
                <span className="text-slate-500">Kategori:</span>{' '}
                <strong className="text-slate-900">{selectedStudent.category}</strong>
              </span>
              <span>
                <span className="text-slate-500">Kelas:</span>{' '}
                <strong className="text-slate-900">{selectedStudent.weightClass}</strong>
              </span>
            </div>
            <div className="text-slate-500">
              Total Tes Tercatat:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {athleteTests.length} kali
              </strong>
            </div>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div className="flex items-center justify-between rounded-xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4 Distinct Colored KPI Cards with Shadow & Subtle Hover Lift */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border-2 border-blue-200 bg-blue-50/80 p-4 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-900">
              Indeks Fisik Total
            </span>
            <div className="rounded-lg bg-[#1D4ED8] p-2 text-white">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold tabular-nums text-slate-950">
              {kpiStats ? kpiStats.avg : '—'}
            </span>
            <span className="text-xs font-semibold text-slate-500">/ 100</span>
            {kpiStats && kpiStats.deltaAvg !== null && (
              <span
                className={`ml-auto inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                  kpiStats.deltaAvg >= 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {kpiStats.deltaAvg >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {kpiStats.deltaAvg >= 0 ? `+${kpiStats.deltaAvg}` : kpiStats.deltaAvg}
              </span>
            )}
          </div>
          <div className="mt-2">
            {kpiStats ? (
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${kpiStats.grade.className}`}
              >
                Kategori: {kpiStats.grade.label}
              </span>
            ) : (
              <span className="text-xs text-slate-500">Belum ada hasil tes fisik</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/80 p-4 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              Komponen Terkuat
            </span>
            <div className="rounded-lg bg-emerald-600 p-2 text-white">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-lg font-extrabold text-slate-950">
              {kpiStats ? kpiStats.strongest.label : '—'}
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-800">
              {kpiStats ? `Skor ${kpiStats.strongest.score} / 100` : 'Menunggu data tes'}
            </p>
          </div>
          <p className="mt-1.5 text-xs text-slate-600 line-clamp-1">
            {kpiStats ? kpiStats.strongest.protocol : 'Input tes untuk melihat keunggulan utama'}
          </p>
        </div>

        <div className="rounded-xl border-2 border-amber-200 bg-amber-50/80 p-4 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Prioritas Pembinaan
            </span>
            <div className="rounded-lg bg-amber-600 p-2 text-white">
              <Target className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-lg font-extrabold text-slate-950">
              {kpiStats ? kpiStats.weakest.label : '—'}
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-amber-800">
              {kpiStats ? `Skor ${kpiStats.weakest.score} / 100` : 'Menunggu data tes'}
            </p>
          </div>
          <p className="mt-1.5 text-xs text-slate-600 line-clamp-1">
            {kpiStats ? kpiStats.weakest.protocol : 'Aspek terendah akan disorot otomatis'}
          </p>
        </div>

        <div className="rounded-xl border-2 border-violet-200 bg-violet-50/80 p-4 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-900">
              Riwayat Tes Dojang
            </span>
            <div className="rounded-lg bg-violet-600 p-2 text-white">
              <ClipboardCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold tabular-nums text-slate-950">
              {physicalTests.length}
            </span>
            <span className="text-xs font-semibold text-slate-600">sesi tes tercatat</span>
          </div>
          <p className="mt-2 text-xs text-violet-900 font-medium">
            {activeTest
              ? `Terakhir: ${formatDateID(activeTest.date)}`
              : 'Belum ada pengujian atlet ini'}
          </p>
        </div>
      </div>

      {/* Main Spider-Web Radar Chart + 6-Component Score Breakdown */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Spider-Web Radar Chart */}
        <div className="xl:col-span-7 overflow-hidden rounded-xl border-2 border-indigo-200 bg-white shadow-md">
          <div className="flex flex-col gap-3 border-b border-indigo-200 bg-indigo-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Grafik Sarang Laba-Laba (Radar Fisik)
              </h3>
              <p className="text-xs text-slate-600">
                {activeTest
                  ? `${activeTest.testTitle} • ${formatDateID(activeTest.date)}${activeTest.evaluatorName ? ` • Penguji: ${activeTest.evaluatorName}` : ''}`
                  : 'Pilih atau tambahkan hasil tes fisik untuk menampilkan grafik sarang laba-laba.'}
              </p>
            </div>

            {/* Functional Comparison Mode Toggle */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-indigo-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setCompareMode('none')}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  compareMode === 'none'
                    ? 'bg-[#1E3A8A] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-indigo-50'
                }`}
              >
                Tes Tunggal
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('previous')}
                disabled={!previousTest}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  compareMode === 'previous'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-50'
                }`}
                title={
                  previousTest
                    ? 'Bandingkan dengan tes sebelumnya milik atlet ini'
                    : 'Butuh minimal 2 tes atlet ini untuk membandingkan progres'
                }
              >
                vs Tes Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('dojang_avg')}
                disabled={!dojangAverageScores}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  compareMode === 'dojang_avg'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-amber-50'
                }`}
              >
                vs Rata-rata Dojang
              </button>
            </div>
          </div>

          <div className="p-5">
            {activeTest ? (
              <div>
                <div className="h-[380px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="74%" data={mainRadarData}>
                      <PolarGrid gridType="polygon" stroke="#94A3B8" strokeDasharray="3 3" />
                      <PolarAngleAxis
                        dataKey="aspect"
                        tick={{ fill: '#0F172A', fontSize: 12, fontWeight: 700 }}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tickCount={6}
                        tick={{ fill: '#475569', fontSize: 11 }}
                        stroke="#CBD5E1"
                      />
                      <Radar
                        name={`${activeTest.studentName} (${formatDateID(activeTest.date)})`}
                        dataKey="current"
                        stroke="#1D4ED8"
                        fill="#2563EB"
                        fillOpacity={0.34}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                      />
                      {showComparisonSeries && (
                        <Radar
                          name={comparisonLabel}
                          dataKey="comparison"
                          stroke={compareMode === 'previous' ? '#059669' : '#D97706'}
                          fill={compareMode === 'previous' ? '#10B981' : '#F59E0B'}
                          fillOpacity={0.18}
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          dot={{
                            r: 3.5,
                            fill: compareMode === 'previous' ? '#059669' : '#D97706',
                            stroke: '#FFFFFF',
                            strokeWidth: 1,
                          }}
                        />
                      )}
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#FFFFFF',
                          boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                          fontSize: '12px',
                        }}
                        formatter={(value: unknown) => [`${value} / 100`, '']}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>

                {/* Comparison Notice Footer */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <span>
                    Skala sumbu <strong className="font-mono text-slate-900">0 – 100</strong> • Jaring heksagonal menunjukkan keseimbangan 6 aspek fisik atlet.
                  </span>
                  {compareMode === 'previous' && !previousTest && (
                    <span className="font-semibold text-amber-700">
                      Tambah minimal 1 tes lagi untuk melihat perbandingan progres.
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-[380px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-indigo-200 bg-indigo-50/30 p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Dumbbell className="h-6 w-6" />
                </div>
                <h4 className="mt-3 text-base font-bold text-slate-900">
                  Belum Ada Data Tes Fisik untuk {selectedStudent?.fullName || 'Atlet Ini'}
                </h4>
                <p className="mt-1 max-w-md text-xs text-slate-600">
                  Isi formulir penilaian tes fisik di bawah untuk membentuk grafik sarang laba-laba secara otomatis dan memantau perkembangan fisik atlet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('physical-test-form-card');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#1E3A8A]"
                >
                  <Plus className="h-4 w-4" />
                  Input Tes Fisik Pertama
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: 6-Component Score Breakdown Card */}
        <div className="xl:col-span-5 overflow-hidden rounded-xl border-2 border-teal-200 bg-teal-50/40 shadow-md flex flex-col">
          <div className="border-b border-teal-200 bg-teal-100/80 px-5 py-4">
            <h3 className="text-base font-bold text-slate-900">
              Rincian Skor 6 Komponen Fisik
            </h3>
            <p className="text-xs text-teal-900/80">
              Standar evaluasi fisik atlet Taekwondo dengan selisih dari tes sebelumnya.
            </p>
          </div>

          <div className="flex-1 space-y-3 p-5">
            {PHYSICAL_TEST_AXES.map((axis) => {
              const score = activeTest ? activeTest[axis.key] : null;
              const prevScore = previousTest ? previousTest[axis.key] : null;
              const delta =
                score !== null && prevScore !== null ? score - prevScore : null;
              const dojangAvg = dojangAverageScores ? dojangAverageScores[axis.key] : null;
              const grade = score !== null ? getFitnessGrade(score) : null;

              return (
                <div
                  key={axis.key}
                  className="rounded-lg border border-teal-200/90 bg-white p-3.5 shadow-xs transition-all duration-200 hover:border-teal-400 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: axis.accentHex }}
                        />
                        <span className="text-sm font-bold text-slate-900">{axis.label}</span>
                        {grade && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${grade.className}`}
                          >
                            {grade.label}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{axis.protocol}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="font-mono text-lg font-extrabold tabular-nums text-slate-950">
                          {score !== null ? score : '—'}
                        </span>
                        {delta !== null && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                              delta >= 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {delta >= 0 ? `+${delta}` : delta}
                          </span>
                        )}
                      </div>
                      {dojangAvg !== null && (
                        <p className="font-mono text-[10px] tabular-nums text-slate-500">
                          Rata2 Dojang: {dojangAvg}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Crisp Score Bar */}
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-sm bg-slate-200">
                    <div
                      className="h-full rounded-sm transition-all duration-500"
                      style={{
                        width: `${score ?? 0}%`,
                        backgroundColor: axis.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}

            {activeTest?.coachNotes && (
              <div className="rounded-lg border border-teal-300 bg-white p-3.5 text-xs text-slate-700">
                <p className="font-bold text-teal-900">Catatan Evaluasi Pelatih:</p>
                <p className="mt-1 leading-relaxed">{activeTest.coachNotes}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Input / Edit Physical Test Form with Live Mini Spider-Web Preview */}
      <div
        id="physical-test-form-card"
        className="overflow-hidden rounded-xl border-2 border-amber-300 bg-amber-50/40 shadow-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-100/80 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {editingTestId
                ? `Edit Hasil Tes Fisik — ${selectedStudent?.fullName || ''}`
                : `Input Hasil Tes Fisik Baru — ${selectedStudent?.fullName || 'Pilih Atlet'}`}
            </h3>
            <p className="text-xs text-amber-950/80">
              Geser slider atau ketik nilai 0–100 untuk melihat pratinjau jaring laba-laba secara langsung.
            </p>
          </div>
          {editingTestId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-50"
            >
              <X className="h-3.5 w-3.5" />
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 8 cols: Metadata + 6 Sliders */}
            <div className="space-y-4 lg:col-span-8">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">
                    Tanggal Tes
                  </label>
                  <input
                    type="date"
                    required
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">
                    Judul / Periode Tes
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    placeholder="Contoh: Tes Fisik Triwulan II"
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">
                    Pelatih / Penguji
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={evaluatorName}
                    onChange={(e) => setEvaluatorName(e.target.value)}
                    placeholder="Nama pelatih penguji"
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              {/* 6 Score Sliders */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {PHYSICAL_TEST_AXES.map((axis) => {
                  const val = scores[axis.key];
                  return (
                    <div
                      key={axis.key}
                      className="rounded-lg border border-amber-200 bg-white p-3.5 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <label className="text-xs font-bold text-slate-900">
                            {axis.label}
                          </label>
                          <p className="text-[11px] text-slate-500">{axis.protocol}</p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => handleScoreChange(axis.key, Number(e.target.value))}
                          className="w-16 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-center font-mono text-sm font-bold tabular-nums text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={val}
                        onChange={(e) => handleScoreChange(axis.key, Number(e.target.value))}
                        className="mt-2.5 h-2 w-full cursor-pointer accent-[#1D4ED8]"
                      />
                      <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                        <span>0</span>
                        <span>50</span>
                        <span>100</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-800">
                  Catatan Pelatih &amp; Rekomendasi Latihan Fisik (Opsional)
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={coachNotes}
                  onChange={(e) => setCoachNotes(e.target.value)}
                  placeholder="Contoh: Tingkatkan interval HIIT untuk daya tahan ronde 3 dan latihan kelenturan hamstring 15 menit setiap sesi."
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            {/* Right 4 cols: Live Preview Radar + Submit */}
            <div className="flex flex-col justify-between rounded-xl border-2 border-amber-200 bg-white p-4 shadow-xs lg:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Pratinjau Sarang Laba-Laba
                  </span>
                  <span className="rounded-md bg-blue-100 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-blue-900">
                    Rata2: {formAverage}
                  </span>
                </div>
                <div className="mt-2 h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={formPreviewRadarData}>
                      <PolarGrid gridType="polygon" stroke="#94A3B8" strokeDasharray="3 3" />
                      <PolarAngleAxis
                        dataKey="aspect"
                        tick={{ fill: '#1E293B', fontSize: 11, fontWeight: 700 }}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tickCount={5}
                        tick={{ fill: '#64748B', fontSize: 10 }}
                      />
                      <Radar
                        name="Pratinjau"
                        dataKey="skor"
                        stroke="#1D4ED8"
                        fill="#2563EB"
                        fillOpacity={0.35}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <button
                  type="submit"
                  disabled={saving || !selectedStudent}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-[#1D4ED8] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {saving
                    ? 'Menyimpan...'
                    : editingTestId
                      ? 'Simpan Perubahan Tes'
                      : 'Simpan Hasil Tes Fisik'}
                </button>
                {!selectedStudent && (
                  <p className="text-center text-xs text-rose-600">
                    Tambahkan data siswa terlebih dahulu sebelum mencatat tes fisik.
                  </p>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* History & All-Dojang Summary Table (Dark Blue Header + Alternating Light Blue & Gray Rows) */}
      <div className="overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-md">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {historyScope === 'athlete'
                ? `Riwayat Tes Fisik — ${selectedStudent?.fullName || 'Atlet'}`
                : 'Ringkasan Tes Fisik Terbaru Seluruh Atlet Dojang'}
            </h3>
            <p className="text-xs text-slate-600">
              {historyScope === 'athlete'
                ? 'Klik tombol Grafik pada baris mana pun untuk menampilkan sarang laba-laba periode tersebut.'
                : 'Pantau kesiapan fisik seluruh atlet dojang dan klik Lihat Grafik untuk membuka profil radarnya.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white p-1">
            <button
              type="button"
              onClick={() => setHistoryScope('athlete')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                historyScope === 'athlete'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Riwayat Atlet Ini ({athleteTests.length})
            </button>
            <button
              type="button"
              onClick={() => setHistoryScope('all_dojang')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                historyScope === 'all_dojang'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Semua Atlet Dojang ({students.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {historyScope === 'athlete' ? (
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#1E3A8A] text-white">
                  <th className="px-4 py-3 font-bold">Tanggal</th>
                  <th className="px-4 py-3 font-bold">Judul Tes &amp; Penguji</th>
                  <th className="px-3 py-3 text-center font-bold">Daya Tahan</th>
                  <th className="px-3 py-3 text-center font-bold">Kecepatan</th>
                  <th className="px-3 py-3 text-center font-bold">Kekuatan</th>
                  <th className="px-3 py-3 text-center font-bold">Kelincahan</th>
                  <th className="px-3 py-3 text-center font-bold">Kelenturan</th>
                  <th className="px-3 py-3 text-center font-bold">Daya Ledak</th>
                  <th className="px-3 py-3 text-center font-bold">Rata-rata</th>
                  <th className="px-4 py-3 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {athleteTests.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                      Belum ada riwayat tes fisik untuk atlet ini.
                    </td>
                  </tr>
                ) : (
                  athleteTests.map((t, index) => {
                    const avg = computeTestAverage(t);
                    const isSelected = activeTest?.id === t.id;
                    const rowBg = index % 2 === 0 ? 'bg-[#DBEAFE]' : 'bg-slate-200';
                    return (
                      <tr
                        key={t.id}
                        className={`${rowBg} border-b border-slate-300/70 text-slate-900 transition-colors hover:brightness-95`}
                      >
                        <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap">
                          {formatDateID(t.date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-950">{t.testTitle}</div>
                          {t.evaluatorName && (
                            <div className="text-[11px] text-slate-700">
                              Penguji: {t.evaluatorName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.enduranceScore}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.speedScore}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.strengthScore}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.agilityScore}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.flexibilityScore}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {t.powerScore}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="inline-block rounded bg-[#1E3A8A] px-2 py-0.5 font-mono font-bold tabular-nums text-white">
                            {avg}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedTestId(t.id)}
                              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold transition-colors ${
                                isSelected
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-white text-slate-800 border border-slate-300 hover:bg-blue-50'
                              }`}
                            >
                              <Eye className="h-3 w-3" />
                              {isSelected ? 'Aktif' : 'Grafik'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditTest(t)}
                              className="inline-flex items-center gap-1 rounded border border-amber-400 bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-950 hover:bg-amber-200"
                              title="Edit tes"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                            {confirmDeleteId === t.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelete(t.id)}
                                  className="rounded bg-rose-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                                >
                                  Yakin?
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded bg-white px-2 py-1 text-[11px] font-bold text-slate-700 border border-slate-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(t.id)}
                                className="inline-flex items-center rounded border border-rose-300 bg-rose-100 p-1 text-rose-800 hover:bg-rose-200"
                                title="Hapus tes"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[960px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#1E3A8A] text-white">
                  <th className="px-4 py-3 font-bold">Nama Atlet &amp; Kategori</th>
                  <th className="px-3 py-3 font-bold">Tes Terakhir</th>
                  <th className="px-3 py-3 text-center font-bold">Daya Tahan</th>
                  <th className="px-3 py-3 text-center font-bold">Kecepatan</th>
                  <th className="px-3 py-3 text-center font-bold">Kekuatan</th>
                  <th className="px-3 py-3 text-center font-bold">Kelincahan</th>
                  <th className="px-3 py-3 text-center font-bold">Kelenturan</th>
                  <th className="px-3 py-3 text-center font-bold">Daya Ledak</th>
                  <th className="px-3 py-3 text-center font-bold">Rata-rata</th>
                  <th className="px-4 py-3 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                      Belum ada atlet terdaftar di dojang.
                    </td>
                  </tr>
                ) : (
                  students.map((s, index) => {
                    const latest = latestTestByStudent.get(s.id) || null;
                    const avg = latest ? computeTestAverage(latest) : null;
                    const rowBg = index % 2 === 0 ? 'bg-[#DBEAFE]' : 'bg-slate-200';
                    return (
                      <tr
                        key={s.id}
                        className={`${rowBg} border-b border-slate-300/70 text-slate-900 transition-colors hover:brightness-95`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-950">{s.fullName}</div>
                          <div className="text-[11px] text-slate-700">
                            {s.beltRank} • {s.category}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono whitespace-nowrap">
                          {latest ? formatDateID(latest.date) : 'Belum dites'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.enduranceScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.speedScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.strengthScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.agilityScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.flexibilityScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold tabular-nums">
                          {latest ? latest.powerScore : '—'}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {avg !== null ? (
                            <span className="inline-block rounded bg-[#1E3A8A] px-2 py-0.5 font-mono font-bold tabular-nums text-white">
                              {avg}
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStudentId(s.id);
                              if (latest) {
                                setSelectedTestId(latest.id);
                              }
                              setHistoryScope('athlete');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="inline-flex items-center gap-1 rounded bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#1E3A8A]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {latest ? 'Lihat Grafik' : 'Input Tes'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Award, Medal, Pencil, Plus, Search, Trash2, Video, X } from 'lucide-react';
import {
  ACHIEVEMENT_OPTIONS,
  MatchHistoryRecord,
  Student,
} from '../types/dojang';
import {
  extractYouTubeEmbedUrl,
  getStudentRegistrationNumber,
  getTodayISO,
} from '../lib/formatters';

interface MatchHistoryViewProps {
  students: Student[];
  matchHistory: MatchHistoryRecord[];
  onAddMatchHistory: (
    input: Omit<MatchHistoryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateMatchHistory: (
    id: string,
    updates: Partial<
      Omit<MatchHistoryRecord, 'id' | 'ownerId' | 'studentId' | 'studentName' | 'createdAt' | 'updatedAt'>
    >,
  ) => Promise<void>;
  onDeleteMatchHistory: (id: string) => Promise<void>;
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  students,
  matchHistory,
  onAddMatchHistory,
  onUpdateMatchHistory,
  onDeleteMatchHistory,
}) => {
  const [studentFilter, setStudentFilter] = useState<string>('semua');
  const [athleteSearch, setAthleteSearch] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [studentId, setStudentId] = useState('');
  const [tournamentName, setTournamentName] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [location, setLocation] = useState('');
  const [division, setDivision] = useState('');
  const [opponentName, setOpponentName] = useState('');
  const [opponentClub, setOpponentClub] = useState('');
  const [scoreSummary, setScoreSummary] = useState('');
  const [result, setResult] = useState<'Menang' | 'Kalah'>('Menang');
  const [achievement, setAchievement] =
    useState<(typeof ACHIEVEMENT_OPTIONS)[number]>('Medali Emas');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [notes, setNotes] = useState('');

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      map.set(s.id, s);
    }
    return map;
  }, [students]);

  const filtered = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    return matchHistory.filter((m) => {
      if (studentFilter !== 'semua' && m.studentId !== studentFilter) return false;
      if (!q) return true;
      const linkedStu = studentById.get(m.studentId);
      const currentName = (linkedStu?.fullName || m.studentName).toLowerCase();
      const recordedName = m.studentName.toLowerCase();
      const regNo = linkedStu ? getStudentRegistrationNumber(linkedStu).toLowerCase() : '';
      return currentName.includes(q) || recordedName.includes(q) || regNo.includes(q);
    });
  }, [matchHistory, studentFilter, athleteSearch, studentById]);

  const summary = useMemo(() => {
    const gold = filtered.filter((m) => m.achievement === 'Medali Emas').length;
    const silver = filtered.filter((m) => m.achievement === 'Medali Perak').length;
    const bronze = filtered.filter((m) => m.achievement === 'Medali Perunggu').length;
    const wins = filtered.filter((m) => m.result === 'Menang').length;
    const winRate = filtered.length > 0 ? Math.round((wins / filtered.length) * 100) : 0;
    return { gold, silver, bronze, wins, total: filtered.length, winRate };
  }, [filtered]);

  const athleteLeaderboard = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    return students
      .filter((s) => {
        if (studentFilter !== 'semua' && s.id !== studentFilter) return false;
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          getStudentRegistrationNumber(s).toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const list = matchHistory.filter((m) => m.studentId === s.id);
        const wins = list.filter((m) => m.result === 'Menang').length;
        const gold = list.filter((m) => m.achievement === 'Medali Emas').length;
        const silver = list.filter((m) => m.achievement === 'Medali Perak').length;
        const bronze = list.filter((m) => m.achievement === 'Medali Perunggu').length;
        return {
          student: s,
          total: list.length,
          wins,
          losses: list.length - wins,
          gold,
          silver,
          bronze,
        };
      })
      .filter((row) => row.total > 0)
      .sort((a, b) => b.gold - a.gold || b.wins - a.wins);
  }, [students, matchHistory, studentFilter, athleteSearch]);

  const resetForm = () => {
    setEditingHistoryId(null);
    setStudentId('');
    setTournamentName('');
    setDate(getTodayISO());
    setLocation('');
    setDivision('');
    setOpponentName('');
    setOpponentClub('');
    setScoreSummary('');
    setResult('Menang');
    setAchievement('Medali Emas');
    setYoutubeUrl('');
    setNotes('');
  };

  const startEditHistory = (m: MatchHistoryRecord) => {
    setEditingHistoryId(m.id);
    setStudentId(m.studentId);
    setTournamentName(m.tournamentName);
    setDate(m.date);
    setLocation(m.location || '');
    setDivision(m.division || '');
    setOpponentName(m.opponentName);
    setOpponentClub(m.opponentClub || '');
    setScoreSummary(m.scoreSummary);
    setResult(m.result);
    setAchievement(m.achievement);
    setYoutubeUrl(m.youtubeUrl || '');
    setNotes(m.notes || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournamentName.trim() || !opponentName.trim() || !scoreSummary.trim()) return;

    setSubmitting(true);
    try {
      if (editingHistoryId) {
        await onUpdateMatchHistory(editingHistoryId, {
          tournamentName: tournamentName.trim(),
          date,
          location: location.trim(),
          division: division.trim(),
          opponentName: opponentName.trim(),
          opponentClub: opponentClub.trim(),
          scoreSummary: scoreSummary.trim(),
          result,
          achievement,
          youtubeUrl: youtubeUrl.trim(),
          notes: notes.trim(),
        });
      } else {
        const stu = students.find((s) => s.id === studentId);
        if (!stu) return;
        await onAddMatchHistory({
          studentId: stu.id,
          studentName: stu.fullName,
          tournamentName: tournamentName.trim(),
          date,
          location: location.trim() || undefined,
          division: division.trim() || stu.weightClass,
          opponentName: opponentName.trim(),
          opponentClub: opponentClub.trim() || undefined,
          scoreSummary: scoreSummary.trim(),
          result,
          achievement,
          youtubeUrl: youtubeUrl.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Medal Cabinet KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Laga</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1.5">
            {summary.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Win Rate</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-blue-700 mt-1.5">
            {summary.winRate}%
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Medali Emas</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-amber-600 mt-1.5">
            {summary.gold}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Medali Perak</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-600 mt-1.5">
            {summary.silver}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Medali Perunggu</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-orange-700 mt-1.5">
            {summary.bronze}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              list="match-history-athletes"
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
            <datalist id="match-history-athletes">
              {students.map((s) => (
                <option key={s.id} value={s.fullName} />
              ))}
            </datalist>
          </div>

          <select
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            aria-label="Pilih atlet dojang"
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="semua">Semua Atlet Dojang</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Tutup Form' : 'Catat Riwayat Tanding & Prestasi'}
        </button>
      </div>

      {/* Add / Edit History Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            {editingHistoryId
              ? 'Edit Riwayat Pertandingan & Pencapaian Atlet'
              : 'Catat Riwayat Pertandingan & Pencapaian Atlet'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Atlet Dojang *</label>
              <select
                required
                disabled={Boolean(editingHistoryId)}
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  const stu = students.find((s) => s.id === e.target.value);
                  if (stu) setDivision(stu.weightClass);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm disabled:bg-slate-100 disabled:text-slate-600"
              >
                <option value="">-- Pilih Atlet --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.weightClass})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Kejuaraan *</label>
              <input
                type="text"
                required
                value={tournamentName}
                onChange={(e) => setTournamentName(e.target.value)}
                placeholder="Contoh: Kejurnas Taekwondo Indonesia 2026"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Lokasi / GOR</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="GOR Popki Cibubur"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Divisi / Kelas</label>
              <input
                type="text"
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                placeholder="Junior Putra Under 58kg"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lawan *</label>
              <input
                type="text"
                required
                value={opponentName}
                onChange={(e) => setOpponentName(e.target.value)}
                placeholder="Nama lawan"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Kontingen Lawan</label>
              <input
                type="text"
                value={opponentClub}
                onChange={(e) => setOpponentClub(e.target.value)}
                placeholder="Asal dojang / provinsi"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Skor Akhir *</label>
              <input
                type="text"
                required
                value={scoreSummary}
                onChange={(e) => setScoreSummary(e.target.value)}
                placeholder="2-0 (14-8, 12-6)"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Hasil Laga</label>
              <select
                value={result}
                onChange={(e) => setResult(e.target.value as 'Menang' | 'Kalah')}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="Menang">Menang</option>
                <option value="Kalah">Kalah</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Pencapaian / Medali</label>
              <select
                value={achievement}
                onChange={(e) =>
                  setAchievement(e.target.value as (typeof ACHIEVEMENT_OPTIONS)[number])
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {ACHIEVEMENT_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Link Video YouTube (Opsional)</label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Catatan Evaluasi Pertandingan</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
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
                : editingHistoryId
                ? 'Simpan Perubahan'
                : 'Simpan Riwayat'}
            </button>
          </div>
        </form>
      )}

      {/* Optional Embedded Video Preview */}
      {videoPreviewUrl && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-900">Putar Video Rekaman Pertandingan</p>
            <button
              type="button"
              onClick={() => setVideoPreviewUrl(null)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Tutup Video
            </button>
          </div>
          <div className="aspect-video max-w-3xl rounded-lg overflow-hidden bg-slate-950">
            <iframe
              src={videoPreviewUrl}
              title="Video Rekaman Pertandingan Atlet"
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Main Split: History Table + Per-Athlete Achievement Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Tanding Atlet ({filtered.length})
            </h3>
          </div>
          {filtered.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {filtered.map((m) => {
                const embed = extractYouTubeEmbedUrl(m.youtubeUrl);
                return (
                  <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{m.date}</span>
                        <span>·</span>
                        <span className="font-semibold text-slate-900">{m.studentName}</span>
                        {m.division && (
                          <>
                            <span>·</span>
                            <span>{m.division}</span>
                          </>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{m.tournamentName}</h4>
                      <p className="text-xs text-slate-600">
                        Lawan: <span className="font-medium text-slate-800">{m.opponentName}</span>
                        {m.opponentClub ? ` (${m.opponentClub})` : ''} · Skor:{' '}
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {m.scoreSummary}
                        </span>
                      </p>
                      {m.notes && <p className="text-xs text-slate-500 pt-1">{m.notes}</p>}
                    </div>

                    <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <p
                          className={`text-xs font-bold ${
                            m.achievement === 'Medali Emas'
                              ? 'text-amber-600'
                              : m.achievement === 'Medali Perak'
                              ? 'text-slate-600'
                              : m.achievement === 'Medali Perunggu'
                              ? 'text-orange-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {m.achievement}
                        </p>
                        <p
                          className={`text-xs font-medium mt-0.5 ${
                            m.result === 'Menang' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {m.result}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {embed && (
                          <button
                            type="button"
                            onClick={() => setVideoPreviewUrl(embed)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-md cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5 text-red-600" />
                            Video
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditHistory(m)}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                          aria-label="Edit riwayat"
                          title="Edit riwayat tanding"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMatchHistory(m.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                          aria-label="Hapus riwayat"
                          title="Hapus riwayat tanding"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 px-6 text-center text-sm text-slate-500 space-y-2">
              <p>
                {athleteSearch.trim() || studentFilter !== 'semua'
                  ? 'Tidak ada riwayat pertandingan untuk filter atlet dojang tersebut.'
                  : 'Belum ada riwayat pertandingan tercatat.'}
              </p>
              {(athleteSearch.trim() || studentFilter !== 'semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setAthleteSearch('');
                    setStudentFilter('semua');
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Reset Filter Atlet
                </button>
              )}
            </div>
          )}
        </div>

        {/* Per-Athlete Medal Leaderboard */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">Pencapaian per Atlet</h3>
          </div>
          {athleteLeaderboard.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {athleteLeaderboard.map((row) => (
                <div key={row.student.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{row.student.fullName}</p>
                    <span className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                      {row.wins}M - {row.losses}K
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{row.student.weightClass}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs font-mono tabular-nums text-slate-700">
                    <span className="text-amber-600 font-semibold">Emas: {row.gold}</span>
                    <span>·</span>
                    <span>Perak: {row.silver}</span>
                    <span>·</span>
                    <span className="text-orange-700">Perunggu: {row.bronze}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center px-5 text-xs text-slate-500">
              <Medal className="w-5 h-5 text-slate-300 mx-auto mb-1.5" />
              Rekap perolehan medali tiap atlet akan muncul di sini.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

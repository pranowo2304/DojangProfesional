import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, Pencil, Plus, QrCode, Trash2, Users } from 'lucide-react';
import {
  AttendanceRecord,
  DAYS_OF_WEEK,
  Schedule,
  Student,
  STUDENT_CATEGORIES,
} from '../types/dojang';
import { getStudentRegistrationNumber, getTodayISO } from '../lib/formatters';
import { QrAttendanceScannerModal } from './QrAttendanceScannerModal';

interface ScheduleAttendanceViewProps {
  students: Student[];
  schedules: Schedule[];
  attendance: AttendanceRecord[];
  onAddSchedule: (input: Omit<Schedule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateSchedule: (
    id: string,
    updates: Partial<Omit<Schedule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onRecordAttendance: (input: {
    date: string;
    scheduleId: string;
    sessionName: string;
    studentId: string;
    studentName: string;
    status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
    note?: string;
  }) => Promise<void>;
}

export const ScheduleAttendanceView: React.FC<ScheduleAttendanceViewProps> = ({
  students,
  schedules,
  attendance,
  onAddSchedule,
  onUpdateSchedule,
  onDeleteSchedule,
  onRecordAttendance,
}) => {
  const [activeTab, setActiveTab] = useState<'absensi' | 'jadwal'>('absensi');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(schedules[0]?.id || '');
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [showQrScanner, setShowQrScanner] = useState(false);

  // New / Edit schedule form state
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [dayOfWeek, setDayOfWeek] = useState<(typeof DAYS_OF_WEEK)[number]>('Senin');
  const [startTime, setStartTime] = useState('16:30');
  const [endTime, setEndTime] = useState('18:30');
  const [sessionName, setSessionName] = useState('');
  const [category, setCategory] = useState<string>('Kyorugi Prestasi');
  const [coachName, setCoachName] = useState('');
  const [matArea, setMatArea] = useState('Matras Utama A');
  const [submitting, setSubmitting] = useState(false);

  const effectiveScheduleId = selectedScheduleId || schedules[0]?.id || '';
  const selectedSchedule = schedules.find((s) => s.id === effectiveScheduleId) || null;

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students],
  );

  const sessionAttendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const a of attendance) {
      if (a.date === selectedDate && a.scheduleId === effectiveScheduleId) {
        map.set(a.studentId, a);
      }
    }
    return map;
  }, [attendance, selectedDate, effectiveScheduleId]);

  const sessionStats = useMemo(() => {
    const records = Array.from(sessionAttendanceMap.values());
    return {
      hadir: records.filter((r) => r.status === 'Hadir').length,
      izin: records.filter((r) => r.status === 'Izin').length,
      sakit: records.filter((r) => r.status === 'Sakit').length,
      alpha: records.filter((r) => r.status === 'Alpha').length,
    };
  }, [sessionAttendanceMap]);

  const handleMarkStatus = async (
    student: Student,
    status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha',
  ) => {
    if (!selectedSchedule) return;
    setSavingStudentId(student.id);
    try {
      await onRecordAttendance({
        date: selectedDate,
        scheduleId: selectedSchedule.id,
        sessionName: selectedSchedule.sessionName,
        studentId: student.id,
        studentName: student.fullName,
        status,
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const resetScheduleForm = () => {
    setEditingScheduleId(null);
    setDayOfWeek('Senin');
    setStartTime('16:30');
    setEndTime('18:30');
    setSessionName('');
    setCategory('Kyorugi Prestasi');
    setCoachName('');
    setMatArea('Matras Utama A');
  };

  const startEditSchedule = (sc: Schedule) => {
    setEditingScheduleId(sc.id);
    setDayOfWeek(sc.dayOfWeek);
    setStartTime(sc.startTime);
    setEndTime(sc.endTime);
    setSessionName(sc.sessionName);
    setCategory(sc.category);
    setCoachName(sc.coachName);
    setMatArea(sc.matArea || '');
    setActiveTab('jadwal');
    setShowScheduleForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionName.trim() || !coachName.trim()) return;
    setSubmitting(true);
    try {
      if (editingScheduleId) {
        await onUpdateSchedule(editingScheduleId, {
          dayOfWeek,
          startTime,
          endTime,
          sessionName: sessionName.trim(),
          category,
          coachName: coachName.trim(),
          matArea: matArea.trim(),
          active: true,
        });
      } else {
        await onAddSchedule({
          dayOfWeek,
          startTime,
          endTime,
          sessionName: sessionName.trim(),
          category,
          coachName: coachName.trim(),
          matArea: matArea.trim() || undefined,
          active: true,
        });
      }
      resetScheduleForm();
      setShowScheduleForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const sortedSchedules = useMemo(() => {
    return [...schedules].sort(
      (a, b) => DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek),
    );
  }, [schedules]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('absensi')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'absensi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Absensi Kedatangan Harian
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'jadwal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Jadwal Latihan Mingguan ({schedules.length})
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {activeTab === 'absensi' && (
            <button
              type="button"
              disabled={!selectedSchedule}
              onClick={() => setShowQrScanner(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Scan QR Absensi
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveTab('jadwal');
              if (showScheduleForm) {
                resetScheduleForm();
                setShowScheduleForm(false);
              } else {
                resetScheduleForm();
                setShowScheduleForm(true);
              }
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'absensi'
                ? 'bg-white hover:bg-slate-50 border border-slate-300 text-slate-700'
                : 'bg-blue-700 hover:bg-blue-800 text-white'
            }`}
          >
            <Plus className="w-4 h-4" />
            {showScheduleForm ? 'Tutup Form' : 'Tambah Jadwal Latihan'}
          </button>
        </div>
      </div>

      {/* Tab 1: Daily Attendance */}
      {activeTab === 'absensi' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal Latihan</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Pilih Sesi Latihan</label>
                <select
                  value={effectiveScheduleId}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {sortedSchedules.length === 0 && <option value="">Belum ada jadwal</option>}
                  {sortedSchedules.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.dayOfWeek} ({sc.startTime}) — {sc.sessionName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-5 text-xs font-mono tabular-nums pt-2 lg:pt-0">
              <span className="text-emerald-700 font-semibold">Hadir: {sessionStats.hadir}</span>
              <span className="text-amber-700 font-semibold">Izin: {sessionStats.izin}</span>
              <span className="text-blue-700 font-semibold">Sakit: {sessionStats.sakit}</span>
              <span className="text-red-700 font-semibold">Alpha: {sessionStats.alpha}</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Presensi Siswa Aktif ({activeStudents.length})
                </h3>
              </div>
              {selectedSchedule && (
                <span className="text-xs text-slate-500">
                  {selectedSchedule.coachName} · {selectedSchedule.startTime}–{selectedSchedule.endTime}
                </span>
              )}
            </div>

            {selectedSchedule && activeStudents.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {activeStudents.map((stu) => {
                  const rec = sessionAttendanceMap.get(stu.id);
                  const currentStatus = rec?.status || null;
                  const isBusy = savingStudentId === stu.id;

                  return (
                    <div
                      key={stu.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{stu.fullName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono tabular-nums text-blue-700 font-medium">
                            {getStudentRegistrationNumber(stu)}
                          </span>{' '}
                          · {stu.beltRank} · {stu.category}
                        </p>
                        {rec?.note && (
                          <p className="text-[11px] text-emerald-700 mt-0.5">{rec.note}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {(['Hadir', 'Izin', 'Sakit', 'Alpha'] as const).map((st) => {
                          const isActive = currentStatus === st;
                          const activeStyle =
                            st === 'Hadir'
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : st === 'Izin'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : st === 'Sakit'
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'bg-red-700 text-white border-red-700';

                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMarkStatus(stu, st)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                isActive
                                  ? activeStyle
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                              }`}
                            >
                              {isActive && <Check className="w-3 h-3" />}
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-14 text-center text-sm text-slate-500 px-6">
                {!selectedSchedule
                  ? 'Tambahkan jadwal latihan terlebih dahulu sebelum mencatat absensi.'
                  : 'Belum ada siswa aktif terdaftar.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Weekly Schedule */}
      {activeTab === 'jadwal' && (
        <div className="space-y-5">
          {showScheduleForm && (
            <form
              onSubmit={handleSaveSchedule}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900">
                {editingScheduleId ? 'Edit Jadwal Latihan' : 'Buat Slot Jadwal Latihan Baru'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Hari *</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as (typeof DAYS_OF_WEEK)[number])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Mulai *</label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Selesai *</label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Kategori Kelas *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="Semua Kelas">Semua Kelas</option>
                    {STUDENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Sesi *</label>
                  <input
                    type="text"
                    required
                    value={sessionName}
                    onChange={(e) => setSessionName(e.target.value)}
                    placeholder="Contoh: Kyorugi Sparring & Taktik"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Pelatih / Sabeum *</label>
                  <input
                    type="text"
                    required
                    value={coachName}
                    onChange={(e) => setCoachName(e.target.value)}
                    placeholder="Contoh: Sabeum Reza Mahendra"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Area Matras</label>
                  <input
                    type="text"
                    value={matArea}
                    onChange={(e) => setMatArea(e.target.value)}
                    placeholder="Matras Utama A"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetScheduleForm();
                    setShowScheduleForm(false);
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
                    : editingScheduleId
                    ? 'Simpan Perubahan'
                    : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedSchedules.length > 0 ? (
              sortedSchedules.map((sc) => (
                <div
                  key={sc.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{sc.dayOfWeek}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums text-slate-600 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {sc.startTime}–{sc.endTime}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{sc.sessionName}</h4>
                    <p className="text-xs text-slate-500">
                      {sc.category} · {sc.coachName}{sc.matArea ? ` · ${sc.matArea}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditSchedule(sc)}
                      className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                      aria-label="Edit jadwal"
                      title="Edit jadwal"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(sc.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                      aria-label="Hapus jadwal"
                      title="Hapus jadwal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
                Belum ada jadwal latihan tersimpan.
              </div>
            )}
          </div>
        </div>
      )}

      {showQrScanner && selectedSchedule && (
        <QrAttendanceScannerModal
          selectedDate={selectedDate}
          schedule={selectedSchedule}
          students={students}
          sessionAttendanceMap={sessionAttendanceMap}
          onRecordAttendance={onRecordAttendance}
          onClose={() => setShowQrScanner(false)}
        />
      )}
    </div>
  );
};

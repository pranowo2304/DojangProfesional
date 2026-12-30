import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  IdCard,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  X,
  MessageCircle,
  Trophy,
  Activity,
} from 'lucide-react';
import {
  AthleteSwot,
  AttendanceRecord,
  BELT_RANKS,
  DojangSettings,
  MatchHistoryRecord,
  Student,
  STUDENT_CATEGORIES,
  TrainingLog,
  WEIGHT_CLASSES,
} from '../types/dojang';
import {
  buildWhatsAppUrl,
  formatIDR,
  GENERATED_ASSETS,
  generateRegistrationNumber,
  getCurrentMonthKey,
  getStudentRegistrationNumber,
  getTodayISO,
} from '../lib/formatters';
import { MemberCardModal } from './MemberCardModal';
import { DEFAULT_LOGO_THEME, LogoThemePalette } from '../lib/logoPalette';

interface StudentsViewProps {
  settings: DojangSettings | null;
  logoTheme?: LogoThemePalette;
  students: Student[];
  attendance: AttendanceRecord[];
  trainingLogs: TrainingLog[];
  athleteSwots: AthleteSwot[];
  matchHistory: MatchHistoryRecord[];
  defaultFee: number;
  onAddStudent: (
    student: Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    createFirstInvoice?: { monthKey: string; dueDate: string },
  ) => Promise<void>;
  onUpdateStudent: (
    id: string,
    updates: Partial<Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  settings,
  logoTheme = DEFAULT_LOGO_THEME,
  students,
  attendance,
  trainingLogs,
  athleteSwots,
  matchHistory,
  defaultFee,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [cardStudentId, setCardStudentId] = useState<string | null>(null);
  const [inspectorQrUrl, setInspectorQrUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [registrationNumber, setRegistrationNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [birthDate, setBirthDate] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [beltRank, setBeltRank] = useState<string>(BELT_RANKS[0]);
  const [category, setCategory] = useState<(typeof STUDENT_CATEGORIES)[number]>('Kyorugi Prestasi');
  const [weightClass, setWeightClass] = useState<string>('Under 58kg');
  const [weightKg, setWeightKg] = useState<string>('55');
  const [heightCm, setHeightCm] = useState<string>('168');
  const [monthlyFee, setMonthlyFee] = useState<string>(String(defaultFee || 300000));
  const [status, setStatus] = useState<Student['status']>('Aktif');
  const [joinDate, setJoinDate] = useState<string>(getTodayISO());
  const [autoInvoice, setAutoInvoice] = useState(true);

  useEffect(() => {
    if (!editingStudentId && !showForm) {
      setMonthlyFee(String(defaultFee || 300000));
    }
  }, [defaultFee, editingStudentId, showForm]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const q = search.trim().toLowerCase();
      const regNo = getStudentRegistrationNumber(s).toLowerCase();
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        regNo.includes(q) ||
        s.beltRank.toLowerCase().includes(q) ||
        s.weightClass.toLowerCase().includes(q) ||
        s.whatsapp.includes(q);
      const matchesCategory = categoryFilter === 'Semua' || s.category === categoryFilter;
      const matchesStatus = statusFilter === 'Semua' || s.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [students, search, categoryFilter, statusFilter]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId],
  );

  const cardStudent = useMemo(
    () => students.find((s) => s.id === cardStudentId) || null,
    [students, cardStudentId],
  );

  useEffect(() => {
    if (!selectedStudent) {
      setInspectorQrUrl('');
      return;
    }
    let cancelled = false;
    const regNo = getStudentRegistrationNumber(selectedStudent);
    QRCode.toDataURL(regNo, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setInspectorQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setInspectorQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudent]);

  const resetForm = () => {
    const today = getTodayISO();
    setEditingStudentId(null);
    setRegistrationNumber(
      generateRegistrationNumber(
        students.map((s) => getStudentRegistrationNumber(s)),
        today,
      ),
    );
    setFullName('');
    setGender('Laki-laki');
    setBirthDate('');
    setWhatsapp('');
    setGuardianName('');
    setBeltRank(BELT_RANKS[0]);
    setCategory('Kyorugi Prestasi');
    setWeightClass('Under 58kg');
    setWeightKg('55');
    setHeightCm('168');
    setMonthlyFee(String(defaultFee || 300000));
    setStatus('Aktif');
    setJoinDate(today);
    setAutoInvoice(true);
    setFormError(null);
  };

  const startEditStudent = (stu: Student) => {
    setEditingStudentId(stu.id);
    setRegistrationNumber(getStudentRegistrationNumber(stu));
    setFullName(stu.fullName);
    setGender(stu.gender);
    setBirthDate(stu.birthDate || '');
    setWhatsapp(stu.whatsapp);
    setGuardianName(stu.guardianName || '');
    setBeltRank(stu.beltRank);
    setCategory(stu.category);
    setWeightClass(stu.weightClass);
    setWeightKg(stu.weightKg !== undefined ? String(stu.weightKg) : '');
    setHeightCm(stu.heightCm !== undefined ? String(stu.heightCm) : '');
    setMonthlyFee(String(stu.monthlyFee));
    setStatus(stu.status);
    setJoinDate(stu.joinDate);
    setFormError(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setFormError('Nama lengkap siswa minimal 2 karakter.');
      return;
    }
    if (whatsapp.replace(/\D/g, '').length < 8) {
      setFormError('Nomor WhatsApp minimal 8 digit angka.');
      return;
    }

    const finalRegNo =
      registrationNumber.trim().toUpperCase() ||
      generateRegistrationNumber(
        students.map((s) => getStudentRegistrationNumber(s)),
        joinDate,
      );

    const duplicateReg = students.find(
      (s) =>
        s.id !== editingStudentId &&
        getStudentRegistrationNumber(s).toUpperCase() === finalRegNo,
    );
    if (duplicateReg) {
      setFormError(`Nomor registrasi ${finalRegNo} sudah digunakan oleh ${duplicateReg.fullName}.`);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const avatarUrl =
        gender === 'Perempuan' ? GENERATED_ASSETS.athleteFemale : GENERATED_ASSETS.athleteMale;

      if (editingStudentId) {
        await onUpdateStudent(editingStudentId, {
          registrationNumber: finalRegNo,
          fullName: fullName.trim(),
          gender,
          birthDate: birthDate || '',
          whatsapp: whatsapp.trim(),
          guardianName: guardianName.trim(),
          beltRank,
          category,
          weightClass,
          weightKg: weightKg ? Number(weightKg) : 0,
          heightCm: heightCm ? Number(heightCm) : 0,
          monthlyFee: Number(monthlyFee) || 0,
          status,
          joinDate,
          avatarUrl,
        });
      } else {
        const monthKey = getCurrentMonthKey();
        await onAddStudent(
          {
            registrationNumber: finalRegNo,
            fullName: fullName.trim(),
            gender,
            birthDate: birthDate || undefined,
            whatsapp: whatsapp.trim(),
            guardianName: guardianName.trim() || undefined,
            beltRank,
            category,
            weightClass,
            weightKg: weightKg ? Number(weightKg) : undefined,
            heightCm: heightCm ? Number(heightCm) : undefined,
            monthlyFee: Number(monthlyFee) || 0,
            status: 'Aktif',
            joinDate,
            avatarUrl,
          },
          autoInvoice ? { monthKey, dueDate: `${monthKey}-10` } : undefined,
        );
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedStats = useMemo(() => {
    if (!selectedStudent) return null;
    const stuAtt = attendance.filter((a) => a.studentId === selectedStudent.id);
    const present = stuAtt.filter((a) => a.status === 'Hadir').length;
    const attRate = stuAtt.length > 0 ? Math.round((present / stuAtt.length) * 100) : 0;
    const logs = trainingLogs.filter((l) => l.studentId === selectedStudent.id);
    const swot = athleteSwots.find((s) => s.studentId === selectedStudent.id) || null;
    const matches = matchHistory.filter((m) => m.studentId === selectedStudent.id);
    const wins = matches.filter((m) => m.result === 'Menang').length;
    const avgScore =
      logs.length > 0
        ? Math.round(
            logs.reduce(
              (acc, l) => acc + (l.techniqueScore + l.staminaScore + l.speedScore + l.disciplineScore) / 4,
              0,
            ) / logs.length,
          )
        : 0;
    return { attRate, attCount: stuAtt.length, logs, swot, matches, wins, avgScore };
  }, [selectedStudent, attendance, trainingLogs, athleteSwots, matchHistory]);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atlet, no. registrasi, sabuk, WA..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="Semua">Semua Kategori</option>
            {STUDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {['Semua', 'Aktif', 'Cuti', 'Non-Aktif'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          {showForm ? 'Tutup Form' : 'Registrasi Siswa Baru'}
        </button>
      </div>

      {/* Registration / Edit Form Panel */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {editingStudentId ? 'Edit Data Siswa / Atlet' : 'Formulir Registrasi Siswa / Atlet Baru'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {editingStudentId
                  ? 'Perbarui biodata, tingkatan sabuk, kelas tanding, iuran bulanan, atau kontak WhatsApp.'
                  : 'Lengkapi biodata, tingkatan sabuk, kelas tanding, dan kontak WhatsApp orang tua/atlet.'}
              </p>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nomor Registrasi (untuk QR Code) *
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                  placeholder="TKD-2026-0001"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono uppercase tracking-wide focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  title="Generate nomor registrasi otomatis"
                  onClick={() =>
                    setRegistrationNumber(
                      generateRegistrationNumber(
                        students
                          .filter((s) => s.id !== editingStudentId)
                          .map((s) => getStudentRegistrationNumber(s)),
                        joinDate,
                      ),
                    )
                  }
                  className="p-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Dimas Pratama"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenis Kelamin *</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Laki-laki' | 'Perempuan')}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal Lahir</label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nomor WhatsApp *</label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Orang Tua / Wali</label>
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Opsional untuk siswa remaja/anak"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tingkat Sabuk (Geup / Dan) *</label>
              <select
                value={beltRank}
                onChange={(e) => setBeltRank(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              >
                {BELT_RANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Program / Kategori *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as (typeof STUDENT_CATEGORIES)[number])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              >
                {STUDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas Berat / Divisi *</label>
              <select
                value={weightClass}
                onChange={(e) => setWeightClass(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              >
                {WEIGHT_CLASSES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Berat (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Tinggi (cm)</label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Iuran SPP Bulanan (Rp) *</label>
              <input
                type="number"
                required
                min={0}
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal Bergabung *</label>
              <input
                type="date"
                required
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            {editingStudentId ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Status Keanggotaan</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Student['status'])}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-600"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Cuti">Cuti</option>
                  <option value="Non-Aktif">Non-Aktif</option>
                </select>
              </div>
            ) : (
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoInvoice}
                    onChange={(e) => setAutoInvoice(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Buat tagihan iuran bulan ini secara otomatis</span>
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {submitting
                ? 'Menyimpan...'
                : editingStudentId
                ? 'Simpan Perubahan'
                : 'Simpan Pendaftaran'}
            </button>
          </div>
        </form>
      )}

      {/* Main Grid: Table + Selected Athlete Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`${selectedStudent ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white border border-slate-200 rounded-xl overflow-hidden`}>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Siswa &amp; Atlet ({filteredStudents.length})
            </h3>
            <span className="text-xs text-slate-500">Klik baris atlet untuk membuka profil lengkap</span>
          </div>

          {filteredStudents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1D4ED8] text-white text-xs font-semibold tracking-wide">
                    <th className="py-3.5 px-4">Atlet</th>
                    <th className="py-3.5 px-4">Sabuk &amp; Divisi</th>
                    <th className="py-3.5 px-4">WhatsApp</th>
                    <th className="py-3.5 px-4 text-right">Iuran/Bln</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/80 text-sm">
                  {filteredStudents.map((stu, idx) => {
                    const isSelected = stu.id === selectedStudentId;
                    const isBlueRow = idx % 2 === 0;
                    const rowBgClass = isBlueRow
                      ? isSelected
                        ? 'bg-[#BFDBFE] ring-2 ring-inset ring-[#1D4ED8]'
                        : 'bg-[#DBEAFE] hover:bg-[#BFDBFE]'
                      : isSelected
                      ? 'bg-[#D8B4FE] ring-2 ring-inset ring-purple-700'
                      : 'bg-[#E9D5FF] hover:bg-[#D8B4FE]';

                    return (
                      <tr
                        key={stu.id}
                        onClick={() => setSelectedStudentId(stu.id)}
                        className={`transition-colors cursor-pointer ${rowBgClass}`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                stu.avatarUrl ||
                                (stu.gender === 'Perempuan'
                                  ? GENERATED_ASSETS.athleteFemale
                                  : GENERATED_ASSETS.athleteMale)
                              }
                              alt={stu.fullName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover bg-white ring-2 ring-white/80 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-950 truncate">{stu.fullName}</p>
                              <p
                                className={`text-xs truncate ${
                                  isBlueRow ? 'text-slate-800' : 'text-purple-950/85'
                                }`}
                              >
                                <span
                                  className={`font-mono tabular-nums font-semibold ${
                                    isBlueRow ? 'text-[#1E3A8A]' : 'text-purple-900'
                                  }`}
                                >
                                  {getStudentRegistrationNumber(stu)}
                                </span>{' '}
                                · {stu.category}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-950 text-xs font-semibold">{stu.beltRank}</p>
                          <p
                            className={`text-xs mt-0.5 ${
                              isBlueRow ? 'text-slate-800' : 'text-purple-950/85'
                            }`}
                          >
                            {stu.weightClass}
                          </p>
                        </td>
                        <td
                          className={`py-3 px-4 font-mono tabular-nums text-xs font-medium ${
                            isBlueRow ? 'text-slate-900' : 'text-purple-950'
                          }`}
                        >
                          {stu.whatsapp}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-950">
                          {formatIDR(stu.monthlyFee)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              stu.status === 'Aktif'
                                ? 'text-emerald-900'
                                : stu.status === 'Cuti'
                                ? 'text-amber-900'
                                : 'text-slate-800'
                            }`}
                          >
                            {stu.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setCardStudentId(stu.id)}
                              title="Kartu Anggota & QR Code"
                              className="p-1.5 bg-white/75 hover:bg-white text-[#1D4ED8] rounded-md transition-colors cursor-pointer"
                            >
                              <IdCard className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditStudent(stu)}
                              title="Edit data siswa"
                              className="p-1.5 bg-white/75 hover:bg-white text-slate-800 hover:text-[#1D4ED8] rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <a
                              href={buildWhatsAppUrl(
                                stu.whatsapp,
                                `Halo ${stu.fullName}, informasi dari admin Dojang Taekwondo.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Hubungi via WhatsApp"
                              className="p-1.5 bg-white/75 hover:bg-white text-emerald-800 rounded-md transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedStudentId === stu.id) setSelectedStudentId(null);
                                if (cardStudentId === stu.id) setCardStudentId(null);
                                onDeleteStudent(stu.id);
                              }}
                              title="Hapus siswa"
                              className="p-1.5 bg-white/75 hover:bg-white text-slate-700 hover:text-red-700 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-16 text-center px-6">
              <p className="text-sm font-medium text-slate-700">Belum ada data siswa yang cocok</p>
              <p className="text-xs text-slate-500 mt-1">
                Klik tombol &ldquo;Registrasi Siswa Baru&rdquo; untuk menambahkan anggota dojang.
              </p>
            </div>
          )}
        </div>

        {/* Athlete Detail Inspector */}
        {selectedStudent && selectedStats && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <img
                  src={
                    selectedStudent.avatarUrl ||
                    (selectedStudent.gender === 'Perempuan'
                      ? GENERATED_ASSETS.athleteFemale
                      : GENERATED_ASSETS.athleteMale)
                  }
                  alt={selectedStudent.fullName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover bg-slate-100"
                />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{selectedStudent.fullName}</h3>
                  <p className="font-mono tabular-nums text-xs font-semibold text-blue-700 mt-0.5">
                    {getStudentRegistrationNumber(selectedStudent)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedStudent.beltRank} · {selectedStudent.weightClass}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bergabung {selectedStudent.joinDate} · WA {selectedStudent.whatsapp}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => startEditStudent(selectedStudent)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  aria-label="Tutup profil"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Inline QR Code & Kartu Anggota Strip */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0">
                  {inspectorQrUrl ? (
                    <img
                      src={inspectorQrUrl}
                      alt={`QR Code ${getStudentRegistrationNumber(selectedStudent)}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">QR Code &amp; Kartu Anggota</p>
                  <p className="font-mono tabular-nums text-xs text-slate-600 mt-0.5 truncate">
                    {getStudentRegistrationNumber(selectedStudent)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Siap dipindai untuk absensi kehadiran
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCardStudentId(selectedStudent.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <IdCard className="w-3.5 h-3.5" />
                Kartu Anggota
              </button>
            </div>

            {/* Quick Belt / Status Update */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Update Sabuk</label>
                <select
                  value={selectedStudent.beltRank}
                  onChange={(e) => onUpdateStudent(selectedStudent.id, { beltRank: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-800"
                >
                  {BELT_RANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Status Keanggotaan</label>
                <select
                  value={selectedStudent.status}
                  onChange={(e) =>
                    onUpdateStudent(selectedStudent.id, {
                      status: e.target.value as Student['status'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-800"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Cuti">Cuti</option>
                  <option value="Non-Aktif">Non-Aktif</option>
                </select>
              </div>
            </div>

            {/* Metric Summary */}
            <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Postur Fisik</p>
                <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedStudent.heightCm || '-'} cm / {selectedStudent.weightKg || '-'} kg
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Kehadiran</p>
                <p className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-0.5">
                  {selectedStats.attRate}% ({selectedStats.attCount}x)
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Rata-rata Latihan</p>
                <p className="font-mono tabular-nums text-sm font-semibold text-blue-700 mt-0.5">
                  {selectedStats.avgScore > 0 ? `${selectedStats.avgScore}/100` : '-'}
                </p>
              </div>
            </div>

            {/* SWOT Snapshot */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 mb-2">
                <Activity className="w-3.5 h-3.5 text-blue-700" />
                <span>Ringkasan Analisa SWOT</span>
              </div>
              {selectedStats.swot ? (
                <div className="space-y-2 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-emerald-700">Kekuatan:</span>{' '}
                    {selectedStats.swot.strengths.slice(0, 2).join('; ')}
                  </p>
                  <p>
                    <span className="font-semibold text-red-700">Kelemahan:</span>{' '}
                    {selectedStats.swot.weaknesses.slice(0, 2).join('; ')}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Belum ada analisa SWOT untuk atlet ini.</p>
              )}
            </div>

            {/* Competition History & Achievements */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-900 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-600" />
                  Riwayat Tanding &amp; Pencapaian ({selectedStats.matches.length})
                </span>
                <span className="font-mono tabular-nums text-slate-500 font-normal">
                  {selectedStats.wins} Menang
                </span>
              </div>
              {selectedStats.matches.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {selectedStats.matches.slice(0, 4).map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{m.tournamentName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {m.date} · vs {m.opponentName} · Skor {m.scoreSummary}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-xs font-semibold ${
                            m.achievement === 'Medali Emas'
                              ? 'text-amber-600'
                              : m.result === 'Menang'
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {m.achievement}
                        </p>
                        <p className="text-[11px] text-slate-500">{m.result}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Belum ada riwayat pertandingan tercatat.</p>
              )}
            </div>
          </div>
        )}
      </div>

      {cardStudent && (
        <MemberCardModal
          student={cardStudent}
          settings={settings}
          logoTheme={logoTheme}
          onClose={() => setCardStudentId(null)}
        />
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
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
  ArrowUpRight,
  Calendar,
  CreditCard,
  Database,
  MessageCircle,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AttendanceRecord,
  DojangSettings,
  FinanceTransaction,
  LiveMatch,
  MatchHistoryRecord,
  NavSection,
  Payment,
  Rival,
  Schedule,
  Student,
} from '../types/dojang';
import { buildWhatsAppUrl, formatIDR, formatMonthLabel, GENERATED_ASSETS } from '../lib/formatters';
import { DEFAULT_LOGO_THEME, LogoThemePalette } from '../lib/logoPalette';

interface DashboardViewProps {
  settings: DojangSettings | null;
  logoTheme?: LogoThemePalette;
  students: Student[];
  payments: Payment[];
  transactions: FinanceTransaction[];
  schedules: Schedule[];
  attendance: AttendanceRecord[];
  rivals: Rival[];
  liveMatches: LiveMatch[];
  matchHistory: MatchHistoryRecord[];
  seeding: boolean;
  onLoadSampleData: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  logoTheme = DEFAULT_LOGO_THEME,
  students,
  payments,
  transactions,
  schedules,
  attendance,
  rivals,
  liveMatches,
  matchHistory,
  seeding,
  onLoadSampleData,
  onNavigate,
}) => {
  const [bannerImgError, setBannerImgError] = useState(false);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students],
  );

  const financeSummary = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === 'pemasukan')
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = transactions
      .filter((t) => t.type === 'pengeluaran')
      .reduce((acc, t) => acc + t.amount, 0);
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const paymentStats = useMemo(() => {
    const unpaid = payments.filter((p) => p.status !== 'lunas');
    const overdue = payments.filter((p) => p.status === 'menunggak');
    const paid = payments.filter((p) => p.status === 'lunas');
    const rate = payments.length > 0 ? Math.round((paid.length / payments.length) * 100) : 0;
    return { unpaid, overdue, paid, rate };
  }, [payments]);

  const attendanceRate = useMemo(() => {
    if (attendance.length === 0) return 0;
    const present = attendance.filter((a) => a.status === 'Hadir').length;
    return Math.round((present / attendance.length) * 100);
  }, [attendance]);

  const medalStats = useMemo(() => {
    const gold = matchHistory.filter((m) => m.achievement === 'Medali Emas').length;
    const silver = matchHistory.filter((m) => m.achievement === 'Medali Perak').length;
    const bronze = matchHistory.filter((m) => m.achievement === 'Medali Perunggu').length;
    const wins = matchHistory.filter((m) => m.result === 'Menang').length;
    const winRate = matchHistory.length > 0 ? Math.round((wins / matchHistory.length) * 100) : 0;
    return { gold, silver, bronze, totalMedals: gold + silver + bronze, winRate };
  }, [matchHistory]);

  const chartData = useMemo(() => {
    const map = new Map<string, { label: string; Pemasukan: number; Pengeluaran: number }>();
    for (const tx of transactions) {
      const key = tx.date.slice(0, 7);
      const current = map.get(key) || { label: formatMonthLabel(key), Pemasukan: 0, Pengeluaran: 0 };
      if (tx.type === 'pemasukan') {
        current.Pemasukan += tx.amount;
      } else {
        current.Pengeluaran += tx.amount;
      }
      map.set(key, current);
    }
    const entries = Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, val]) => val);
    return entries.slice(-6);
  }, [transactions]);

  const activeLiveMatch = liveMatches.find((m) => m.status === 'active') || liveMatches[0] || null;
  const dojangTitle = settings?.dojangName || 'Dojang Taekwondo Anda';
  const showSeedBanner = students.length === 0 && !settings?.sampleSeeded;

  return (
    <div className="space-y-8">
      {/* Welcome / Empty Seed Banner */}
      {showSeedBanner && (
        <div className="bg-sky-50/90 border-2 border-sky-300 rounded-xl p-6 shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 ease-out flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              Mulai Kelola Dojang Taekwondo Anda
            </h2>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">
              Database dojang Anda siap digunakan. Anda dapat langsung mendaftarkan siswa pertama atau memuat paket data contoh (5 atlet, jadwal latihan, iuran, keuangan, rival YouTube &amp; live match) untuk mengeksplorasi seluruh fitur.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLoadSampleData}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat Data Contoh...' : 'Muat Data Contoh Dojang'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Daftar Siswa Manual
            </button>
          </div>
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="group text-left bg-[#EFF6FF] border-2 border-[#60A5FA] hover:border-[#2563EB] rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#1E3A8A] text-xs font-semibold mb-3">
            <span>Siswa Aktif</span>
            <span className="w-8 h-8 rounded-lg bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-950">
            {activeStudents.length}
            <span className="text-sm font-normal text-slate-600 ml-1">/ {students.length} total</span>
          </div>
          <p className="text-xs text-[#1E40AF]/85 font-medium mt-2">
            {students.filter((s) => s.category.includes('Prestasi')).length} atlet kelas prestasi
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="group text-left bg-emerald-50 border-2 border-emerald-400 hover:border-emerald-600 rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out cursor-pointer"
        >
          <div className="flex items-center justify-between text-emerald-900 text-xs font-semibold mb-3">
            <span>Saldo Kas Dojang</span>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3">
              <CreditCard className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-950">
            {formatIDR(financeSummary.balance)}
          </div>
          <p className="text-xs text-emerald-900/80 font-medium mt-2">
            Realisasi iuran {paymentStats.rate}% · {paymentStats.unpaid.length} belum lunas
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="group text-left bg-violet-50 border-2 border-violet-400 hover:border-violet-600 rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out cursor-pointer"
        >
          <div className="flex items-center justify-between text-violet-900 text-xs font-semibold mb-3">
            <span>Rasio Kehadiran</span>
            <span className="w-8 h-8 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-950">
            {attendanceRate}%
          </div>
          <p className="text-xs text-violet-900/80 font-medium mt-2">
            {schedules.filter((s) => s.active).length} sesi aktif mingguan · {attendance.length} catatan
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('match_history')}
          className="group text-left bg-amber-50 border-2 border-amber-400 hover:border-amber-600 rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300 ease-out cursor-pointer"
        >
          <div className="flex items-center justify-between text-amber-950 text-xs font-semibold mb-3">
            <span>Prestasi &amp; Win Rate</span>
            <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3">
              <Trophy className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-950">
            {medalStats.totalMedals} Medali
          </div>
          <p className="text-xs text-amber-950/80 font-medium mt-2 tabular-nums">
            {medalStats.gold} Emas · {medalStats.silver} Perak · {medalStats.bronze} Perunggu · {medalStats.winRate}% Win
          </p>
        </button>
      </div>

      {/* Main 2-Column Analytics & Live Intel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Financial Cashflow Chart */}
        <div className="lg:col-span-7 bg-white border-2 border-teal-400 hover:border-teal-600 rounded-xl shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden flex flex-col">
          <div className="px-6 py-4 bg-teal-50/90 border-b border-teal-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-teal-950">Arus Kas Keuangan Dojang</h2>
              <p className="text-xs text-teal-900/75 mt-0.5">
                Pemasukan iuran &amp; pendaftaran dibandingkan pengeluaran operasional
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-teal-300 text-xs font-semibold text-teal-800 hover:bg-teal-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Laporan
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-6 flex-1 flex flex-col">
            <div className="grid grid-cols-2 gap-4 pb-5 mb-5 border-b border-teal-100">
              <div className="p-3.5 rounded-lg bg-emerald-50/75 border border-emerald-200">
                <p className="text-xs font-medium text-emerald-900/80">Total Pemasukan</p>
                <p className="font-mono tabular-nums text-lg font-bold text-emerald-800 mt-0.5">
                  {formatIDR(financeSummary.income)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-rose-50/75 border border-rose-200">
                <p className="text-xs font-medium text-rose-900/80">Total Pengeluaran</p>
                <p className="font-mono tabular-nums text-lg font-bold text-rose-800 mt-0.5">
                  {formatIDR(financeSummary.expense)}
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-[240px]">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${Math.round(v / 1000)}rb`}
                    />
                    <Tooltip
                      formatter={(value) => formatIDR(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="Pemasukan" fill={logoTheme.primary} radius={[4, 4, 0, 0]} maxBarSize={38} />
                    <Bar dataKey="Pengeluaran" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[240px] flex flex-col items-center justify-center text-center border border-dashed border-teal-200 bg-teal-50/30 rounded-lg p-6">
                  <p className="text-sm font-medium text-slate-700">Belum ada transaksi keuangan</p>
                  <p className="text-xs text-slate-500 mt-1">Catat pelunasan iuran atau transaksi kas untuk melihat grafik.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sport Intelligence & Real-Time Match Spotlight */}
        <div className="group lg:col-span-5 bg-white border-2 border-indigo-400 hover:border-indigo-600 rounded-xl shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden flex flex-col">
          <div className="relative h-44 bg-slate-900 overflow-hidden">
            {!bannerImgError ? (
              <img
                src={GENERATED_ASSETS.scoutingBanner}
                alt="Pertandingan Kyorugi Taekwondo"
                referrerPolicy="no-referrer"
                onError={() => setBannerImgError(true)}
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-indigo-950 to-slate-900" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 text-white">
              <p className="text-xs text-indigo-200 font-medium">Sport Intelligence Center</p>
              <h3 className="text-lg font-bold tracking-tight mt-0.5">
                Scouting Rival &amp; Statistik Live Kyorugi
              </h3>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between space-y-5 bg-indigo-50/25">
            {activeLiveMatch ? (
              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                  <span className="font-semibold text-slate-800 truncate">{activeLiveMatch.tournamentName}</span>
                  <span className="font-mono tabular-nums shrink-0 ml-2">
                    Ronde {activeLiveMatch.round} · {activeLiveMatch.status === 'active' ? 'Berlangsung' : 'Selesai'}
                  </span>
                </div>
                <div className="kyorugi-official-colors grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-white border border-indigo-200">
                  <div>
                    <p className="text-xs font-medium text-blue-700">Chung (Biru)</p>
                    <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{activeLiveMatch.chungName}</p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-blue-700 mt-1">
                      {activeLiveMatch.chungScore}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-red-700">Hong (Merah)</p>
                    <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{activeLiveMatch.hongName}</p>
                    <p className="font-mono tabular-nums text-2xl font-bold text-red-700 mt-1">
                      {activeLiveMatch.hongScore}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-white border border-indigo-200">
                <p className="text-sm font-semibold text-slate-800">Belum ada papan skor tanding aktif</p>
                <p className="text-xs text-slate-600 mt-1">
                  Catat skor, akurasi tendangan, dan gam-jeom secara real-time saat atlet bertanding.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between text-xs font-medium text-indigo-950/80">
              <span>{rivals.length} Profil Rival Terpantau</span>
              <span>·</span>
              <span>{rivals.filter((r) => (r.aiSwotStrengths?.length || 0) > 0).length} Analisa SWOT AI</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('sport_intel')}
                className="flex-1 px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Buka Sport Intelligence
              </button>
              <button
                type="button"
                onClick={() => onNavigate('live_match')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-900 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-red-600" />
                Live Tracker
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Operational Row: Pending Payments with WhatsApp Action + Weekly Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Unpaid Dues Quick WhatsApp Reminder */}
        <div className="lg:col-span-6 bg-white border-2 border-rose-400 hover:border-rose-600 rounded-xl shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden">
          <div className="px-6 py-4 bg-rose-50/85 border-b border-rose-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-rose-950">Iuran Perlu Pengingat WhatsApp</h3>
              <p className="text-xs text-rose-900/75 mt-0.5">
                Daftar tagihan belum lunas &amp; menunggak dengan pesan WA otomatis
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('whatsapp')}
              className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-xs font-semibold text-rose-800 hover:bg-rose-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pusat WA
            </button>
          </div>

          <div className="p-6">
            {paymentStats.unpaid.length > 0 ? (
              <div className="divide-y divide-rose-100">
                {paymentStats.unpaid.slice(0, 5).map((pay) => {
                  const student = students.find((s) => s.id === pay.studentId);
                  const msg = `Halo Orang Tua/Wali ${pay.studentName}, kami dari ${dojangTitle} mengingatkan iuran SPP bulan ${formatMonthLabel(pay.monthKey)} sebesar ${formatIDR(pay.amount)} (jatuh tempo ${pay.dueDate}). Terima kasih atas dukungannya.`;
                  return (
                    <div
                      key={pay.id}
                      className="py-3 px-2 -mx-2 rounded-lg hover:bg-rose-50/50 transition-colors flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{pay.studentName}</p>
                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          {formatMonthLabel(pay.monthKey)} · Jatuh tempo {pay.dueDate} ·{' '}
                          <span className={pay.status === 'menunggak' ? 'text-red-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {pay.status === 'menunggak' ? 'Menunggak' : 'Belum Lunas'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                          {formatIDR(pay.amount)}
                        </span>
                        {student?.whatsapp && (
                          <a
                            href={buildWhatsAppUrl(student.whatsapp, msg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WA
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                Seluruh tagihan iuran siswa berstatus lunas.
              </div>
            )}
          </div>
        </div>

        {/* Weekly Training Schedule Summary */}
        <div className="lg:col-span-6 bg-white border-2 border-sky-400 hover:border-sky-600 rounded-xl shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden">
          <div className="px-6 py-4 bg-sky-50/90 border-b border-sky-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-sky-950">Jadwal Latihan Mingguan</h3>
              <p className="text-xs text-sky-900/75 mt-0.5">
                {settings?.headCoach || 'Program latihan rutin seluruh kelas dojang'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="px-3 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-semibold text-sky-800 hover:bg-sky-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kelola &amp; Absensi
            </button>
          </div>

          <div className="p-6">
            {schedules.length > 0 ? (
              <div className="divide-y divide-sky-100">
                {schedules.slice(0, 5).map((sc) => (
                  <div
                    key={sc.id}
                    className="py-3 px-2 -mx-2 rounded-lg hover:bg-sky-50/50 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{sc.sessionName}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {sc.category} · {sc.coachName}{sc.matArea ? ` · ${sc.matArea}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-sky-950">{sc.dayOfWeek}</p>
                      <p className="font-mono tabular-nums text-xs text-slate-600 mt-0.5">
                        {sc.startTime}–{sc.endTime}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                Belum ada jadwal latihan terdaftar.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarCheck,
  Crosshair,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Radio,
  Settings,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { FinanceView } from './components/FinanceView';
import { ScheduleAttendanceView } from './components/ScheduleAttendanceView';
import { TrainingMaterialsView } from './components/TrainingMaterialsView';
import { AthleteEvalSwotView } from './components/AthleteEvalSwotView';
import { PhysicalTestView } from './components/PhysicalTestView';
import { SportIntelligenceView } from './components/SportIntelligenceView';
import { LiveMatchTrackerView } from './components/LiveMatchTrackerView';
import { MatchHistoryView } from './components/MatchHistoryView';
import { WhatsAppView } from './components/WhatsAppView';
import { SettingsView } from './components/SettingsView';
import { useDojangData } from './hooks/useDojangData';
import { logoutUser } from './lib/firebase';
import {
  applyLogoThemeToDocument,
  clearLogoThemeOverride,
  DEFAULT_LOGO_THEME,
  extractPaletteFromLogo,
  loadSavedLogoThemeOverride,
  LogoThemePalette,
  saveLogoThemeOverride,
} from './lib/logoPalette';
import { NavSection, Rival } from './types/dojang';

interface NavItem {
  id: NavSection;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard Admin', group: 'Operasional Dojang', icon: LayoutDashboard },
  { id: 'students', label: 'Registrasi & Siswa', group: 'Operasional Dojang', icon: Users },
  { id: 'finance', label: 'Iuran & Keuangan', group: 'Operasional Dojang', icon: Wallet },
  { id: 'schedule', label: 'Jadwal & Absensi', group: 'Operasional Dojang', icon: CalendarCheck },
  { id: 'materials', label: 'Materi Latihan Harian', group: 'Pembinaan Atlet', icon: BookOpen },
  { id: 'athlete_eval', label: 'Hasil Latihan & SWOT', group: 'Pembinaan Atlet', icon: Activity },
  { id: 'physical_test', label: 'Tes Fisik Atlet', group: 'Pembinaan Atlet', icon: Dumbbell },
  { id: 'match_history', label: 'Riwayat Tanding & Medali', group: 'Pembinaan Atlet', icon: Trophy },
  { id: 'sport_intel', label: 'Sport Intelligence Rival', group: 'Sport Intelligence', icon: Crosshair },
  { id: 'live_match', label: 'Statistik Tanding Live', group: 'Sport Intelligence', icon: Radio },
  { id: 'whatsapp', label: 'Notifikasi WhatsApp', group: 'Komunikasi', icon: MessageCircle },
  { id: 'settings', label: 'Pengaturan Sistem', group: 'Sistem', icon: Settings },
];

const NAV_GROUPS = ['Operasional Dojang', 'Pembinaan Atlet', 'Sport Intelligence', 'Komunikasi', 'Sistem'];

const PAGE_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Admin Dojang',
    subtitle: 'Ringkasan operasional siswa, arus kas, kehadiran, dan performa kompetisi',
  },
  students: {
    title: 'Registrasi & Daftar Siswa',
    subtitle: 'Kelola biodata atlet, tingkat sabuk Geup/Dan, kelas berat, dan status keanggotaan',
  },
  finance: {
    title: 'Iuran SPP & Laporan Keuangan',
    subtitle: 'Integrasi otomatis tagihan iuran siswa ke buku kas pemasukan dan pengeluaran dojang',
  },
  schedule: {
    title: 'Jadwal Latihan & Absensi Kedatangan',
    subtitle: 'Atur sesi mingguan dan catat kehadiran harian seluruh siswa',
  },
  materials: {
    title: 'Materi Latihan Harian',
    subtitle: 'Kurikulum dan rangkaian drill harian untuk kelas Kyorugi, Poomsae, dan reguler',
  },
  athlete_eval: {
    title: 'Catatan Hasil Latihan & Analisa SWOT Atlet',
    subtitle: 'Evaluasi skor teknik, stamina, kecepatan, disiplin, dan pemetaan SWOT atlet',
  },
  physical_test: {
    title: 'Tes Fisik Atlet & Grafik Sarang Laba-Laba',
    subtitle: 'Evaluasi 6 komponen fisik biomotor atlet dalam grafik radar serta perbandingan progres dan rata-rata dojang',
  },
  match_history: {
    title: 'Riwayat Tanding & Pencapaian Atlet',
    subtitle: 'Arsip pertandingan kejuaraan, skor akhir, rekaman video, dan perolehan medali',
  },
  sport_intel: {
    title: 'Sport Intelligence & Analisa Rival (Gemini AI)',
    subtitle: 'Database rival, embed video YouTube pertandingan, dan analisa SWOT taktis otomatis',
  },
  live_match: {
    title: 'Statistik Performa Pertandingan Real-Time',
    subtitle: 'Papan skor Kyorugi Best-of-3, akurasi tendangan, dan log pertandingan live',
  },
  whatsapp: {
    title: 'Notifikasi WhatsApp Otomatis',
    subtitle: 'Pengingat iuran jatuh tempo dan jadwal latihan siap kirim ke siswa atau orang tua',
  },
  settings: {
    title: 'Pengaturan Sistem Dojang',
    subtitle: 'Kelola nama dojang, alamat, pelatih kepala, logo dojang, dan besaran iuran bulanan default',
  },
};

function DojangWorkspace() {
  const data = useDojangData();
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarLogoError, setSidebarLogoError] = useState(false);
  const [logoTheme, setLogoTheme] = useState<LogoThemePalette>(DEFAULT_LOGO_THEME);

  const logoUrl = data.settings?.logoUrl?.trim() || '';
  const ownerUid = data.user?.uid || '';

  useEffect(() => {
    setSidebarLogoError(false);
  }, [logoUrl]);

  // Automatically sync entire UI color design to the uploaded Dojang logo
  useEffect(() => {
    let cancelled = false;

    const syncTheme = async () => {
      if (!ownerUid) {
        applyLogoThemeToDocument(DEFAULT_LOGO_THEME);
        setLogoTheme(DEFAULT_LOGO_THEME);
        return;
      }

      const savedOverride = loadSavedLogoThemeOverride(ownerUid, logoUrl);
      if (savedOverride) {
        if (!cancelled) {
          setLogoTheme(savedOverride);
          applyLogoThemeToDocument(savedOverride);
        }
        return;
      }

      if (logoUrl) {
        const extracted = await extractPaletteFromLogo(logoUrl);
        if (!cancelled) {
          const resolved = extracted || DEFAULT_LOGO_THEME;
          setLogoTheme(resolved);
          applyLogoThemeToDocument(resolved);
        }
      } else {
        if (!cancelled) {
          setLogoTheme(DEFAULT_LOGO_THEME);
          applyLogoThemeToDocument(DEFAULT_LOGO_THEME);
        }
      }
    };

    syncTheme();
    return () => {
      cancelled = true;
    };
  }, [logoUrl, ownerUid]);

  const handleUpdateLogoTheme = (nextTheme: LogoThemePalette, persistForLogoUrl?: string) => {
    setLogoTheme(nextTheme);
    applyLogoThemeToDocument(nextTheme);
    if (ownerUid) {
      const targetUrl = persistForLogoUrl !== undefined ? persistForLogoUrl : logoUrl;
      if (nextTheme.source === 'custom') {
        saveLogoThemeOverride(ownerUid, targetUrl, nextTheme);
      } else {
        clearLogoThemeOverride(ownerUid);
      }
    }
  };

  const handleResetLogoTheme = async (targetLogoUrl: string) => {
    if (ownerUid) {
      clearLogoThemeOverride(ownerUid);
    }
    const trimmed = targetLogoUrl.trim();
    if (trimmed) {
      const extracted = await extractPaletteFromLogo(trimmed);
      const resolved = extracted || DEFAULT_LOGO_THEME;
      setLogoTheme(resolved);
      applyLogoThemeToDocument(resolved);
    } else {
      setLogoTheme(DEFAULT_LOGO_THEME);
      applyLogoThemeToDocument(DEFAULT_LOGO_THEME);
    }
  };

  if (!data.authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Memuat sesi akun DojangKoryo...</div>
      </div>
    );
  }

  if (!data.user) {
    return <LoginScreen />;
  }

  const dojangName = data.settings?.dojangName || 'Dojang Koryo Nusantara';
  const defaultCoach = data.settings?.headCoach || 'Sabeum Pelatih';
  const defaultFee = data.settings?.defaultMonthlyFee || 300000;
  const currentHeader = PAGE_TITLES[activeNav];

  const handleStartLiveMatchFromRival = async (rival: Rival) => {
    const matchedStu =
      data.students.find((s) => s.id === rival.matchedStudentId) || data.students[0];
    await data.createLiveMatch({
      tournamentName: `Simulasi / Laga vs ${rival.name}`,
      studentId: matchedStu?.id,
      chungName: matchedStu ? matchedStu.fullName : 'Atlet Dojang',
      hongName: `${rival.name} (${rival.clubOrRegion})`,
      weightClass: rival.weightClass,
    });
    setActiveNav('live_match');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#172554] text-white border-r border-[#1E3A8A] relative">
      <div
        className="h-[3px] w-full shrink-0"
        style={{
          background: `linear-gradient(90deg, ${logoTheme.primary} 0%, ${logoTheme.secondary} 100%)`,
        }}
      />
      <div className="h-16 px-6 flex items-center justify-between border-b border-white/15 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveNav('dashboard');
            setMobileMenuOpen(false);
          }}
          className="group flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          {logoUrl && !sidebarLogoError ? (
            <div className="w-8 h-8 rounded-lg border border-white/25 bg-white flex items-center justify-center overflow-hidden shrink-0 transition-transform duration-200 group-hover:scale-105">
              <img
                src={logoUrl}
                alt={dojangName}
                referrerPolicy="no-referrer"
                onError={() => setSidebarLogoError(true)}
                className="w-full h-full object-contain p-0.5"
              />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] border border-white/25 text-white flex items-center justify-center font-display font-bold text-sm shrink-0 transition-transform duration-200 group-hover:scale-105">
              {(dojangName
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('') || 'DK')}
            </div>
          )}
          <span className="font-display font-bold text-base tracking-tight text-white truncate">
            {dojangName}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-white/75 hover:text-white cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group}>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-sky-200/75 mb-2">
              {group}
            </p>
            <div className="space-y-1">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-all duration-200 ease-out transform ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-md shadow-black/25 translate-x-1'
                        : 'text-white/90 hover:text-white hover:bg-white/15 hover:translate-x-1.5 hover:shadow-sm'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ease-out ${
                        isActive
                          ? 'text-white scale-110'
                          : 'text-sky-200 group-hover:text-white group-hover:scale-115 group-hover:-rotate-6'
                      }`}
                    />
                    <span className="truncate transition-transform duration-200 ease-out group-hover:translate-x-0.5">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/15 bg-[#0F1B44]/70 shrink-0">
        <p className="text-xs font-semibold text-white truncate">{defaultCoach}</p>
        {(data.settings?.address || data.settings?.city) && (
          <p className="text-[11px] text-sky-100/80 truncate mt-0.5">
            {data.settings?.address || data.settings?.city}
          </p>
        )}
        <p className="text-[11px] text-sky-200/70 truncate mt-0.5">{data.user?.email}</p>
        <button
          type="button"
          onClick={() => logoutUser()}
          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded-lg transition-all duration-200 ease-out hover:-translate-y-0.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--brand-canvas)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar with Logo Brand Accent */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6 sticky top-0 z-30 relative">
          <div
            className="absolute top-0 left-0 right-0 h-[3px]"
            style={{
              background: `linear-gradient(90deg, ${logoTheme.primary} 0%, ${logoTheme.primary} 65%, ${logoTheme.secondary} 100%)`,
            }}
          />
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                {currentHeader.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeNav !== 'live_match' && (
              <button
                type="button"
                onClick={() => setActiveNav('live_match')}
                style={{ backgroundColor: logoTheme.dark }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 hover:opacity-90 text-white text-xs font-medium rounded-lg transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" style={{ color: logoTheme.secondary }} />
                Live Match Stats
              </button>
            )}
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          <p className="text-xs text-slate-500 mb-6">{currentHeader.subtitle}</p>

          {data.loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && (
                <DashboardView
                  settings={data.settings}
                  logoTheme={logoTheme}
                  students={data.students}
                  payments={data.payments}
                  transactions={data.transactions}
                  schedules={data.schedules}
                  attendance={data.attendance}
                  rivals={data.rivals}
                  liveMatches={data.liveMatches}
                  matchHistory={data.matchHistory}
                  seeding={data.seeding}
                  onLoadSampleData={data.handleLoadSampleData}
                  onNavigate={setActiveNav}
                />
              )}

              {activeNav === 'students' && (
                <StudentsView
                  settings={data.settings}
                  logoTheme={logoTheme}
                  students={data.students}
                  attendance={data.attendance}
                  trainingLogs={data.trainingLogs}
                  athleteSwots={data.athleteSwots}
                  matchHistory={data.matchHistory}
                  defaultFee={defaultFee}
                  onAddStudent={data.addStudent}
                  onUpdateStudent={data.updateStudent}
                  onDeleteStudent={data.deleteStudent}
                />
              )}

              {activeNav === 'finance' && (
                <FinanceView
                  dojangName={dojangName}
                  students={data.students}
                  payments={data.payments}
                  transactions={data.transactions}
                  onAddPayment={data.addPayment}
                  onMarkPaymentPaid={data.markPaymentPaid}
                  onAddTransaction={data.addFinanceTransaction}
                  onDeleteTransaction={data.deleteFinanceTransaction}
                  onLogWhatsApp={data.addWhatsAppLog}
                />
              )}

              {activeNav === 'schedule' && (
                <ScheduleAttendanceView
                  students={data.students}
                  schedules={data.schedules}
                  attendance={data.attendance}
                  onAddSchedule={data.addSchedule}
                  onUpdateSchedule={data.updateSchedule}
                  onDeleteSchedule={data.deleteSchedule}
                  onRecordAttendance={data.recordAttendance}
                />
              )}

              {activeNav === 'materials' && (
                <TrainingMaterialsView
                  materials={data.materials}
                  defaultCoach={defaultCoach}
                  onAddMaterial={data.addTrainingMaterial}
                  onUpdateMaterial={data.updateTrainingMaterial}
                  onDeleteMaterial={data.deleteTrainingMaterial}
                />
              )}

              {activeNav === 'athlete_eval' && (
                <AthleteEvalSwotView
                  settings={data.settings}
                  logoTheme={logoTheme}
                  students={data.students}
                  trainingLogs={data.trainingLogs}
                  athleteSwots={data.athleteSwots}
                  matchHistory={data.matchHistory}
                  attendance={data.attendance}
                  onAddTrainingLog={data.addTrainingLog}
                  onSaveAthleteSwot={data.saveAthleteSwot}
                  onLogWhatsApp={data.addWhatsAppLog}
                />
              )}

              {activeNav === 'physical_test' && (
                <PhysicalTestView
                  students={data.students}
                  physicalTests={data.physicalTests}
                  defaultCoachName={defaultCoach}
                  onAddPhysicalTest={data.addPhysicalTest}
                  onUpdatePhysicalTest={data.updatePhysicalTest}
                  onDeletePhysicalTest={data.deletePhysicalTest}
                />
              )}

              {activeNav === 'sport_intel' && (
                <SportIntelligenceView
                  settings={data.settings}
                  logoTheme={logoTheme}
                  students={data.students}
                  rivals={data.rivals}
                  liveMatches={data.liveMatches}
                  trainingLogs={data.trainingLogs}
                  matchHistory={data.matchHistory}
                  athleteSwots={data.athleteSwots}
                  attendance={data.attendance}
                  onAddRival={data.addRival}
                  onUpdateRival={data.updateRival}
                  onDeleteRival={data.deleteRival}
                  onStartLiveMatchFromRival={handleStartLiveMatchFromRival}
                  onLogWhatsApp={data.addWhatsAppLog}
                />
              )}

              {activeNav === 'live_match' && (
                <LiveMatchTrackerView
                  students={data.students}
                  rivals={data.rivals}
                  liveMatches={data.liveMatches}
                  onCreateLiveMatch={data.createLiveMatch}
                  onUpdateLiveMatch={data.updateLiveMatch}
                  onDeleteLiveMatch={data.deleteLiveMatch}
                  onSaveToMatchHistory={data.addMatchHistory}
                />
              )}

              {activeNav === 'match_history' && (
                <MatchHistoryView
                  students={data.students}
                  matchHistory={data.matchHistory}
                  onAddMatchHistory={data.addMatchHistory}
                  onUpdateMatchHistory={data.updateMatchHistory}
                  onDeleteMatchHistory={data.deleteMatchHistory}
                />
              )}

              {activeNav === 'whatsapp' && (
                <WhatsAppView
                  dojangName={dojangName}
                  students={data.students}
                  payments={data.payments}
                  schedules={data.schedules}
                  materials={data.materials}
                  whatsappLogs={data.whatsappLogs}
                  onLogWhatsApp={data.addWhatsAppLog}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsView
                  settings={data.settings}
                  logoTheme={logoTheme}
                  onUpdateLogoTheme={handleUpdateLogoTheme}
                  onResetLogoTheme={handleResetLogoTheme}
                  onSaveSettings={data.saveDojangSettings}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DojangWorkspace />
    </ErrorBoundary>
  );
}

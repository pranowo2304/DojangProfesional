import { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'finance'
  | 'schedule'
  | 'materials'
  | 'athlete_eval'
  | 'physical_test'
  | 'sport_intel'
  | 'live_match'
  | 'match_history'
  | 'whatsapp'
  | 'settings';

export const BELT_RANKS = [
  'Putih (Geup 10)',
  'Kuning (Geup 9)',
  'Kuning Strip Hijau (Geup 8)',
  'Hijau (Geup 7)',
  'Hijau Strip Biru (Geup 6)',
  'Biru (Geup 5)',
  'Biru Strip Merah (Geup 4)',
  'Merah (Geup 3)',
  'Merah Strip Hitam 1 (Geup 2)',
  'Merah Strip Hitam 2 (Geup 1)',
  'Hitam Dan 1 / Poom 1',
  'Hitam Dan 2 / Poom 2',
  'Hitam Dan 3',
] as const;

export const STUDENT_CATEGORIES = [
  'Kyorugi Prestasi',
  'Poomsae Prestasi',
  'Reguler Remaja',
  'Reguler Anak',
] as const;

export const WEIGHT_CLASSES = [
  'Under 45kg',
  'Under 49kg',
  'Under 54kg',
  'Under 58kg',
  'Under 63kg',
  'Under 68kg',
  'Under 74kg',
  'Under 80kg',
  'Over 80kg',
  'Poomsae Individu',
  'Poomsae Pair / Beregu',
] as const;

export const DAYS_OF_WEEK = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export const TRAINING_FOCUS_OPTIONS = [
  'Kyorugi Taktik',
  'Poomsae Presisi',
  'Fisik & Stamina',
  'Kecepatan & Footwork',
  'Fleksibilitas & Pemulihan',
] as const;

export const RIVAL_STANCES = [
  'Orthodox (Kiri Depan)',
  'Southpaw (Kanan Depan)',
  'Switch-Stance',
] as const;

export const THREAT_LEVELS = ['Rendah', 'Sedang', 'Tinggi', 'Kritis'] as const;

export const ACHIEVEMENT_OPTIONS = [
  'Medali Emas',
  'Medali Perak',
  'Medali Perunggu',
  'Finalis',
  'Partisipasi',
] as const;

export interface DojangSettings {
  id: string;
  ownerId: string;
  dojangName: string;
  headCoach: string;
  address?: string;
  city?: string;
  logoUrl?: string;
  defaultMonthlyFee: number;
  sampleSeeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  ownerId: string;
  registrationNumber?: string;
  fullName: string;
  gender: 'Laki-laki' | 'Perempuan';
  birthDate?: string;
  whatsapp: string;
  guardianName?: string;
  beltRank: string;
  category: (typeof STUDENT_CATEGORIES)[number];
  weightClass: string;
  weightKg?: number;
  heightCm?: number;
  monthlyFee: number;
  status: 'Aktif' | 'Cuti' | 'Non-Aktif';
  joinDate: string;
  avatarUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Payment {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  monthKey: string;
  amount: number;
  dueDate: string;
  status: 'belum_lunas' | 'menunggak' | 'lunas';
  paidAt?: string;
  method?: string;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FinanceTransaction {
  id: string;
  ownerId: string;
  type: 'pemasukan' | 'pengeluaran';
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Schedule {
  id: string;
  ownerId: string;
  dayOfWeek: (typeof DAYS_OF_WEEK)[number];
  startTime: string;
  endTime: string;
  sessionName: string;
  category: string;
  coachName: string;
  matArea?: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  date: string;
  scheduleId: string;
  sessionName: string;
  studentId: string;
  studentName: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
  note?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TrainingMaterial {
  id: string;
  ownerId: string;
  date: string;
  title: string;
  focus: (typeof TRAINING_FOCUS_OPTIONS)[number];
  targetCategory: string;
  coachName: string;
  durationMinutes: number;
  drills: string[];
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TrainingLog {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  date: string;
  sessionTitle: string;
  techniqueScore: number;
  staminaScore: number;
  speedScore: number;
  disciplineScore: number;
  coachNotes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const PHYSICAL_TEST_AXES = [
  {
    key: 'enduranceScore',
    label: 'Daya Tahan',
    shortLabel: 'Daya Tahan',
    protocol: 'Beep Test / Lari 12 Menit (VO2 Max)',
    accentHex: '#2563EB',
  },
  {
    key: 'speedScore',
    label: 'Kecepatan',
    shortLabel: 'Kecepatan',
    protocol: 'Sprint 20m & Frekuensi Tendangan 10 Detik',
    accentHex: '#0284C7',
  },
  {
    key: 'strengthScore',
    label: 'Kekuatan',
    shortLabel: 'Kekuatan',
    protocol: 'Push-up, Sit-up & Plank Core 1 Menit',
    accentHex: '#DC2626',
  },
  {
    key: 'agilityScore',
    label: 'Kelincahan',
    shortLabel: 'Kelincahan',
    protocol: 'Shuttle Run 4x10m & Step Footwork',
    accentHex: '#7C3AED',
  },
  {
    key: 'flexibilityScore',
    label: 'Kelenturan',
    shortLabel: 'Kelenturan',
    protocol: 'Side/Front Split & Sit-and-Reach',
    accentHex: '#059669',
  },
  {
    key: 'powerScore',
    label: 'Daya Ledak',
    shortLabel: 'Daya Ledak',
    protocol: 'Vertical Jump & Power Kick Target',
    accentHex: '#D97706',
  },
] as const;

export type PhysicalTestScoreKey = (typeof PHYSICAL_TEST_AXES)[number]['key'];

export interface PhysicalTest {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  date: string;
  testTitle: string;
  evaluatorName?: string;
  enduranceScore: number;
  speedScore: number;
  strengthScore: number;
  agilityScore: number;
  flexibilityScore: number;
  powerScore: number;
  coachNotes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AthleteSwot {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  actionPlan?: string;
  source: 'manual' | 'gemini_ai';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Rival {
  id: string;
  ownerId: string;
  name: string;
  clubOrRegion: string;
  weightClass: string;
  stance: (typeof RIVAL_STANCES)[number];
  fightingStyle: string;
  matchedStudentId?: string;
  matchedStudentName?: string;
  youtubeUrl?: string;
  secondaryYoutubeUrl?: string;
  scoutingNotes?: string;
  threatLevel: (typeof THREAT_LEVELS)[number];
  aiSwotStrengths?: string[];
  aiSwotWeaknesses?: string[];
  aiSwotOpportunities?: string[];
  aiSwotThreats?: string[];
  aiGameplan?: string;
  aiRecommendedDrills?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LiveMatch {
  id: string;
  ownerId: string;
  tournamentName: string;
  studentId?: string;
  chungName: string;
  hongName: string;
  weightClass?: string;
  round: number;
  status: 'active' | 'paused' | 'finished';
  chungScore: number;
  hongScore: number;
  chungGamJeom?: number;
  hongGamJeom?: number;
  chungHeadKicks?: number;
  hongHeadKicks?: number;
  chungBodyKicks?: number;
  hongBodyKicks?: number;
  chungPunches?: number;
  hongPunches?: number;
  chungAttempts?: number;
  hongAttempts?: number;
  chungRoundsWon?: number;
  hongRoundsWon?: number;
  eventLog?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MatchHistoryRecord {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  tournamentName: string;
  date: string;
  location?: string;
  division?: string;
  opponentName: string;
  opponentClub?: string;
  scoreSummary: string;
  result: 'Menang' | 'Kalah';
  achievement: (typeof ACHIEVEMENT_OPTIONS)[number];
  youtubeUrl?: string;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WhatsAppLog {
  id: string;
  ownerId: string;
  recipientName: string;
  phone: string;
  category: 'Pengingat Iuran' | 'Pengingat Jadwal' | 'Info Kejuaraan';
  messagePreview: string;
  sentDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RivalSwotAIResponse {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  tacticalGameplan: string;
  recommendedDrills: string[];
}

export interface AthleteSwotAIResponse {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  actionPlan: string;
}

export const GENERATED_ASSETS = {
  heroDojangHall: '/src/assets/images/hero_dojang_hall_1798604596490.jpg',
  athleteMale: '/src/assets/images/athlete_portrait_male_1798604595429.jpg',
  athleteFemale: '/src/assets/images/athlete_portrait_female_1798604596194.jpg',
  scoutingBanner: '/src/assets/images/scouting_sparring_banner_1798604596869.jpg',
} as const;

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const idx = Number(month) - 1;
  if (idx >= 0 && idx < 12 && year) {
    return `${months[idx]} ${year}`;
  }
  return monthKey;
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  const idx = Number(month) - 1;
  if (idx >= 0 && idx < 12 && year && day) {
    return `${Number(day)} ${months[idx]} ${year}`;
  }
  return isoDate;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function generateRegistrationNumber(
  existingNumbers: (string | undefined)[],
  joinDate?: string,
): string {
  const yearMatch = joinDate?.match(/^(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const normalizedSet = new Set(
    existingNumbers.filter(Boolean).map((n) => String(n).trim().toUpperCase()),
  );

  for (let seq = 1; seq <= 9999; seq += 1) {
    const candidate = `TKD-${year}-${String(seq).padStart(4, '0')}`;
    if (!normalizedSet.has(candidate)) {
      return candidate;
    }
  }
  const fallbackRand = Math.floor(1000 + Math.random() * 9000);
  return `TKD-${year}-${fallbackRand}`;
}

export function getStudentRegistrationNumber(student: {
  id: string;
  registrationNumber?: string;
  joinDate?: string;
}): string {
  const explicit = student.registrationNumber?.trim();
  if (explicit) return explicit;
  const yearMatch = student.joinDate?.match(/^(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const cleanSuffix = student.id
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-6)
    .toUpperCase()
    .padStart(6, '0');
  return `TKD-${year}-${cleanSuffix}`;
}

export function clampText(value: string | undefined | null, maxLen: number): string {
  if (!value) return '';
  return value.trim().slice(0, maxLen);
}

export function clampList(items: string[], maxItems: number, maxItemLen = 280): string[] {
  return items
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function normalizeWhatsAppNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return digits;
  }
  return `62${digits}`;
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const phone = normalizeWhatsAppNumber(rawPhone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function extractYouTubeEmbedUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    let videoId = '';

    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/live/')) {
        videoId = parsed.pathname.split('/live/')[1]?.split('/')[0] || '';
      }
    }

    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}?rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

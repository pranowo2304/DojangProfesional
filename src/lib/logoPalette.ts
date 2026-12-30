export interface LogoThemePalette {
  primary: string;
  secondary: string;
  dark: string;
  swatches: string[];
  source: 'logo' | 'custom' | 'default';
}

export const DEFAULT_LOGO_THEME: LogoThemePalette = {
  primary: '#1D4ED8',
  secondary: '#DC2626',
  dark: '#0F172A',
  swatches: ['#1D4ED8', '#DC2626', '#0F172A', '#CA8A04'],
  source: 'default',
};

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSL {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeHex(input: string, fallback = '#1D4ED8'): string {
  const cleaned = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): RGB {
  const norm = normalizeHex(hex);
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) * 60;
  } else {
    h = ((rn - gn) / d + 4) * 60;
  }

  return { h: (h + 360) % 360, s, l };
}

function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(hn / 360 + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn / 360) * 255),
    b: Math.round(hue2rgb(hn / 360 - 1 / 3) * 255),
  };
}

function relativeLuminance({ r, g, b }: RGB): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Ensures white text on primary UI buttons always achieves strong WCAG AA contrast (>= 4.5:1)
 * while preserving the logo's authentic hue and saturation.
 */
export function ensureReadablePrimaryHex(hex: string): string {
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb);
  let targetL = hsl.l;
  let candidate = rgb;

  // White text (#FFFFFF, L=1.0) needs background relative luminance <= ~0.183 for 4.5:1 contrast.
  let guard = 0;
  while (relativeLuminance(candidate) > 0.18 && targetL > 0.18 && guard < 32) {
    targetL -= 0.025;
    candidate = hslToRgb({ h: hsl.h, s: clamp(hsl.s * 1.04, 0, 0.92), l: targetL });
    guard += 1;
  }

  // Avoid near-pure-black buttons if input was almost black
  if (targetL < 0.16) {
    candidate = hslToRgb({ h: hsl.h, s: clamp(hsl.s, 0.08, 0.55), l: 0.22 });
  }

  return rgbToHex(candidate);
}

export function deriveDarkFromPrimary(primaryHex: string): string {
  const hsl = rgbToHsl(hexToRgb(primaryHex));
  return rgbToHex(
    hslToRgb({
      h: hsl.h,
      s: hsl.s > 0.1 ? clamp(hsl.s * 0.45, 0.16, 0.36) : 0.12,
      l: 0.11,
    }),
  );
}

function rgbDistance(a: RGB, b: RGB): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function hueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function buildThemeFromColors(
  primaryRaw: string,
  secondaryRaw: string,
  swatches: string[],
  source: 'logo' | 'custom' | 'default',
): LogoThemePalette {
  const primary = ensureReadablePrimaryHex(primaryRaw);
  const secondary = normalizeHex(secondaryRaw, primary);
  const dark = deriveDarkFromPrimary(primary);
  const uniqueSwatches = Array.from(
    new Set([primaryRaw, secondaryRaw, ...swatches].map((s) => normalizeHex(s))),
  ).slice(0, 6);

  return {
    primary,
    secondary,
    dark,
    swatches: uniqueSwatches,
    source,
  };
}

/**
 * Extracts dominant brand colors directly from the uploaded Dojang logo image via offscreen Canvas.
 * Returns null if the image fails to load or is blocked by external CORS rules.
 */
export function extractPaletteFromLogo(logoUrl: string): Promise<LogoThemePalette | null> {
  return new Promise((resolve) => {
    const trimmed = logoUrl.trim();
    if (!trimmed) {
      resolve(null);
      return;
    }

    const img = new Image();
    if (!trimmed.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);

        const { data } = ctx.getImageData(0, 0, size, size);

        interface Bucket {
          rSum: number;
          gSum: number;
          bSum: number;
          count: number;
        }

        const buckets = new Map<string, Bucket>();
        const step = 20;

        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha < 128) continue;

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const hsl = rgbToHsl({ r, g, b });

          // Ignore pure/near-white canvas background pixels
          if (hsl.l > 0.92 && hsl.s < 0.22) continue;

          const qr = Math.round(r / step) * step;
          const qg = Math.round(g / step) * step;
          const qb = Math.round(b / step) * step;
          const key = `${qr},${qg},${qb}`;

          const existing = buckets.get(key);
          if (existing) {
            existing.rSum += r;
            existing.gSum += g;
            existing.bSum += b;
            existing.count += 1;
          } else {
            buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
          }
        }

        if (buckets.size === 0) {
          resolve(null);
          return;
        }

        interface Candidate {
          rgb: RGB;
          hsl: HSL;
          hex: string;
          count: number;
          chromaticScore: number;
          isChromatic: boolean;
        }

        const candidates: Candidate[] = Array.from(buckets.values()).map((b) => {
          const rgb = {
            r: Math.round(b.rSum / b.count),
            g: Math.round(b.gSum / b.count),
            b: Math.round(b.bSum / b.count),
          };
          const hsl = rgbToHsl(rgb);
          const isChromatic = hsl.s >= 0.18 && hsl.l >= 0.10 && hsl.l <= 0.86;
          // Prefer vibrant, mid-tone brand colors over dull dark outlines
          const lightnessWeight = 1 - Math.abs(hsl.l - 0.45) * 1.1;
          const chromaticScore =
            b.count * (isChromatic ? 0.35 + hsl.s * 1.8 : 0.12) * Math.max(0.25, lightnessWeight);
          return {
            rgb,
            hsl,
            hex: rgbToHex(rgb),
            count: b.count,
            chromaticScore,
            isChromatic,
          };
        });

        candidates.sort((a, b) => b.chromaticScore - a.chromaticScore);

        // Pick up to 5 perceptually distinct swatches
        const distinct: Candidate[] = [];
        for (const cand of candidates) {
          if (distinct.every((d) => rgbDistance(d.rgb, cand.rgb) >= 54)) {
            distinct.push(cand);
          }
          if (distinct.length >= 5) break;
        }

        if (distinct.length === 0) {
          resolve(null);
          return;
        }

        const chromaticDistinct = distinct.filter((d) => d.isChromatic);

        // Choose Primary: prefer a strong chromatic color that isn't super bright yellow when a deeper chromatic color exists
        let primaryCand = chromaticDistinct[0] || distinct[0];
        if (
          chromaticDistinct.length >= 2 &&
          relativeLuminance(primaryCand.rgb) > 0.52 &&
          relativeLuminance(chromaticDistinct[1].rgb) <= 0.42
        ) {
          primaryCand = chromaticDistinct[1];
        }

        // Choose Secondary: distinct hue >= 32 degrees from primary, or next strongest distinct swatch
        const secondaryCand =
          distinct.find(
            (d) =>
              d.hex !== primaryCand.hex &&
              d.isChromatic &&
              hueDistance(d.hsl.h, primaryCand.hsl.h) >= 32,
          ) ||
          distinct.find((d) => d.hex !== primaryCand.hex) ||
          null;

        const secondaryHex = secondaryCand
          ? secondaryCand.hex
          : rgbToHex(
              hslToRgb({
                h: (primaryCand.hsl.h + 32) % 360,
                s: clamp(primaryCand.hsl.s, 0.45, 0.85),
                l: clamp(primaryCand.hsl.l + 0.08, 0.35, 0.55),
              }),
            );

        resolve(
          buildThemeFromColors(
            primaryCand.hex,
            secondaryHex,
            distinct.map((d) => d.hex),
            'logo',
          ),
        );
      } catch {
        // Canvas tainted by CORS
        resolve(null);
      }
    };

    img.src = trimmed;
  });
}

function generateTailwindRamp(primaryHex: string): Record<string, string> {
  const baseRgb = hexToRgb(primaryHex);
  const { h, s, l } = rgbToHsl(baseRgb);
  const sat = s < 0.06 ? 0.08 : clamp(s, 0.22, 0.92);

  const shade = (targetL: number, satScale = 1) =>
    rgbToHex(
      hslToRgb({
        h,
        s: clamp(sat * satScale, 0.06, 0.95),
        l: clamp(targetL, 0.06, 0.97),
      }),
    );

  const l700 = clamp(l, 0.24, 0.46);
  const l800 = clamp(l700 - 0.07, 0.18, 0.39);
  const l600 = clamp(l700 + 0.07, 0.32, 0.54);

  return {
    50: shade(0.96, 0.72),
    100: shade(0.91, 0.76),
    200: shade(0.83, 0.78),
    300: shade(0.71, 0.84),
    400: shade(0.58, 0.9),
    500: shade(clamp(l600 + 0.07, 0.42, 0.62), 0.95),
    600: shade(l600, 1.0),
    700: primaryHex,
    800: shade(l800, 1.02),
    900: shade(clamp(l800 - 0.08, 0.13, 0.28), 0.95),
    950: shade(0.10, 0.82),
  };
}

/**
 * Applies the active logo theme to document root CSS variables so Tailwind v4's
 * primary color tokens (--color-blue-*) and custom brand variables (--brand-*) update instantly.
 */
export function applyLogoThemeToDocument(theme: LogoThemePalette): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const ramp = generateTailwindRamp(theme.primary);

  for (const [step, hex] of Object.entries(ramp)) {
    root.style.setProperty(`--color-blue-${step}`, hex);
  }

  const secHsl = rgbToHsl(hexToRgb(theme.secondary));
  const secSoft = rgbToHex(
    hslToRgb({
      h: secHsl.h,
      s: clamp(secHsl.s * 0.65, 0.15, 0.75),
      l: 0.95,
    }),
  );

  const primHsl = rgbToHsl(hexToRgb(theme.primary));
  const canvasTint = rgbToHex(
    hslToRgb({
      h: primHsl.h,
      s: primHsl.s > 0.1 ? 0.18 : 0.06,
      l: 0.978,
    }),
  );

  root.style.setProperty('--brand-primary', theme.primary);
  root.style.setProperty('--brand-primary-hover', ramp[800]);
  root.style.setProperty('--brand-primary-soft', ramp[50]);
  root.style.setProperty('--brand-primary-border', ramp[200]);
  root.style.setProperty('--brand-secondary', theme.secondary);
  root.style.setProperty('--brand-secondary-soft', secSoft);
  root.style.setProperty('--brand-dark', theme.dark);
  root.style.setProperty('--brand-canvas', canvasTint);
}

// Local UI preference storage keyed by user + logo fingerprint
function hashLogoKey(logoUrl: string): string {
  const s = logoUrl.trim();
  if (!s) return 'none';
  let h = 5381;
  for (let i = 0; i < Math.min(s.length, 400); i += 1) {
    h = (h * 33) ^ s.charCodeAt(i);
  }
  return `${s.length}_${(h >>> 0).toString(36)}`;
}

interface StoredThemeOverride {
  logoKey: string;
  primary: string;
  secondary: string;
  swatches: string[];
}

export function loadSavedLogoThemeOverride(
  ownerId: string,
  logoUrl: string,
): LogoThemePalette | null {
  try {
    const raw = window.localStorage.getItem(`dojang_logo_theme_${ownerId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredThemeOverride;
    if (parsed.logoKey !== hashLogoKey(logoUrl)) {
      return null;
    }
    return buildThemeFromColors(
      parsed.primary,
      parsed.secondary,
      parsed.swatches || [],
      'custom',
    );
  } catch {
    return null;
  }
}

export function saveLogoThemeOverride(
  ownerId: string,
  logoUrl: string,
  theme: LogoThemePalette,
): void {
  try {
    const payload: StoredThemeOverride = {
      logoKey: hashLogoKey(logoUrl),
      primary: theme.primary,
      secondary: theme.secondary,
      swatches: theme.swatches,
    };
    window.localStorage.setItem(`dojang_logo_theme_${ownerId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLogoThemeOverride(ownerId: string): void {
  try {
    window.localStorage.removeItem(`dojang_logo_theme_${ownerId}`);
  } catch {
    // Ignore
  }
}

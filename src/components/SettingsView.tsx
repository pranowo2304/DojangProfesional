import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Image as ImageIcon,
  MapPin,
  Palette,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { DojangSettings } from '../types/dojang';
import { formatIDR } from '../lib/formatters';
import {
  buildThemeFromColors,
  DEFAULT_LOGO_THEME,
  extractPaletteFromLogo,
  LogoThemePalette,
} from '../lib/logoPalette';

interface SettingsViewProps {
  settings: DojangSettings | null;
  logoTheme: LogoThemePalette;
  onUpdateLogoTheme: (nextTheme: LogoThemePalette, persistForLogoUrl?: string) => void;
  onResetLogoTheme: (logoUrl: string) => Promise<void>;
  onSaveSettings: (input: {
    dojangName: string;
    headCoach: string;
    address?: string;
    city?: string;
    logoUrl?: string;
    defaultMonthlyFee: number;
  }) => Promise<void>;
}

function resizeLogoFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
      img.onload = () => {
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', 0.82);
        if (dataUrl.length > 26000 || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > 28000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        }
        if (dataUrl.length > 29500) {
          reject(new Error('Ukuran gambar terlalu besar. Pilih logo yang lebih sederhana atau gunakan URL gambar.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  logoTheme,
  onUpdateLogoTheme,
  onResetLogoTheme,
  onSaveSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dojangName, setDojangName] = useState(settings?.dojangName || 'Dojang Koryo Nusantara');
  const [address, setAddress] = useState(settings?.address || '');
  const [city, setCity] = useState(settings?.city || '');
  const [headCoach, setHeadCoach] = useState(settings?.headCoach || 'Sabeum Pelatih');
  const [logoUrl, setLogoUrl] = useState(settings?.logoUrl || '');
  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState(
    String(settings?.defaultMonthlyFee ?? 300000),
  );

  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [extractingPalette, setExtractingPalette] = useState(false);
  const [paletteNotice, setPaletteNotice] = useState<string | null>(null);
  const [activeSwatchTarget, setActiveSwatchTarget] = useState<'primary' | 'secondary'>('primary');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setDojangName(settings.dojangName || 'Dojang Koryo Nusantara');
    setAddress(settings.address || '');
    setCity(settings.city || '');
    setHeadCoach(settings.headCoach || 'Sabeum Pelatih');
    setLogoUrl(settings.logoUrl || '');
    setDefaultMonthlyFee(String(settings.defaultMonthlyFee ?? 300000));
    setLogoPreviewError(false);
  }, [settings]);

  const extractAndApplyFromUrl = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      onUpdateLogoTheme(DEFAULT_LOGO_THEME, '');
      setPaletteNotice('Logo dihapus — warna kembali ke palet standar Taekwondo.');
      return;
    }
    setExtractingPalette(true);
    setPaletteNotice(null);
    try {
      const extracted = await extractPaletteFromLogo(trimmed);
      if (extracted) {
        onUpdateLogoTheme(extracted, trimmed);
        setPaletteNotice('Palet warna desain otomatis disinkronkan dari warna logo.');
      } else {
        setPaletteNotice(
          'Server gambar eksternal membatasi pembacaan piksel otomatis. Unggah berkas logo langsung atau pilih warna logo secara manual di bawah.',
        );
      }
    } finally {
      setExtractingPalette(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Berkas harus berupa gambar (PNG, JPG, atau WebP).');
      return;
    }
    setUploadingLogo(true);
    setErrorMsg(null);
    setSavedSuccess(false);
    try {
      const optimized = await resizeLogoFileToDataUrl(file);
      setLogoUrl(optimized);
      setLogoPreviewError(false);
      await extractAndApplyFromUrl(optimized);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleManualColorChange = (role: 'primary' | 'secondary', hex: string) => {
    const nextPrimary = role === 'primary' ? hex : logoTheme.primary;
    const nextSecondary = role === 'secondary' ? hex : logoTheme.secondary;
    const updated = buildThemeFromColors(
      nextPrimary,
      nextSecondary,
      logoTheme.swatches,
      'custom',
    );
    onUpdateLogoTheme(updated, logoUrl.trim());
    setPaletteNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedSuccess(false);

    if (dojangName.trim().length < 2) {
      setErrorMsg('Nama dojang minimal 2 karakter.');
      return;
    }
    if (headCoach.trim().length < 2) {
      setErrorMsg('Nama pelatih kepala minimal 2 karakter.');
      return;
    }
    const feeNumber = Number(defaultMonthlyFee);
    if (Number.isNaN(feeNumber) || feeNumber < 0) {
      setErrorMsg('Besaran iuran bulanan harus berupa angka valid minimal Rp 0.');
      return;
    }
    if (logoUrl.trim().length > 30000) {
      setErrorMsg('URL atau data logo melebihi batas maksimum sistem. Unggah ulang gambar atau gunakan URL singkat.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        dojangName: dojangName.trim(),
        headCoach: headCoach.trim(),
        address: address.trim(),
        city: city.trim(),
        logoUrl: logoUrl.trim(),
        defaultMonthlyFee: Math.round(feeNumber),
      });
      setSavedSuccess(true);
    } finally {
      setSaving(false);
    }
  };

  const parsedFee = Math.max(0, Number(defaultMonthlyFee) || 0);
  const monogram =
    (dojangName.trim() || 'DK')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'DK';

  const hasValidLogo = Boolean(logoUrl.trim()) && !logoPreviewError;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Form */}
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Identitas &amp; Konfigurasi Dojang</h2>
          <p className="text-xs text-slate-500 mt-1">
            Pengaturan ini otomatis dipakai di sidebar aplikasi, tema warna antarmuka, kartu anggota atlet, formulir pendaftaran, dan template pesan WhatsApp.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
            {errorMsg}
          </div>
        )}

        {savedSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>Pengaturan sistem dojang berhasil disimpan dan langsung diterapkan.</span>
          </div>
        )}

        {/* Logo Upload & URL */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-800">Logo Dojang</label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {hasValidLogo ? (
                <img
                  src={logoUrl.trim()}
                  alt="Logo Dojang"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoPreviewError(true)}
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <div className="w-full h-full bg-blue-700 text-white flex items-center justify-center font-display font-bold text-xl">
                  {monogram}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingLogo}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingLogo ? 'Memproses...' : 'Unggah Gambar Logo'}
                </button>
                {logoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoUrl('');
                      setLogoPreviewError(false);
                      setSavedSuccess(false);
                      extractAndApplyFromUrl('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Logo
                  </button>
                )}
              </div>

              <input
                type="text"
                value={logoUrl.startsWith('data:image/') ? '' : logoUrl}
                onChange={(e) => {
                  setLogoUrl(e.target.value);
                  setLogoPreviewError(false);
                  setSavedSuccess(false);
                }}
                onBlur={() => {
                  if (logoUrl.trim() && !logoUrl.startsWith('data:image/')) {
                    extractAndApplyFromUrl(logoUrl);
                  }
                }}
                placeholder={
                  logoUrl.startsWith('data:image/')
                    ? 'Logo berhasil diunggah dari perangkat (atau tempel URL gambar baru)'
                    : 'Atau tempel URL gambar logo (https://...)'
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
              <p className="text-[11px] text-slate-500">
                Mendukung PNG, JPG, atau WebP. Saat logo diunggah, sistem otomatis mengekstrak warna dominan logo untuk tema desain.
              </p>
            </div>
          </div>
        </div>

        {/* Core Identity Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Dojang *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={dojangName}
              onChange={(e) => {
                setDojangName(e.target.value);
                setSavedSuccess(false);
              }}
              placeholder="Contoh: Dojang Koryo Nusantara"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Alamat Lengkap Dojang
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setSavedSuccess(false);
              }}
              placeholder="Contoh: Jl. Pajajaran No. 48, GOR Pajajaran Hall B, Cicendo"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Kota / Provinsi
            </label>
            <input
              type="text"
              maxLength={100}
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSavedSuccess(false);
              }}
              placeholder="Contoh: Bandung, Jawa Barat"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Pelatih Kepala (Sabeum) *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={headCoach}
              onChange={(e) => {
                setHeadCoach(e.target.value);
                setSavedSuccess(false);
              }}
              placeholder="Contoh: Sabeum Nim Hendra Wijaya, Dan V"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Default Monthly Fee */}
        <div className="pt-2 border-t border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Besaran Iuran Default / SPP Bulanan (Rp) *
              </label>
              <input
                type="number"
                required
                min={0}
                max={100000000}
                step={5000}
                value={defaultMonthlyFee}
                onChange={(e) => {
                  setDefaultMonthlyFee(e.target.value);
                  setSavedSuccess(false);
                }}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="sm:pb-2.5 text-xs text-slate-500 font-mono tabular-nums">
              Terbaca: <span className="font-semibold text-slate-900">{formatIDR(parsedFee)}</span> / bulan
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-500">Nominal cepat:</span>
            {[150000, 200000, 250000, 300000, 350000, 500000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDefaultMonthlyFee(String(preset));
                  setSavedSuccess(false);
                }}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border transition-colors cursor-pointer ${
                  parsedFee === preset
                    ? 'bg-blue-50 border-blue-300 text-blue-800 font-medium'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {formatIDR(preset)}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Nominal ini otomatis terisi saat mendaftarkan siswa baru, namun tetap dapat disesuaikan per siswa jika ada kelas khusus atau beasiswa.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving || uploadingLogo}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Sistem'}
          </button>
        </div>
      </form>

      {/* Right Column: Live Logo Color Palette & Preview Panel */}
      <div className="xl:col-span-5 space-y-6">
        {/* Dynamic Logo Theme Palette Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">Tema Warna Sesuai Logo</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Seluruh tombol, navigasi aktif, grafik, dan kartu anggota mengikuti palet warna logo dojang.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setExtractingPalette(true);
                setPaletteNotice(null);
                try {
                  await onResetLogoTheme(logoUrl.trim());
                  setPaletteNotice(
                    logoUrl.trim()
                      ? 'Warna berhasil disinkronkan ulang dari logo aktif.'
                      : 'Dikembalikan ke palet standar Taekwondo.',
                  );
                } finally {
                  setExtractingPalette(false);
                }
              }}
              disabled={extractingPalette}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${extractingPalette ? 'animate-spin' : ''}`} />
              Sinkronkan Logo
            </button>
          </div>

          {/* Primary & Secondary Color Pickers */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`p-3 rounded-lg border transition-colors ${
                activeSwatchTarget === 'primary'
                  ? 'border-blue-600 bg-blue-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setActiveSwatchTarget('primary')}
                  className="text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Warna Utama
                </button>
                <span className="font-mono text-[11px] text-slate-500">{logoTheme.primary}</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={logoTheme.primary}
                  onChange={(e) => handleManualColorChange('primary', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-200 cursor-pointer bg-transparent p-0"
                  aria-label="Pilih warna utama desain"
                />
                <span className="text-[11px] text-slate-600">Tombol, menu aktif &amp; fokus</span>
              </label>
            </div>

            <div
              className={`p-3 rounded-lg border transition-colors ${
                activeSwatchTarget === 'secondary'
                  ? 'border-blue-600 bg-blue-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setActiveSwatchTarget('secondary')}
                  className="text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Warna Aksen
                </button>
                <span className="font-mono text-[11px] text-slate-500">{logoTheme.secondary}</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={logoTheme.secondary}
                  onChange={(e) => handleManualColorChange('secondary', e.target.value)}
                  className="w-8 h-8 rounded border border-slate-200 cursor-pointer bg-transparent p-0"
                  aria-label="Pilih warna aksen desain"
                />
                <span className="text-[11px] text-slate-600">Garis aksen, grafik &amp; kartu</span>
              </label>
            </div>
          </div>

          {/* Detected Swatches from Logo */}
          {logoTheme.swatches.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Warna terdeteksi dari logo (klik untuk pasang sebagai{' '}
                  <strong className="text-slate-700">
                    {activeSwatchTarget === 'primary' ? 'Warna Utama' : 'Warna Aksen'}
                  </strong>
                  ):
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {logoTheme.swatches.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleManualColorChange(activeSwatchTarget, hex)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 cursor-pointer"
                    title={`Gunakan ${hex} sebagai ${activeSwatchTarget === 'primary' ? 'Warna Utama' : 'Warna Aksen'}`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-black/10 shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Brand Stripe Preview */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100">
            <div
              className="h-2 w-full rounded-full"
              style={{
                background: `linear-gradient(90deg, ${logoTheme.primary} 0%, ${logoTheme.primary} 62%, ${logoTheme.secondary} 100%)`,
              }}
            />
            <p className="text-[11px] text-slate-500">
              Sumber palet:{' '}
              <span className="font-medium text-slate-700">
                {logoTheme.source === 'logo'
                  ? 'Ekstraksi otomatis dari Logo Dojang'
                  : logoTheme.source === 'custom'
                  ? 'Disesuaikan manual dari palet logo'
                  : 'Palet standar Taegeuk'}
              </span>
            </p>
            {paletteNotice && (
              <p className="text-[11px] text-blue-700 font-medium">{paletteNotice}</p>
            )}
          </div>
        </div>

        {/* Profile Preview Card */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div
            className="h-1.5 w-full"
            style={{
              background: `linear-gradient(90deg, ${logoTheme.primary} 0%, ${logoTheme.secondary} 100%)`,
            }}
          />
          <div className="p-6 space-y-5">
            <div className="pb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Pratinjau Profil Dojang</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tampilan identitas yang akan muncul di panel admin &amp; dokumen operasional
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                {hasValidLogo ? (
                  <img
                    src={logoUrl.trim()}
                    alt={dojangName || 'Logo Dojang'}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoPreviewError(true)}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <div className="w-full h-full bg-blue-700 text-white flex items-center justify-center font-display font-bold text-base">
                    {monogram}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-base text-slate-900 truncate">
                  {dojangName.trim() || 'Nama Dojang Belum Diisi'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {city.trim() || 'Taekwondo Training Center'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-3 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-slate-500">Alamat Dojang</p>
                  <p className="text-slate-900 font-medium mt-0.5 leading-relaxed">
                    {address.trim() || 'Alamat belum diatur'}
                    {city.trim() && address.trim() ? `, ${city.trim()}` : ''}
                  </p>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <UserCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-slate-500">Pelatih Kepala</p>
                  <p className="text-slate-900 font-medium mt-0.5">
                    {headCoach.trim() || 'Belum diatur'}
                  </p>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Wallet className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-slate-500">Besaran Iuran Default (SPP Bulanan)</p>
                  <p className="font-mono tabular-nums text-sm font-bold text-blue-700 mt-0.5">
                    {formatIDR(parsedFee)}
                  </p>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <ImageIcon className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-slate-500">Status Logo</p>
                  <p className="text-slate-900 font-medium mt-0.5">
                    {hasValidLogo ? 'Logo kustom aktif' : 'Menggunakan monogram default'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Building2 className="w-4 h-4 text-blue-700" />
            <span>Contoh Header Pesan WhatsApp</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
            {`Halo Orang Tua/Wali Atlet,\nKami dari ${dojangName.trim() || 'Dojang Taekwondo'}${address.trim() ? ` (${address.trim()})` : ''} mengingatkan iuran SPP bulanan sebesar ${formatIDR(parsedFee)}.\nSalam hormat, ${headCoach.trim() || 'Pelatih Kepala'}.`}
          </p>
        </div>
      </div>
    </div>
  );
};

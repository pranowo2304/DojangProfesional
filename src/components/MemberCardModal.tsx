import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Printer, QrCode, X } from 'lucide-react';
import { DojangSettings, Student } from '../types/dojang';
import { GENERATED_ASSETS, getStudentRegistrationNumber } from '../lib/formatters';
import { DEFAULT_LOGO_THEME, LogoThemePalette } from '../lib/logoPalette';

interface MemberCardModalProps {
  student: Student;
  settings: DojangSettings | null;
  logoTheme?: LogoThemePalette;
  onClose: () => void;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const MemberCardModal: React.FC<MemberCardModalProps> = ({
  student,
  settings,
  logoTheme = DEFAULT_LOGO_THEME,
  onClose,
}) => {
  const regNumber = getStudentRegistrationNumber(student);
  const dojangName = settings?.dojangName || 'Dojang Koryo Nusantara';
  const dojangAddress = settings?.address || settings?.city || 'Taekwondo Training Center';
  const headCoach = settings?.headCoach || 'Pelatih Kepala Dojang';
  const logoUrl = settings?.logoUrl?.trim() || '';
  const avatarSrc =
    student.avatarUrl ||
    (student.gender === 'Perempuan'
      ? GENERATED_ASSETS.athleteFemale
      : GENERATED_ASSETS.athleteMale);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const monogram =
    dojangName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'DK';

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(regNumber, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [regNumber]);

  const handleCopyReg = async () => {
    try {
      await navigator.clipboard.writeText(regNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const triggerDownload = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadQrOnly = async () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const qrImg = await loadImageSafe(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, 60, 48, 360, 360);
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(student.fullName.slice(0, 32), 240, 452);

    ctx.fillStyle = logoTheme.primary;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(regNumber, 240, 492);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.fillText(dojangName.slice(0, 42), 240, 526);

    const safeSlug = student.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
    triggerDownload(canvas.toDataURL('image/png'), `QR-${regNumber}-${safeSlug}.png`);
  };

  const handleDownloadMemberCard = async () => {
    if (!qrDataUrl || downloadingCard) return;
    setDownloadingCard(true);
    try {
      // Standard CR80 aspect ratio at 300 DPI (1016 x 638)
      const W = 1016;
      const H = 638;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Outer card surface
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 0, 0, W, H, 28);
      ctx.fill();
      ctx.save();
      drawRoundedRect(ctx, 0, 0, W, H, 28);
      ctx.clip();

      // Top header band harmonized with logo
      ctx.fillStyle = logoTheme.dark;
      ctx.fillRect(0, 0, W, 152);
      ctx.fillStyle = logoTheme.primary;
      ctx.fillRect(0, 146, W * 0.65, 6);
      ctx.fillStyle = logoTheme.secondary;
      ctx.fillRect(W * 0.65, 146, W * 0.35, 6);

      // Logo or monogram
      const logoImg = logoUrl ? await loadImageSafe(logoUrl) : null;
      if (logoImg) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, 44, 34, 84, 84, 16);
        ctx.fill();
        ctx.drawImage(logoImg, 52, 42, 68, 68);
      } else {
        ctx.fillStyle = logoTheme.primary;
        drawRoundedRect(ctx, 44, 34, 84, 84, 16);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(monogram, 86, 78);
      }

      // Header text
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(dojangName.slice(0, 32), 150, 74);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '400 18px "DM Sans", sans-serif';
      ctx.fillText(dojangAddress.slice(0, 52), 150, 108);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('KARTU ANGGOTA ATLET', W - 44, 72);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 15px "DM Sans", sans-serif';
      ctx.fillText('Taekwondo Official Member ID', W - 44, 100);

      // Athlete photo
      const avatarImg = await loadImageSafe(avatarSrc);
      ctx.save();
      drawRoundedRect(ctx, 44, 192, 136, 170, 16);
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, 44, 192, 136, 170);
      } else {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(44, 192, 136, 170);
      }
      ctx.restore();

      // Athlete details (middle column)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = '600 16px "DM Sans", sans-serif';
      ctx.fillText('Nama Atlet', 206, 218);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(student.fullName.slice(0, 24), 206, 258);

      ctx.fillStyle = '#64748B';
      ctx.font = '600 16px "DM Sans", sans-serif';
      ctx.fillText('Nomor Registrasi', 206, 304);

      ctx.fillStyle = logoTheme.primary;
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(regNumber, 206, 340);

      // Divider line on left/middle area
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, 396);
      ctx.lineTo(650, 396);
      ctx.stroke();

      // Metadata rows
      const metaItems = [
        { label: 'Tingkat Sabuk', value: student.beltRank },
        { label: 'Program / Divisi', value: `${student.category} · ${student.weightClass}` },
        { label: 'Bergabung', value: student.joinDate },
        { label: 'Status', value: student.status },
      ];

      ctx.fillStyle = '#64748B';
      ctx.font = '500 15px "DM Sans", sans-serif';
      ctx.fillText(metaItems[0].label, 44, 434);
      ctx.fillText(metaItems[1].label, 354, 434);
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 19px "DM Sans", sans-serif';
      ctx.fillText(metaItems[0].value.slice(0, 28), 44, 464);
      ctx.fillText(metaItems[1].value.slice(0, 28), 354, 464);

      ctx.fillStyle = '#64748B';
      ctx.font = '500 15px "DM Sans", sans-serif';
      ctx.fillText(metaItems[2].label, 44, 514);
      ctx.fillText(metaItems[3].label, 354, 514);
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 19px "JetBrains Mono", monospace';
      ctx.fillText(metaItems[2].value, 44, 544);
      ctx.fillStyle = student.status === 'Aktif' ? '#047857' : '#B45309';
      ctx.font = '700 19px "DM Sans", sans-serif';
      ctx.fillText(metaItems[3].value, 354, 544);

      // Right QR panel
      ctx.fillStyle = '#F8FAFC';
      drawRoundedRect(ctx, 686, 192, 286, 358, 18);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.stroke();

      const qrImg = await loadImageSafe(qrDataUrl);
      if (qrImg) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, 711, 214, 236, 236, 12);
        ctx.fill();
        ctx.drawImage(qrImg, 721, 224, 216, 216);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(regNumber, 829, 492);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 14px "DM Sans", sans-serif';
      ctx.fillText('Pindai untuk Absensi Dojang', 829, 524);

      // Footer strip
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, H - 56, W, 56);
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(0, H - 56);
      ctx.lineTo(W, H - 56);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '500 15px "DM Sans", sans-serif';
      ctx.fillText(`Pelatih Kepala: ${headCoach.slice(0, 44)}`, 44, H - 22);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(`ID: ${regNumber}`, W - 44, H - 22);

      ctx.restore();

      const safeSlug = student.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30);
      triggerDownload(canvas.toDataURL('image/png'), `Kartu-Anggota-${regNumber}-${safeSlug}.png`);
    } finally {
      setDownloadingCard(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 print:static print:bg-white print:p-0">
      <div
        className="fixed inset-0 print:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl print:shadow-none print:border-0 print:max-w-none print:rounded-none">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 print:hidden">
          <div>
            <h2 className="text-base font-bold text-slate-900">Kartu Anggota &amp; QR Code Atlet</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              QR Code dibentuk dari nomor registrasi resmi untuk pemindaian absensi kehadiran
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="Tutup kartu anggota"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Member ID Card */}
        <div className="p-6 bg-slate-50 print:bg-white print:p-0 flex justify-center">
          <div className="member-card-print-area w-full max-w-[560px] bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm print:shadow-none print:border print:border-slate-300">
            {/* Card Header Band harmonized with logo colors */}
            <div
              className="px-5 py-4 flex items-center justify-between gap-4 relative"
              style={{ backgroundColor: logoTheme.dark }}
            >
              <div
                className="absolute bottom-0 left-0 right-0 h-[3px]"
                style={{
                  background: `linear-gradient(90deg, ${logoTheme.primary} 0%, ${logoTheme.primary} 65%, ${logoTheme.secondary} 100%)`,
                }}
              />
              <div className="flex items-center gap-3 min-w-0">
                {logoUrl && !logoError ? (
                  <div className="w-11 h-11 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={logoUrl}
                      alt={dojangName}
                      referrerPolicy="no-referrer"
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-blue-700 text-white flex items-center justify-center font-display font-bold text-base shrink-0">
                    {monogram}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm sm:text-base text-white truncate">
                    {dojangName}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">{dojangAddress}</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] font-semibold text-blue-200 whitespace-nowrap">
                  Kartu Anggota Atlet
                </p>
                <p className="text-[10px] text-slate-400">Taekwondo ID</p>
              </div>
            </div>

            {/* Card Body */}
            <div className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-7 space-y-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src={avatarSrc}
                    alt={student.fullName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-20 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500">Nama Atlet</p>
                    <h3 className="font-display font-bold text-lg text-slate-900 leading-tight truncate">
                      {student.fullName}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-2">Nomor Registrasi</p>
                    <p className="font-mono tabular-nums text-sm font-bold text-blue-700 tracking-wide">
                      {regNumber}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-500">Tingkat Sabuk</p>
                    <p className="font-medium text-slate-900 mt-0.5 truncate">{student.beltRank}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Program / Kelas</p>
                    <p className="font-medium text-slate-900 mt-0.5 truncate">
                      {student.category} · {student.weightClass}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Tanggal Bergabung</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {student.joinDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Status Anggota</p>
                    <p
                      className={`font-semibold mt-0.5 ${
                        student.status === 'Aktif'
                          ? 'text-emerald-700'
                          : student.status === 'Cuti'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {student.status}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right QR Box */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div className="w-36 h-36 bg-white rounded-lg p-1.5 border border-slate-200 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code ${regNumber}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-10 h-10 text-slate-300" />
                  )}
                </div>
                <p className="font-mono tabular-nums text-xs font-bold text-slate-900 mt-2.5">
                  {regNumber}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5 text-center">
                  Pindai untuk Absensi Dojang
                </p>
              </div>
            </div>

            {/* Card Footer */}
            <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-4 text-[11px] text-slate-500">
              <span className="truncate">Pelatih Kepala: {headCoach}</span>
              <span className="font-mono tabular-nums shrink-0">{regNumber}</span>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-4 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={handleCopyReg}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Nomor Disalin' : 'Salin No. Registrasi'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadQrOnly}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Unduh QR (PNG)
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Kartu
            </button>

            <button
              type="button"
              onClick={handleDownloadMemberCard}
              disabled={!qrDataUrl || downloadingCard}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingCard ? 'Menyiapkan...' : 'Unduh Kartu (PNG)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

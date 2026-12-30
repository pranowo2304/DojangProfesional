import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Keyboard,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AttendanceRecord, Schedule, Student } from '../types/dojang';
import { getStudentRegistrationNumber } from '../lib/formatters';

interface QrAttendanceScannerModalProps {
  selectedDate: string;
  schedule: Schedule;
  students: Student[];
  sessionAttendanceMap: Map<string, AttendanceRecord>;
  onRecordAttendance: (input: {
    date: string;
    scheduleId: string;
    sessionName: string;
    studentId: string;
    studentName: string;
    status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';
    note?: string;
  }) => Promise<void>;
  onClose: () => void;
}

interface ScanFeedback {
  type: 'success' | 'already' | 'error';
  title: string;
  detail: string;
  code: string;
  time: string;
}

function playFeedbackTone(kind: 'success' | 'already' | 'error') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.value = kind === 'success' ? 880 : kind === 'already' ? 620 : 280;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  } catch {
    // Ignore audio context restrictions
  }
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export const QrAttendanceScannerModal: React.FC<QrAttendanceScannerModalProps> = ({
  selectedDate,
  schedule,
  students,
  sessionAttendanceMap,
  onRecordAttendance,
  onClose,
}) => {
  const [scanMode, setScanMode] = useState<'camera' | 'image' | 'manual'>('camera');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [manualCode, setManualCode] = useState('');
  const [processing, setProcessing] = useState(false);
  const [latestFeedback, setLatestFeedback] = useState<ScanFeedback | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanFeedback[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const processingRef = useRef(false);

  const attendanceMapRef = useRef(sessionAttendanceMap);
  attendanceMapRef.current = sessionAttendanceMap;

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const findStudentByCode = useCallback(
    (rawValue: string): Student | null => {
      const normalized = rawValue.trim().toUpperCase();
      if (!normalized) return null;

      // 1. Exact match against computed or stored registration number
      const exact = students.find(
        (s) => getStudentRegistrationNumber(s).toUpperCase() === normalized,
      );
      if (exact) return exact;

      // 2. Fallback: extract token like TKD-YYYY-XXXX or match student ID
      const tokenMatch = normalized.match(/TKD-[A-Z0-9-]+/);
      if (tokenMatch) {
        const byToken = students.find(
          (s) => getStudentRegistrationNumber(s).toUpperCase() === tokenMatch[0],
        );
        if (byToken) return byToken;
      }

      const byId = students.find((s) => s.id.toUpperCase() === normalized);
      return byId || null;
    },
    [students],
  );

  const handleDecodedCode = useCallback(
    async (rawCode: string, sourceLabel: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned || processingRef.current) return;

      const now = Date.now();
      if (
        lastScannedRef.current.code === cleaned.toUpperCase() &&
        now - lastScannedRef.current.at < 2600
      ) {
        return;
      }
      lastScannedRef.current = { code: cleaned.toUpperCase(), at: now };

      const timeStr = getCurrentTimeHHMM();
      const matched = findStudentByCode(cleaned);

      if (!matched) {
        const fb: ScanFeedback = {
          type: 'error',
          title: 'Nomor registrasi tidak ditemukan',
          detail: `Kode "${cleaned.slice(0, 48)}" tidak cocok dengan atlet terdaftar.`,
          code: cleaned.slice(0, 40),
          time: timeStr,
        };
        setLatestFeedback(fb);
        if (soundRef.current) playFeedbackTone('error');
        return;
      }

      const regNo = getStudentRegistrationNumber(matched);
      const existingRec = attendanceMapRef.current.get(matched.id);

      if (existingRec?.status === 'Hadir') {
        const fb: ScanFeedback = {
          type: 'already',
          title: `${matched.fullName} sudah tercatat Hadir`,
          detail: `${regNo} · ${matched.beltRank} (tidak perlu presensi ulang)`,
          code: regNo,
          time: timeStr,
        };
        setLatestFeedback(fb);
        if (soundRef.current) playFeedbackTone('already');
        return;
      }

      processingRef.current = true;
      setProcessing(true);
      try {
        await onRecordAttendance({
          date: selectedDate,
          scheduleId: schedule.id,
          sessionName: schedule.sessionName,
          studentId: matched.id,
          studentName: matched.fullName,
          status: 'Hadir',
          note: `${sourceLabel} (${timeStr}) · ${regNo}`,
        });

        const fb: ScanFeedback = {
          type: 'success',
          title: `${matched.fullName} — Hadir`,
          detail: `${regNo} · ${matched.beltRank} · ${matched.category}`,
          code: regNo,
          time: timeStr,
        };
        setLatestFeedback(fb);
        setScanHistory((prev) => [fb, ...prev].slice(0, 15));
        if (soundRef.current) playFeedbackTone('success');
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [findStudentByCode, onRecordAttendance, selectedDate, schedule],
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (scanMode !== 'camera') {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    setCameraReady(false);

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Browser tidak mendukung akses kamera langsung. Gunakan tab "Unggah Kartu / QR" atau "Input / Scanner USB".',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play();
        if (cancelled) return;
        setCameraReady(true);

        const scanFrame = () => {
          if (cancelled) return;
          const v = videoRef.current;
          const canvas = canvasRef.current;
          if (v && canvas && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            const maxW = 720;
            const scale = Math.min(1, maxW / v.videoWidth);
            const w = Math.floor(v.videoWidth * scale);
            const h = Math.floor(v.videoHeight * scale);
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, w, h);
              const imageData = ctx.getImageData(0, 0, w, h);
              const result = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (result?.data) {
                void handleDecodedCode(result.data, 'Scan QR Kamera');
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera pada browser atau gunakan tab "Unggah Kartu / QR".'
            : 'Kamera tidak tersedia pada perangkat ini. Gunakan tab "Unggah Kartu / QR" atau "Input / Scanner USB".';
        setCameraError(msg);
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [scanMode, facingMode, stopCamera, handleDecodedCode]);

  useEffect(() => {
    if (scanMode === 'manual') {
      setTimeout(() => manualInputRef.current?.focus(), 60);
    }
  }, [scanMode]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const decodeRegion = (sx: number, sy: number, sw: number, sh: number): string | null => {
          const maxDim = 1200;
          const scale = Math.min(1, maxDim / Math.max(sw, sh));
          const cw = Math.max(1, Math.round(sw * scale));
          const ch = Math.max(1, Math.round(sh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return null;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
          const data = ctx.getImageData(0, 0, cw, ch);
          const decoded = jsQR(data.data, data.width, data.height, {
            inversionAttempts: 'attemptBoth',
          });
          return decoded?.data || null;
        };

        // Try full image first, then right-side crop (where QR sits on landscape Member ID Card)
        const found =
          decodeRegion(0, 0, img.width, img.height) ||
          decodeRegion(Math.floor(img.width * 0.5), 0, Math.ceil(img.width * 0.5), img.height);

        if (found) {
          lastScannedRef.current = { code: '', at: 0 };
          void handleDecodedCode(found, 'Scan QR Gambar Kartu');
        } else {
          setLatestFeedback({
            type: 'error',
            title: 'QR Code tidak terbaca dari gambar',
            detail: 'Pastikan gambar kartu anggota atau QR Code tampak jelas dan tidak terpotong.',
            code: '-',
            time: getCurrentTimeHHMM(),
          });
          if (soundRef.current) playFeedbackTone('error');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    lastScannedRef.current = { code: '', at: 0 };
    await handleDecodedCode(manualCode.trim(), 'Scan QR / Input Registrasi');
    setManualCode('');
    manualInputRef.current?.focus();
  };

  const presentCount = Array.from(sessionAttendanceMap.values()).filter(
    (r) => r.status === 'Hadir',
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-3xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">Scan QR Code Absensi Atlet</h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {selectedDate} · {schedule.dayOfWeek} ({schedule.startTime}) — {schedule.sessionName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Matikan bunyi konfirmasi' : 'Aktifkan bunyi konfirmasi'}
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              aria-label="Tutup scanner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher & Stats */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setScanMode('camera')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scanMode === 'camera'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Kamera Langsung
            </button>
            <button
              type="button"
              onClick={() => setScanMode('image')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scanMode === 'image'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Unggah Kartu / QR
            </button>
            <button
              type="button"
              onClick={() => setScanMode('manual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scanMode === 'manual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Scanner USB / Manual
            </button>
          </div>

          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
            Total Hadir Sesi Ini: {presentCount}
          </span>
        </div>

        {/* Main Content */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scanner Viewport */}
          <div className="lg:col-span-7 space-y-4">
            {scanMode === 'camera' && (
              <div className="space-y-3">
                <div className="relative aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className={`w-full h-full object-cover ${cameraReady ? 'opacity-100' : 'opacity-0'}`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraReady && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-52 h-52 relative">
                        <span className="absolute top-0 left-0 w-7 h-7 border-t-3 border-l-3 border-white rounded-tl-lg" />
                        <span className="absolute top-0 right-0 w-7 h-7 border-t-3 border-r-3 border-white rounded-tr-lg" />
                        <span className="absolute bottom-0 left-0 w-7 h-7 border-b-3 border-l-3 border-white rounded-bl-lg" />
                        <span className="absolute bottom-0 right-0 w-7 h-7 border-b-3 border-r-3 border-white rounded-br-lg" />
                      </div>
                    </div>
                  )}

                  {!cameraReady && !cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-2 p-6 text-center">
                      <Camera className="w-7 h-7 text-slate-400" />
                      <span>Menyalakan kamera untuk pemindaian QR...</span>
                    </div>
                  )}

                  {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-900 text-white space-y-3">
                      <AlertCircle className="w-7 h-7 text-amber-400" />
                      <p className="text-xs text-slate-200 max-w-sm leading-relaxed">{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => setScanMode('image')}
                        className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                      >
                        Pindai dari Gambar Kartu / QR
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Arahkan QR Code di kartu anggota ke dalam kotak bidik.</span>
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-md font-medium whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Ganti Kamera
                  </button>
                </div>
              </div>
            )}

            {scanMode === 'image' && (
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center space-y-4 bg-slate-50">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 mx-auto flex items-center justify-center">
                  <ImageIcon className="w-6 h-6 text-blue-700" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Pindai QR dari File Kartu Anggota atau Foto
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Pilih berkas PNG Kartu Anggota, gambar QR Code, atau foto kartu dari galeri untuk mencatat kehadiran atlet secara otomatis.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  Pilih Gambar Kartu / QR Code
                </button>
              </div>
            )}

            {scanMode === 'manual' && (
              <form
                onSubmit={handleManualSubmit}
                className="border border-slate-200 rounded-xl p-6 space-y-4 bg-slate-50"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Nomor Registrasi Atlet (Scanner USB / Ketik Manual)
                  </label>
                  <input
                    ref={manualInputRef}
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Contoh: TKD-2026-0001 lalu tekan Enter"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono uppercase tracking-wide focus:outline-none focus:border-blue-600"
                  />
                  <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                    Jika menggunakan alat barcode/QR scanner USB atau Bluetooth, cukup arahkan kursor di kotak ini dan pindai kartu anggota atlet.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={processing || !manualCode.trim()}
                  className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  {processing ? 'Mencatat Kehadiran...' : 'Catat Hadir Sekarang'}
                </button>
              </form>
            )}

            {/* Latest Scan Feedback */}
            {latestFeedback && (
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  latestFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : latestFeedback.type === 'already'
                    ? 'bg-blue-50 border-blue-200 text-blue-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {latestFeedback.type === 'error' ? (
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      latestFeedback.type === 'success' ? 'text-emerald-700' : 'text-blue-700'
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold truncate">{latestFeedback.title}</p>
                    <span className="text-[11px] font-mono tabular-nums opacity-75 shrink-0">
                      {latestFeedback.time}
                    </span>
                  </div>
                  <p className="text-xs opacity-90 mt-0.5">{latestFeedback.detail}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Session Check-in Feed */}
          <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Riwayat Scan Sesi Ini</h3>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {scanHistory.length} masuk
              </span>
            </div>
            <div className="flex-1 overflow-y-auto max-h-[340px] divide-y divide-slate-100">
              {scanHistory.length > 0 ? (
                scanHistory.map((item, idx) => (
                  <div key={`${item.code}-${idx}`} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
                        {item.code}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-700 font-medium shrink-0">
                      {item.time}
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-12 px-5 text-center">
                  <p className="text-xs font-medium text-slate-600">Menunggu pemindaian QR Code</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Atlet yang berhasil dipindai akan otomatis tercatat berstatus Hadir di daftar presensi.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

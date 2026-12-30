import React, { useState } from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { GENERATED_ASSETS } from '../lib/formatters';

export const LoginScreen: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Gagal masuk dengan akun Google. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Visual Editorial Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 bg-slate-900 overflow-hidden items-end">
        {!imgError ? (
          <img
            src={GENERATED_ASSETS.heroDojangHall}
            alt="Ruang latihan Taekwondo DojangKoryo dengan matras merah dan biru"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/15" />

        <div className="relative z-10 p-12 max-w-2xl text-white">
          <p className="text-sm font-medium text-blue-200 mb-3">
            Manajemen Operasional Dojang &amp; Sport Intelligence
          </p>
          <h1 className="text-4xl font-bold tracking-tight leading-tight mb-4">
            Satu ruang kerja terpadu untuk membina atlet juara dan mengelola dojang Taekwondo.
          </h1>
          <p className="text-base text-slate-200 leading-relaxed max-w-xl">
            Kelola registrasi siswa, iuran SPP terhubung laporan keuangan, absensi harian, kurikulum latihan, analisa SWOT rival berbasis Gemini AI, hingga statistik tanding real-time.
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-semibold text-white">Administrasi &amp; Kas</p>
              <p className="text-slate-300 mt-1 text-xs">Registrasi, iuran, pengingat WA &amp; buku kas otomatis</p>
            </div>
            <div>
              <p className="font-semibold text-white">Pembinaan Atlet</p>
              <p className="text-slate-300 mt-1 text-xs">Kurikulum harian, absensi, nilai latihan &amp; SWOT</p>
            </div>
            <div>
              <p className="font-semibold text-white">Sport Intelligence</p>
              <p className="text-slate-300 mt-1 text-xs">Video rival YouTube, SWOT AI &amp; skor tanding live</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sign-In Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center font-display font-bold text-lg">
              DK
            </div>
            <span className="font-display font-bold text-xl tracking-tight text-slate-900">
              DojangKoryo
            </span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mb-2">
            Masuk ke Dashboard Admin
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-8">
            Gunakan akun Google pelatih atau pengurus dojang untuk mengakses data tersinkronisasi aman di cloud.
          </p>

          {error && (
            <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-medium text-sm rounded-lg transition-colors cursor-pointer"
          >
            <span>{loading ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-start gap-3 text-xs text-slate-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              Data siswa, nomor WhatsApp, dan laporan keuangan dojang Anda terisolasi secara privat untuk akun Anda dan dilindungi aturan keamanan Firestore.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

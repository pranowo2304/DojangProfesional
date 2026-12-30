import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import {
  Payment,
  Schedule,
  Student,
  TrainingMaterial,
  WhatsAppLog,
} from '../types/dojang';
import {
  buildWhatsAppUrl,
  formatIDR,
  formatMonthLabel,
  getTodayISO,
} from '../lib/formatters';

interface WhatsAppViewProps {
  dojangName: string;
  students: Student[];
  payments: Payment[];
  schedules: Schedule[];
  materials: TrainingMaterial[];
  whatsappLogs: WhatsAppLog[];
  onLogWhatsApp: (input: {
    recipientName: string;
    phone: string;
    category: 'Pengingat Iuran' | 'Pengingat Jadwal' | 'Info Kejuaraan';
    messagePreview: string;
    sentDate: string;
  }) => Promise<void>;
}

export const WhatsAppView: React.FC<WhatsAppViewProps> = ({
  dojangName,
  students,
  payments,
  schedules,
  materials,
  whatsappLogs,
  onLogWhatsApp,
}) => {
  const [mode, setMode] = useState<'iuran' | 'jadwal'>('iuran');
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(schedules[0]?.id || '');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const unpaidPayments = useMemo(
    () => payments.filter((p) => p.status !== 'lunas'),
    [payments],
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students],
  );

  const selectedSchedule =
    schedules.find((s) => s.id === (selectedScheduleId || schedules[0]?.id)) || null;
  const latestMaterial = materials[0] || null;

  const buildScheduleReminder = (studentName: string) => {
    if (!selectedSchedule) {
      return `Halo ${studentName}, pengingat jadwal latihan rutin di ${dojangName}. Harap hadir 15 menit sebelum sesi dimulai dengan membawa dobok dan pelindung lengkap.`;
    }
    const matNote = latestMaterial
      ? `\nMateri fokus: ${latestMaterial.title} (${latestMaterial.focus}).`
      : '';
    return `Halo ${studentName} / Orang Tua,\n\nPengingat jadwal latihan ${dojangName}:\n- Sesi: ${selectedSchedule.sessionName}\n- Hari/Waktu: ${selectedSchedule.dayOfWeek}, ${selectedSchedule.startTime}–${selectedSchedule.endTime}\n- Pelatih: ${selectedSchedule.coachName}${selectedSchedule.matArea ? `\n- Lokasi: ${selectedSchedule.matArea}` : ''}${matNote}\n\nMohon hadir tepat waktu dan membawa perlengkapan lengkap. Terima kasih!`;
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('iuran')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'iuran' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pengingat Iuran SPP ({unpaidPayments.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('jadwal')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'jadwal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pengingat Jadwal Latihan ({activeStudents.length})
          </button>
        </div>
        <span className="text-xs text-slate-500">
          Klik tombol WhatsApp untuk membuka pesan siap kirim sekaligus mencatat riwayat pengiriman
        </span>
      </div>

      {/* Mode 1: Pengingat Iuran */}
      {mode === 'iuran' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Antrean Pengingat Iuran Belum Lunas</h3>
          </div>
          {unpaidPayments.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {unpaidPayments.map((pay) => {
                const stu = students.find((s) => s.id === pay.studentId);
                const msg = `Halo Orang Tua/Wali ${pay.studentName},\n\nKami dari administrasi ${dojangName} mengingatkan dengan hormat tagihan iuran SPP:\n- Periode: ${formatMonthLabel(pay.monthKey)}\n- Nominal: ${formatIDR(pay.amount)}\n- Jatuh Tempo: ${pay.dueDate}\n\nMohon konfirmasi bukti transfer jika sudah melakukan pembayaran. Terima kasih atas kerjasamanya.`;

                return (
                  <div key={pay.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-900 text-sm">{pay.studentName}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-600">{stu?.whatsapp || 'No WA belum diisi'}</span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatIDR(pay.amount)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className={pay.status === 'menunggak' ? 'text-red-700 font-medium' : 'text-amber-700 font-medium'}>
                          {pay.status === 'menunggak' ? 'Menunggak' : 'Belum Lunas'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-2 max-w-3xl">{msg}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(pay.id, msg)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        {copiedKey === pay.id ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === pay.id ? 'Tersalin' : 'Salin'}
                      </button>
                      {stu?.whatsapp && (
                        <a
                          href={buildWhatsAppUrl(stu.whatsapp, msg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            onLogWhatsApp({
                              recipientName: stu.fullName,
                              phone: stu.whatsapp,
                              category: 'Pengingat Iuran',
                              messagePreview: msg,
                              sentDate: getTodayISO(),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Kirim WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              Tidak ada siswa dengan tagihan iuran tertunggak saat ini.
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Pengingat Jadwal */}
      {mode === 'jadwal' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex-1 max-w-lg">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih Sesi Jadwal untuk Diingatkan
                </label>
                <select
                  value={selectedSchedule?.id || ''}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  {schedules.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.dayOfWeek} ({sc.startTime}–{sc.endTime}) — {sc.sessionName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('group-broadcast', buildScheduleReminder('Seluruh Atlet & Orang Tua'))}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
              >
                {copiedKey === 'group-broadcast' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'group-broadcast' ? 'Pesan Grup Tersalin' : 'Salin Broadcast Grup WA'}
              </button>
            </div>

            <pre className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
              {buildScheduleReminder('[Nama Siswa]')}
            </pre>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Kirim Pengingat Jadwal Personal</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {activeStudents.map((stu) => {
                const msg = buildScheduleReminder(stu.fullName);
                return (
                  <div key={stu.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{stu.fullName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {stu.category} · <span className="font-mono tabular-nums">{stu.whatsapp}</span>
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppUrl(stu.whatsapp, msg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        onLogWhatsApp({
                          recipientName: stu.fullName,
                          phone: stu.whatsapp,
                          category: 'Pengingat Jadwal',
                          messagePreview: msg,
                          sentDate: getTodayISO(),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Kirim WA
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sent Notification Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">
            Riwayat Pengiriman Notifikasi WhatsApp ({whatsappLogs.length})
          </h3>
        </div>
        {whatsappLogs.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {whatsappLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    {log.recipientName} <span className="text-slate-400 font-normal">· {log.phone} · {log.category}</span>
                  </p>
                  <p className="text-xs text-slate-500 truncate max-w-2xl mt-0.5">{log.messagePreview}</p>
                </div>
                <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">{log.sentDate}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-slate-500">
            Belum ada riwayat notifikasi terkirim.
          </div>
        )}
      </div>
    </div>
  );
};

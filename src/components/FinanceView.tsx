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
  CheckCircle2,
  Download,
  MessageCircle,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { FinanceTransaction, Payment, Student } from '../types/dojang';
import {
  buildWhatsAppUrl,
  downloadCSV,
  formatIDR,
  formatMonthLabel,
  getCurrentMonthKey,
  getTodayISO,
} from '../lib/formatters';

interface FinanceViewProps {
  dojangName: string;
  students: Student[];
  payments: Payment[];
  transactions: FinanceTransaction[];
  onAddPayment: (input: Omit<Payment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onMarkPaymentPaid: (payment: Payment, method: string) => Promise<void>;
  onAddTransaction: (input: Omit<FinanceTransaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onLogWhatsApp: (input: {
    recipientName: string;
    phone: string;
    category: 'Pengingat Iuran' | 'Pengingat Jadwal' | 'Info Kejuaraan';
    messagePreview: string;
    sentDate: string;
  }) => Promise<void>;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  dojangName,
  students,
  payments,
  transactions,
  onAddPayment,
  onMarkPaymentPaid,
  onAddTransaction,
  onDeleteTransaction,
  onLogWhatsApp,
}) => {
  const [activeTab, setActiveTab] = useState<'iuran' | 'laporan'>('iuran');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('semua');
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showTxForm, setShowTxForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Invoice form state
  const [invStudentId, setInvStudentId] = useState('');
  const [invMonth, setInvMonth] = useState(getCurrentMonthKey());
  const [invAmount, setInvAmount] = useState('300000');
  const [invDueDate, setInvDueDate] = useState(`${getCurrentMonthKey()}-10`);
  const [invStatus, setInvStatus] = useState<Payment['status']>('belum_lunas');

  // Manual Finance Tx form state
  const [txType, setTxType] = useState<'pemasukan' | 'pengeluaran'>('pengeluaran');
  const [txCategory, setTxCategory] = useState('Perlengkapan Latihan');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayISO());

  const summary = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === 'pemasukan')
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = transactions
      .filter((t) => t.type === 'pengeluaran')
      .reduce((acc, t) => acc + t.amount, 0);
    const unpaidTotal = payments
      .filter((p) => p.status !== 'lunas')
      .reduce((acc, p) => acc + p.amount, 0);
    return { income, expense, balance: income - expense, unpaidTotal };
  }, [transactions, payments]);

  const filteredPayments = useMemo(() => {
    if (paymentStatusFilter === 'semua') return payments;
    return payments.filter((p) => p.status === paymentStatusFilter);
  }, [payments, paymentStatusFilter]);

  const categoryChart = useMemo(() => {
    const map = new Map<string, { category: string; Pemasukan: number; Pengeluaran: number }>();
    for (const tx of transactions) {
      const curr = map.get(tx.category) || { category: tx.category, Pemasukan: 0, Pengeluaran: 0 };
      if (tx.type === 'pemasukan') curr.Pemasukan += tx.amount;
      else curr.Pengeluaran += tx.amount;
      map.set(tx.category, curr);
    }
    return Array.from(map.values());
  }, [transactions]);

  const handleSelectStudentForInvoice = (studentId: string) => {
    setInvStudentId(studentId);
    const stu = students.find((s) => s.id === studentId);
    if (stu) {
      setInvAmount(String(stu.monthlyFee));
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === invStudentId);
    if (!stu) return;
    setBusyId('new-invoice');
    try {
      await onAddPayment({
        studentId: stu.id,
        studentName: stu.fullName,
        monthKey: invMonth,
        amount: Number(invAmount) || 0,
        dueDate: invDueDate,
        status: invStatus,
        paidAt: invStatus === 'lunas' ? getTodayISO() : undefined,
        method: invStatus === 'lunas' ? 'Transfer Bank' : undefined,
      });
      setShowInvoiceForm(false);
      setInvStudentId('');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txDesc.trim() || Number(txAmount) <= 0) return;
    setBusyId('new-tx');
    try {
      await onAddTransaction({
        type: txType,
        category: txCategory,
        description: txDesc.trim(),
        amount: Number(txAmount),
        date: txDate,
      });
      setTxDesc('');
      setTxAmount('');
      setShowTxForm(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportFinanceCSV = () => {
    downloadCSV(
      `laporan-keuangan-dojang-${getTodayISO()}.csv`,
      ['Tanggal', 'Tipe', 'Kategori', 'Deskripsi', 'Nominal (IDR)'],
      transactions.map((t) => [t.date, t.type, t.category, t.description, t.amount]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Financial Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Bersih Dojang</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
            {formatIDR(summary.balance)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-2">
            {formatIDR(summary.income)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-red-700 mt-2">
            {formatIDR(summary.expense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Piutang Iuran Belum Lunas</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-2">
            {formatIDR(summary.unpaidTotal)}
          </p>
        </div>
      </div>

      {/* Mode Switcher & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('iuran')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'iuran' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manajemen Iuran SPP ({payments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('laporan')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'laporan' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan Keuangan &amp; Kas ({transactions.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'iuran' ? (
            <button
              type="button"
              onClick={() => setShowInvoiceForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Tagihan Iuran
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleExportFinanceCSV}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => setShowTxForm((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                Catat Transaksi Kas
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab 1: Iuran Siswa */}
      {activeTab === 'iuran' && (
        <div className="space-y-4">
          {showInvoiceForm && (
            <form
              onSubmit={handleCreateInvoice}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
            >
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Pilih Siswa *</label>
                <select
                  required
                  value={invStudentId}
                  onChange={(e) => handleSelectStudentForInvoice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({formatIDR(s.monthlyFee)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Periode Bulan</label>
                <input
                  type="month"
                  required
                  value={invMonth}
                  onChange={(e) => {
                    setInvMonth(e.target.value);
                    setInvDueDate(`${e.target.value}-10`);
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Status Awal</label>
                <select
                  value={invStatus}
                  onChange={(e) => setInvStatus(e.target.value as Payment['status'])}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="belum_lunas">Belum Lunas</option>
                  <option value="menunggak">Menunggak</option>
                  <option value="lunas">Langsung Lunas</option>
                </select>
              </div>
              <div className="md:col-span-5 flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInvoiceForm(false)}
                  className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'new-invoice'}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  {busyId === 'new-invoice' ? 'Menyimpan...' : 'Simpan Tagihan'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {[
                  { key: 'semua', label: 'Semua' },
                  { key: 'menunggak', label: 'Menunggak' },
                  { key: 'belum_lunas', label: 'Belum Lunas' },
                  { key: 'lunas', label: 'Lunas' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setPaymentStatusFilter(f.key)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      paymentStatusFilter === f.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500">
                Pelunasan iuran otomatis tercatat sebagai Pemasukan di Laporan Keuangan
              </span>
            </div>

            {filteredPayments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Siswa</th>
                      <th className="py-3 px-4">Periode</th>
                      <th className="py-3 px-4">Jatuh Tempo</th>
                      <th className="py-3 px-4 text-right">Nominal</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredPayments.map((pay) => {
                      const stu = students.find((s) => s.id === pay.studentId);
                      const waMessage = `Halo Orang Tua/Wali ${pay.studentName}, pengingat ramah dari ${dojangName}: iuran SPP bulan ${formatMonthLabel(pay.monthKey)} sebesar ${formatIDR(pay.amount)} (jatuh tempo ${pay.dueDate}) menunggu konfirmasi pembayaran. Terima kasih.`;

                      return (
                        <tr key={pay.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-medium text-slate-900">{pay.studentName}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {formatMonthLabel(pay.monthKey)}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                            {pay.dueDate}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                            {formatIDR(pay.amount)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {pay.status === 'lunas' ? (
                              <span className="font-medium text-emerald-700">
                                Lunas {pay.paidAt ? `(${pay.paidAt})` : ''}
                              </span>
                            ) : pay.status === 'menunggak' ? (
                              <span className="font-medium text-red-700">Menunggak</span>
                            ) : (
                              <span className="font-medium text-amber-700">Belum Lunas</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {pay.status !== 'lunas' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyId === pay.id}
                                    onClick={async () => {
                                      setBusyId(pay.id);
                                      try {
                                        await onMarkPaymentPaid(pay, 'Transfer / QRIS');
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {busyId === pay.id ? 'Proses...' : 'Tandai Lunas'}
                                  </button>
                                  {stu?.whatsapp && (
                                    <a
                                      href={buildWhatsAppUrl(stu.whatsapp, waMessage)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => {
                                        onLogWhatsApp({
                                          recipientName: stu.fullName,
                                          phone: stu.whatsapp,
                                          category: 'Pengingat Iuran',
                                          messagePreview: waMessage,
                                          sentDate: getTodayISO(),
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      Ingatkan WA
                                    </a>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">
                Belum ada data tagihan pada filter ini.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Laporan Keuangan */}
      {activeTab === 'laporan' && (
        <div className="space-y-6">
          {showTxForm && (
            <form
              onSubmit={handleCreateTx}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Jenis Transaksi</label>
                <select
                  value={txType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'pemasukan' | 'pengeluaran';
                    setTxType(nextType);
                    setTxCategory(nextType === 'pemasukan' ? 'Ujian Kenaikan Tingkat' : 'Perlengkapan Latihan');
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="pemasukan">Pemasukan</option>
                  <option value="pengeluaran">Pengeluaran</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Kategori</label>
                <input
                  type="text"
                  required
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  placeholder="Mis. Sewa Hall / UKT"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Keterangan *</label>
                <input
                  type="text"
                  required
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  placeholder="Contoh: Pembelian body protector & target pad"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Nominal (Rp) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal</label>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div className="md:col-span-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowTxForm(false)}
                  className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'new-tx'}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  {busyId === 'new-tx' ? 'Menyimpan...' : 'Simpan ke Buku Kas'}
                </button>
              </div>
            </form>
          )}

          {/* Category Breakdown Chart */}
          {categoryChart.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-slate-900 mb-4">
                Distribusi Pemasukan &amp; Pengeluaran per Kategori
              </h3>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={categoryChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000)}rb`}
                  />
                  <Tooltip formatter={(val) => formatIDR(Number(val ?? 0))} />
                  <Bar dataKey="Pemasukan" fill="#15803d" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="Pengeluaran" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Ledger Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Buku Kas Terintegrasi</h3>
            </div>
            {transactions.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4">Deskripsi</th>
                      <th className="py-3 px-4">Jenis</th>
                      <th className="py-3 px-4 text-right">Nominal</th>
                      <th className="py-3 px-4 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">{tx.date}</td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-800">{tx.category}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{tx.description}</td>
                        <td className="py-3 px-4 text-xs">
                          <span className={tx.type === 'pemasukan' ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                            {tx.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold ${
                            tx.type === 'pemasukan' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {tx.type === 'pemasukan' ? '+' : '-'} {formatIDR(tx.amount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                            aria-label="Hapus transaksi"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">
                Belum ada transaksi tercatat pada buku kas.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

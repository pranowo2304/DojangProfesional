import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  STUDENT_CATEGORIES,
  TRAINING_FOCUS_OPTIONS,
  TrainingMaterial,
} from '../types/dojang';
import { getTodayISO } from '../lib/formatters';

interface TrainingMaterialsViewProps {
  materials: TrainingMaterial[];
  defaultCoach: string;
  onAddMaterial: (
    input: Omit<TrainingMaterial, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateMaterial: (
    id: string,
    updates: Partial<Omit<TrainingMaterial, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
}

export const TrainingMaterialsView: React.FC<TrainingMaterialsViewProps> = ({
  materials,
  defaultCoach,
  onAddMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
}) => {
  const [focusFilter, setFocusFilter] = useState<string>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [date, setDate] = useState(getTodayISO());
  const [title, setTitle] = useState('');
  const [focus, setFocus] = useState<(typeof TRAINING_FOCUS_OPTIONS)[number]>('Kyorugi Taktik');
  const [targetCategory, setTargetCategory] = useState<string>('Kyorugi Prestasi');
  const [coachName, setCoachName] = useState(defaultCoach || 'Sabeum Pelatih');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [drillsText, setDrillsText] = useState(
    '15 mnt — Dynamic Warm-up & Hip Mobility\n25 mnt — Speed Kick Target Pad (3 set x 20 rep)\n35 mnt — Tactical Sparring & Counter Drill\n15 mnt — Core & Cooling Down',
  );
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!editingMaterialId && !showForm) {
      setCoachName(defaultCoach || 'Sabeum Pelatih');
    }
  }, [defaultCoach, editingMaterialId, showForm]);

  const filtered = useMemo(() => {
    if (focusFilter === 'Semua') return materials;
    return materials.filter((m) => m.focus === focusFilter);
  }, [materials, focusFilter]);

  const resetForm = () => {
    setEditingMaterialId(null);
    setDate(getTodayISO());
    setTitle('');
    setFocus('Kyorugi Taktik');
    setTargetCategory('Kyorugi Prestasi');
    setCoachName(defaultCoach || 'Sabeum Pelatih');
    setDurationMinutes('120');
    setDrillsText(
      '15 mnt — Dynamic Warm-up & Hip Mobility\n25 mnt — Speed Kick Target Pad (3 set x 20 rep)\n35 mnt — Tactical Sparring & Counter Drill\n15 mnt — Core & Cooling Down',
    );
    setNotes('');
  };

  const startEditMaterial = (mat: TrainingMaterial) => {
    setEditingMaterialId(mat.id);
    setDate(mat.date);
    setTitle(mat.title);
    setFocus(mat.focus);
    setTargetCategory(mat.targetCategory);
    setCoachName(mat.coachName);
    setDurationMinutes(String(mat.durationMinutes));
    setDrillsText(mat.drills.join('\n'));
    setNotes(mat.notes || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const drills = drillsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (!title.trim() || drills.length === 0) return;

    setSubmitting(true);
    try {
      if (editingMaterialId) {
        await onUpdateMaterial(editingMaterialId, {
          date,
          title: title.trim(),
          focus,
          targetCategory,
          coachName: coachName.trim() || 'Sabeum',
          durationMinutes: Number(durationMinutes) || 90,
          drills,
          notes: notes.trim(),
        });
      } else {
        await onAddMaterial({
          date,
          title: title.trim(),
          focus,
          targetCategory,
          coachName: coachName.trim() || 'Sabeum',
          durationMinutes: Number(durationMinutes) || 90,
          drills,
          notes: notes.trim() || undefined,
        });
      }
      resetForm();
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {['Semua', ...TRAINING_FOCUS_OPTIONS].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFocusFilter(f)}
              className={`px-3.5 py-2 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                focusFilter === f
                  ? 'bg-blue-700 border-blue-700 text-white font-semibold shadow-xs'
                  : 'bg-white border-slate-300 text-slate-800 font-medium hover:bg-blue-50 hover:text-blue-800 hover:border-blue-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? 'Tutup Form' : 'Buat Materi Latihan Hari Ini'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            {editingMaterialId ? 'Edit Materi Latihan Harian' : 'Susun Program & Materi Latihan Harian'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tanggal *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Judul Materi Latihan *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Kombinasi Cancel Cut Kick & Clinch Exit"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Fokus Latihan *</label>
              <select
                value={focus}
                onChange={(e) => setFocus(e.target.value as (typeof TRAINING_FOCUS_OPTIONS)[number])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {TRAINING_FOCUS_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Target Kelas *</label>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="Semua Kelas">Semua Kelas</option>
                {STUDENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Pelatih *</label>
                <input
                  type="text"
                  required
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Durasi (mnt)</label>
                <input
                  type="number"
                  min={15}
                  max={360}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Daftar Rangkaian Drill (1 baris = 1 sesi/drill) *
            </label>
            <textarea
              rows={5}
              required
              value={drillsText}
              onChange={(e) => setDrillsText(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-sans leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Catatan / Penekanan Pelatih</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Jaga posisi guard tangan saat transisi ke tendangan kepala"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              {submitting
                ? 'Menyimpan...'
                : editingMaterialId
                ? 'Simpan Perubahan'
                : 'Publikasikan Materi'}
            </button>
          </div>
        </form>
      )}

      {/* Material List */}
      <div className="space-y-4">
        {filtered.length > 0 ? (
          filtered.map((mat) => (
            <div key={mat.id} className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-medium text-slate-700">{mat.date}</span>
                    <span>·</span>
                    <span className="font-semibold text-blue-700">{mat.focus}</span>
                    <span>·</span>
                    <span>{mat.targetCategory}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {mat.durationMinutes} menit
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1.5">{mat.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Disusun oleh {mat.coachName}</p>
                </div>
                <div className="flex items-center gap-1 self-start">
                  <button
                    type="button"
                    onClick={() => startEditMaterial(mat)}
                    className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                    aria-label="Edit materi"
                    title="Edit materi"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMaterial(mat.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                    aria-label="Hapus materi"
                    title="Hapus materi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-xs font-semibold text-slate-700">Rangkaian Drill Latihan</p>
                <ol className="space-y-2">
                  {mat.drills.map((drill, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 mt-0.5 w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{drill}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {mat.notes && (
                <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Catatan Sabeum: </span>
                  {mat.notes}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl py-14 text-center px-6">
            <BookOpen className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">Belum ada materi latihan tersimpan</p>
            <p className="text-xs text-slate-500 mt-1">
              Buat rencana drill harian agar setiap sesi latihan di matras terukur dan terstruktur.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

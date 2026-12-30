import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Pencil,
  Plus,
  Radio,
  Save,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  LiveMatch,
  Rival,
  RIVAL_STANCES,
  RivalSwotAIResponse,
  Student,
  THREAT_LEVELS,
  WEIGHT_CLASSES,
} from '../types/dojang';
import { extractYouTubeEmbedUrl, getStudentRegistrationNumber } from '../lib/formatters';

interface SportIntelligenceViewProps {
  students: Student[];
  rivals: Rival[];
  liveMatches: LiveMatch[];
  onAddRival: (
    input: Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string | undefined>;
  onUpdateRival: (
    id: string,
    updates: Partial<Omit<Rival, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<void>;
  onDeleteRival: (id: string) => Promise<void>;
  onStartLiveMatchFromRival: (rival: Rival) => Promise<void>;
}

export const SportIntelligenceView: React.FC<SportIntelligenceViewProps> = ({
  students,
  rivals,
  liveMatches,
  onAddRival,
  onUpdateRival,
  onDeleteRival,
  onStartLiveMatchFromRival,
}) => {
  const [selectedRivalId, setSelectedRivalId] = useState<string>(rivals[0]?.id || '');
  const [athleteSearch, setAthleteSearch] = useState<string>('');
  const [activeVideoSlot, setActiveVideoSlot] = useState<'primary' | 'secondary'>('primary');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRivalId, setEditingRivalId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);

  // Add Rival Form
  const [name, setName] = useState('');
  const [clubOrRegion, setClubOrRegion] = useState('');
  const [weightClass, setWeightClass] = useState<string>('Under 58kg');
  const [stance, setStance] = useState<(typeof RIVAL_STANCES)[number]>('Orthodox (Kiri Depan)');
  const [fightingStyle, setFightingStyle] = useState('');
  const [matchedStudentId, setMatchedStudentId] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [secondaryYoutubeUrl, setSecondaryYoutubeUrl] = useState('');
  const [scoutingNotes, setScoutingNotes] = useState('');
  const [threatLevel, setThreatLevel] = useState<(typeof THREAT_LEVELS)[number]>('Tinggi');

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      map.set(s.id, s);
    }
    return map;
  }, [students]);

  const filteredRivals = useMemo(() => {
    const q = athleteSearch.trim().toLowerCase();
    if (!q) return rivals;
    return rivals.filter((riv) => {
      const linkedStu = riv.matchedStudentId ? studentById.get(riv.matchedStudentId) : undefined;
      const linkedName = (linkedStu?.fullName || '').toLowerCase();
      const matchedName = (riv.matchedStudentName || '').toLowerCase();
      const regNo = linkedStu ? getStudentRegistrationNumber(linkedStu).toLowerCase() : '';
      return linkedName.includes(q) || matchedName.includes(q) || regNo.includes(q);
    });
  }, [rivals, athleteSearch, studentById]);

  const effectiveRivalId = selectedRivalId || filteredRivals[0]?.id || '';
  const selectedRival = useMemo(
    () =>
      filteredRivals.find((r) => r.id === effectiveRivalId) ||
      filteredRivals[0] ||
      null,
    [filteredRivals, effectiveRivalId],
  );

  const activeYoutubeRaw =
    activeVideoSlot === 'secondary' && selectedRival?.secondaryYoutubeUrl
      ? selectedRival.secondaryYoutubeUrl
      : selectedRival?.youtubeUrl;

  const embedUrl = extractYouTubeEmbedUrl(activeYoutubeRaw);

  const handleSelectRival = (id: string) => {
    setSelectedRivalId(id);
    setActiveVideoSlot('primary');
    setNotesDraft(null);
    setAiError(null);
  };

  const resetRivalForm = () => {
    setEditingRivalId(null);
    setName('');
    setClubOrRegion('');
    setWeightClass('Under 58kg');
    setStance('Orthodox (Kiri Depan)');
    setFightingStyle('');
    setMatchedStudentId('');
    setYoutubeUrl('');
    setSecondaryYoutubeUrl('');
    setScoutingNotes('');
    setThreatLevel('Tinggi');
  };

  const startEditRival = (riv: Rival) => {
    setEditingRivalId(riv.id);
    setName(riv.name);
    setClubOrRegion(riv.clubOrRegion);
    setWeightClass(riv.weightClass);
    setStance(riv.stance);
    setFightingStyle(riv.fightingStyle);
    setMatchedStudentId(riv.matchedStudentId || '');
    setYoutubeUrl(riv.youtubeUrl || '');
    setSecondaryYoutubeUrl(riv.secondaryYoutubeUrl || '');
    setScoutingNotes(riv.scoutingNotes || '');
    setThreatLevel(riv.threatLevel);
    setShowAddForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRivalFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !fightingStyle.trim()) return;
    const matchedStu = students.find((s) => s.id === matchedStudentId);

    setSubmitting(true);
    try {
      if (editingRivalId) {
        await onUpdateRival(editingRivalId, {
          name: name.trim(),
          clubOrRegion: clubOrRegion.trim() || 'Kontingen Lawan',
          weightClass,
          stance,
          fightingStyle: fightingStyle.trim(),
          matchedStudentId: matchedStu?.id || '',
          matchedStudentName: matchedStu?.fullName || '',
          youtubeUrl: youtubeUrl.trim(),
          secondaryYoutubeUrl: secondaryYoutubeUrl.trim(),
          scoutingNotes: scoutingNotes.trim(),
          threatLevel,
        });
        setNotesDraft(null);
      } else {
        const createdId = await onAddRival({
          name: name.trim(),
          clubOrRegion: clubOrRegion.trim() || 'Kontingen Lawan',
          weightClass,
          stance,
          fightingStyle: fightingStyle.trim(),
          matchedStudentId: matchedStu?.id,
          matchedStudentName: matchedStu?.fullName,
          youtubeUrl: youtubeUrl.trim() || undefined,
          secondaryYoutubeUrl: secondaryYoutubeUrl.trim() || undefined,
          scoutingNotes: scoutingNotes.trim() || undefined,
          threatLevel,
        });
        if (createdId) {
          handleSelectRival(createdId);
        }
      }
      resetRivalForm();
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedRival || notesDraft === null) return;
    setSavingNotes(true);
    try {
      await onUpdateRival(selectedRival.id, { scoutingNotes: notesDraft });
      setNotesDraft(null);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRunGeminiSwot = async () => {
    if (!selectedRival) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const matchedStudent = students.find((s) => s.id === selectedRival.matchedStudentId) || null;
      const relatedLive = liveMatches.find((m) =>
        m.hongName.toLowerCase().includes(selectedRival.name.toLowerCase()),
      );
      const liveMatchSummary = relatedLive
        ? `Skor Live Terakhir (${relatedLive.tournamentName}): ${relatedLive.chungName} ${relatedLive.chungScore} vs ${relatedLive.hongName} ${relatedLive.hongScore}. Rival Head Kicks: ${relatedLive.hongHeadKicks || 0}, Body Kicks: ${relatedLive.hongBodyKicks || 0}, Gam-jeom: ${relatedLive.hongGamJeom || 0}.`
        : '';

      const res = await fetch('/api/gemini/swot-rival', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rivalName: selectedRival.name,
          clubOrRegion: selectedRival.clubOrRegion,
          weightClass: selectedRival.weightClass,
          stance: selectedRival.stance,
          fightingStyle: selectedRival.fightingStyle,
          threatLevel: selectedRival.threatLevel,
          youtubeUrl: selectedRival.youtubeUrl,
          scoutingNotes: notesDraft !== null ? notesDraft : selectedRival.scoutingNotes,
          matchedStudent,
          liveMatchSummary,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal menjalankan analisa SWOT Gemini AI.');
      }

      const aiResult = data as RivalSwotAIResponse;
      await onUpdateRival(selectedRival.id, {
        scoutingNotes: notesDraft !== null ? notesDraft : selectedRival.scoutingNotes,
        aiSwotStrengths: aiResult.strengths || [],
        aiSwotWeaknesses: aiResult.weaknesses || [],
        aiSwotOpportunities: aiResult.opportunities || [],
        aiSwotThreats: aiResult.threats || [],
        aiGameplan: aiResult.tacticalGameplan || '',
        aiRecommendedDrills: aiResult.recommendedDrills || [],
      });
      setNotesDraft(null);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisa rival.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            list="sport-intel-athletes"
            value={athleteSearch}
            onChange={(e) => setAthleteSearch(e.target.value)}
            placeholder="Cari nama atlet dojang..."
            aria-label="Cari rival berdasarkan nama atlet dojang"
            className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
          {athleteSearch && (
            <button
              type="button"
              onClick={() => setAthleteSearch('')}
              aria-label="Hapus pencarian atlet"
              className="p-1 text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <datalist id="sport-intel-athletes">
            {students.map((s) => (
              <option key={s.id} value={s.fullName} />
            ))}
          </datalist>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showAddForm) {
              resetRivalForm();
              setShowAddForm(false);
            } else {
              resetRivalForm();
              setShowAddForm(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAddForm ? 'Tutup Form Rival' : 'Tambah Profil Rival'}
        </button>
      </div>

      {/* Add / Edit Rival Form */}
      {showAddForm && (
        <form onSubmit={handleRivalFormSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            {editingRivalId
              ? 'Edit Profil Rival & Tautan Video YouTube'
              : 'Tambah Data Rival & Tautan Video YouTube'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Atlet Rival *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Reza Fahlevi"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Dojang / Provinsi / Kontingen *</label>
              <input
                type="text"
                required
                value={clubOrRegion}
                onChange={(e) => setClubOrRegion(e.target.value)}
                placeholder="Contoh: Pelatda Jawa Tengah"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Kelas Berat</label>
              <select
                value={weightClass}
                onChange={(e) => setWeightClass(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {WEIGHT_CLASSES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Stance Dominan</label>
              <select
                value={stance}
                onChange={(e) => setStance(e.target.value as (typeof RIVAL_STANCES)[number])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {RIVAL_STANCES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Gaya Bertarung *</label>
              <input
                type="text"
                required
                value={fightingStyle}
                onChange={(e) => setFightingStyle(e.target.value)}
                placeholder="Contoh: Counter-Fighter & Turning Back Kick"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Tingkat Ancaman</label>
              <select
                value={threatLevel}
                onChange={(e) => setThreatLevel(e.target.value as (typeof THREAT_LEVELS)[number])}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                {THREAT_LEVELS.map((tl) => (
                  <option key={tl} value={tl}>
                    {tl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Pasangkan dengan Atlet Dojang</label>
              <select
                value={matchedStudentId}
                onChange={(e) => setMatchedStudentId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="">-- Opsional --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.weightClass})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">URL Video YouTube Utama</label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">URL Video YouTube Ke-2 (Opsional)</label>
              <input
                type="url"
                value={secondaryYoutubeUrl}
                onChange={(e) => setSecondaryYoutubeUrl(e.target.value)}
                placeholder="https://youtu.be/..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Catatan Observasi Scouting &amp; Timestamp Video
            </label>
            <textarea
              rows={3}
              value={scoutingNotes}
              onChange={(e) => setScoutingNotes(e.target.value)}
              placeholder="Contoh: 01:12 sering memakai cut kick kaki depan, guard kanan turun setelah meleset, dominan di ronde 2..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                resetRivalForm();
                setShowAddForm(false);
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
                : editingRivalId
                ? 'Simpan Perubahan'
                : 'Simpan Profil Rival'}
            </button>
          </div>
        </form>
      )}

      {/* Main Split Console: Rival List + Scouting & AI SWOT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rival Directory */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Rival Terpantau ({filteredRivals.length})
            </h3>
            {athleteSearch.trim() && (
              <span className="text-[11px] text-blue-700 font-medium truncate">
                Atlet: {athleteSearch.trim()}
              </span>
            )}
          </div>
          {filteredRivals.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {filteredRivals.map((riv) => {
                const isSelected = riv.id === selectedRival?.id;
                const threatColor =
                  riv.threatLevel === 'Kritis'
                    ? 'text-red-700'
                    : riv.threatLevel === 'Tinggi'
                    ? 'text-amber-700'
                    : 'text-slate-600';

                return (
                  <button
                    key={riv.id}
                    type="button"
                    onClick={() => handleSelectRival(riv.id)}
                    className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{riv.name}</p>
                      <span className={`text-xs font-semibold shrink-0 ${threatColor}`}>
                        {riv.threatLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {riv.clubOrRegion} · {riv.weightClass}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 truncate">{riv.fightingStyle}</p>
                    {riv.matchedStudentName && (
                      <p className="text-[11px] text-blue-700 font-medium mt-1.5">
                        Matchup vs {riv.matchedStudentName}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-12 px-5 text-center text-xs text-slate-500 space-y-2">
              <p>
                {athleteSearch.trim()
                  ? `Tidak ada rival yang dipasangkan dengan atlet dojang "${athleteSearch.trim()}".`
                  : 'Belum ada rival terdaftar. Klik "Tambah Profil Rival" untuk memulai scouting.'}
              </p>
              {athleteSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setAthleteSearch('')}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Reset Pencarian
                </button>
              )}
            </div>
          )}
        </div>

        {/* Selected Rival Scouting Detail & YouTube + Gemini AI SWOT */}
        <div className="lg:col-span-8 space-y-6">
          {selectedRival ? (
            <>
              {/* Header + Video Embed */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{selectedRival.clubOrRegion}</span>
                      <span>·</span>
                      <span>{selectedRival.weightClass}</span>
                      <span>·</span>
                      <span>{selectedRival.stance}</span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          selectedRival.threatLevel === 'Kritis' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        Ancaman {selectedRival.threatLevel}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedRival.name}</h2>
                    <p className="text-sm text-slate-600 mt-0.5">{selectedRival.fightingStyle}</p>
                    {selectedRival.matchedStudentName && (
                      <p className="text-xs font-medium text-blue-700 mt-1">
                        Dipasangkan melawan atlet dojang: {selectedRival.matchedStudentName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditRival(selectedRival)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 border border-slate-300 text-slate-700 hover:text-blue-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Rival
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLiveMatchFromRival(selectedRival)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Radio className="w-3.5 h-3.5 text-red-600" />
                      Mulai Live Tracker
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRival(selectedRival.id);
                        setSelectedRivalId('');
                      }}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                      aria-label="Hapus rival"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* YouTube Video Embed Area */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <Video className="w-4 h-4 text-red-600" />
                      <span>Video Pertandingan Rival (YouTube Embed)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedRival.secondaryYoutubeUrl && (
                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                          <button
                            type="button"
                            onClick={() => setActiveVideoSlot('primary')}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                              activeVideoSlot === 'primary' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                            }`}
                          >
                            Video 1
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveVideoSlot('secondary')}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                              activeVideoSlot === 'secondary' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                            }`}
                          >
                            Video 2
                          </button>
                        </div>
                      )}
                      {activeYoutubeRaw && (
                        <a
                          href={activeYoutubeRaw}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                        >
                          Buka YouTube
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {embedUrl ? (
                    <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-200">
                      <iframe
                        src={embedUrl}
                        title={`Video Pertandingan ${selectedRival.name}`}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="aspect-video w-full rounded-lg bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center p-6 text-center">
                      <Video className="w-7 h-7 text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-700">Belum ada tautan YouTube valid</p>
                      <p className="text-xs text-slate-500 mt-1 max-w-md">
                        Tempel tautan YouTube pertandingan lawan (format youtube.com/watch?v=... atau youtu.be/...) agar dapat diputar langsung di sini.
                      </p>
                    </div>
                  )}
                </div>

                {/* Coach Video Scouting Notes */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">
                      Catatan Scouting Video Pelatih (Masukan untuk Gemini AI)
                    </label>
                    {notesDraft !== null && (
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        disabled={savingNotes}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {savingNotes ? 'Menyimpan...' : 'Simpan Catatan'}
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={notesDraft !== null ? notesDraft : selectedRival.scoutingNotes || ''}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Catat kebiasaan lawan dari video YouTube (mis. tendangan favorit, celah guard, pola ronde ke-3)..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm leading-relaxed focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Gemini AI SWOT Analysis Panel */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Analisa SWOT Rival &amp; Gameplan Taktis (Gemini AI)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Menghasilkan pemetaan SWOT, strategi per ronde, dan menu drill persiapan otomatis dari data scouting.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunGeminiSwot}
                    disabled={aiLoading}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {aiLoading ? 'Menganalisa dengan Gemini AI...' : 'Analisa SWOT Rival (Gemini AI)'}
                  </button>
                </div>

                {aiError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    {aiError}
                  </div>
                )}

                {(selectedRival.aiSwotStrengths?.length || 0) > 0 ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                        <p className="text-xs font-bold text-emerald-800 mb-2">
                          Strengths (Kekuatan Rival)
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                          {(selectedRival.aiSwotStrengths || []).map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                        <p className="text-xs font-bold text-red-800 mb-2">
                          Weaknesses (Celah &amp; Kelemahan Rival)
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                          {(selectedRival.aiSwotWeaknesses || []).map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                        <p className="text-xs font-bold text-blue-800 mb-2">
                          Opportunities (Peluang Poin Atlet Kita)
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                          {(selectedRival.aiSwotOpportunities || []).map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80">
                        <p className="text-xs font-bold text-amber-800 mb-2">
                          Threats (Ancaman &amp; Jebakan Rival)
                        </p>
                        <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                          {(selectedRival.aiSwotThreats || []).map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {selectedRival.aiGameplan && (
                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-900 mb-2">
                          Strategi Bertanding (Gameplan per Ronde)
                        </p>
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {selectedRival.aiGameplan}
                        </p>
                      </div>
                    )}

                    {(selectedRival.aiRecommendedDrills?.length || 0) > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-900 mb-2">
                          Rekomendasi Drill Latihan Anti-Rival
                        </p>
                        <ol className="space-y-1.5 text-xs text-slate-700">
                          {(selectedRival.aiRecommendedDrills || []).map((d, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="font-mono tabular-nums text-slate-400 font-semibold">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span>{d}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Belum ada analisa SWOT Gemini AI untuk rival ini. Klik tombol &ldquo;Analisa SWOT Rival (Gemini AI)&rdquo; di atas.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl py-16 text-center px-6 space-y-2">
              <Crosshair className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                {athleteSearch.trim()
                  ? `Tidak ada data rival untuk atlet "${athleteSearch.trim()}"`
                  : 'Pilih atau tambahkan rival untuk memulai Sport Intelligence'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

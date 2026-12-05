import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Sparkles } from 'lucide-react';
import {
  clearKetikCepatScores,
  loadKetikCepatScores,
  readIdentityStorage,
  saveIdentityStorage,
  saveKetikCepatScore,
} from '../../data/ketikCepatDb';
import type {
  ClassroomScore,
  DurationOption,
  TimelinePoint,
  TypingResult,
  WordMode,
} from '../../types/ketikCepat';
import { ConfirmModal } from './ConfirmModal';
import { EntryModal } from './EntryModal';
import { LeaderboardSection } from './LeaderboardSection';
import { RealTimeChart } from './RealTimeChart';
import { TypingArena } from './TypingArena';

export function KetikCepatGame() {
  const initialIdentity = useRef(readIdentityStorage());
  const [participantName, setParticipantName] = useState(initialIdentity.current.name);
  const [className, setClassName] = useState(initialIdentity.current.className);
  const [isIdentityConfirmed, setIsIdentityConfirmed] = useState(
    () =>
      initialIdentity.current.name.trim().length > 0 &&
      initialIdentity.current.className.trim().length > 0
  );
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);

  const [mode, setMode] = useState<WordMode>('id-common');
  const [duration, setDuration] = useState<DurationOption>(60);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [isTypingActive, setIsTypingActive] = useState(false);

  const [scores, setScores] = useState<ClassroomScore[]>([]);
  const [isLoadingScores, setIsLoadingScores] = useState(false);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [isSavingScore, setIsSavingScore] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedResultIds, setSavedResultIds] = useState<Set<string>>(() => new Set());
  const [syncedRemoteIds, setSyncedRemoteIds] = useState<Set<string>>(() => new Set());

  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const fetchScores = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingScores(true);
    try {
      const { scores: loaded } = await loadKetikCepatScores();
      setScores(loaded);
      setScoreError(null);
    } catch {
      if (!silent) {
        setScoreError('Gagal memuat data papan peringkat.');
      }
    } finally {
      if (!silent) setIsLoadingScores(false);
    }
  }, []);

  useEffect(() => {
    fetchScores(false);
  }, [fetchScores]);

  const handleEntrySubmit = useCallback((name: string, cls: string) => {
    setParticipantName(name);
    setClassName(cls);
    saveIdentityStorage(name, cls);
    setIsIdentityConfirmed(true);
    setIsEntryModalOpen(false);
    setFocusTrigger((n) => n + 1);
  }, []);

  const handleSaveScore = useCallback(async (result: TypingResult) => {
    setIsSavingScore(true);
    setSaveError(null);
    try {
      const { scores: updated, savedToRemote } = await saveKetikCepatScore(result);
      setScores(updated);
      setSavedResultIds((prev) => {
        const next = new Set(prev);
        next.add(result.id);
        return next;
      });
      if (savedToRemote) {
        setSyncedRemoteIds((prev) => {
          const next = new Set(prev);
          next.add(result.id);
          return next;
        });
      }
    } catch {
      setSaveError('Gagal menyimpan skor. Silakan tekan "Simpan Ulang Skor".');
    } finally {
      setIsSavingScore(false);
    }
  }, []);

  const handleConfirmClear = useCallback(async () => {
    setIsConfirmBusy(true);
    try {
      await clearKetikCepatScores();
      setScores([]);
      setIsConfirmClearOpen(false);
    } finally {
      setIsConfirmBusy(false);
    }
  }, []);

  return (
    <div className="kc-shell">
      <div className="games-toolbar kc-header-bar">
        <div className="games-toolbar-brand">
          <Keyboard size={18} />
          <div>
            <strong>Ketik Cepat · Uji 10 Jari</strong>
            <span>Kecepatan WPM · Grafik Real-Time · Papan Peringkat 15 Besar</span>
          </div>
        </div>
        <div className="kc-header-badge">
          <Sparkles size={14} aria-hidden="true" />
          <span>4 Mode Bahasa &amp; Kode</span>
        </div>
      </div>

      <TypingArena
        participantName={participantName}
        className={className}
        isIdentityConfirmed={isIdentityConfirmed}
        onOpenEntryModal={() => setIsEntryModalOpen(true)}
        mode={mode}
        onModeChange={setMode}
        duration={duration}
        onDurationChange={setDuration}
        onTimelineUpdate={setTimeline}
        onActiveStateChange={setIsTypingActive}
        onTestComplete={handleSaveScore}
        onRetrySaveScore={handleSaveScore}
        isSavingScore={isSavingScore}
        savedResultIds={savedResultIds}
        syncedRemoteIds={syncedRemoteIds}
        saveError={saveError}
        focusTrigger={focusTrigger}
      />

      <RealTimeChart
        timeline={timeline}
        duration={duration}
        isActive={isTypingActive}
      />

      <LeaderboardSection
        scores={scores}
        isLoading={isLoadingScores}
        error={scoreError}
        onRefresh={() => fetchScores(false)}
        onRequestClear={() => setIsConfirmClearOpen(true)}
      />

      <div className="games-info-grid">
        <article className="games-info-card">
          <div className="games-info-head">
            <span className="games-info-icon navy">
              <Keyboard size={18} />
            </span>
            <div>
              <div className="games-info-kicker">Teknik 10 Jari</div>
              <h3>Posisi Home Row &amp; Ritme Stabil</h3>
            </div>
          </div>
          <p>
            Letakkan jari telunjuk pada tombol bertanda tonjolan (<strong>F</strong> dan{' '}
            <strong>J</strong>). Utamakan akurasi di atas <strong>95%</strong> sebelum
            mengejar rekor WPM tertinggi agar kesalahan huruf berkurang drastis.
          </p>
        </article>

        <article className="games-info-card">
          <div className="games-info-head">
            <span className="games-info-icon gold">
              <Sparkles size={18} />
            </span>
            <div>
              <div className="games-info-kicker">Mode &amp; Ekspor Data</div>
              <h3>Indonesia, English, hingga Sintaks Kode</h3>
            </div>
          </div>
          <p>
            Coba mode <strong>Pemrograman &amp; Simbol</strong> untuk melatih ketepatan mengetik
            tanda kurung, operator logika, dan sintaks TypeScript/JavaScript. Rekap skor dapat
            diunduh langsung ke format <code>DB-ketik_cepat.csv</code>.
          </p>
        </article>
      </div>

      <EntryModal
        isOpen={isEntryModalOpen}
        initialName={participantName}
        initialClass={className}
        onSubmit={handleEntrySubmit}
        onClose={() => setIsEntryModalOpen(false)}
      />

      <ConfirmModal
        isOpen={isConfirmClearOpen}
        title="Kosongkan Papan Peringkat?"
        description={`Tindakan ini akan menghapus seluruh ${scores.length} catatan skor dari papan peringkat di perangkat ini. Pastikan Anda sudah mengunduh file DB-ketik_cepat.csv jika masih diperlukan.`}
        confirmLabel="Ya, Kosongkan Skor"
        cancelLabel="Batal"
        isDestructive
        isLoading={isConfirmBusy}
        onConfirm={handleConfirmClear}
        onCancel={() => setIsConfirmClearOpen(false)}
      />
    </div>
  );
}

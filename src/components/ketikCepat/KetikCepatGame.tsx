import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Gauge, Keyboard, Sparkles, Target } from 'lucide-react';
import {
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
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(true);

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

  const fetchScores = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingScores(true);
    try {
      const { scores: loaded } = await loadKetikCepatScores();
      setScores(loaded);
      setScoreError(null);
    } catch {
      if (!silent) {
        setScoreError('Gagal memuat data papan peringkat. Tekan Muat Ulang untuk mencoba lagi.');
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
      />

      {/* Tips & Trik Mengetik Cepat */}
      <div className="kc-tips-section">
        <div className="kc-tips-head">
          <span className="kc-tips-kicker">Panduan Latihan</span>
          <h3>Tips &amp; Trik Cara Mengetik Cepat 10 Jari</h3>
          <p>
            Terapkan empat kebiasaan berikut agar kecepatan (WPM) dan ketepatan jari meningkat
            secara konsisten.
          </p>
        </div>

        <div className="games-info-grid">
          <article className="games-info-card">
            <div className="games-info-head">
              <span className="games-info-icon navy">
                <Keyboard size={18} />
              </span>
              <div>
                <div className="games-info-kicker">Tips 01 · Posisi Jari</div>
                <h3>Kuasai Tombol Home Row</h3>
              </div>
            </div>
            <p>
              Letakkan jari tangan kiri di tombol <strong>A · S · D · F</strong> dan tangan kanan di{' '}
              <strong>J · K · L · ;</strong>. Rasakan tonjolan kecil pada huruf <strong>F</strong>{' '}
              dan <strong>J</strong> dengan telunjuk agar jari selalu kembali ke posisi tepat tanpa
              melihat keyboard, serta gunakan ibu jari untuk menekan <strong>Spasi</strong>.
            </p>
          </article>

          <article className="games-info-card">
            <div className="games-info-head">
              <span className="games-info-icon emerald">
                <Target size={18} />
              </span>
              <div>
                <div className="games-info-kicker">Tips 02 · Akurasi Dulu</div>
                <h3>Kejar Akurasi Minimal 95%</h3>
              </div>
            </div>
            <p>
              Jangan terburu-buru di awal. Kesalahan satu huruf memaksa jari menekan{' '}
              <strong>Backspace</strong> berulang kali dan memutus ritme. Biasakan mengetik tepat
              dengan tempo tenang—kecepatan WPM akan naik otomatis seiring berkurangnya salah ketik.
            </p>
          </article>

          <article className="games-info-card">
            <div className="games-info-head">
              <span className="games-info-icon sky">
                <Eye size={18} />
              </span>
              <div>
                <div className="games-info-kicker">Tips 03 · Fokus Mata &amp; Postur</div>
                <h3>Baca 1–2 Kata di Depan</h3>
              </div>
            </div>
            <p>
              Arahkan pandangan ke layar pada kata berikutnya sebelum kata yang sedang diketik
              selesai agar otak bersiap menekan tombol selanjutnya. Duduk tegak, bahu rileks, dan
              pastikan pergelangan tangan tidak menekan terlalu keras ke meja.
            </p>
          </article>

          <article className="games-info-card">
            <div className="games-info-head">
              <span className="games-info-icon gold">
                <Gauge size={18} />
              </span>
              <div>
                <div className="games-info-kicker">Tips 04 · Latihan Rutin</div>
                <h3>Jaga Ritme &amp; Variasikan Mode</h3>
              </div>
            </div>
            <p>
              Berlatih <strong>10 menit setiap hari</strong> jauh lebih efektif daripada latihan
              lama tetapi jarang. Gunakan mode <strong>ID Lanjutan</strong> untuk kata berimbuhan
              atau mode <strong>Kode</strong> untuk melatih jari kelingking menekan simbol. Tekan{' '}
              <code>Tab + Enter</code> kapan saja untuk langsung mengulang sesi.
            </p>
          </article>
        </div>
      </div>

      <EntryModal
        isOpen={isEntryModalOpen}
        initialName={participantName}
        initialClass={className}
        onSubmit={handleEntrySubmit}
        onClose={() => setIsEntryModalOpen(false)}
      />
    </div>
  );
}

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  UserPen,
} from 'lucide-react';
import { generateWordList, WORD_MODES } from '../../data/ketikCepatWords';
import type {
  DurationOption,
  LiveMetrics,
  TimelinePoint,
  TypingResult,
  WordItem,
  WordMode,
} from '../../types/ketikCepat';

interface WordTokenProps {
  text: string;
  status: WordItem['status'];
  isActive: boolean;
  currentInput: string;
  registerRef: (el: HTMLSpanElement | null) => void;
}

const WordToken = memo<WordTokenProps>(
  ({ text, status, isActive, currentInput, registerRef }) => {
    if (isActive) {
      const hasError =
        currentInput.length > 0 && !text.startsWith(currentInput);

      return (
        <span
          ref={registerRef}
          className={`kc-word-token active${hasError ? ' error' : ''}`}
        >
          {text.split('').map((char, idx) => {
            if (idx < currentInput.length) {
              const match = currentInput[idx] === char;
              return (
                <span
                  key={idx}
                  className={match ? 'kc-char-match' : 'kc-char-miss'}
                >
                  {char}
                </span>
              );
            }
            return (
              <span key={idx} className="kc-char-rest">
                {char}
              </span>
            );
          })}
          {currentInput.length > text.length ? (
            <span className="kc-char-miss">{currentInput.slice(text.length)}</span>
          ) : null}
        </span>
      );
    }

    if (status === 'correct') {
      return (
        <span ref={registerRef} className="kc-word-token correct">
          {text}
        </span>
      );
    }

    if (status === 'incorrect') {
      return (
        <span ref={registerRef} className="kc-word-token incorrect">
          {text}
        </span>
      );
    }

    return (
      <span ref={registerRef} className="kc-word-token pending">
        {text}
      </span>
    );
  }
);

WordToken.displayName = 'WordToken';

interface TypingArenaProps {
  participantName: string;
  className: string;
  isIdentityConfirmed: boolean;
  onOpenEntryModal: () => void;
  mode: WordMode;
  onModeChange: (mode: WordMode) => void;
  duration: DurationOption;
  onDurationChange: (duration: DurationOption) => void;
  onTimelineUpdate: (timeline: TimelinePoint[]) => void;
  onActiveStateChange: (isActive: boolean) => void;
  onTestComplete: (result: TypingResult) => void;
  onRetrySaveScore: (result: TypingResult) => void;
  isSavingScore: boolean;
  savedResultIds: Set<string>;
  syncedRemoteIds: Set<string>;
  saveError: string | null;
  focusTrigger: number;
}

const DURATIONS: DurationOption[] = [30, 60, 120];

export const TypingArena: React.FC<TypingArenaProps> = ({
  participantName,
  className,
  isIdentityConfirmed,
  onOpenEntryModal,
  mode,
  onModeChange,
  duration,
  onDurationChange,
  onTimelineUpdate,
  onActiveStateChange,
  onTestComplete,
  onRetrySaveScore,
  isSavingScore,
  savedResultIds,
  syncedRemoteIds,
  saveError,
  focusTrigger,
}) => {
  const [words, setWords] = useState<WordItem[]>(() =>
    generateWordList(mode).map((text, idx) => ({
      id: idx,
      text,
      typed: '',
      status: idx === 0 ? 'active' : 'pending',
    }))
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [currentInput, setCurrentInput] = useState('');
  const [phase, setPhase] = useState<'idle' | 'running' | 'finished'>('idle');
  const [lineOffsetY, setLineOffsetY] = useState(0);
  const [finishedResult, setFinishedResult] = useState<TypingResult | null>(null);
  const [metrics, setMetrics] = useState<LiveMetrics>({
    wpm: 0,
    rawWpm: 0,
    cpm: 0,
    accuracy: 100,
    correctChars: 0,
    incorrectChars: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    correctWords: 0,
    incorrectWords: 0,
    elapsedSeconds: 0,
    remainingSeconds: duration,
  });

  const inputRef = useRef<HTMLInputElement | null>(null);
  const wordRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const baseTopRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const totalKeystrokesRef = useRef(0);
  const correctKeystrokesRef = useRef(0);
  const committedCorrectCharsRef = useRef(0);
  const committedIncorrectCharsRef = useRef(0);
  const correctWordsRef = useRef(0);
  const incorrectWordsRef = useRef(0);
  const currentInputRef = useRef('');
  const activeIndexRef = useRef(0);
  const wordsRef = useRef<WordItem[]>(words);
  const timelineRef = useRef<TimelinePoint[]>([]);
  const lastRecordedSecondRef = useRef(0);
  const phaseRef = useRef<'idle' | 'running' | 'finished'>('idle');
  const tabPressedRef = useRef(false);

  const canType = isIdentityConfirmed && participantName.trim().length > 0;

  useEffect(() => {
    wordsRef.current = words;
  }, [words]);

  useEffect(() => {
    if (canType && focusTrigger > 0) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [canType, focusTrigger]);

  const computeSnapshot = useCallback(
    (nowMs: number, inputOverride?: string): LiveMetrics => {
      const elapsedMs =
        startTimeRef.current !== null ? Math.max(0, nowMs - startTimeRef.current) : 0;
      const elapsedSeconds = Math.min(duration, elapsedMs / 1000);
      const remainingSeconds = Math.max(0, Math.ceil(duration - elapsedSeconds));

      const activeWord = wordsRef.current[activeIndexRef.current];
      const typedNow = inputOverride ?? currentInputRef.current;

      let activeCorrectChars = 0;
      let activeIncorrectChars = 0;
      if (activeWord && typedNow.length > 0) {
        const minLen = Math.min(typedNow.length, activeWord.text.length);
        for (let i = 0; i < minLen; i++) {
          if (typedNow[i] === activeWord.text[i]) {
            activeCorrectChars++;
          } else {
            activeIncorrectChars++;
          }
        }
        if (typedNow.length > activeWord.text.length) {
          activeIncorrectChars += typedNow.length - activeWord.text.length;
        }
      }

      const totalCorrectChars =
        committedCorrectCharsRef.current + activeCorrectChars;
      const totalIncorrectChars =
        committedIncorrectCharsRef.current + activeIncorrectChars;

      const effectiveMinutes = Math.max(elapsedMs / 60000, 1 / 60);
      const wpm =
        elapsedMs < 350
          ? 0
          : Math.max(0, Math.round(totalCorrectChars / 5 / effectiveMinutes));
      const rawWpm =
        elapsedMs < 350
          ? 0
          : Math.max(
              0,
              Math.round(
                (totalCorrectChars + totalIncorrectChars) / 5 / effectiveMinutes
              )
            );
      const cpm =
        elapsedMs < 350
          ? 0
          : Math.max(0, Math.round(totalCorrectChars / effectiveMinutes));

      const totalKs = totalKeystrokesRef.current;
      const accuracy =
        totalKs > 0
          ? Math.min(100, Math.max(0, (correctKeystrokesRef.current / totalKs) * 100))
          : 100;

      return {
        wpm,
        rawWpm,
        cpm,
        accuracy,
        correctChars: totalCorrectChars,
        incorrectChars: totalIncorrectChars,
        totalKeystrokes: totalKs,
        correctKeystrokes: correctKeystrokesRef.current,
        correctWords: correctWordsRef.current,
        incorrectWords: incorrectWordsRef.current,
        elapsedSeconds,
        remainingSeconds,
      };
    },
    [duration]
  );

  const resetTest = useCallback(
    (nextMode: WordMode = mode, nextDuration: DurationOption = duration) => {
      const freshWords = generateWordList(nextMode).map((text, idx) => ({
        id: idx,
        text,
        typed: '',
        status: (idx === 0 ? 'active' : 'pending') as WordItem['status'],
      }));

      wordRefs.current = {};
      baseTopRef.current = null;
      startTimeRef.current = null;
      totalKeystrokesRef.current = 0;
      correctKeystrokesRef.current = 0;
      committedCorrectCharsRef.current = 0;
      committedIncorrectCharsRef.current = 0;
      correctWordsRef.current = 0;
      incorrectWordsRef.current = 0;
      currentInputRef.current = '';
      activeIndexRef.current = 0;
      wordsRef.current = freshWords;
      timelineRef.current = [];
      lastRecordedSecondRef.current = 0;
      phaseRef.current = 'idle';

      setWords(freshWords);
      setActiveIndex(0);
      setCurrentInput('');
      setLineOffsetY(0);
      setPhase('idle');
      setFinishedResult(null);
      setMetrics({
        wpm: 0,
        rawWpm: 0,
        cpm: 0,
        accuracy: 100,
        correctChars: 0,
        incorrectChars: 0,
        totalKeystrokes: 0,
        correctKeystrokes: 0,
        correctWords: 0,
        incorrectWords: 0,
        elapsedSeconds: 0,
        remainingSeconds: nextDuration,
      });

      onTimelineUpdate([]);
      onActiveStateChange(false);

      if (canType) {
        requestAnimationFrame(() => {
          inputRef.current?.focus();
        });
      }
    },
    [canType, duration, mode, onActiveStateChange, onTimelineUpdate]
  );

  const handleSelectMode = (nextMode: WordMode) => {
    onModeChange(nextMode);
    resetTest(nextMode, duration);
  };

  const handleSelectDuration = (nextDuration: DurationOption) => {
    onDurationChange(nextDuration);
    resetTest(mode, nextDuration);
  };

  const finishTest = useCallback(() => {
    if (phaseRef.current === 'finished') return;
    phaseRef.current = 'finished';
    setPhase('finished');
    onActiveStateChange(false);

    const endMs = (startTimeRef.current ?? performance.now()) + duration * 1000;
    const finalSnap = computeSnapshot(endMs);
    setMetrics({
      ...finalSnap,
      remainingSeconds: 0,
      elapsedSeconds: duration,
    });

    const finalTimeline = [...timelineRef.current];
    if (
      finalTimeline.length === 0 ||
      finalTimeline[finalTimeline.length - 1].second < duration
    ) {
      finalTimeline.push({
        second: duration,
        wpm: finalSnap.wpm,
        rawWpm: finalSnap.rawWpm,
        accuracy: Number(finalSnap.accuracy.toFixed(1)),
      });
    }
    timelineRef.current = finalTimeline;
    onTimelineUpdate(finalTimeline);

    const peakWpm = finalTimeline.reduce((max, p) => Math.max(max, p.wpm), finalSnap.wpm);
    const modeObj = WORD_MODES.find((m) => m.id === mode);
    const resultId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowFormatted = new Date().toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const result: TypingResult = {
      id: resultId,
      timestamp: nowFormatted,
      participantName: participantName.trim() || 'Peserta',
      className: className.trim() || '-',
      mode,
      modeLabel: modeObj?.shortLabel || mode,
      duration,
      wpm: finalSnap.wpm,
      rawWpm: finalSnap.rawWpm,
      cpm: finalSnap.cpm,
      accuracy: Number(finalSnap.accuracy.toFixed(1)),
      correctChars: finalSnap.correctChars,
      incorrectChars: finalSnap.incorrectChars,
      correctWords: finalSnap.correctWords,
      incorrectWords: finalSnap.incorrectWords,
      peakWpm,
      timeline: finalTimeline,
    };

    setFinishedResult(result);
    onTestComplete(result);
  }, [
    className,
    computeSnapshot,
    duration,
    mode,
    onActiveStateChange,
    onTestComplete,
    onTimelineUpdate,
    participantName,
  ]);

  useEffect(() => {
    if (phase !== 'running') return;

    const timer = window.setInterval(() => {
      if (startTimeRef.current === null || phaseRef.current !== 'running') return;
      const now = performance.now();
      const elapsedSec = (now - startTimeRef.current) / 1000;

      if (elapsedSec >= duration) {
        window.clearInterval(timer);
        finishTest();
        return;
      }

      const snap = computeSnapshot(now);
      setMetrics(snap);

      const wholeSecond = Math.floor(elapsedSec);
      if (wholeSecond >= 1 && wholeSecond > lastRecordedSecondRef.current) {
        lastRecordedSecondRef.current = wholeSecond;
        const point: TimelinePoint = {
          second: wholeSecond,
          wpm: snap.wpm,
          rawWpm: snap.rawWpm,
          accuracy: Number(snap.accuracy.toFixed(1)),
        };
        timelineRef.current = [...timelineRef.current, point];
        onTimelineUpdate(timelineRef.current);
      }
    }, 200);

    return () => window.clearInterval(timer);
  }, [computeSnapshot, duration, finishTest, onTimelineUpdate, phase]);

  useLayoutEffect(() => {
    const activeEl = wordRefs.current[activeIndex];
    if (!activeEl) return;

    if (baseTopRef.current === null) {
      baseTopRef.current = activeEl.offsetTop;
    }
    const offset = activeEl.offsetTop - baseTopRef.current;
    if (offset > 0) {
      setLineOffsetY(offset);
    } else {
      setLineOffsetY(0);
    }
  }, [activeIndex, words]);

  const commitActiveWord = useCallback(
    (typedValue: string) => {
      const idx = activeIndexRef.current;
      const targetWord = wordsRef.current[idx];
      if (!targetWord) return;

      const cleanTyped = typedValue.trim();
      const isCorrect = cleanTyped === targetWord.text;

      totalKeystrokesRef.current += 1;
      if (isCorrect) {
        correctKeystrokesRef.current += 1;
        committedCorrectCharsRef.current += targetWord.text.length + 1;
        correctWordsRef.current += 1;
      } else {
        committedIncorrectCharsRef.current += Math.max(
          targetWord.text.length,
          cleanTyped.length
        );
        incorrectWordsRef.current += 1;
      }

      const nextIndex = idx + 1;
      activeIndexRef.current = nextIndex;
      currentInputRef.current = '';

      setWords((prev) => {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          typed: cleanTyped,
          status: isCorrect ? 'correct' : 'incorrect',
        };
        if (next[nextIndex]) {
          next[nextIndex] = {
            ...next[nextIndex],
            status: 'active',
          };
        }
        return next;
      });
      setActiveIndex(nextIndex);
      setCurrentInput('');

      if (nextIndex > wordsRef.current.length - 40) {
        const extra = generateWordList(mode, 100);
        setWords((prev) => [
          ...prev,
          ...extra.map((text, offset) => ({
            id: prev.length + offset,
            text,
            typed: '',
            status: 'pending' as const,
          })),
        ]);
      }

      if (startTimeRef.current !== null) {
        setMetrics(computeSnapshot(performance.now(), ''));
      }
    },
    [computeSnapshot, mode]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (phaseRef.current === 'finished' || !canType) return;
    const rawValue = e.target.value;

    if (phaseRef.current === 'idle' && rawValue.trim().length > 0) {
      startTimeRef.current = performance.now();
      phaseRef.current = 'running';
      setPhase('running');
      onActiveStateChange(true);
    }

    if (rawValue.endsWith(' ')) {
      const wordPart = rawValue.slice(0, -1);
      if (wordPart.length === 0) {
        setCurrentInput('');
        currentInputRef.current = '';
        return;
      }
      commitActiveWord(wordPart);
      return;
    }

    const prevValue = currentInputRef.current;
    const activeWord = wordsRef.current[activeIndexRef.current];
    if (rawValue.length > prevValue.length && activeWord) {
      const addedPart = rawValue.slice(prevValue.length);
      for (let i = 0; i < addedPart.length; i++) {
        const charIdx = prevValue.length + i;
        totalKeystrokesRef.current += 1;
        if (
          charIdx < activeWord.text.length &&
          addedPart[i] === activeWord.text[charIdx]
        ) {
          correctKeystrokesRef.current += 1;
        }
      }
    }

    currentInputRef.current = rawValue;
    setCurrentInput(rawValue);

    if (startTimeRef.current !== null) {
      setMetrics(computeSnapshot(performance.now(), rawValue));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      tabPressedRef.current = true;
      window.setTimeout(() => {
        tabPressedRef.current = false;
      }, 600);
    } else if (e.key === 'Enter' && tabPressedRef.current) {
      e.preventDefault();
      resetTest(mode, duration);
    }
  };

  const activeWord = words[activeIndex];
  const hasCurrentTypo =
    currentInput.length > 0 &&
    activeWord !== undefined &&
    !activeWord.text.startsWith(currentInput);

  const activeModeConfig = useMemo(
    () => WORD_MODES.find((m) => m.id === mode),
    [mode]
  );

  const isSavedLocally =
    finishedResult !== null && savedResultIds.has(finishedResult.id);
  const isSyncedRemote =
    finishedResult !== null && syncedRemoteIds.has(finishedResult.id);

  return (
    <div className="kc-arena-stack">
      {/* Bar Peserta + Mode Kata + Durasi */}
      <div className="kc-control-bar">
        <div className="kc-participant-zone">
          {canType ? (
            <div className="kc-participant-info">
              <span className="kc-label-muted">Peserta:</span>
              <strong className="kc-participant-name">{participantName}</strong>
              <span className="kc-class-pill">Kelas {className}</span>
              <button
                type="button"
                onClick={onOpenEntryModal}
                disabled={phase === 'running'}
                className="kc-edit-user-btn"
              >
                <UserPen size={14} aria-hidden="true" />
                <span>Ganti Peserta</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenEntryModal}
              className="btn-primary kc-start-identity-btn"
            >
              <UserPen size={15} aria-hidden="true" />
              <span>Isi Nama &amp; Kelas untuk Mulai</span>
            </button>
          )}
        </div>

        <div className="kc-filter-zone">
          <div className="kc-seg-group" role="group" aria-label="Pilih mode kata">
            {WORD_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMode(m.id)}
                className={mode === m.id ? 'active' : undefined}
              >
                {m.shortLabel}
              </button>
            ))}
          </div>

          <div className="kc-seg-group" role="group" aria-label="Pilih durasi tes">
            {DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => handleSelectDuration(sec)}
                className={duration === sec ? 'active' : undefined}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Kartu Metrik Real-Time */}
      <div className="kc-metrics-grid">
        <div className="kc-metric-card highlight">
          <div className="kc-metric-label">Kecepatan</div>
          <div className="kc-metric-value-row">
            <span className="kc-metric-value sky">{metrics.wpm}</span>
            <span className="kc-metric-unit">WPM</span>
          </div>
          <div className="kc-metric-sub">
            Raw {metrics.rawWpm} · {metrics.cpm} CPM
          </div>
        </div>

        <div className="kc-metric-card">
          <div className="kc-metric-label">Akurasi</div>
          <div className="kc-metric-value-row">
            <span className="kc-metric-value emerald">
              {metrics.accuracy.toFixed(1)}%
            </span>
          </div>
          <div className="kc-metric-sub">
            {metrics.correctChars} benar · {metrics.incorrectChars} salah
          </div>
        </div>

        <div className="kc-metric-card">
          <div className="kc-metric-label">Kata Selesai</div>
          <div className="kc-metric-value-row">
            <span className="kc-metric-value emerald">{metrics.correctWords}</span>
            <span className="kc-metric-slash">/</span>
            <span className="kc-metric-value rose">{metrics.incorrectWords}</span>
          </div>
          <div className="kc-metric-sub">Benar / Salah</div>
        </div>

        <div className="kc-metric-card">
          <div className="kc-metric-label">Sisa Waktu</div>
          <div className="kc-metric-value-row">
            <span
              className={`kc-metric-value ${
                metrics.remainingSeconds <= 5 && phase === 'running' ? 'rose' : 'navy'
              }`}
            >
              {metrics.remainingSeconds}s
            </span>
            <span className="kc-metric-status">
              {!canType
                ? 'Menunggu nama'
                : phase === 'idle'
                  ? 'Siap mulai'
                  : phase === 'running'
                    ? 'Berjalan'
                    : 'Selesai'}
            </span>
          </div>
          <div className="kc-metric-sub">Durasi uji {duration} detik</div>
        </div>
      </div>

      {/* Panggung Utama Ketik Cepat */}
      <div className="kc-card kc-stage-card">
        <div className="kc-stage-head">
          <span>
            <strong>{activeModeConfig?.label}</strong> · Ketik kata lalu tekan{' '}
            <code>Spasi</code> untuk lanjut
          </span>
          <span className="kc-shortcut-hint">Pintasan: Tab lalu Enter untuk ulangi</span>
        </div>

        <div
          className={`kc-words-viewport${!canType ? ' locked' : ''}`}
          onClick={() => {
            if (canType) {
              inputRef.current?.focus();
            } else {
              onOpenEntryModal();
            }
          }}
        >
          <div
            className="kc-words-flow"
            style={{ transform: `translate3d(0, -${lineOffsetY}px, 0)` }}
          >
            {words.slice(0, activeIndex + 75).map((word, idx) => (
              <WordToken
                key={word.id}
                text={word.text}
                status={word.status}
                isActive={idx === activeIndex}
                currentInput={idx === activeIndex ? currentInput : ''}
                registerRef={(el) => {
                  wordRefs.current[idx] = el;
                }}
              />
            ))}
          </div>
        </div>

        <div className="kc-input-row">
          <input
            ref={inputRef}
            type="text"
            value={currentInput}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={!canType || phase === 'finished'}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Kotak ketik kata aktif"
            placeholder={
              !canType
                ? 'Klik "Isi Nama & Kelas untuk Mulai" terlebih dahulu...'
                : phase === 'finished'
                  ? 'Latihan selesai. Klik Ulangi untuk mencoba lagi.'
                  : phase === 'idle'
                    ? 'Mulai ketik kata yang disorot di atas...'
                    : ''
            }
            className={`kc-typing-input${hasCurrentTypo ? ' typo' : ''}`}
          />
          <button
            type="button"
            onClick={() => resetTest(mode, duration)}
            disabled={!canType}
            className="kc-reset-btn"
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Ulangi</span>
          </button>
        </div>

        <div className="kc-status-line">
          {hasCurrentTypo ? (
            <span className="kc-typo-alert">
              <AlertCircle size={14} aria-hidden="true" />
              <span>Huruf tidak sesuai — tekan Backspace untuk memperbaiki</span>
            </span>
          ) : (
            <span className="kc-status-note">
              {!canType
                ? 'Isi nama dan kelas Anda untuk membuka kotak ketik dan mencatat skor.'
                : phase === 'idle'
                  ? 'Timer otomatis berjalan saat huruf pertama diketik.'
                  : phase === 'running'
                    ? 'Fokus pada ritme 10 jari dan ketepatan tombol.'
                    : 'Sesi selesai. Skor otomatis tercatat ke papan peringkat 15 besar.'}
            </span>
          )}
        </div>

        {phase === 'finished' && finishedResult ? (
          <div className="kc-finish-banner">
            <div>
              <h4>
                Hasil Latihan — {finishedResult.participantName} · Kelas{' '}
                {finishedResult.className}
              </h4>
              <div className="kc-finish-stats">
                <strong className="sky">{finishedResult.wpm} WPM</strong>
                <span>·</span>
                <span>Raw {finishedResult.rawWpm} WPM</span>
                <span>·</span>
                <strong className="emerald">
                  Akurasi {finishedResult.accuracy.toFixed(1)}%
                </strong>
                <span>·</span>
                <span>Puncak {finishedResult.peakWpm} WPM</span>
              </div>
            </div>

            <div className="kc-finish-actions">
              {isSavingScore ? (
                <span className="kc-saving-tag">Menyimpan skor...</span>
              ) : isSavedLocally ? (
                <span className="kc-saved-tag">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>
                    {isSyncedRemote
                      ? 'Tersimpan ke Database & Papan Peringkat'
                      : 'Tersimpan di Papan Peringkat & Siap Unduh CSV'}
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onRetrySaveScore(finishedResult)}
                  className="btn-primary kc-retry-save-btn"
                >
                  Simpan Ulang Skor
                </button>
              )}
            </div>

            {saveError ? (
              <div className="kc-save-error">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};

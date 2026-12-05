import { supabase } from '../lib/supabase';
import type { ClassroomScore, TypingResult } from '../types/ketikCepat';

const SCORES_STORAGE_KEY = 'attaufiq_ketik_cepat_scores_v1';
const PARTICIPANT_NAME_KEY = 'attaufiq_kc_participant_name';
const CLASS_NAME_KEY = 'attaufiq_kc_class_name';
const MAX_STORED_SCORES = 120;

export function readIdentityStorage(): { name: string; className: string } {
  try {
    return {
      name: window.localStorage.getItem(PARTICIPANT_NAME_KEY) || '',
      className: window.localStorage.getItem(CLASS_NAME_KEY) || '',
    };
  } catch {
    return { name: '', className: '' };
  }
}

export function saveIdentityStorage(name: string, className: string): void {
  try {
    if (name.trim()) {
      window.localStorage.setItem(PARTICIPANT_NAME_KEY, name.trim());
    } else {
      window.localStorage.removeItem(PARTICIPANT_NAME_KEY);
    }
    if (className.trim()) {
      window.localStorage.setItem(CLASS_NAME_KEY, className.trim());
    } else {
      window.localStorage.removeItem(CLASS_NAME_KEY);
    }
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi peramban
  }
}

function sortScores(rows: ClassroomScore[]): ClassroomScore[] {
  return [...rows].sort((a, b) => {
    if (b.wpm !== a.wpm) return b.wpm - a.wpm;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return b.createdAtMs - a.createdAtMs;
  });
}

function readLocalScores(): ClassroomScore[] {
  try {
    const raw = window.localStorage.getItem(SCORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortScores(parsed);
  } catch {
    return [];
  }
}

function writeLocalScores(rows: ClassroomScore[]): void {
  try {
    const sorted = sortScores(rows).slice(0, MAX_STORED_SCORES);
    window.localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Abaikan jika penyimpanan lokal penuh
  }
}

function mapSupabaseRow(row: Record<string, unknown>): ClassroomScore {
  return {
    id: String(row.client_id || row.id || ''),
    timestamp: String(row.timestamp_label || ''),
    participantName: String(row.participant_name || 'Peserta'),
    className: String(row.class_name || '-'),
    mode: String(row.mode || 'id-common'),
    modeLabel: String(row.mode_label || 'Indonesia'),
    duration: Number(row.duration ?? 60),
    wpm: Number(row.wpm ?? 0),
    rawWpm: Number(row.raw_wpm ?? 0),
    cpm: Number(row.cpm ?? 0),
    accuracy: Number(row.accuracy ?? 100),
    correctChars: Number(row.correct_chars ?? 0),
    incorrectChars: Number(row.incorrect_chars ?? 0),
    correctWords: Number(row.correct_words ?? 0),
    incorrectWords: Number(row.incorrect_words ?? 0),
    peakWpm: Number(row.peak_wpm ?? 0),
    createdAtMs: Number(row.created_at_ms ?? Date.now()),
  };
}

function resultToScore(result: TypingResult): ClassroomScore {
  return {
    id: result.id,
    timestamp: result.timestamp,
    participantName: result.participantName,
    className: result.className,
    mode: result.mode,
    modeLabel: result.modeLabel,
    duration: result.duration,
    wpm: result.wpm,
    rawWpm: result.rawWpm,
    cpm: result.cpm,
    accuracy: result.accuracy,
    correctChars: result.correctChars,
    incorrectChars: result.incorrectChars,
    correctWords: result.correctWords,
    incorrectWords: result.incorrectWords,
    peakWpm: result.peakWpm,
    createdAtMs: Date.now(),
  };
}

export async function loadKetikCepatScores(): Promise<{
  scores: ClassroomScore[];
  backend: 'supabase' | 'local';
}> {
  const localScores = readLocalScores();

  try {
    const { data, error } = await supabase
      .from('ketik_cepat_scores')
      .select('*')
      .order('wpm', { ascending: false })
      .order('accuracy', { ascending: false })
      .limit(MAX_STORED_SCORES);

    if (!error && Array.isArray(data)) {
      const remoteScores = data.map((r) => mapSupabaseRow(r as Record<string, unknown>));
      const mergedMap = new Map<string, ClassroomScore>();
      for (const row of localScores) mergedMap.set(row.id, row);
      for (const row of remoteScores) mergedMap.set(row.id, row);
      const merged = sortScores(Array.from(mergedMap.values())).slice(0, MAX_STORED_SCORES);
      writeLocalScores(merged);
      return { scores: merged, backend: 'supabase' };
    }
  } catch {
    // Gunakan penyimpanan lokal jika tabel Supabase belum dibuat
  }

  return { scores: localScores, backend: 'local' };
}

export async function saveKetikCepatScore(result: TypingResult): Promise<{
  scores: ClassroomScore[];
  savedToRemote: boolean;
}> {
  const entry = resultToScore(result);
  const existing = readLocalScores().filter((r) => r.id !== entry.id);
  const nextLocal = sortScores([entry, ...existing]).slice(0, MAX_STORED_SCORES);
  writeLocalScores(nextLocal);

  let savedToRemote = false;
  try {
    const { error } = await supabase.from('ketik_cepat_scores').insert({
      client_id: entry.id,
      timestamp_label: entry.timestamp,
      participant_name: entry.participantName,
      class_name: entry.className,
      mode: entry.mode,
      mode_label: entry.modeLabel,
      duration: entry.duration,
      wpm: entry.wpm,
      raw_wpm: entry.rawWpm,
      cpm: entry.cpm,
      accuracy: entry.accuracy,
      correct_chars: entry.correctChars,
      incorrect_chars: entry.incorrectChars,
      correct_words: entry.correctWords,
      incorrect_words: entry.incorrectWords,
      peak_wpm: entry.peakWpm,
      created_at_ms: entry.createdAtMs,
    });
    if (!error) {
      savedToRemote = true;
    }
  } catch {
    // Tetap berhasil tersimpan di browser lokal
  }

  return { scores: nextLocal, savedToRemote };
}

export async function clearKetikCepatScores(): Promise<void> {
  writeLocalScores([]);
  try {
    await supabase.from('ketik_cepat_scores').delete().gte('id', 0);
  } catch {
    // Abaikan jika tabel remote tidak ada atau akses delete dibatasi RLS
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadKetikCepatCsv(scores: ClassroomScore[]): void {
  const header = 'nama,kelas,skor,akurasi,mode,durasi,waktu';
  const lines = scores.map((s) =>
    [
      escapeCsvCell(s.participantName),
      escapeCsvCell(s.className),
      escapeCsvCell(s.wpm),
      escapeCsvCell(`${s.accuracy.toFixed(1)}%`),
      escapeCsvCell(s.modeLabel),
      escapeCsvCell(`${s.duration}s`),
      escapeCsvCell(s.timestamp),
    ].join(',')
  );

  const csvContent = `\uFEFF${[header, ...lines].join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'DB-ketik_cepat.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

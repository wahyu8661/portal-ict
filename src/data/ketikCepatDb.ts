import { supabase } from '../lib/supabase';
import { fetchSheet, normalizeKelas, SHEET_URLS } from './sheets';
import type { ClassroomScore, TypingResult } from '../types/ketikCepat';

const SCORES_STORAGE_KEY = 'attaufiq_ketik_cepat_scores_v1';
const PARTICIPANT_NAME_KEY = 'attaufiq_kc_participant_name';
const CLASS_NAME_KEY = 'attaufiq_kc_class_name';
const MAX_STORED_SCORES = 120;

const APPS_SCRIPT_URL = (
  import.meta.env.VITE_KETIK_CEPAT_APPS_SCRIPT_URL || ''
).trim();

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
    id: String(row.client_id || `sb-${row.id ?? Math.random().toString(36).slice(2)}`),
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

function pickField(row: Record<string, string>, candidates: string[]): string {
  for (const key of Object.keys(row)) {
    const lower = key.trim().toLowerCase();
    if (candidates.includes(lower)) {
      return (row[key] ?? '').trim();
    }
  }
  return '';
}

function mapSheetRow(row: Record<string, string>, index: number): ClassroomScore | null {
  const nama = pickField(row, ['nama', 'name', 'peserta', 'participantname']);
  const kelas = pickField(row, ['kelas', 'class', 'classname']);
  const rawSkor = pickField(row, ['skor', 'score', 'wpm', 'kecepatan']);

  if (!nama && !rawSkor) return null;

  const wpm = Math.max(0, Math.round(Number(rawSkor.replace(/[^\d.-]/g, '')) || 0));
  const rawAcc = pickField(row, ['akurasi', 'accuracy']);
  const parsedAcc = rawAcc ? parseFloat(rawAcc.replace('%', '').trim()) : 100;
  const accuracy = Number.isFinite(parsedAcc) ? Math.min(100, Math.max(0, parsedAcc)) : 100;
  const modeLabel = pickField(row, ['mode', 'modelabel']) || 'Spreadsheet';
  const rawDur = pickField(row, ['durasi', 'duration']);
  const duration = parseInt(rawDur.replace(/[^\d]/g, ''), 10) || 60;
  const timestamp = pickField(row, ['waktu', 'timestamp']) || 'Spreadsheet';

  return {
    id: `sheet-${index}-${nama.toLowerCase()}-${kelas.toLowerCase()}-${wpm}`,
    timestamp,
    participantName: nama || 'Peserta',
    className: normalizeKelas(kelas) || '-',
    mode: 'id-common',
    modeLabel,
    duration,
    wpm,
    rawWpm: wpm,
    cpm: wpm * 5,
    accuracy,
    correctChars: 0,
    incorrectChars: 0,
    correctWords: 0,
    incorrectWords: 0,
    peakWpm: wpm,
    createdAtMs: 0,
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

function dedupeAndMergeScores(
  primaryRows: ClassroomScore[],
  secondaryRows: ClassroomScore[]
): ClassroomScore[] {
  const byId = new Map<string, ClassroomScore>();
  const signatureSet = new Set<string>();

  const makeSignature = (s: ClassroomScore) =>
    `${s.participantName.trim().toLowerCase()}|${s.className.trim().toLowerCase()}|${s.wpm}`;

  for (const row of primaryRows) {
    byId.set(row.id, row);
    signatureSet.add(makeSignature(row));
  }

  for (const row of secondaryRows) {
    if (byId.has(row.id)) continue;
    const sig = makeSignature(row);
    if (signatureSet.has(sig)) continue;
    byId.set(row.id, row);
    signatureSet.add(sig);
  }

  return sortScores(Array.from(byId.values())).slice(0, MAX_STORED_SCORES);
}

async function fetchSupabaseKetikCepat(): Promise<{
  data: Record<string, unknown>[] | null;
  hasError: boolean;
}> {
  try {
    const { data, error } = await supabase
      .from('ketik_cepat_scores')
      .select('*')
      .order('wpm', { ascending: false })
      .order('accuracy', { ascending: false })
      .limit(MAX_STORED_SCORES);

    if (error || !Array.isArray(data)) {
      return { data: null, hasError: true };
    }
    return { data: data as Record<string, unknown>[], hasError: false };
  } catch {
    return { data: null, hasError: true };
  }
}

export async function loadKetikCepatScores(): Promise<{
  scores: ClassroomScore[];
  backend: 'supabase' | 'sheets' | 'local';
  sheetLoaded: boolean;
  sheetCount: number;
  supabaseReady: boolean;
}> {
  const localScores = readLocalScores();

  const [sbResult, sheetRawRows] = await Promise.all([
    fetchSupabaseKetikCepat(),
    fetchSheet<Record<string, string>>(SHEET_URLS.ketikCepat),
  ]);

  const supabaseReady = !sbResult.hasError && Array.isArray(sbResult.data);
  const remoteScores = supabaseReady
    ? (sbResult.data || []).map((r) => mapSupabaseRow(r))
    : [];

  const sheetLoaded = Array.isArray(sheetRawRows);
  const sheetScores: ClassroomScore[] = (sheetRawRows || [])
    .map((row, idx) => mapSheetRow(row, idx))
    .filter((item): item is ClassroomScore => item !== null);

  // Gabungkan Supabase + Lokal (jangan simpan baris CSV Spreadsheet ke localStorage agar sinkron tetap segar)
  const localPlusRemote = dedupeAndMergeScores(remoteScores, localScores);
  if (localPlusRemote.length > 0) {
    writeLocalScores(localPlusRemote);
  }

  const combined = dedupeAndMergeScores(localPlusRemote, sheetScores);

  const backend = supabaseReady
    ? 'supabase'
    : sheetLoaded
      ? 'sheets'
      : 'local';

  return {
    scores: combined,
    backend,
    sheetLoaded,
    sheetCount: sheetScores.length,
    supabaseReady,
  };
}

export async function saveKetikCepatScore(result: TypingResult): Promise<{
  scores: ClassroomScore[];
  savedToRemote: boolean;
  supabaseMissingTable: boolean;
}> {
  const entry = resultToScore(result);
  const existingLocal = readLocalScores().filter((r) => r.id !== entry.id);
  const nextLocal = sortScores([entry, ...existingLocal]).slice(0, MAX_STORED_SCORES);
  writeLocalScores(nextLocal);

  let savedToSupabase = false;
  let supabaseMissingTable = false;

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
      savedToSupabase = true;
    } else if (
      error.code === 'PGRST205' ||
      error.message.toLowerCase().includes('ketik_cepat_scores')
    ) {
      supabaseMissingTable = true;
    }
  } catch {
    // Tetap aman karena sudah tersimpan secara lokal
  }

  let savedToAppsScript = false;
  if (APPS_SCRIPT_URL) {
    try {
      await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          nama: entry.participantName,
          kelas: entry.className,
          skor: entry.wpm,
          akurasi: Number(entry.accuracy.toFixed(1)),
          mode: entry.modeLabel,
          durasi: entry.duration,
          waktu: entry.timestamp,
        }),
      });
      savedToAppsScript = true;
    } catch {
      // Abaikan kegagalan jaringan Apps Script opsional
    }
  }

  // Muat ulang gabung dengan data Spreadsheet agar peringkat selalu lengkap
  const { scores: mergedScores } = await loadKetikCepatScores();

  return {
    scores: mergedScores.length > 0 ? mergedScores : nextLocal,
    savedToRemote: savedToSupabase || savedToAppsScript,
    supabaseMissingTable,
  };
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
  const header = 'nama,kelas,skor';
  const lines = scores.map((s) =>
    [
      escapeCsvCell(s.participantName),
      escapeCsvCell(s.className),
      escapeCsvCell(s.wpm),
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

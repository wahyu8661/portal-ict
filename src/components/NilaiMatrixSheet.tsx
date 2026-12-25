import {
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  KELAS_LIST,
  normalizeKelas,
  normalizeSemester,
  type NilaiItem,
  SEMESTER_LIST,
  type Semester,
  type TugasItem,
} from '../data/sheets';
import {
  buildStudentKey,
  buildStudentSummaries,
  isRosterPlaceholder,
  normalizeKomponenKey,
  parseSkor,
  type StudentGradeSummary,
} from '../data/nilaiHelpers';
import {
  bulkInsertNilaiRows,
  updateSupabaseRow,
} from '../data/supabaseDb';

interface MatrixColumn {
  key: string; // normalized komponen key
  komponen: string; // exact string stored in public.nilai.komponen
  group: string; // Row 1 merged header (TP/materi)
  label: string; // Row 2 sub-header (aktivitas1, aktivitas2, ...)
  source: 'tugas' | 'nilai' | 'custom';
}

interface CustomColumnDef {
  group: string;
  label: string;
}

interface NilaiMatrixSheetProps {
  nilaiRows: NilaiItem[];
  tugasRows: TugasItem[];
  students: StudentGradeSummary[];
  filterMapel: string;
  filterKelas: string;
  filterSemester: 'Semua' | Semester;
  searchQuery: string;
  onFilterMapelChange: (v: string) => void;
  onFilterKelasChange: (v: string) => void;
  onFilterSemesterChange: (v: 'Semua' | Semester) => void;
  onSearchQueryChange: (v: string) => void;
  onReload: () => Promise<void>;
  onSaved: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const CUSTOM_COLS_STORAGE_PREFIX = 'attaufiq_nilai_custom_cols_v1:';
const TP_SEPARATOR = ' | ';

function parseKomponenParts(komponen: string, fallbackGroup: string): { group: string; label: string } {
  const idx = komponen.indexOf(TP_SEPARATOR);
  if (idx > 0) {
    return {
      group: komponen.slice(0, idx).trim() || fallbackGroup,
      label: komponen.slice(idx + TP_SEPARATOR.length).trim() || komponen,
    };
  }
  return { group: fallbackGroup, label: komponen };
}

function loadCustomColumns(storageKey: string): CustomColumnDef[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomColumnDef =>
        item && typeof item.group === 'string' && typeof item.label === 'string'
    );
  } catch {
    return [];
  }
}

function saveCustomColumns(storageKey: string, cols: CustomColumnDef[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(cols));
  } catch {
    // Ignore storage quota errors
  }
}

const ID_NUMBER_WORDS: Record<string, number> = {
  nol: 0,
  kosong: 0,
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  lapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  seratus: 100,
};

/** Replace spoken Indonesian numbers (0–100) in a phrase with digits */
function normalizeIndonesianNumbers(text: string): string {
  let out = ` ${text.toLowerCase()} `;

  // Handle "seratus"
  out = out.replace(/\bseratus\b/g, '100');

  // Handle "X puluh Y" -> XY (e.g. "sembilan puluh lima" -> "95")
  out = out.replace(
    /\b(dua|tiga|empat|lima|enam|tujuh|delapan|lapan|sembilan)\s+puluh\s+(satu|dua|tiga|empat|lima|enam|tujuh|delapan|lapan|sembilan)\b/g,
    (_, tens: string, ones: string) => {
      const val = ID_NUMBER_WORDS[tens] * 10 + ID_NUMBER_WORDS[ones];
      return String(val);
    }
  );

  // Handle "X puluh" -> X0 (e.g. "sembilan puluh" -> "90")
  out = out.replace(
    /\b(dua|tiga|empat|lima|enam|tujuh|delapan|lapan|sembilan)\s+puluh\b/g,
    (_, tens: string) => String(ID_NUMBER_WORDS[tens] * 10)
  );

  // Handle "X belas" -> 1X
  out = out.replace(
    /\b(dua|tiga|empat|lima|enam|tujuh|delapan|lapan|sembilan)\s+belas\b/g,
    (_, ones: string) => String(10 + ID_NUMBER_WORDS[ones])
  );

  // Handle standalone number words
  out = out.replace(
    /\b(sebelas|sepuluh|nol|kosong|satu|dua|tiga|empat|lima|enam|tujuh|delapan|lapan|sembilan)\b/g,
    (word: string) => String(ID_NUMBER_WORDS[word] ?? word)
  );

  return out.replace(/\s+/g, ' ').trim();
}

function compactKey(raw: string): string {
  return normalizeIndonesianNumbers(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

type VoiceCommand =
  | { action: 'reset' }
  | { action: 'save' }
  | { action: 'search'; query: string }
  | { action: 'grade'; studentQuery: string; colQuery: string; score: number };

const ACTIVITY_KEYWORDS_RE =
  /\b(aktivitas|aktifitas|activity|tugas|kuis|quiz|latihan|proyek|project|praktik|praktek|uts|uas|pts|pas|uh|ulangan|nilai|skor|bab|tp|materi|keaktifan|absen|kehadiran)\b/i;

/**
 * Parse Indonesian voice commands such as:
 * - "cari albi" -> search student
 * - "cari albi aktivitas 5 90" -> enter score 90 for Albi in aktivitas5
 * - "cari albi aktivitas lima sembilan puluh" -> enter score 90 for Albi in aktivitas5
 * - "albi tugas 1 85" -> enter score 85 for Albi in Tugas 1
 * - "nilai albi aktivitas 2 95" -> enter score 95 for Albi in aktivitas2
 * - "simpan" / "simpan semua" -> save dirty cells
 * - "reset" / "semua siswa" -> clear search filter
 */
function parseVoiceCommand(rawTranscript: string): VoiceCommand | null {
  const cleaned = rawTranscript
    .toLowerCase()
    .replace(/[.,!?;"'()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  if (
    cleaned === 'reset' ||
    cleaned.includes('hapus pencarian') ||
    cleaned.includes('tampilkan semua') ||
    cleaned.includes('semua siswa') ||
    cleaned.includes('batal cari')
  ) {
    return { action: 'reset' };
  }

  if (
    cleaned === 'simpan' ||
    cleaned.includes('simpan semua') ||
    cleaned.includes('simpan nilai') ||
    cleaned.includes('simpan perubahan')
  ) {
    return { action: 'save' };
  }

  // Convert spoken Indonesian numbers so "lima sembilan puluh" -> "5 90"
  const normalized = normalizeIndonesianNumbers(cleaned);

  // Strip optional leading wake phrase ("cari albi aktivitas 5 90" -> "albi aktivitas 5 90")
  const wakeMatch = normalized.match(/(?:^|\s)(?:cari(?:kan)?|nyari|temukan|isi(?:kan)?|nilai|skor|beri|kasih|input|ubah|ganti)\s+(.+)$/i);
  const body = (wakeMatch ? wakeMatch[1] : normalized)
    .replace(/\b(nama|siswa|murid|anak|ya|dong|tolong|menjadi|jadi|ke|dengan)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!body) return null;

  // Check if utterance ends with a score (0..100), optionally preceded by "nilai"/"skor"
  const gradeMatch = body.match(/^(.+?)\s+(?:(?:nilai|skor|poin)\s+)?(\d{1,3})$/i);
  if (gradeMatch) {
    const score = Number(gradeMatch[2]);
    const head = gradeMatch[1].trim();
    if (Number.isFinite(score) && score >= 0 && score <= 100 && head.length >= 2) {
      // Split head into [studentQuery] and [colQuery]
      const actIdxMatch = head.match(ACTIVITY_KEYWORDS_RE);
      if (actIdxMatch && actIdxMatch.index !== undefined && actIdxMatch.index > 0) {
        const studentQuery = head.slice(0, actIdxMatch.index).trim();
        const colQuery = head.slice(actIdxMatch.index).trim();
        if (studentQuery.length >= 2 && colQuery.length >= 1) {
          return { action: 'grade', studentQuery, colQuery, score };
        }
      }

      // Fallback split: if teacher didn't use a standard keyword (e.g. "albi flowchart 90")
      const tokens = head.split(' ').filter(Boolean);
      if (tokens.length >= 2) {
        return {
          action: 'grade',
          studentQuery: tokens.slice(0, -1).join(' '),
          colQuery: tokens[tokens.length - 1],
          score,
        };
      }
    }
  }

  // Otherwise only trigger plain search when a wake word was spoken
  if (!wakeMatch) return null;
  if (body.length < 2) return null;
  return { action: 'search', query: body };
}

function findBestStudent(
  list: StudentGradeSummary[],
  query: string
): StudentGradeSummary | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  // 1. Exact full name or NISN match
  const exact = list.find(
    (s) => s.nama.toLowerCase() === q || s.nisn.toLowerCase() === q
  );
  if (exact) return exact;

  // 2. Exact word match in name (e.g. "albi" matches "Albi Pratama" before "Kalbina")
  const words = q.split(/\s+/).filter(Boolean);
  const wordMatch = list.find((s) => {
    const nameWords = s.nama.toLowerCase().split(/\s+/);
    return words.every((w) => nameWords.includes(w));
  });
  if (wordMatch) return wordMatch;

  // 3. Substring match on full name or NISN
  const sub = list.find(
    (s) => s.nama.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q)
  );
  if (sub) return sub;

  // 4. Prefix match on any word in student name
  return (
    list.find((s) => {
      const nameWords = s.nama.toLowerCase().split(/\s+/);
      return words.every((w) => nameWords.some((nw) => nw.startsWith(w)));
    }) || null
  );
}

function findBestColumn(cols: MatrixColumn[], query: string): MatrixColumn | null {
  const qCompact = compactKey(query);
  if (!qCompact) return null;

  // 1. Exact compact match on label or full komponen ("aktivitas 5" === "aktivitas5")
  const exact = cols.find(
    (c) => compactKey(c.label) === qCompact || compactKey(c.komponen) === qCompact
  );
  if (exact) return exact;

  // 2. Exact trailing-number match with similar prefix (e.g. "aktifitas 5" -> "aktivitas5")
  const qNum = query.match(/(\d+)\s*$/)?.[1];
  if (qNum) {
    const numMatches = cols.filter((c) => {
      const cLabel = c.label.trim().toLowerCase();
      return cLabel.endsWith(qNum) || new RegExp(`\\b${qNum}\\b`).test(cLabel);
    });
    if (numMatches.length === 1) return numMatches[0];
    if (numMatches.length > 1) {
      const best = numMatches.find(
        (c) =>
          compactKey(c.label).includes(qCompact.replace(/\d+$/, '')) ||
          qCompact.includes(compactKey(c.label).replace(/\d+$/, ''))
      );
      if (best) return best;
    }
  }

  // 3. Substring compact match
  const sub = cols.find(
    (c) =>
      compactKey(c.label).includes(qCompact) ||
      qCompact.includes(compactKey(c.label)) ||
      compactKey(c.komponen).includes(qCompact)
  );
  if (sub) return sub;

  return null;
}

export function NilaiMatrixSheet({
  nilaiRows,
  tugasRows,
  students,
  filterMapel,
  filterKelas,
  filterSemester,
  searchQuery,
  onFilterMapelChange,
  onFilterKelasChange,
  onFilterSemesterChange,
  onSearchQueryChange,
  onReload,
  onSaved,
  onError,
}: NilaiMatrixSheetProps) {
  const storageKey = `${CUSTOM_COLS_STORAGE_PREFIX}${filterMapel}:${filterKelas}:${filterSemester}`;
  const [customCols, setCustomCols] = useState<CustomColumnDef[]>(() =>
    loadCustomColumns(storageKey)
  );
  const [showAddCol, setShowAddCol] = useState(false);
  const [newGroupName, setNewGroupName] = useState('TP/materi');
  const [newActivitiesInput, setNewActivitiesInput] = useState('');

  // Cell drafts: map `${studentKey}::${colKey}` -> raw string score
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Voice assistant (Always-On mic) state
  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [lastHeard, setLastHeard] = useState<string>('');
  const [voiceFeedback, setVoiceFeedback] = useState<string>('');
  const [highlightedStudentKey, setHighlightedStudentKey] = useState<string | null>(null);
  const [highlightedCellKey, setHighlightedCellKey] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const micActiveRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);
  const lastCommandRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const rowRefs = useRef<Map<string, HTMLTableRowElement>>(new Map());
  const highlightTimerRef = useRef<number | null>(null);
  const studentsRef = useRef(students);
  const allRosterRef = useRef<StudentGradeSummary[]>([]);
  const columnsRef = useRef<MatrixColumn[]>([]);
  const handleSaveAllRef = useRef<() => Promise<void>>(async () => {});

  // Keep full unfiltered roster (respecting active Mapel/Kelas filters) so voice commands
  // like "cari budi aktivitas 5 90" work even while another student is currently filtered
  const allRosterStudents = useMemo(() => {
    const all = buildStudentSummaries(nilaiRows, tugasRows, filterSemester);
    return all.filter((s) => {
      if (filterMapel !== 'Semua' && s.mapel !== filterMapel) return false;
      if (filterKelas !== 'Semua' && s.kelas !== filterKelas) return false;
      return true;
    });
  }, [nilaiRows, tugasRows, filterSemester, filterMapel, filterKelas]);

  useEffect(() => {
    allRosterRef.current = allRosterStudents;
  }, [allRosterStudents]);

  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  // Reload custom columns when filter changes
  useEffect(() => {
    setCustomCols(loadCustomColumns(storageKey));
  }, [storageKey]);

  // Build lookup map of existing Supabase nilai rows: `${studentKey}::${colKey}` -> NilaiItem
  const existingCellMap = useMemo(() => {
    const map = new Map<string, NilaiItem>();
    nilaiRows.forEach((r) => {
      if (isRosterPlaceholder(r.Komponen)) return;
      const nisn = (r.NISN || '').trim();
      const mapel = (r.Mapel || 'Informatika').trim();
      if (!nisn) return;
      const sKey = buildStudentKey(nisn, mapel);
      const cKey = normalizeKomponenKey(r.Komponen);
      if (!cKey) return;
      const cellKey = `${sKey}::${cKey}`;
      const prev = map.get(cellKey);
      if (!prev || parseSkor(r.Skor) >= parseSkor(prev.Skor)) {
        map.set(cellKey, r);
      }
    });
    return map;
  }, [nilaiRows]);

  // Build merged ordered list of MatrixColumns grouped by TP/materi
  const columns = useMemo<MatrixColumn[]>(() => {
    const colMap = new Map<string, MatrixColumn>();

    // 1. Pull relevant Tugas & Kuis for the selected Mapel / Kelas / Semester
    tugasRows.forEach((t) => {
      const title = (t.Judul || '').trim();
      if (!title) return;
      const tMapel = (t.Mapel || '').trim();
      const tKelas = normalizeKelas(t.Kelas || '');
      const tSem = normalizeSemester(t.Semester);

      if (filterMapel !== 'Semua' && tMapel !== filterMapel) return;
      if (filterKelas !== 'Semua' && tKelas !== filterKelas) return;
      if (filterSemester !== 'Semua' && tSem !== filterSemester) return;

      const key = normalizeKomponenKey(title);
      if (!colMap.has(key)) {
        const fallbackGroup = `TP/materi (${t.Jenis || 'Tugas'})`;
        const parts = parseKomponenParts(title, fallbackGroup);
        colMap.set(key, {
          key,
          komponen: title,
          group: parts.group,
          label: parts.label,
          source: 'tugas',
        });
      }
    });

    // 2. Pull any existing graded components from public.nilai for the active roster
    // (not just the current search filter) so class columns never vanish while searching a student
    const visibleKeys = new Set(allRosterStudents.map((s) => s.key));
    nilaiRows.forEach((r) => {
      if (isRosterPlaceholder(r.Komponen)) return;
      const sKey = buildStudentKey(r.NISN || '', r.Mapel || 'Informatika');
      if (!visibleKeys.has(sKey)) return;
      const rawKomp = (r.Komponen || '').trim();
      if (!rawKomp) return;
      const key = normalizeKomponenKey(rawKomp);
      if (!colMap.has(key)) {
        const parts = parseKomponenParts(rawKomp, 'TP/materi');
        colMap.set(key, {
          key,
          komponen: rawKomp,
          group: parts.group,
          label: parts.label,
          source: 'nilai',
        });
      }
    });

    // 3. Include teacher-added custom TP/materi & aktivitas columns
    customCols.forEach((def) => {
      const group = def.group.trim() || 'TP/materi';
      const label = def.label.trim();
      if (!label) return;
      const komponen = group === 'TP/materi' ? label : `${group}${TP_SEPARATOR}${label}`;
      const key = normalizeKomponenKey(komponen);
      if (!colMap.has(key)) {
        colMap.set(key, {
          key,
          komponen,
          group,
          label,
          source: 'custom',
        });
      }
    });

    // 4. If completely empty, seed 3 starter columns matching the screenshot template
    if (colMap.size === 0) {
      ['aktivitas1', 'aktivitas2', 'aktivitas3'].forEach((label) => {
        const key = normalizeKomponenKey(label);
        colMap.set(key, {
          key,
          komponen: label,
          group: 'TP/materi',
          label,
          source: 'custom',
        });
      });
    }

    // Group adjacent columns by group name so Row 1 colSpan merges cleanly
    const orderedGroups = new Map<string, MatrixColumn[]>();
    colMap.forEach((col) => {
      const list = orderedGroups.get(col.group) || [];
      list.push(col);
      orderedGroups.set(col.group, list);
    });

    const result: MatrixColumn[] = [];
    orderedGroups.forEach((list) => result.push(...list));
    return result;
  }, [tugasRows, nilaiRows, allRosterStudents, customCols, filterMapel, filterKelas, filterSemester]);

  useEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  // Build Row 1 merged header groups
  const headerGroups = useMemo(() => {
    const groups: { name: string; colSpan: number }[] = [];
    columns.forEach((col) => {
      const prev = groups[groups.length - 1];
      if (prev && prev.name === col.group) {
        prev.colSpan += 1;
      } else {
        groups.push({ name: col.group, colSpan: 1 });
      }
    });
    return groups;
  }, [columns]);

  // Dirty changes count
  const dirtyEntries = useMemo(() => {
    const list: { studentKey: string; colKey: string; rawVal: string }[] = [];
    Object.entries(drafts).forEach(([cellKey, rawVal]) => {
      const sepIdx = cellKey.indexOf('::');
      if (sepIdx < 0) return;
      const studentKey = cellKey.slice(0, sepIdx);
      const colKey = cellKey.slice(sepIdx + 2);
      const existing = existingCellMap.get(cellKey);

      if (rawVal.trim() === '') return;
      const parsed = parseSkor(rawVal);
      if (existing && parseSkor(existing.Skor) === parsed) return;

      list.push({ studentKey, colKey, rawVal });
    });
    return list;
  }, [drafts, existingCellMap]);

  const handleCellChange = (studentKey: string, colKey: string, value: string) => {
    const cellKey = `${studentKey}::${colKey}`;
    setDrafts((prev) => ({
      ...prev,
      [cellKey]: value,
    }));
  };

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextStudent = students[rowIdx + 1];
      const col = columns[colIdx];
      if (nextStudent && col) {
        const el = inputRefs.current.get(`${nextStudent.key}::${col.key}`);
        el?.focus();
        el?.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevStudent = students[rowIdx - 1];
      const col = columns[colIdx];
      if (prevStudent && col) {
        const el = inputRefs.current.get(`${prevStudent.key}::${col.key}`);
        el?.focus();
        el?.select();
      }
    }
  };

  const handleAddColumns = (e: FormEvent) => {
    e.preventDefault();
    const group = newGroupName.trim() || 'TP/materi';
    const parts = newActivitiesInput
      .split(/[,;\n]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    const next = [...customCols];
    parts.forEach((label) => {
      const exists = next.some(
        (c) =>
          c.group.toLowerCase() === group.toLowerCase() &&
          c.label.toLowerCase() === label.toLowerCase()
      );
      if (!exists) next.push({ group, label });
    });

    setCustomCols(next);
    saveCustomColumns(storageKey, next);
    setNewActivitiesInput('');
    setShowAddCol(false);
  };

  const handleRemoveCustomCol = (col: MatrixColumn) => {
    const next = customCols.filter(
      (c) =>
        !(
          c.group.toLowerCase() === col.group.toLowerCase() &&
          c.label.toLowerCase() === col.label.toLowerCase()
        )
    );
    setCustomCols(next);
    saveCustomColumns(storageKey, next);
  };

  const handleSaveAll = async () => {
    if (dirtyEntries.length === 0) return;
    setSaving(true);

    const toInsert: NilaiItem[] = [];
    const toUpdate: { id: number; item: NilaiItem }[] = [];

    dirtyEntries.forEach(({ studentKey, colKey, rawVal }) => {
      const student =
        allRosterStudents.find((s) => s.key === studentKey) ||
        students.find((s) => s.key === studentKey);
      const col = columns.find((c) => c.key === colKey);
      if (!student || !col) return;

      const parsed = parseSkor(rawVal);
      const cellKey = `${studentKey}::${colKey}`;
      const existing = existingCellMap.get(cellKey);

      const item: NilaiItem = {
        NISN: student.nisn,
        Nama: student.nama,
        Mapel: student.mapel,
        Kelas: student.kelas,
        Komponen: col.komponen,
        Skor: String(parsed),
      };

      if (existing && existing.id != null) {
        toUpdate.push({ id: existing.id, item });
      } else {
        toInsert.push(item);
      }
    });

    const errors: string[] = [];
    let savedCount = 0;

    if (toInsert.length > 0) {
      const res = await bulkInsertNilaiRows(toInsert);
      savedCount += res.inserted;
      if (res.error) errors.push(res.error);
    }

    for (const upd of toUpdate) {
      const res = await updateSupabaseRow('nilai', upd.id, upd.item);
      if (res.error) errors.push(`${upd.item.Nama} (${upd.item.Komponen}): ${res.error}`);
      else savedCount += 1;
    }

    setSaving(false);

    if (errors.length > 0) {
      onError(`Sebagian nilai gagal disimpan: ${errors[0]}`);
      return;
    }

    setDrafts({});
    await onSaved(`${savedCount} nilai aktivitas berhasil disimpan ke Supabase.`);
  };

  useEffect(() => {
    handleSaveAllRef.current = handleSaveAll;
  });

  // Focus & highlight first matched student row after voice search
  const focusMatchedStudent = useCallback((query: string) => {
    const pool = allRosterRef.current.length > 0 ? allRosterRef.current : studentsRef.current;
    const matched = findBestStudent(pool, query);
    if (!matched) {
      setVoiceFeedback(`Tidak ditemukan siswa "${query}".`);
      setHighlightedStudentKey(null);
      setHighlightedCellKey(null);
      return;
    }

    setVoiceFeedback(`Ditemukan: ${matched.nama} (${matched.kelas})`);
    setHighlightedStudentKey(matched.key);
    setHighlightedCellKey(null);

    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedStudentKey(null);
    }, 3500);

    window.setTimeout(() => {
      const rowEl = rowRefs.current.get(matched.key);
      rowEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      // Focus the first column input of that student
      const firstCol = columnsRef.current[0];
      if (firstCol) {
        const inp = inputRefs.current.get(`${matched.key}::${firstCol.key}`);
        if (inp) {
          inp.focus({ preventScroll: true });
          inp.select();
        }
      }
    }, 150);
  }, []);

  // Apply grade directly via voice command ("cari albi aktivitas 5 90")
  const applyVoiceGrade = useCallback(
    (studentQuery: string, colQuery: string, score: number) => {
      const pool = allRosterRef.current.length > 0 ? allRosterRef.current : studentsRef.current;
      const matchedStudent = findBestStudent(pool, studentQuery);
      if (!matchedStudent) {
        setVoiceFeedback(`Siswa "${studentQuery}" tidak ditemukan.`);
        return;
      }

      const matchedCol = findBestColumn(columnsRef.current, colQuery);
      if (!matchedCol) {
        onSearchQueryChange(matchedStudent.nama);
        setHighlightedStudentKey(matchedStudent.key);
        setVoiceFeedback(
          `Ditemukan ${matchedStudent.nama}, tapi kolom "${colQuery}" belum ada di tabel.`
        );
        return;
      }

      const cellKey = `${matchedStudent.key}::${matchedCol.key}`;
      setDrafts((prev) => ({ ...prev, [cellKey]: String(score) }));
      onSearchQueryChange(matchedStudent.nama);
      setHighlightedStudentKey(matchedStudent.key);
      setHighlightedCellKey(cellKey);
      setVoiceFeedback(
        `✓ ${matchedStudent.nama} → ${matchedCol.label} = ${score} (ucapkan "simpan" atau klik Simpan)`
      );

      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedStudentKey(null);
        setHighlightedCellKey(null);
      }, 4500);

      window.setTimeout(() => {
        const rowEl = rowRefs.current.get(matchedStudent.key);
        rowEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const inp = inputRefs.current.get(cellKey);
        if (inp) {
          inp.focus({ preventScroll: true });
          inp.select();
        }
      }, 150);
    },
    [onSearchQueryChange]
  );

  const stopListening = useCallback(() => {
    micActiveRef.current = false;
    setMicActive(false);
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      try {
        rec.stop();
      } catch {
        // Ignore already stopped
      }
    }
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError('Browser ini belum mendukung asisten suara. Gunakan Google Chrome atau Edge.');
      return;
    }

    setMicError(null);
    micActiveRef.current = true;
    setMicActive(true);
    setVoiceFeedback('Siap — contoh: "cari albi aktivitas 5 90", "cari albi", "simpan", "reset"');

    const launch = () => {
      if (!micActiveRef.current) return;
      try {
        const rec = new Ctor();
        rec.lang = 'id-ID';
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          let latestFinal = '';
          let latestInterim = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res[0]?.transcript || '';
            if (res.isFinal) latestFinal += ` ${text}`;
            else latestInterim += ` ${text}`;
          }

          const display = (latestFinal || latestInterim).trim();
          if (display) setLastHeard(display);

          // For grade entry ("... 90") wait for FINAL transcript so "9" isn't entered mid-word!
          const candidate = (latestFinal || latestInterim).trim();
          const cmd = parseVoiceCommand(candidate);
          if (!cmd) return;

          if (cmd.action === 'grade' && !latestFinal) {
            return;
          }
          if (cmd.action === 'save' && !latestFinal) {
            return;
          }

          const now = Date.now();
          const cmdKey =
            cmd.action === 'reset'
              ? '__RESET__'
              : cmd.action === 'save'
                ? '__SAVE__'
                : cmd.action === 'grade'
                  ? `G:${cmd.studentQuery}:${cmd.colQuery}:${cmd.score}`
                  : `S:${cmd.query}`;

          // Throttle duplicate triggers of the same phrase within 1.8s
          if (lastCommandRef.current.text === cmdKey && now - lastCommandRef.current.at < 1800) {
            return;
          }
          // For search commands, prefer final results or wait until phrase stabilizes slightly
          if (!latestFinal && cmd.action === 'search' && cmd.query.length < 3) {
            return;
          }

          lastCommandRef.current = { text: cmdKey, at: now };

          if (cmd.action === 'reset') {
            onSearchQueryChange('');
            setHighlightedStudentKey(null);
            setHighlightedCellKey(null);
            setVoiceFeedback('Pencarian direset — menampilkan semua siswa.');
          } else if (cmd.action === 'save') {
            setVoiceFeedback('Menyimpan seluruh perubahan nilai ke Supabase...');
            void handleSaveAllRef.current();
          } else if (cmd.action === 'grade') {
            applyVoiceGrade(cmd.studentQuery, cmd.colQuery, cmd.score);
          } else {
            onSearchQueryChange(cmd.query);
            focusMatchedStudent(cmd.query);
          }
        };

        rec.onerror = (event) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setMicError('Izin mikrofon ditolak browser. Aktifkan izin mikrofon di bilah alamat.');
            stopListening();
          } else if (event.error === 'audio-capture') {
            setMicError('Mikrofon tidak ditemukan pada perangkat ini.');
            stopListening();
          }
        };

        rec.onend = () => {
          if (!micActiveRef.current) return;
          // Auto-restart for Always-On experience
          restartTimerRef.current = window.setTimeout(() => {
            if (micActiveRef.current) launch();
          }, 260);
        };

        recognitionRef.current = rec;
        rec.start();
      } catch (err) {
        setMicError(
          err instanceof Error ? `Gagal mengaktifkan mikrofon: ${err.message}` : 'Mikrofon gagal aktif.'
        );
        stopListening();
      }
    };

    launch();
  }, [focusMatchedStudent, onSearchQueryChange, stopListening]);

  // Clean up mic & timers on unmount
  useEffect(() => {
    return () => {
      stopListening();
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, [stopListening]);

  const toggleMic = () => {
    if (micActive) stopListening();
    else startListening();
  };

  return (
    <section className="dash-card nmx-card">
      <div className="dash-list-head nmx-head">
        <div>
          <h2>Matriks Input Nilai per Kolom (TP / Materi)</h2>
          <p>
            Ketik skor langsung di tiap sel (tekan <strong>Enter</strong> untuk turun ke siswa
            berikutnya). Kolom <strong>Total</strong> &amp; <strong>Rata-rata</strong> terhitung
            otomatis.
          </p>
        </div>

        <div className="nmx-head-actions">
          <button
            type="button"
            className="btn-ghost nmx-add-col-btn"
            onClick={() => setShowAddCol((prev) => !prev)}
          >
            <Plus size={15} />
            <span>Tambah TP / Aktivitas</span>
          </button>
          <button
            type="button"
            className={`nmx-mic-btn${micActive ? ' listening' : ''}`}
            onClick={toggleMic}
            title={
              micActive
                ? 'Matikan asisten suara'
                : 'Aktifkan mikrofon always-on — contoh: "cari albi aktivitas 5 90"'
            }
          >
            {micActive ? <Mic size={16} /> : <MicOff size={16} />}
            <span>{micActive ? 'Mic Always-On Aktif' : 'Asisten Suara'}</span>
            {micActive ? <span className="nmx-mic-dot" aria-hidden="true" /> : null}
          </button>
          <button
            type="button"
            className="dash-icon-btn"
            onClick={() => void onReload()}
            title="Muat ulang data"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Voice assistant status banner */}
      {micActive || micError ? (
        <div className={`nmx-voice-bar${micError ? ' err' : ''}`}>
          {micError ? (
            <>
              <AlertTriangle size={15} />
              <span>{micError}</span>
            </>
          ) : (
            <>
              <span className="nmx-voice-pulse" aria-hidden="true" />
              <div className="nmx-voice-text">
                <strong>
                  {voiceFeedback ||
                    'Mendengarkan... contoh: "cari albi aktivitas 5 90"'}
                </strong>
                <span className="nmx-voice-examples">
                  Perintah: <code>&ldquo;cari albi&rdquo;</code> ·{' '}
                  <code>&ldquo;cari albi aktivitas 5 90&rdquo;</code> ·{' '}
                  <code>&ldquo;simpan&rdquo;</code> · <code>&ldquo;reset&rdquo;</code>
                </span>
                {lastHeard ? (
                  <span className="nmx-voice-heard">Terdengar: &ldquo;{lastHeard}&rdquo;</span>
                ) : null}
              </div>
              <button
                type="button"
                className="nmx-voice-stop"
                onClick={stopListening}
                aria-label="Matikan mikrofon"
              >
                <X size={14} />
                <span>Matikan</span>
              </button>
            </>
          )}
        </div>
      ) : !speechSupported ? (
        <div className="nmx-voice-hint">
          Tips: Buka Dashboard di Chrome atau Edge untuk memakai Asisten Suara (&ldquo;cari albi
          aktivitas 5 90&rdquo;).
        </div>
      ) : null}

      {/* Add TP / Aktivitas inline form */}
      {showAddCol ? (
        <form className="nmx-add-col-form" onSubmit={handleAddColumns}>
          <div>
            <label htmlFor="nmx-tp-group">Header TP / Materi (Baris 1)</label>
            <input
              id="nmx-tp-group"
              type="text"
              required
              placeholder="cth: TP/materi atau TP 1: Algoritma"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="nmx-tp-acts">
              Nama Aktivitas (Baris 2 — pisahkan koma untuk tambah banyak)
            </label>
            <input
              id="nmx-tp-acts"
              type="text"
              required
              placeholder="cth: aktivitas1, aktivitas2, aktivitas3"
              value={newActivitiesInput}
              onChange={(e) => setNewActivitiesInput(e.target.value)}
            />
          </div>
          <div className="nmx-add-col-actions">
            <button type="submit" className="btn-primary">
              <Plus size={15} />
              <span>Tambahkan Kolom</span>
            </button>
            <button type="button" className="btn-ghost" onClick={() => setShowAddCol(false)}>
              Batal
            </button>
          </div>
        </form>
      ) : null}

      {/* Filter Toolbar */}
      <div className="dash-toolbar nm-toolbar">
        <div className="dash-search-box nmx-search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder='Cari nama / NISN... (atau ucapkan "cari [nama]")'
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
          />
          {searchQuery ? (
            <button
              type="button"
              className="nmx-search-clear"
              onClick={() => onSearchQueryChange('')}
              aria-label="Hapus pencarian"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
        <select
          value={filterMapel}
          onChange={(e) => onFilterMapelChange(e.target.value)}
          aria-label="Filter Mapel"
        >
          <option value="Semua">Semua Mapel</option>
          <option value="Informatika">Informatika</option>
          <option value="KKA">KKA</option>
        </select>
        <select
          value={filterKelas}
          onChange={(e) => onFilterKelasChange(e.target.value)}
          aria-label="Filter Kelas"
        >
          <option value="Semua">Semua Kelas</option>
          {KELAS_LIST.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select
          value={filterSemester}
          onChange={(e) => onFilterSemesterChange(e.target.value as 'Semua' | Semester)}
          aria-label="Filter Semester"
        >
          <option value="Semua">Semua Semester</option>
          {SEMESTER_LIST.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Dirty / Save Bar */}
      {dirtyEntries.length > 0 ? (
        <div className="nmx-save-bar">
          <div className="nmx-save-info">
            <CheckCircle2 size={16} />
            <span>
              Ada <strong>{dirtyEntries.length}</strong> perubahan nilai yang belum disimpan.
            </span>
          </div>
          <div className="dash-btn-row">
            <button type="button" className="btn-ghost" onClick={() => setDrafts({})}>
              Batalkan
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={saving}
              onClick={() => void handleSaveAll()}
            >
              <Save size={15} />
              <span>
                {saving ? 'Menyimpan...' : `Simpan Semua Perubahan (${dirtyEntries.length})`}
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Spreadsheet Matrix Table */}
      {students.length === 0 ? (
        <div className="dash-empty">
          Belum ada siswa pada filter ini. Gunakan tombol{' '}
          <strong>Upload Massal Siswa &amp; Nilai</strong> di atas untuk memasukkan seluruh nama
          dan kelas sekaligus.
        </div>
      ) : (
        <div className="nmx-scroll-wrap">
          <table className="nmx-table">
            <thead>
              <tr className="nmx-head-row-1">
                <th rowSpan={2} className="nmx-sticky-col nmx-col-nama">
                  nama
                </th>
                {headerGroups.map((g, idx) => (
                  <th
                    key={`${g.name}-${idx}`}
                    colSpan={g.colSpan}
                    className="nmx-group-th"
                  >
                    {g.name}
                  </th>
                ))}
                <th rowSpan={2} className="nmx-summary-th">
                  Total
                </th>
                <th rowSpan={2} className="nmx-summary-th">
                  Rata-rata
                </th>
                <th rowSpan={2} className="nmx-summary-th">
                  Belum
                </th>
              </tr>
              <tr className="nmx-head-row-2">
                {columns.map((col) => (
                  <th key={col.key} className="nmx-act-th" title={col.komponen}>
                    <div className="nmx-act-head-inner">
                      <span>{col.label}</span>
                      {col.source === 'custom' &&
                      !nilaiRows.some((r) => normalizeKomponenKey(r.Komponen) === col.key) ? (
                        <button
                          type="button"
                          className="nmx-col-del-btn"
                          onClick={() => handleRemoveCustomCol(col)}
                          title={`Hapus kolom ${col.label}`}
                          aria-label={`Hapus kolom ${col.label}`}
                        >
                          <Trash2 size={11} />
                        </button>
                      ) : null}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((student, rowIdx) => {
                // Compute live row totals incorporating unsaved drafts
                let liveTotal = 0;
                let liveGradedCount = 0;
                let liveUnfinished = 0;

                columns.forEach((col) => {
                  const cellKey = `${student.key}::${col.key}`;
                  const draft = drafts[cellKey];
                  const existing = existingCellMap.get(cellKey);
                  const raw = draft !== undefined ? draft : existing ? String(existing.Skor ?? '') : '';

                  if (raw.trim() === '') {
                    if (col.source === 'tugas') liveUnfinished += 1;
                    return;
                  }
                  const num = parseSkor(raw);
                  liveTotal += num;
                  liveGradedCount += 1;
                  if (num <= 0 && col.source === 'tugas') liveUnfinished += 1;
                });

                const liveAvg = liveGradedCount > 0 ? Math.round(liveTotal / liveGradedCount) : 0;
                const isHighlighted = highlightedStudentKey === student.key;

                return (
                  <tr
                    key={student.key}
                    ref={(el) => {
                      if (el) rowRefs.current.set(student.key, el);
                      else rowRefs.current.delete(student.key);
                    }}
                    className={isHighlighted ? 'nmx-row-highlight' : undefined}
                  >
                    <td className="nmx-sticky-col nmx-nama-cell">
                      <div className="nmx-nama-main">{student.nama}</div>
                      <div className="nmx-nama-sub">
                        {student.kelas} · {student.mapel} · {student.nisn}
                      </div>
                    </td>
                    {columns.map((col, colIdx) => {
                      const cellKey = `${student.key}::${col.key}`;
                      const existing = existingCellMap.get(cellKey);
                      const existingVal = existing ? String(existing.Skor ?? '') : '';
                      const displayVal = drafts[cellKey] !== undefined ? drafts[cellKey] : existingVal;
                      const isDirty =
                        drafts[cellKey] !== undefined &&
                        drafts[cellKey].trim() !== '' &&
                        (!existing || parseSkor(drafts[cellKey]) !== parseSkor(existing.Skor));
                      const isZero = displayVal.trim() !== '' && parseSkor(displayVal) === 0;

                      const isVoiceFlash = highlightedCellKey === cellKey;

                      return (
                        <td
                          key={col.key}
                          className={`nmx-input-cell${isDirty ? ' dirty' : ''}${
                            isZero ? ' zero' : ''
                          }${isVoiceFlash ? ' voice-flash' : ''}`}
                        >
                          <input
                            ref={(el) => {
                              if (el) inputRefs.current.set(cellKey, el);
                              else inputRefs.current.delete(cellKey);
                            }}
                            type="number"
                            min={0}
                            max={100}
                            placeholder="—"
                            value={displayVal}
                            aria-label={`Nilai ${col.label} untuk ${student.nama}`}
                            onChange={(e) => handleCellChange(student.key, col.key, e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                          />
                        </td>
                      );
                    })}
                    <td className="nmx-sum-cell total">{liveTotal}</td>
                    <td className="nmx-sum-cell avg">{liveAvg}</td>
                    <td className={`nmx-sum-cell belum${liveUnfinished > 0 ? ' warn' : ' ok'}`}>
                      {liveUnfinished > 0 ? liveUnfinished : '✓'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

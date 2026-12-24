import {
  normalizeKelas,
  normalizeSemester,
  type NilaiItem,
  type Semester,
  type TugasItem,
} from './sheets';

export interface StudentGradeSummary {
  key: string;
  nisn: string;
  nama: string;
  kelas: string;
  mapel: string;
  rows: NilaiItem[];
  totalSkor: number;
  rataRata: number;
  completedTasks: TugasItem[];
  unfinishedTasks: UnfinishedTaskItem[];
  totalTasks: number;
}

export interface UnfinishedTaskItem {
  tugas: TugasItem;
  reason: 'missing' | 'zero';
  nilaiRow?: NilaiItem;
}

/** Normalize a task title or component name for resilient matching */
export function normalizeKomponenKey(raw?: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export const ROSTER_PLACEHOLDER_KOMPONEN = 'Daftar Siswa';

export function isRosterPlaceholder(komponen?: string): boolean {
  return normalizeKomponenKey(komponen) === normalizeKomponenKey(ROSTER_PLACEHOLDER_KOMPONEN);
}

export function parseSkor(raw?: string | number): number {
  const num = typeof raw === 'number' ? raw : parseInt(String(raw || '0'), 10);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

export function buildStudentKey(nisn: string, mapel: string): string {
  return `${nisn.trim().toLowerCase()}__${mapel.trim().toLowerCase()}`;
}

export interface ComputedStudentActivity {
  totalSkor: number;
  rataRata: number;
  completedTasks: TugasItem[];
  unfinishedTasks: UnfinishedTaskItem[];
  totalTasks: number;
}

/**
 * Compare a student's grade rows against the relevant tasks (matching Mapel, Kelas,
 * and optional Semester filter). A task is marked completed when a grade row with
 * the same title/komponen exists and has score > 0. Missing rows or score === 0
 * are surfaced as unfinished activities.
 */
export function computeStudentActivity(
  studentRows: NilaiItem[],
  allTugas: TugasItem[],
  kelas: string,
  mapel: string,
  semesterFilter: 'Semua' | Semester = 'Semua'
): ComputedStudentActivity {
  const normKelas = normalizeKelas(kelas);
  const normMapel = mapel.trim().toLowerCase();

  const relevantTugas = allTugas.filter((t) => {
    const tMapel = (t.Mapel || '').trim().toLowerCase();
    const tKelas = normalizeKelas(t.Kelas || '');
    if (tMapel !== normMapel || tKelas !== normKelas) return false;
    if (semesterFilter !== 'Semua' && normalizeSemester(t.Semester) !== semesterFilter) {
      return false;
    }
    return Boolean((t.Judul || '').trim());
  });

  // Map normalized component name -> highest-scoring / latest grade row
  const rowByKomp = new Map<string, NilaiItem>();
  studentRows.forEach((row) => {
    const key = normalizeKomponenKey(row.Komponen);
    if (!key) return;
    const existing = rowByKomp.get(key);
    if (!existing || parseSkor(row.Skor) >= parseSkor(existing.Skor)) {
      rowByKomp.set(key, row);
    }
  });

  const completedTasks: TugasItem[] = [];
  const unfinishedTasks: UnfinishedTaskItem[] = [];

  relevantTugas.forEach((t) => {
    const key = normalizeKomponenKey(t.Judul);
    const matched = rowByKomp.get(key);
    if (!matched) {
      unfinishedTasks.push({ tugas: t, reason: 'missing' });
    } else if (parseSkor(matched.Skor) <= 0) {
      unfinishedTasks.push({ tugas: t, reason: 'zero', nilaiRow: matched });
    } else {
      completedTasks.push(t);
    }
  });

  // Exclude roster registration placeholders from score totals & averages
  const gradedRows = studentRows.filter((row) => !isRosterPlaceholder(row.Komponen));

  // When filtering by a specific semester, compute totals across rows matching that semester's tasks
  // or keep all rows when semesterFilter === 'Semua'.
  const rowsForTotal =
    semesterFilter === 'Semua'
      ? gradedRows
      : gradedRows.filter((row) => {
          const k = normalizeKomponenKey(row.Komponen);
          const matchesRelevant = relevantTugas.some(
            (t) => normalizeKomponenKey(t.Judul) === k
          );
          if (matchesRelevant) return true;
          // If the component does not belong to any task in the OTHER semester, keep it in Semester 1
          const belongsToAnyTugas = allTugas.some((t) => {
            return (
              (t.Mapel || '').trim().toLowerCase() === normMapel &&
              normalizeKelas(t.Kelas || '') === normKelas &&
              normalizeKomponenKey(t.Judul) === k
            );
          });
          if (!belongsToAnyTugas && semesterFilter === 'Semester 1') return true;
          return false;
        });

  const totalSkor = rowsForTotal.reduce((acc, r) => acc + parseSkor(r.Skor), 0);
  const rataRata = rowsForTotal.length > 0 ? Math.round(totalSkor / rowsForTotal.length) : 0;

  return {
    totalSkor,
    rataRata,
    completedTasks,
    unfinishedTasks,
    totalTasks: relevantTugas.length,
  };
}

/**
 * Group all nilai rows by (NISN, Mapel) and compute totals, averages, and unfinished tasks.
 */
export function buildStudentSummaries(
  allNilai: NilaiItem[],
  allTugas: TugasItem[],
  semesterFilter: 'Semua' | Semester = 'Semua'
): StudentGradeSummary[] {
  const groups = new Map<string, NilaiItem[]>();

  allNilai.forEach((row) => {
    const nisn = (row.NISN || '').trim();
    const mapel = (row.Mapel || 'Informatika').trim();
    if (!nisn) return;
    const key = buildStudentKey(nisn, mapel);
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  });

  const summaries: StudentGradeSummary[] = [];

  groups.forEach((rows, key) => {
    const first = rows[0];
    const nisn = (first.NISN || '').trim();
    const nama = (first.Nama || '').trim();
    const kelas = normalizeKelas(first.Kelas || '');
    const mapel = (first.Mapel || 'Informatika').trim();

    const activity = computeStudentActivity(rows, allTugas, kelas, mapel, semesterFilter);

    summaries.push({
      key,
      nisn,
      nama,
      kelas,
      mapel,
      rows,
      totalSkor: activity.totalSkor,
      rataRata: activity.rataRata,
      completedTasks: activity.completedTasks,
      unfinishedTasks: activity.unfinishedTasks,
      totalTasks: activity.totalTasks,
    });
  });

  return summaries.sort((a, b) => {
    const kelasDiff = a.kelas.localeCompare(b.kelas, 'id', { numeric: true });
    if (kelasDiff !== 0) return kelasDiff;
    return a.nama.localeCompare(b.nama, 'id');
  });
}

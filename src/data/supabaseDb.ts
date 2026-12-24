import { supabase } from '../lib/supabase';
import { DSI_MODULE_META, isDsiMateriLink } from './dsiContent';
import {
  fetchSheet,
  type InfoItem,
  type ItSkillItem,
  type KaryaItem,
  type KetikCepatSheetItem,
  type MateriItem,
  type NilaiItem,
  normalizeKelas,
  normalizeSemester,
  SHEET_URLS,
  type StudiKasusGuruItem,
  type StudiKasusStatus,
  type TugasItem,
} from './sheets';

export type SheetTableName =
  | 'materi'
  | 'tugas'
  | 'nilai'
  | 'karya'
  | 'info'
  | 'ketik_cepat_scores';
export type TableName = SheetTableName | 'it_skills';
export type CoreTableName = Exclude<TableName, 'ketik_cepat_scores'>;
export type DataSourceMode = 'supabase' | 'sheets' | 'empty';

export interface TableStatus {
  table: TableName;
  exists: boolean;
  count: number;
  error?: string;
}

export interface SheetTableAnalysis {
  table: SheetTableName;
  rowCount: number;
  headers: string[];
  emptyCounts: Record<string, number>;
  distinctValues: Record<string, string[]>;
  anomalies: string[];
  rows: Record<string, string>[];
}

export interface PortalLoadResult {
  materi: MateriItem[];
  itSkills: ItSkillItem[];
  tugas: TugasItem[];
  nilai: NilaiItem[];
  karya: KaryaItem[];
  info: InfoItem[];
  sources: Record<CoreTableName, DataSourceMode>;
}

export const SUPABASE_STUDI_KASUS_SQL = `-- ============================================================================
-- Tabel Pengajuan Studi Kasus Web & Aplikasi (Guru - Semester 2)
-- Jalankan skrip ini di Supabase Dashboard > SQL Editor > New Query
-- ============================================================================

create table if not exists public.studi_kasus_guru (
  id bigserial primary key,
  nama_guru text not null check (char_length(trim(nama_guru)) > 0),
  nama_aplikasi text not null check (char_length(trim(nama_aplikasi)) > 0),
  deskripsi text not null check (char_length(trim(deskripsi)) > 0),
  fitur text not null check (char_length(trim(fitur)) > 0),
  status text not null default 'Menunggu Review',
  created_at timestamptz not null default now()
);

create index if not exists idx_studi_kasus_created on public.studi_kasus_guru (created_at desc);

alter table public.studi_kasus_guru enable row level security;
drop policy if exists "public_insert_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_read_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_update_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_delete_studi_kasus" on public.studi_kasus_guru;

-- Guru/pengunjung bisa mengirim pengajuan tanpa login admin
create policy "public_insert_studi_kasus" on public.studi_kasus_guru
  for insert with check (true);

-- Hanya admin/guru yang login di Dashboard yang dapat melihat, mengubah status, & menghapus
create policy "guru_read_studi_kasus" on public.studi_kasus_guru
  for select to authenticated using (true);
create policy "guru_update_studi_kasus" on public.studi_kasus_guru
  for update to authenticated using (true) with check (true);
create policy "guru_delete_studi_kasus" on public.studi_kasus_guru
  for delete to authenticated using (true);

notify pgrst, 'reload schema';
`;

export const SUPABASE_SEMESTER_MIGRATION_SQL = `-- ============================================================================
-- Migrasi Kolom Semester (Semester 1 / Semester 2)
-- Jalankan skrip ini di Supabase Dashboard > SQL Editor > New Query
-- Semua data materi & tugas/kuis yang sudah ada otomatis masuk ke Semester 1
-- ============================================================================

alter table public.materi
  add column if not exists semester text not null default 'Semester 1';

update public.materi
  set semester = 'Semester 1'
  where semester is null or trim(semester) = '';

alter table public.tugas
  add column if not exists semester text not null default 'Semester 1';

update public.tugas
  set semester = 'Semester 1'
  where semester is null or trim(semester) = '';

create index if not exists idx_materi_mapel_kelas_sem
  on public.materi (mapel, kelas, semester, urutan);
create index if not exists idx_tugas_mapel_kelas_sem
  on public.tugas (mapel, kelas, semester);

notify pgrst, 'reload schema';
`;

export const SUPABASE_SCHEMA_SQL = `-- ============================================================================
-- Skema Database Pembelajaran Informatika & KKA (SMP–SMA Attaufiq Jambi)
-- Jalankan skrip ini di Supabase Dashboard > SQL Editor > New Query
-- ============================================================================

create table if not exists public.materi (
  id bigserial primary key,
  mapel text not null,
  kelas text not null,
  semester text not null default 'Semester 1',
  urutan integer not null default 1,
  judul text not null,
  deskripsi text default '',
  tag text default '',
  link text default '',
  image text default '',
  created_at timestamptz not null default now()
);

alter table public.materi
  add column if not exists semester text not null default 'Semester 1';
update public.materi
  set semester = 'Semester 1'
  where semester is null or trim(semester) = '';

create table if not exists public.it_skills (
  id bigserial primary key,
  urutan integer not null default 1,
  judul text not null,
  deskripsi text default '',
  tag text default '',
  link text default '',
  image text default '',
  created_at timestamptz not null default now()
);

-- Pastikan kolom mapel & kelas dihapus jika tabel it_skills sebelumnya sudah terlanjur dibuat
alter table public.it_skills
  drop column if exists mapel,
  drop column if exists kelas;

create table if not exists public.tugas (
  id bigserial primary key,
  mapel text not null,
  kelas text not null,
  semester text not null default 'Semester 1',
  jenis text not null default 'Tugas',
  judul text not null,
  deskripsi text default '',
  status text not null default '',
  info_waktu text default '',
  link text default '',
  image text default '',
  created_at timestamptz not null default now()
);

alter table public.tugas
  add column if not exists semester text not null default 'Semester 1';
update public.tugas
  set semester = 'Semester 1'
  where semester is null or trim(semester) = '';

create table if not exists public.nilai (
  id bigserial primary key,
  nisn text not null,
  nama text not null,
  kelas text not null,
  mapel text not null,
  komponen text not null,
  skor integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.karya (
  id bigserial primary key,
  mapel text not null,
  kategori text not null,
  judul text not null,
  pembuat text default '',
  kelas text not null,
  link text default '',
  image text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.info (
  id bigserial primary key,
  jenis text not null default 'Pengumuman',
  judul text not null,
  deskripsi text default '',
  info_tambahan text default '',
  link text default '',
  image text default '',
  created_at timestamptz not null default now()
);

-- Indeks untuk mempercepat filter per mapel, kelas, dan pencarian NISN
create index if not exists idx_materi_mapel_kelas on public.materi (mapel, kelas, urutan);
create index if not exists idx_materi_mapel_kelas_sem on public.materi (mapel, kelas, semester, urutan);
drop index if exists public.idx_it_skills_mapel_kelas;
create index if not exists idx_it_skills_urutan on public.it_skills (urutan, id);
create index if not exists idx_tugas_mapel_kelas on public.tugas (mapel, kelas);
create index if not exists idx_tugas_mapel_kelas_sem on public.tugas (mapel, kelas, semester);
create index if not exists idx_nilai_nisn_mapel on public.nilai (nisn, mapel);
create index if not exists idx_karya_mapel_kat on public.karya (mapel, kategori);

-- Aktifkan Row Level Security (RLS):
-- Siswa/publik hanya bisa MEMBACA (SELECT); hanya Guru yang login (authenticated) bisa mengubah database
alter table public.materi enable row level security;
alter table public.it_skills enable row level security;
alter table public.tugas enable row level security;
alter table public.nilai enable row level security;
alter table public.karya enable row level security;
alter table public.info enable row level security;

drop policy if exists "portal_all_materi" on public.materi;
drop policy if exists "portal_read_materi" on public.materi;
drop policy if exists "guru_write_materi" on public.materi;
create policy "portal_read_materi" on public.materi for select using (true);
create policy "guru_write_materi" on public.materi for all to authenticated using (true) with check (true);

drop policy if exists "portal_read_it_skills" on public.it_skills;
drop policy if exists "guru_write_it_skills" on public.it_skills;
create policy "portal_read_it_skills" on public.it_skills for select using (true);
create policy "guru_write_it_skills" on public.it_skills for all to authenticated using (true) with check (true);

drop policy if exists "portal_all_tugas" on public.tugas;
drop policy if exists "portal_read_tugas" on public.tugas;
drop policy if exists "guru_write_tugas" on public.tugas;
create policy "portal_read_tugas" on public.tugas for select using (true);
create policy "guru_write_tugas" on public.tugas for all to authenticated using (true) with check (true);

drop policy if exists "portal_all_nilai" on public.nilai;
drop policy if exists "portal_read_nilai" on public.nilai;
drop policy if exists "guru_write_nilai" on public.nilai;
create policy "portal_read_nilai" on public.nilai for select using (true);
create policy "guru_write_nilai" on public.nilai for all to authenticated using (true) with check (true);

drop policy if exists "portal_all_karya" on public.karya;
drop policy if exists "portal_read_karya" on public.karya;
drop policy if exists "guru_write_karya" on public.karya;
create policy "portal_read_karya" on public.karya for select using (true);
create policy "guru_write_karya" on public.karya for all to authenticated using (true) with check (true);

drop policy if exists "portal_all_info" on public.info;
drop policy if exists "portal_read_info" on public.info;
drop policy if exists "guru_write_info" on public.info;
create policy "portal_read_info" on public.info for select using (true);
create policy "guru_write_info" on public.info for all to authenticated using (true) with check (true);

-- Tambahkan modul interaktif Dampak Sosial Informatika (Informatika Kelas 12) jika belum ada
insert into public.materi (mapel, kelas, semester, urutan, judul, deskripsi, tag, link, image)
select
  'Informatika',
  'Kelas 12',
  'Semester 1',
  4,
  'Dampak sosial informatika',
  'yuk pelajari tentang dunia informatika di lingkup yang lebih luas di dunia nyata',
  'DSI',
  '#/materi/dsi',
  ''
where not exists (
  select 1 from public.materi
  where lower(mapel) = 'informatika'
    and lower(kelas) = 'kelas 12'
    and (upper(tag) = 'DSI' or lower(judul) = 'dampak sosial informatika')
);

-- Tabel skor latihan Ketik Cepat
create table if not exists public.ketik_cepat_scores (
  id bigserial primary key,
  client_id text unique,
  timestamp_label text default '',
  participant_name text not null,
  class_name text not null,
  mode text not null default 'id-common',
  mode_label text not null default 'Indonesia',
  duration integer not null default 60,
  wpm integer not null default 0,
  raw_wpm integer not null default 0,
  cpm integer not null default 0,
  accuracy numeric(5,1) not null default 100.0,
  correct_chars integer not null default 0,
  incorrect_chars integer not null default 0,
  correct_words integer not null default 0,
  incorrect_words integer not null default 0,
  peak_wpm integer not null default 0,
  created_at_ms bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_kc_wpm on public.ketik_cepat_scores (wpm desc, accuracy desc);

alter table public.ketik_cepat_scores enable row level security;
drop policy if exists "portal_read_kc" on public.ketik_cepat_scores;
drop policy if exists "portal_insert_kc" on public.ketik_cepat_scores;
drop policy if exists "guru_delete_kc" on public.ketik_cepat_scores;
create policy "portal_read_kc" on public.ketik_cepat_scores for select using (true);
create policy "portal_insert_kc" on public.ketik_cepat_scores for insert with check (true);
create policy "guru_delete_kc" on public.ketik_cepat_scores for delete to authenticated using (true);

-- Tabel pengajuan studi kasus Web & Aplikasi dari guru (Semester 2)
create table if not exists public.studi_kasus_guru (
  id bigserial primary key,
  nama_guru text not null check (char_length(trim(nama_guru)) > 0),
  nama_aplikasi text not null check (char_length(trim(nama_aplikasi)) > 0),
  deskripsi text not null check (char_length(trim(deskripsi)) > 0),
  fitur text not null check (char_length(trim(fitur)) > 0),
  status text not null default 'Menunggu Review',
  created_at timestamptz not null default now()
);

create index if not exists idx_studi_kasus_created on public.studi_kasus_guru (created_at desc);

alter table public.studi_kasus_guru enable row level security;
drop policy if exists "public_insert_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_read_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_update_studi_kasus" on public.studi_kasus_guru;
drop policy if exists "guru_delete_studi_kasus" on public.studi_kasus_guru;
create policy "public_insert_studi_kasus" on public.studi_kasus_guru for insert with check (true);
create policy "guru_read_studi_kasus" on public.studi_kasus_guru for select to authenticated using (true);
create policy "guru_update_studi_kasus" on public.studi_kasus_guru for update to authenticated using (true) with check (true);
create policy "guru_delete_studi_kasus" on public.studi_kasus_guru for delete to authenticated using (true);

-- Refresh schema cache PostgREST agar API langsung mengenali tabel baru
notify pgrst, 'reload schema';
`;

// ---------- Row Mappers (Supabase DB <-> Portal Item Format) ----------

function mapDbToMateri(r: Record<string, unknown>): MateriItem {
  return {
    id: Number(r.id),
    Mapel: String(r.mapel ?? ''),
    Kelas: normalizeKelas(String(r.kelas ?? '')),
    Semester: normalizeSemester(String(r.semester ?? '')),
    Urutan: String(r.urutan ?? 1),
    Judul: String(r.judul ?? ''),
    Deskripsi: String(r.deskripsi ?? ''),
    Tag: String(r.tag ?? ''),
    Link: String(r.link ?? ''),
    Image: String(r.image ?? ''),
  };
}

function mapMateriToDb(item: MateriItem, normalize = true) {
  const rawSemester = item.Semester || (item as Record<string, string>).semester || '';
  return {
    mapel: (item.Mapel || 'Informatika').trim(),
    kelas: normalize ? normalizeKelas(item.Kelas || 'Kelas 10') : (item.Kelas || '').trim(),
    semester: normalizeSemester(rawSemester),
    urutan: parseInt(String(item.Urutan || '1'), 10) || 1,
    judul: (item.Judul || '').trim(),
    deskripsi: (item.Deskripsi || '').trim(),
    tag: (item.Tag || '').trim(),
    link: (item.Link || '').trim(),
    image: (item.Image || '').trim(),
  };
}

function mapDbToItSkill(r: Record<string, unknown>): ItSkillItem {
  return {
    id: Number(r.id),
    Urutan: String(r.urutan ?? 1),
    Judul: String(r.judul ?? ''),
    Deskripsi: String(r.deskripsi ?? ''),
    Tag: String(r.tag ?? ''),
    Link: String(r.link ?? ''),
    Image: String(r.image ?? ''),
  };
}

function mapItSkillToDb(item: ItSkillItem) {
  return {
    urutan: parseInt(String(item.Urutan || '1'), 10) || 1,
    judul: (item.Judul || '').trim(),
    deskripsi: (item.Deskripsi || '').trim(),
    tag: (item.Tag || '').trim(),
    link: (item.Link || '').trim(),
    image: (item.Image || '').trim(),
  };
}

function mapDbToTugas(r: Record<string, unknown>): TugasItem {
  return {
    id: Number(r.id),
    Mapel: String(r.mapel ?? ''),
    Kelas: normalizeKelas(String(r.kelas ?? '')),
    Semester: normalizeSemester(String(r.semester ?? '')),
    Jenis: String(r.jenis ?? 'Tugas'),
    Judul: String(r.judul ?? ''),
    Deskripsi: String(r.deskripsi ?? ''),
    Status: String(r.status ?? ''),
    'Info Waktu': String(r.info_waktu ?? ''),
    Link: String(r.link ?? ''),
    Image: String(r.image ?? ''),
  };
}

function mapTugasToDb(item: TugasItem, normalize = true) {
  const rawJenis = (item.Jenis || 'Tugas').trim();
  const normalizedJenis =
    normalize && rawJenis.toLowerCase() === 'bahan'
      ? 'Bahan'
      : normalize && rawJenis.toLowerCase() === 'kuis'
        ? 'Kuis'
        : normalize && rawJenis.toLowerCase() === 'tugas'
          ? 'Tugas'
          : rawJenis || 'Tugas';
  const rawSemester = item.Semester || (item as Record<string, string>).semester || '';

  return {
    mapel: (item.Mapel || 'Informatika').trim(),
    kelas: normalize ? normalizeKelas(item.Kelas || 'Kelas 10') : (item.Kelas || '').trim(),
    semester: normalizeSemester(rawSemester),
    jenis: normalizedJenis,
    judul: (item.Judul || '').trim(),
    deskripsi: (item.Deskripsi || '').trim(),
    status: (item.Status || '').trim(),
    info_waktu: (item['Info Waktu'] || '').trim(),
    link: (item.Link || '').trim(),
    image: (item.Image || '').trim(),
  };
}

function mapDbToNilai(r: Record<string, unknown>): NilaiItem {
  return {
    id: Number(r.id),
    NISN: String(r.nisn ?? ''),
    Nama: String(r.nama ?? ''),
    Kelas: normalizeKelas(String(r.kelas ?? '')),
    Mapel: String(r.mapel ?? ''),
    Komponen: String(r.komponen ?? ''),
    Skor: String(r.skor ?? 0),
  };
}

function mapNilaiToDb(item: NilaiItem, normalize = true) {
  return {
    nisn: (item.NISN || '').trim(),
    nama: (item.Nama || '').trim(),
    kelas: normalize ? normalizeKelas(item.Kelas || 'Kelas 10') : (item.Kelas || '').trim(),
    mapel: (item.Mapel || 'Informatika').trim(),
    komponen: (item.Komponen || '').trim(),
    skor: parseInt(String(item.Skor || '0'), 10) || 0,
  };
}

function mapDbToKarya(r: Record<string, unknown>): KaryaItem {
  return {
    id: Number(r.id),
    Mapel: String(r.mapel ?? ''),
    Kategori: String(r.kategori ?? ''),
    Judul: String(r.judul ?? ''),
    Pembuat: String(r.pembuat ?? ''),
    Kelas: normalizeKelas(String(r.kelas ?? '')),
    Link: String(r.link ?? ''),
    Image: String(r.image ?? ''),
  };
}

function mapKaryaToDb(item: KaryaItem, normalize = true) {
  return {
    mapel: (item.Mapel || 'Informatika').trim(),
    kategori: (item.Kategori || '').trim(),
    judul: (item.Judul || '').trim(),
    pembuat: (item.Pembuat || '').trim(),
    kelas: normalize ? normalizeKelas(item.Kelas || 'Kelas 10') : (item.Kelas || '').trim(),
    link: (item.Link || '').trim(),
    image: (item.Image || '').trim(),
  };
}

function mapDbToInfo(r: Record<string, unknown>): InfoItem {
  return {
    id: Number(r.id),
    Jenis: String(r.jenis ?? ''),
    Judul: String(r.judul ?? ''),
    Deskripsi: String(r.deskripsi ?? ''),
    'Info Tambahan': String(r.info_tambahan ?? ''),
    Link: String(r.link ?? ''),
    Image: String(r.image ?? ''),
  };
}

function mapInfoToDb(item: InfoItem) {
  return {
    jenis: (item.Jenis || 'Pengumuman').trim(),
    judul: (item.Judul || '').trim(),
    deskripsi: (item.Deskripsi || '').trim(),
    info_tambahan: (item['Info Tambahan'] || '').trim(),
    link: (item.Link || '').trim(),
    image: (item.Image || '').trim(),
  };
}

function mapDbToKetikCepat(r: Record<string, unknown>): KetikCepatSheetItem & { id: number } {
  return {
    id: Number(r.id),
    nama: String(r.participant_name ?? ''),
    kelas: normalizeKelas(String(r.class_name ?? '')),
    skor: String(r.wpm ?? 0),
    akurasi: String(r.accuracy ?? 100),
    mode: String(r.mode_label ?? 'Indonesia'),
    durasi: String(r.duration ?? 60),
    waktu: String(r.timestamp_label ?? ''),
  };
}

function mapKetikCepatToDb(item: KetikCepatSheetItem, normalize = true) {
  const rawName = (item.nama || item.Nama || 'Peserta').trim();
  const rawClass = (item.kelas || item.Kelas || '-').trim();
  const rawWpm = (item.skor || item.Skor || item.wpm || item.WPM || '0').toString();
  const wpm = Math.max(0, parseInt(rawWpm.replace(/[^\d-]/g, ''), 10) || 0);
  const acc = Math.min(
    100,
    Math.max(0, parseFloat(String(item.akurasi || '100').replace('%', '')) || 100)
  );
  const duration = parseInt(String(item.durasi || '60').replace(/[^\d]/g, ''), 10) || 60;
  const nowStr =
    (item.waktu || '').trim() ||
    new Date().toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  return {
    client_id: `dash-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp_label: nowStr,
    participant_name: rawName,
    class_name: normalize ? normalizeKelas(rawClass) : rawClass,
    mode: 'id-common',
    mode_label: (item.mode || 'Indonesia').trim(),
    duration,
    wpm,
    raw_wpm: wpm,
    cpm: wpm * 5,
    accuracy: Number(acc.toFixed(1)),
    correct_chars: 0,
    incorrect_chars: 0,
    correct_words: 0,
    incorrect_words: 0,
    peak_wpm: wpm,
    created_at_ms: Date.now(),
  };
}

// ---------- Fetch & Dual-Source Loader ----------

async function fetchSupabaseTable<T>(
  table: TableName,
  mapper: (r: Record<string, unknown>) => T
): Promise<{ exists: boolean; rows: T[]; error?: string }> {
  const query =
    table === 'materi' || table === 'it_skills'
      ? supabase.from(table).select('*').order('urutan', { ascending: true }).order('id', { ascending: true })
      : table === 'ketik_cepat_scores'
        ? supabase.from(table).select('*').order('wpm', { ascending: false }).order('id', { ascending: false })
        : supabase.from(table).select('*').order('id', { ascending: true });

  const { data, error } = await query;
  if (error) {
    return { exists: false, rows: [], error: error.message };
  }
  return {
    exists: true,
    rows: (data || []).map((row) => mapper(row as Record<string, unknown>)),
  };
}

export async function loadPortalData(): Promise<PortalLoadResult> {
  const [sbMateri, sbItSkills, sbTugas, sbNilai, sbKarya, sbInfo] = await Promise.all([
    fetchSupabaseTable('materi', mapDbToMateri),
    fetchSupabaseTable('it_skills', mapDbToItSkill),
    fetchSupabaseTable('tugas', mapDbToTugas),
    fetchSupabaseTable('nilai', mapDbToNilai),
    fetchSupabaseTable('karya', mapDbToKarya),
    fetchSupabaseTable('info', mapDbToInfo),
  ]);

  const needSheetFallback =
    !sbMateri.exists ||
    sbMateri.rows.length === 0 ||
    !sbTugas.exists ||
    sbTugas.rows.length === 0 ||
    !sbNilai.exists ||
    sbNilai.rows.length === 0 ||
    !sbKarya.exists ||
    sbKarya.rows.length === 0 ||
    !sbInfo.exists ||
    sbInfo.rows.length === 0;

  let shMateri: MateriItem[] | null = null;
  let shTugas: TugasItem[] | null = null;
  let shNilai: NilaiItem[] | null = null;
  let shKarya: KaryaItem[] | null = null;
  let shInfo: InfoItem[] | null = null;

  if (needSheetFallback) {
    [shMateri, shTugas, shNilai, shKarya, shInfo] = await Promise.all([
      !sbMateri.exists || sbMateri.rows.length === 0 ? fetchSheet<MateriItem>(SHEET_URLS.materi) : Promise.resolve(null),
      !sbTugas.exists || sbTugas.rows.length === 0 ? fetchSheet<TugasItem>(SHEET_URLS.tugas) : Promise.resolve(null),
      !sbNilai.exists || sbNilai.rows.length === 0 ? fetchSheet<NilaiItem>(SHEET_URLS.nilai) : Promise.resolve(null),
      !sbKarya.exists || sbKarya.rows.length === 0 ? fetchSheet<KaryaItem>(SHEET_URLS.karya) : Promise.resolve(null),
      !sbInfo.exists || sbInfo.rows.length === 0 ? fetchSheet<InfoItem>(SHEET_URLS.info) : Promise.resolve(null),
    ]);
  }

  const pick = <T,>(
    sb: { exists: boolean; rows: T[] },
    sh: T[] | null
  ): { items: T[]; mode: DataSourceMode } => {
    if (sb.exists && sb.rows.length > 0) return { items: sb.rows, mode: 'supabase' };
    if (sh && sh.length > 0) return { items: sh, mode: 'sheets' };
    if (sb.exists) return { items: sb.rows, mode: 'supabase' };
    return { items: [], mode: 'empty' };
  };

  const rMateri = pick(sbMateri, shMateri);

  const normalizedMateriItems: MateriItem[] = rMateri.items.map((m) => ({
    ...m,
    Semester: normalizeSemester(m.Semester || (m as Record<string, string>).semester),
  }));

  const hasDsiModule = normalizedMateriItems.some(
    (m) =>
      m.Mapel === DSI_MODULE_META.mapel &&
      normalizeKelas(m.Kelas || '') === DSI_MODULE_META.kelas &&
      (m.Tag?.toUpperCase() === DSI_MODULE_META.tag ||
        m.Judul?.trim().toLowerCase() === DSI_MODULE_META.judul.toLowerCase() ||
        isDsiMateriLink(m.Link))
  );

  const mergedMateri: MateriItem[] = hasDsiModule
    ? normalizedMateriItems.map((m) => {
        const isDsiRow =
          m.Mapel === DSI_MODULE_META.mapel &&
          normalizeKelas(m.Kelas || '') === DSI_MODULE_META.kelas &&
          (m.Tag?.toUpperCase() === DSI_MODULE_META.tag ||
            m.Judul?.trim().toLowerCase() === DSI_MODULE_META.judul.toLowerCase() ||
            isDsiMateriLink(m.Link));
        if (!isDsiRow) return m;
        return {
          ...m,
          Semester: m.Semester || DSI_MODULE_META.semester,
          Link: m.Link && m.Link.trim() ? m.Link : DSI_MODULE_META.link,
        };
      })
    : [
        ...normalizedMateriItems,
        {
          Mapel: DSI_MODULE_META.mapel,
          Kelas: DSI_MODULE_META.kelas,
          Semester: DSI_MODULE_META.semester,
          Urutan: DSI_MODULE_META.urutan,
          Judul: DSI_MODULE_META.judul,
          Deskripsi: DSI_MODULE_META.deskripsi,
          Tag: DSI_MODULE_META.tag,
          Link: DSI_MODULE_META.link,
          Image: '',
        },
      ];

  const rItSkills = sbItSkills.exists
    ? { items: sbItSkills.rows, mode: 'supabase' as DataSourceMode }
    : { items: [] as ItSkillItem[], mode: 'empty' as DataSourceMode };
  const rTugas = pick(sbTugas, shTugas);
  const normalizedTugasItems: TugasItem[] = rTugas.items.map((t) => ({
    ...t,
    Semester: normalizeSemester(t.Semester || (t as Record<string, string>).semester),
  }));
  const rNilai = pick(sbNilai, shNilai);
  const rKarya = pick(sbKarya, shKarya);
  const rInfo = pick(sbInfo, shInfo);

  return {
    materi: mergedMateri,
    itSkills: rItSkills.items,
    tugas: normalizedTugasItems,
    nilai: rNilai.items,
    karya: rKarya.items,
    info: rInfo.items,
    sources: {
      materi: rMateri.mode,
      it_skills: rItSkills.mode,
      tugas: rTugas.mode,
      nilai: rNilai.mode,
      karya: rKarya.mode,
      info: rInfo.mode,
    },
  };
}

// ---------- Check Supabase Table Availability ----------

export async function checkSupabaseTables(): Promise<TableStatus[]> {
  const tables: TableName[] = [
    'materi',
    'it_skills',
    'tugas',
    'nilai',
    'karya',
    'info',
    'ketik_cepat_scores',
  ];
  return Promise.all(
    tables.map(async (table) => {
      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });
      if (error) {
        return {
          table,
          exists: false,
          count: 0,
          error: error.message,
        };
      }
      return {
        table,
        exists: true,
        count: count ?? 0,
      };
    })
  );
}

export async function checkSemesterColumns(): Promise<{
  materi: boolean;
  tugas: boolean;
}> {
  const [mRes, tRes] = await Promise.all([
    supabase.from('materi').select('semester').limit(1),
    supabase.from('tugas').select('semester').limit(1),
  ]);
  return {
    materi: !mRes.error,
    tugas: !tRes.error,
  };
}

// ---------- Spreadsheet Analyzer ----------

const SHEET_URL_BY_TABLE: Record<SheetTableName, string> = {
  materi: SHEET_URLS.materi,
  tugas: SHEET_URLS.tugas,
  nilai: SHEET_URLS.nilai,
  karya: SHEET_URLS.karya,
  info: SHEET_URLS.info,
  ketik_cepat_scores: SHEET_URLS.ketikCepat,
};

export async function analyzeSpreadsheetData(): Promise<SheetTableAnalysis[]> {
  const tables: SheetTableName[] = [
    'materi',
    'tugas',
    'nilai',
    'karya',
    'info',
    'ketik_cepat_scores',
  ];
  return Promise.all(
    tables.map(async (table) => {
      const rows =
        (await fetchSheet<Record<string, string>>(SHEET_URL_BY_TABLE[table])) || [];
      const headers = rows.length ? Object.keys(rows[0]) : [];
      const emptyCounts: Record<string, number> = {};
      headers.forEach((h) => {
        emptyCounts[h] = rows.filter((r) => !r[h] || !r[h].trim()).length;
      });

      const distinctValues: Record<string, string[]> = {};
      ['Mapel', 'Kelas', 'kelas', 'Semester', 'semester', 'Jenis', 'Status', 'Kategori'].forEach((col) => {
        if (headers.includes(col)) {
          distinctValues[col] = Array.from(
            new Set(rows.map((r) => (r[col] || '').trim()))
          );
        }
      });

      const anomalies: string[] = [];
      if ((table === 'materi' || table === 'tugas') && !headers.includes('Semester') && !headers.includes('semester')) {
        anomalies.push(
          'Kolom "Semester" belum ada di sheet; seluruh data otomatis dikelompokkan ke "Semester 1" saat migrasi.'
        );
      }
      if (headers.includes('Kelas')) {
        const nonStandardKelas = distinctValues['Kelas']?.filter(
          (k) => k && k !== normalizeKelas(k)
        );
        if (nonStandardKelas?.length) {
          anomalies.push(
            `Penulisan Kelas tidak konsisten (${nonStandardKelas.join(', ')}) — akan dinormalisasi saat migrasi.`
          );
        }
      }
      if (table === 'tugas' && emptyCounts['Status'] === rows.length && rows.length > 0) {
        anomalies.push(
          'Semua baris Status kosong; portal otomatis membacanya sebagai "Belum dikerjakan".'
        );
      }
      if (table === 'tugas' && distinctValues['Jenis']?.includes('bahan')) {
        anomalies.push(
          'Kolom Jenis berisi nilai huruf kecil ("bahan") selain "Tugas".'
        );
      }
      if (table === 'karya' && emptyCounts['Pembuat'] > 0) {
        anomalies.push(`${emptyCounts['Pembuat']} dari ${rows.length} karya belum memiliki nama Pembuat.`);
      }
      if (table === 'info' && emptyCounts['Info Tambahan'] === rows.length && rows.length > 0) {
        anomalies.push('Kolom "Info Tambahan" seluruhnya kosong.');
      }
      if (table === 'nilai' && rows.length <= 1) {
        anomalies.push('Tab Nilai saat ini baru berisi 1 data contoh (NISN 3312001).');
      }
      if (table === 'ketik_cepat_scores' && rows.length === 0) {
        anomalies.push(
          'Spreadsheet Ketik Cepat (kolom: nama, kelas, skor) terhubung dan siap menerima/menampilkan data.'
        );
      }

      return {
        table,
        rowCount: rows.length,
        headers,
        emptyCounts,
        distinctValues,
        anomalies,
        rows,
      };
    })
  );
}

// ---------- Migration (Google Sheets -> Supabase) ----------

function isMissingSemesterColumnError(msg?: string): boolean {
  if (!msg) return false;
  return /semester/i.test(msg) && /(column|schema cache|not find)/i.test(msg);
}

function stripSemester(row: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...row };
  delete copy.semester;
  return copy;
}

export async function migrateTableToSupabase(
  table: TableName,
  rows: Record<string, string>[],
  options: { replaceExisting: boolean; normalize: boolean }
): Promise<{ inserted: number; error?: string }> {
  if (options.replaceExisting) {
    const { error: delError } = await supabase.from(table).delete().gte('id', 0);
    if (delError) {
      return { inserted: 0, error: delError.message };
    }
  }

  if (!rows.length) return { inserted: 0 };

  let payload: Record<string, unknown>[] = [];
  if (table === 'materi') payload = rows.map((r) => mapMateriToDb(r as MateriItem, options.normalize));
  else if (table === 'tugas') payload = rows.map((r) => mapTugasToDb(r as TugasItem, options.normalize));
  else if (table === 'nilai') payload = rows.map((r) => mapNilaiToDb(r as NilaiItem, options.normalize));
  else if (table === 'karya') payload = rows.map((r) => mapKaryaToDb(r as KaryaItem, options.normalize));
  else if (table === 'info') payload = rows.map((r) => mapInfoToDb(r as InfoItem));
  else if (table === 'ketik_cepat_scores') {
    payload = rows.map((r) => mapKetikCepatToDb(r as KetikCepatSheetItem, options.normalize));
  }

  const BATCH = 50;
  let inserted = 0;
  for (let i = 0; i < payload.length; i += BATCH) {
    const chunk = payload.slice(i, i + BATCH);
    let { error } = await supabase.from(table).insert(chunk);
    if (
      error &&
      (table === 'materi' || table === 'tugas') &&
      isMissingSemesterColumnError(error.message) &&
      chunk.every((c) => c.semester !== 'Semester 2')
    ) {
      const retry = await supabase.from(table).insert(chunk.map(stripSemester));
      error = retry.error;
    }
    if (error) {
      return { inserted, error: error.message };
    }
    inserted += chunk.length;
  }

  return { inserted };
}

// ---------- Direct Supabase CRUD for Dashboard ----------

export async function fetchSupabaseRowsDirect(table: TableName) {
  if (table === 'materi') return fetchSupabaseTable('materi', mapDbToMateri);
  if (table === 'it_skills') return fetchSupabaseTable('it_skills', mapDbToItSkill);
  if (table === 'tugas') return fetchSupabaseTable('tugas', mapDbToTugas);
  if (table === 'nilai') return fetchSupabaseTable('nilai', mapDbToNilai);
  if (table === 'karya') return fetchSupabaseTable('karya', mapDbToKarya);
  if (table === 'ketik_cepat_scores') {
    return fetchSupabaseTable('ketik_cepat_scores', mapDbToKetikCepat);
  }
  return fetchSupabaseTable('info', mapDbToInfo);
}

export async function createSupabaseRow(
  table: TableName,
  item:
    | MateriItem
    | ItSkillItem
    | TugasItem
    | NilaiItem
    | KaryaItem
    | InfoItem
    | KetikCepatSheetItem
): Promise<{ error?: string }> {
  let payload: Record<string, unknown>;
  if (table === 'materi') payload = mapMateriToDb(item as MateriItem, true);
  else if (table === 'it_skills') payload = mapItSkillToDb(item as ItSkillItem);
  else if (table === 'tugas') payload = mapTugasToDb(item as TugasItem, true);
  else if (table === 'nilai') payload = mapNilaiToDb(item as NilaiItem, true);
  else if (table === 'karya') payload = mapKaryaToDb(item as KaryaItem, true);
  else if (table === 'ketik_cepat_scores') {
    payload = mapKetikCepatToDb(item as KetikCepatSheetItem, true);
  } else payload = mapInfoToDb(item as InfoItem);

  let { error } = await supabase.from(table).insert(payload);
  if (error && (table === 'materi' || table === 'tugas') && isMissingSemesterColumnError(error.message)) {
    if (payload.semester === 'Semester 2') {
      return {
        error:
          'Kolom "semester" belum ada di Supabase. Jalankan "Salin SQL Kolom Semester" di Supabase SQL Editor terlebih dahulu sebelum menyimpan data Semester 2.',
      };
    }
    const retry = await supabase.from(table).insert(stripSemester(payload));
    error = retry.error;
  }
  return { error: error?.message };
}

export async function updateSupabaseRow(
  table: TableName,
  id: number,
  item:
    | MateriItem
    | ItSkillItem
    | TugasItem
    | NilaiItem
    | KaryaItem
    | InfoItem
    | KetikCepatSheetItem
): Promise<{ error?: string }> {
  let payload: Record<string, unknown>;
  if (table === 'materi') payload = mapMateriToDb(item as MateriItem, true);
  else if (table === 'it_skills') payload = mapItSkillToDb(item as ItSkillItem);
  else if (table === 'tugas') payload = mapTugasToDb(item as TugasItem, true);
  else if (table === 'nilai') payload = mapNilaiToDb(item as NilaiItem, true);
  else if (table === 'karya') payload = mapKaryaToDb(item as KaryaItem, true);
  else if (table === 'ketik_cepat_scores') {
    const mapped = mapKetikCepatToDb(item as KetikCepatSheetItem, true);
    payload = {
      participant_name: mapped.participant_name,
      class_name: mapped.class_name,
      wpm: mapped.wpm,
      raw_wpm: mapped.raw_wpm,
      cpm: mapped.cpm,
      accuracy: mapped.accuracy,
      mode_label: mapped.mode_label,
      duration: mapped.duration,
      timestamp_label: mapped.timestamp_label,
    };
  } else payload = mapInfoToDb(item as InfoItem);

  let { error } = await supabase.from(table).update(payload).eq('id', id);
  if (error && (table === 'materi' || table === 'tugas') && isMissingSemesterColumnError(error.message)) {
    if (payload.semester === 'Semester 2') {
      return {
        error:
          'Kolom "semester" belum ada di Supabase. Jalankan "Salin SQL Kolom Semester" di Supabase SQL Editor terlebih dahulu sebelum memindahkan data ke Semester 2.',
      };
    }
    const retry = await supabase.from(table).update(stripSemester(payload)).eq('id', id);
    error = retry.error;
  }
  return { error: error?.message };
}

export async function deleteSupabaseRow(
  table: TableName,
  id: number
): Promise<{ error?: string }> {
  const { error } = await supabase.from(table).delete().eq('id', id);
  return { error: error?.message };
}

export async function bulkInsertNilaiRows(
  items: NilaiItem[]
): Promise<{ inserted: number; error?: string }> {
  if (items.length === 0) return { inserted: 0 };

  const payloads = items.map((item) => mapNilaiToDb(item, true));
  const chunkSize = 50;
  let inserted = 0;

  for (let i = 0; i < payloads.length; i += chunkSize) {
    const chunk = payloads.slice(i, i + chunkSize);
    const { error } = await supabase.from('nilai').insert(chunk);
    if (error) {
      return { inserted, error: error.message };
    }
    inserted += chunk.length;
  }

  return { inserted };
}

// ---------- Pengajuan Studi Kasus Guru (Semester 2) ----------

function isMissingTableError(message?: string): boolean {
  const lower = (message || '').toLowerCase();
  return (
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    lower.includes('schema cache') ||
    lower.includes('pgrst205')
  );
}

export async function submitStudiKasusGuru(
  input: Pick<StudiKasusGuruItem, 'nama_guru' | 'nama_aplikasi' | 'deskripsi' | 'fitur'>
): Promise<{ ok: boolean; error?: string; tableMissing?: boolean }> {
  const nama_guru = input.nama_guru.trim().slice(0, 120);
  const nama_aplikasi = input.nama_aplikasi.trim().slice(0, 160);
  const deskripsi = input.deskripsi.trim().slice(0, 2000);
  const fitur = input.fitur.trim().slice(0, 2000);

  if (!nama_guru || !nama_aplikasi || !deskripsi || !fitur) {
    return { ok: false, error: 'Mohon lengkapi seluruh kolom yang wajib diisi.' };
  }

  const { error } = await supabase.from('studi_kasus_guru').insert({
    nama_guru,
    nama_aplikasi,
    deskripsi,
    fitur,
    status: 'Menunggu Review',
  });

  if (error) {
    const missing = isMissingTableError(error.message);
    return {
      ok: false,
      tableMissing: missing,
      error: missing
        ? 'Tabel pengajuan di Supabase belum diaktifkan. Mohon hubungi admin ICT untuk menjalankan SQL tabel studi_kasus_guru di Supabase SQL Editor.'
        : `Gagal menyimpan pengajuan: ${error.message}`,
    };
  }

  return { ok: true };
}

export async function fetchStudiKasusGuru(): Promise<{
  exists: boolean;
  rows: StudiKasusGuruItem[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('studi_kasus_guru')
    .select('id, nama_guru, nama_aplikasi, deskripsi, fitur, status, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error.message)) {
      return { exists: false, rows: [], error: error.message };
    }
    return { exists: true, rows: [], error: error.message };
  }

  const rows: StudiKasusGuruItem[] = (data || []).map((r) => ({
    id: Number(r.id),
    nama_guru: String(r.nama_guru ?? ''),
    nama_aplikasi: String(r.nama_aplikasi ?? ''),
    deskripsi: String(r.deskripsi ?? ''),
    fitur: String(r.fitur ?? ''),
    status: (String(r.status || 'Menunggu Review') as StudiKasusStatus),
    created_at: r.created_at ? String(r.created_at) : undefined,
  }));

  return { exists: true, rows };
}

export async function updateStudiKasusStatus(
  id: number,
  status: StudiKasusStatus
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from('studi_kasus_guru')
    .update({ status })
    .eq('id', id);
  return { error: error?.message };
}

export async function deleteStudiKasusGuru(id: number): Promise<{ error?: string }> {
  const { error } = await supabase.from('studi_kasus_guru').delete().eq('id', id);
  return { error: error?.message };
}


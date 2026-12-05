import type { WordMode } from '../types/ketikCepat';

export interface WordModeConfig {
  id: WordMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const WORD_MODES: WordModeConfig[] = [
  {
    id: 'id-common',
    label: 'Bahasa Indonesia (Umum)',
    shortLabel: 'Indonesia',
    description: '200 kata sehari-hari bahasa Indonesia untuk kecepatan ritme dasar.',
  },
  {
    id: 'id-advanced',
    label: 'Bahasa Indonesia (Lanjutan)',
    shortLabel: 'ID Lanjutan',
    description: 'Kosakata berimbuhan dan kata panjang untuk ketahanan jari.',
  },
  {
    id: 'en-common',
    label: 'English (Top 200)',
    shortLabel: 'English',
    description: '200 kata bahasa Inggris paling sering muncul bergaya 10FastFingers.',
  },
  {
    id: 'code-syntax',
    label: 'Pemrograman & Simbol',
    shortLabel: 'Kode',
    description: 'Kata kunci pemrograman dan simbol ringan untuk akurasi teknis.',
  },
];

const ID_COMMON_WORDS: string[] = [
  'yang', 'dan', 'di', 'itu', 'dengan', 'untuk', 'tidak', 'ini', 'dari', 'dalam',
  'akan', 'pada', 'juga', 'saya', 'ke', 'karena', 'tersebut', 'bisa', 'ada', 'mereka',
  'lebih', 'sudah', 'atau', 'saat', 'oleh', 'seperti', 'kita', 'kamu', 'dia', 'kami',
  'tahun', 'hari', 'orang', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'banyak',
  'semua', 'harus', 'dapat', 'hanya', 'tetapi', 'namun', 'jika', 'kalau', 'ketika', 'sedang',
  'masih', 'belum', 'pernah', 'sangat', 'sekali', 'paling', 'besar', 'kecil', 'panjang', 'pendek',
  'baru', 'lama', 'baik', 'buruk', 'benar', 'salah', 'cepat', 'lambat', 'mudah', 'sulit',
  'tinggi', 'rendah', 'dekat', 'jauh', 'atas', 'bawah', 'depan', 'belakang', 'kiri', 'kanan',
  'rumah', 'sekolah', 'kelas', 'meja', 'kursi', 'buku', 'kertas', 'pena', 'papan', 'layar',
  'komputer', 'jaringan', 'data', 'angka', 'huruf', 'kata', 'kalimat', 'cerita', 'suara', 'gambar',
  'waktu', 'pagi', 'siang', 'sore', 'malam', 'minggu', 'bulan', 'jam', 'menit', 'detik',
  'kerja', 'belajar', 'baca', 'tulis', 'hitung', 'ketik', 'lihat', 'dengar', 'cari', 'temu',
  'ambil', 'beri', 'kirim', 'simpan', 'buka', 'tutup', 'mulai', 'selesai', 'jalan', 'lari',
  'duduk', 'berdiri', 'masuk', 'keluar', 'naik', 'turun', 'datang', 'pergi', 'pulang', 'tinggal',
  'makan', 'minum', 'tidur', 'bangun', 'mandi', 'pakai', 'buat', 'ubah', 'hapus', 'tambah',
  'kurang', 'bagi', 'kali', 'sama', 'beda', 'mirip', 'cocok', 'tepat', 'jelas', 'terang',
  'gelap', 'panas', 'dingin', 'hangat', 'sejuk', 'bersih', 'rapi', 'kotor', 'ramai', 'sepi',
  'tenang', 'aman', 'kuat', 'lemah', 'sehat', 'sakit', 'senang', 'sedih', 'marah', 'takut',
  'berani', 'sabar', 'rajin', 'pintar', 'cerdas', 'kreatif', 'jujur', 'ramah', 'sopan', 'hebat',
  'teman', 'guru', 'siswa', 'anak', 'ayah', 'ibu', 'kakak', 'adik', 'keluarga', 'tetangga',
  'kota', 'desa', 'negara', 'dunia', 'bumi', 'langit', 'awan', 'hujan', 'angin', 'matahari',
];

const ID_ADVANCED_WORDS: string[] = [
  'mengembangkan', 'bertanggung', 'produktivitas', 'teknologi', 'informasi', 'komunikasi', 'pendidikan',
  'pembelajaran', 'perpustakaan', 'laboratorium', 'pengalaman', 'keterampilan', 'kecepatan', 'ketepatan',
  'konsentrasi', 'keseimbangan', 'perbandingan', 'penyelesaian', 'perencanaan', 'pelaksanaan',
  'pengawasan', 'pencatatan', 'pengolahan', 'penyimpanan', 'pertukaran', 'pembaruan', 'perbaikan',
  'pengaturan', 'penyesuaian', 'kemampuan', 'kebiasaan', 'keberhasilan', 'kesempatan', 'kemungkinan',
  'kebutuhan', 'kepentingan', 'kesehatan', 'keselamatan', 'kebersihan', 'kerjasama', 'persatuan',
  'masyarakat', 'lingkungan', 'pemerintah', 'peraturan', 'organisasi', 'administrasi', 'dokumentasi',
  'aplikasi', 'perangkat', 'elektronik', 'otomatis', 'sistematis', 'efektif', 'efisien', 'akurat',
  'konsisten', 'responsif', 'interaktif', 'kolaboratif', 'komprehensif', 'signifikan', 'fundamental',
  'potensial', 'maksimal', 'minimal', 'optimal', 'standar', 'kualitas', 'kuantitas', 'kapasitas',
  'struktur', 'prosedur', 'mekanisme', 'strategi', 'metode', 'analisis', 'evaluasi', 'verifikasi',
  'validasi', 'simulasi', 'visualisasi', 'grafik', 'statistik', 'peringkat', 'pencapaian', 'komitmen',
  'dedikasi', 'disiplin', 'integritas', 'kreativitas', 'inovasi', 'solusi', 'tantangan', 'hambatan',
  'pencarian', 'penulisan', 'pengetikan', 'pemeriksaan', 'pengukuran', 'perhitungan', 'perkembangan',
  'pertumbuhan', 'perubahan', 'persiapan', 'perjalanan', 'pengiriman', 'penerimaan', 'penghargaan',
];

const EN_COMMON_WORDS: string[] = [
  'the', 'be', 'of', 'and', 'a', 'to', 'in', 'he', 'have', 'it',
  'that', 'for', 'they', 'with', 'as', 'not', 'on', 'she', 'at', 'by',
  'this', 'we', 'you', 'do', 'but', 'from', 'or', 'which', 'one', 'would',
  'all', 'will', 'there', 'say', 'who', 'make', 'when', 'can', 'more', 'if',
  'no', 'man', 'out', 'other', 'so', 'what', 'time', 'up', 'go', 'about',
  'than', 'into', 'could', 'state', 'only', 'new', 'year', 'some', 'take', 'come',
  'these', 'know', 'see', 'use', 'get', 'like', 'then', 'first', 'any', 'work',
  'now', 'may', 'such', 'give', 'over', 'think', 'most', 'even', 'find', 'day',
  'also', 'after', 'way', 'many', 'must', 'look', 'before', 'great', 'back', 'through',
  'long', 'where', 'much', 'should', 'well', 'people', 'down', 'own', 'just', 'because',
  'good', 'each', 'those', 'feel', 'seem', 'how', 'high', 'too', 'place', 'little',
  'world', 'very', 'still', 'nation', 'hand', 'old', 'life', 'tell', 'write', 'become',
  'here', 'show', 'house', 'both', 'between', 'need', 'mean', 'call', 'develop', 'under',
  'last', 'right', 'move', 'thing', 'general', 'school', 'never', 'same', 'another', 'begin',
  'while', 'number', 'part', 'turn', 'real', 'leave', 'might', 'want', 'point', 'form',
  'off', 'child', 'few', 'small', 'since', 'against', 'ask', 'late', 'home', 'interest',
  'large', 'person', 'end', 'open', 'public', 'follow', 'during', 'present', 'without', 'again',
  'hold', 'govern', 'around', 'possible', 'head', 'consider', 'word', 'program', 'problem', 'however',
  'lead', 'system', 'set', 'order', 'eye', 'plan', 'run', 'keep', 'face', 'fact',
  'group', 'play', 'stand', 'increase', 'early', 'course', 'change', 'help', 'line', 'city',
];

const CODE_SYNTAX_WORDS: string[] = [
  'const', 'let', 'function', 'return', 'import', 'export', 'default', 'async', 'await', 'try',
  'catch', 'finally', 'if', 'else', 'switch', 'case', 'break', 'continue', 'for', 'while',
  'true', 'false', 'null', 'undefined', 'typeof', 'interface', 'type', 'enum', 'class', 'extends',
  'implements', 'constructor', 'private', 'public', 'readonly', 'static', 'promise', 'resolve',
  'reject', 'array', 'object', 'string', 'number', 'boolean', 'record', 'partial', 'map()',
  'filter()', 'reduce()', 'forEach()', 'slice()', 'splice()', 'push()', 'trim()', 'split()',
  'join()', 'JSON.parse', 'fetch()', 'headers', 'status', 'response', 'request', 'params',
  'query', 'router', 'server', 'client', 'socket', 'stream', 'buffer', 'index', 'length',
  'value', 'key', 'entries', 'values', 'error', 'debug', 'warn', 'throw', 'new', 'this',
  '=>', '===', '!==', '&&', '||', '??', '?.', '{}', '[]', '()', '<T>', 'void',
];

const POOLS: Record<WordMode, string[]> = {
  'id-common': ID_COMMON_WORDS,
  'id-advanced': ID_ADVANCED_WORDS,
  'en-common': EN_COMMON_WORDS,
  'code-syntax': CODE_SYNTAX_WORDS,
};

export function generateWordList(mode: WordMode, count = 240): string[] {
  const pool = POOLS[mode];
  const result: string[] = [];

  while (result.length < count) {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    for (const word of copy) {
      if (result.length >= count) break;
      if (result.length > 0 && result[result.length - 1] === word) continue;
      result.push(word);
    }
  }

  return result;
}

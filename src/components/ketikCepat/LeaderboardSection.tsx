import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, Search, Trash2, Trophy } from 'lucide-react';
import { downloadKetikCepatCsv } from '../../data/ketikCepatDb';
import type { ClassroomScore } from '../../types/ketikCepat';

interface LeaderboardSectionProps {
  scores: ClassroomScore[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onRequestClear: () => void;
}

const MAX_LEADERBOARD_ROWS = 15;

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  scores,
  isLoading,
  error,
  onRefresh,
  onRequestClear,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const topEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scores
      .filter((entry) => {
        if (!q) return true;
        return (
          entry.participantName.toLowerCase().includes(q) ||
          entry.className.toLowerCase().includes(q) ||
          entry.modeLabel.toLowerCase().includes(q)
        );
      })
      .slice(0, MAX_LEADERBOARD_ROWS);
  }, [scores, searchTerm]);

  return (
    <div className="kc-card">
      <div className="kc-lb-head">
        <div className="kc-lb-title-wrap">
          <span className="kc-lb-trophy" aria-hidden="true">
            <Trophy size={18} />
          </span>
          <div>
            <h3>Papan Peringkat 15 Besar Tercepat</h3>
            <p>
              Terhubung ke Spreadsheet skor (<code>nama, kelas, skor</code>) &amp; siap diunduh ke{' '}
              <code>DB-ketik_cepat.csv</code>
            </p>
          </div>
        </div>

        <div className="kc-lb-actions">
          <button
            type="button"
            onClick={() => downloadKetikCepatCsv(scores)}
            disabled={scores.length === 0}
            className="games-util-btn"
          >
            <Download size={14} aria-hidden="true" />
            <span>Unduh DB-ketik_cepat.csv</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="games-util-btn"
          >
            <RefreshCw
              size={14}
              className={isLoading ? 'kc-spin' : undefined}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>

          {scores.length > 0 ? (
            <button
              type="button"
              onClick={onRequestClear}
              className="kc-clear-btn"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Kosongkan</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="kc-lb-subbar">
        <span className="kc-lb-count-badge">
          Menampilkan {topEntries.length} dari {scores.length} catatan skor
        </span>
        <div className="kc-search-wrap">
          <Search size={15} className="kc-search-icon" aria-hidden="true" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, kelas, atau mode..."
            aria-label="Cari peserta di papan peringkat"
          />
        </div>
      </div>

      {error ? <div className="kc-lb-error">{error}</div> : null}

      {isLoading && scores.length === 0 ? (
        <div className="kc-lb-empty">Memuat papan peringkat 15 besar...</div>
      ) : topEntries.length === 0 ? (
        <div className="kc-lb-empty">
          <strong>Belum ada skor latihan yang tersimpan</strong>
          <p>
            Selesaikan satu sesi Ketik Cepat atau tambahkan baris pada spreadsheet skor — peringkat
            15 besar otomatis tampil di sini.
          </p>
        </div>
      ) : (
        <div className="kc-table-wrap">
          <table className="kc-table">
            <thead>
              <tr>
                <th>Peringkat</th>
                <th>Nama Peserta</th>
                <th>Kelas</th>
                <th>Mode</th>
                <th className="num">Skor (WPM)</th>
                <th className="num">Akurasi</th>
                <th className="num">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {topEntries.map((entry, idx) => (
                <tr key={entry.id} className={idx < 3 ? 'top-rank' : undefined}>
                  <td className="rank-col">
                    <span className={`kc-rank-badge r-${idx + 1}`}>#{idx + 1}</span>
                  </td>
                  <td className="name-col">{entry.participantName}</td>
                  <td>
                    <span className="kc-table-class">{entry.className}</span>
                  </td>
                  <td className="mode-col">
                    {entry.modeLabel} · {entry.duration}s
                  </td>
                  <td className="num wpm-col">{entry.wpm}</td>
                  <td className="num acc-col">{entry.accuracy.toFixed(1)}%</td>
                  <td className="num time-col">{entry.timestamp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

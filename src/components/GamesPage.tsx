import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Cpu,
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SILKY_EASE } from './SmoothMotion';
import { KetikCepatGame } from './ketikCepat/KetikCepatGame';

type NavPage = 'home' | 'materi' | 'it-skills' | 'games' | 'tugas' | 'nilai';
type SelectedGameId = 'eduquest' | 'ketik-cepat';

interface GamesPageProps {
  onNavigate: (page: NavPage) => void;
}

const GAME_CATALOG: Array<{
  id: SelectedGameId;
  title: string;
  kicker: string;
  description: string;
  logoSrc: string;
  logoAlt: string;
  badge: string;
}> = [
  {
    id: 'eduquest',
    title: 'EduQuest Adventure',
    kicker: 'Platformer 2D & Labirin',
    description:
      'Petualangan membersihkan Bug di Hutan Glitch, menaklukkan Labirin Virus, dan mengenal perangkat keras.',
    logoSrc: '/assets/aistudio/Logo_Petualangan_EduQuest_Ceria_362fce6e.png',
    logoAlt: 'Logo EduQuest Adventure',
    badge: '2 Dunia Seru',
  },
  {
    id: 'ketik-cepat',
    title: 'Ketik Cepat',
    kicker: 'Uji Kecepatan & Akurasi',
    description:
      'Latih kecepatan mengetik 10 jari (WPM), pantau grafik real-time, dan kejar papan peringkat 15 besar.',
    logoSrc: '/assets/aistudio/Ikon_Aplikasi_Ketik_Cepat_55aa5d0a.png',
    logoAlt: 'Logo Ketik Cepat',
    badge: '4 Mode · WPM',
  },
];

export function GamesPage({ onNavigate }: GamesPageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [selectedGame, setSelectedGame] = useState<SelectedGameId>('eduquest');
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({});
  const [gameKey, setGameKey] = useState(0);
  const [gameSrc, setGameSrc] = useState('/assets/games/eduquest-adventure.html');
  const [activeWorld, setActiveWorld] = useState<'title' | '1' | '2'>('title');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isExpanded]);

  const focusGameFrame = useCallback(() => {
    window.setTimeout(() => {
      iframeRef.current?.focus();
    }, 60);
  }, []);

  const launchWorld = useCallback(
    (world: '1' | '2') => {
      setActiveWorld(world);
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(
          {
            type: 'EDUQUEST_ACTION',
            action: world === '1' ? 'start_world_1' : 'start_world_2',
          },
          window.location.origin
        );
        focusGameFrame();
        return;
      }
      setGameSrc(`/assets/games/eduquest-adventure.html?world=${world}`);
      setGameKey((k) => k + 1);
      focusGameFrame();
    },
    [focusGameFrame]
  );

  const reloadGame = useCallback(() => {
    setActiveWorld('title');
    setGameSrc('/assets/games/eduquest-adventure.html');
    setGameKey((k) => k + 1);
    focusGameFrame();
  }, [focusGameFrame]);

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsExpanded(false);
      return;
    }

    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        focusGameFrame();
        return;
      } catch {
        // Fallback ke mode layar penuh CSS jika fullscreen API dibatasi iframe
      }
    }

    setIsExpanded((prev) => !prev);
    focusGameFrame();
  }, [focusGameFrame]);

  const fullActive = isFullscreen || isExpanded;
  const activeGameTitle =
    selectedGame === 'eduquest' ? 'EduQuest Adventure' : 'Ketik Cepat';

  return (
    <>
      <header className="subpage-hero">
        <div className="hero-stars" aria-hidden="true">
          <span className="star-dot s1" />
          <span className="star-dot s2" />
          <span className="star-dot s5" />
        </div>
        <div className="container subpage-hero-inner">
          <div className="subpage-breadcrumb">
            <button
              type="button"
              className="subpage-back-btn"
              onClick={() => onNavigate('home')}
            >
              ← Kembali ke Home
            </button>
            <span className="subpage-crumb-trail">
              Home · Games Edukasi · {activeGameTitle}
            </span>
          </div>
          <div className="eyebrow eyebrow-gold">Ruang Bermain &amp; Logika</div>
          <h1 className="subpage-title">Games edukasi informatika</h1>
          <p className="subpage-sub">
            Pilih permainan edukasi favoritmu: jelajahi dunia logika di{' '}
            <strong>EduQuest Adventure</strong> atau uji kecepatan &amp; akurasi mengetik 10 jari
            di <strong>Ketik Cepat</strong>.
          </p>

          <div className="subpage-switcher">
            <button
              type="button"
              className="subpage-pill"
              onClick={() => onNavigate('materi')}
            >
              📚 Materi
            </button>
            <button
              type="button"
              className="subpage-pill"
              onClick={() => onNavigate('it-skills')}
            >
              🛠️ IT Skills
            </button>
            <button
              type="button"
              className="subpage-pill active"
              onClick={() => onNavigate('games')}
            >
              🎮 Games
            </button>
            <button
              type="button"
              className="subpage-pill"
              onClick={() => onNavigate('tugas')}
            >
              📝 Tugas &amp; Kuis
            </button>
            <button
              type="button"
              className="subpage-pill"
              onClick={() => onNavigate('nilai')}
            >
              📊 Cek Nilai
            </button>
          </div>
        </div>
      </header>

      <section id="games" className="subpage-body games-section-body">
        <div className="container">
          {/* Pemilih Game dengan Logo Resmi */}
          <div className="games-catalog-grid" role="tablist" aria-label="Pilih Permainan Edukasi">
            {GAME_CATALOG.map((item) => {
              const isSelected = selectedGame === item.id;
              const imgFailed = Boolean(logoErrors[item.id]);

              return (
                <motion.button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedGame(item.id);
                    if (isExpanded) setIsExpanded(false);
                  }}
                  whileHover={{ y: -2, transition: { duration: 0.2, ease: SILKY_EASE } }}
                  whileTap={{ scale: 0.99 }}
                  className={`games-selector-card${isSelected ? ' active' : ''}`}
                >
                  <div className={`games-selector-logo ${item.id}`}>
                    {!imgFailed ? (
                      <img
                        src={item.logoSrc}
                        alt={item.logoAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setLogoErrors((prev) => ({ ...prev, [item.id]: true }))
                        }
                      />
                    ) : (
                      <span className="games-logo-fallback" aria-hidden="true">
                        {item.id === 'eduquest' ? (
                          <Gamepad2 size={32} />
                        ) : (
                          <Keyboard size={32} />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="games-selector-body">
                    <div className="games-selector-top">
                      <span className="games-selector-kicker">{item.kicker}</span>
                      <span className="games-selector-badge">{item.badge}</span>
                    </div>
                    <h2 className="games-selector-title">{item.title}</h2>
                    <p className="games-selector-desc">{item.description}</p>
                    <div className="games-selector-cta">
                      {isSelected ? (
                        <span className="games-active-pill">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>Sedang Dimainkan</span>
                        </span>
                      ) : (
                        <span className="games-play-link">Mainkan {item.title} →</span>
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {selectedGame === 'eduquest' ? (
              <motion.div
                key="game-eduquest"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: SILKY_EASE }}
              >
                {/* Toolbar kontrol cepat arena game */}
                <div className="games-toolbar">
                  <div className="games-toolbar-brand">
                    <Gamepad2 size={18} />
                    <div>
                      <strong>EduQuest Adventure</strong>
                      <span>Informatika SMP–SMA · Berpikir Komputasional</span>
                    </div>
                  </div>

                  <div className="games-toolbar-actions">
                    <div className="games-world-switch" role="group" aria-label="Pilih Dunia Game">
                      <button
                        type="button"
                        className={activeWorld === '1' ? 'active' : ''}
                        onClick={() => launchWorld('1')}
                      >
                        Dunia 1 · Hutan Glitch
                      </button>
                      <button
                        type="button"
                        className={activeWorld === '2' ? 'active' : ''}
                        onClick={() => launchWorld('2')}
                      >
                        Dunia 2 · Labirin Virus
                      </button>
                    </div>

                    <button
                      type="button"
                      className="games-util-btn"
                      onClick={reloadGame}
                      title="Muat ulang permainan ke menu awal"
                    >
                      <RotateCcw size={15} />
                      <span>Muat Ulang</span>
                    </button>

                    <button
                      type="button"
                      className="btn-primary games-fs-btn"
                      onClick={toggleFullscreen}
                    >
                      {fullActive ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                      <span>{fullActive ? 'Keluar Layar Penuh' : 'Layar Penuh'}</span>
                    </button>
                  </div>
                </div>

                {/* Viewport Game Interaktif */}
                <div
                  ref={stageRef}
                  className={`games-arena-stage${isExpanded ? ' is-expanded' : ''}`}
                >
                  {isExpanded ? (
                    <button
                      type="button"
                      className="games-exit-float"
                      onClick={() => setIsExpanded(false)}
                    >
                      <Minimize2 size={14} />
                      <span>Tutup Layar Penuh</span>
                    </button>
                  ) : null}

                  <iframe
                    ref={iframeRef}
                    key={gameKey}
                    src={gameSrc}
                    title="EduQuest Adventure — Petualangan Menjelajahi Dunia Logika"
                    allow="autoplay; fullscreen"
                    allowFullScreen
                    tabIndex={0}
                  />
                </div>

                {/* Ringkasan Misi & Panduan Kontrol */}
                <div className="games-info-grid">
                  <article className="games-info-card">
                    <div className="games-info-head">
                      <span className="games-info-icon navy">
                        <Bug size={18} />
                      </span>
                      <div>
                        <div className="games-info-kicker">Misi 01 · Platformer 2D &amp; A-S-D-F</div>
                        <h3>Dunia 1: Hutan Glitch &amp; Raja Bug</h3>
                      </div>
                    </div>
                    <p>
                      Lompati platform, kumpulkan seluruh <strong>Bug (+10 poin)</strong>, dan masuk ke{' '}
                      <strong>Portal Listrik Biru</strong>. Hadapi Raja Bug dengan menembak huruf{' '}
                      <strong>A · S · D · F</strong> tepat waktu!
                    </p>
                  </article>

                  <article className="games-info-card">
                    <div className="games-info-head">
                      <span className="games-info-icon emerald">
                        <ShieldAlert size={18} />
                      </span>
                      <div>
                        <div className="games-info-kicker">Misi 02 · Labirin &amp; Perangkat Keras</div>
                        <h3>Dunia 2: Labirin Virus &amp; Raja Malware</h3>
                      </div>
                    </div>
                    <p>
                      Kejar semua <strong>Virus Komputer</strong> yang berlarian di labirin untuk membuka
                      portal bos, lalu tangkap komponen perangkat keras (<strong>CPU, Monitor, Keyboard,
                      Mouse, RAM</strong>) dan hindari virus jatuh.
                    </p>
                  </article>

                  <article className="games-info-card">
                    <div className="games-info-head">
                      <span className="games-info-icon gold">
                        <Keyboard size={18} />
                      </span>
                      <div>
                        <div className="games-info-kicker">Kontrol PC &amp; Layar Sentuh</div>
                        <h3>Navigasi &amp; Shortcut</h3>
                      </div>
                    </div>
                    <ul className="games-key-list">
                      <li>
                        <code>← / →</code> atau <code>A / D</code> — Gerak kiri &amp; kanan (4 arah di
                        Labirin)
                      </li>
                      <li>
                        <code>Spasi / ↑ / W</code> — Lompat · <code>Esc</code> — Jeda permainan
                      </li>
                      <li>
                        <code>A · S · D · F</code> — Tembak jalur saat melawan Raja Bug (tombol sentuh
                        otomatis tersedia di HP)
                      </li>
                    </ul>
                  </article>

                  <article className="games-info-card">
                    <div className="games-info-head">
                      <span className="games-info-icon sky">
                        <Cpu size={18} />
                      </span>
                      <div>
                        <div className="games-info-kicker">Capaian Belajar</div>
                        <h3>Berpikir Komputasional</h3>
                      </div>
                    </div>
                    <p>
                      Melatih pengenalan pola, dekomposisi masalah, debugging program, serta membedakan
                      perangkat keras komputer dari ancaman malware melalui simulasi bermain.
                    </p>
                  </article>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="game-ketik-cepat"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: SILKY_EASE }}
              >
                <KetikCepatGame />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </>
  );
}

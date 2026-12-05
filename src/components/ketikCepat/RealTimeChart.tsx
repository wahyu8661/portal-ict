import React, { useMemo, useState } from 'react';
import type { TimelinePoint } from '../../types/ketikCepat';

interface RealTimeChartProps {
  timeline: TimelinePoint[];
  duration: number;
  isActive: boolean;
}

export const RealTimeChart: React.FC<RealTimeChartProps> = ({
  timeline,
  duration,
  isActive,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 760;
  const height = 210;
  const padLeft = 44;
  const padRight = 44;
  const padTop = 20;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { maxWpm, wpmPath, wpmAreaPath, accPath, points, xTicks } = useMemo(() => {
    const rawMax = timeline.reduce(
      (max, pt) => Math.max(max, pt.wpm, pt.rawWpm),
      40
    );
    const roundedMax = Math.ceil(rawMax / 20) * 20;
    const totalSpan = Math.max(
      duration,
      timeline.length > 0 ? timeline[timeline.length - 1].second : duration
    );

    const coords = timeline.map((pt) => {
      const x = padLeft + (pt.second / totalSpan) * plotW;
      const yWpm = padTop + plotH - (pt.wpm / roundedMax) * plotH;
      const yAcc = padTop + plotH - (pt.accuracy / 100) * plotH;
      return { ...pt, x, yWpm, yAcc };
    });

    const buildLine = (pts: Array<{ x: number; y: number }>) => {
      if (pts.length === 0) return '';
      return pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
    };

    const wpmLine = buildLine(coords.map((c) => ({ x: c.x, y: c.yWpm })));
    const accLine = buildLine(coords.map((c) => ({ x: c.x, y: c.yAcc })));

    let area = '';
    if (coords.length >= 2) {
      const first = coords[0];
      const last = coords[coords.length - 1];
      area = `${wpmLine} L ${last.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
    }

    const step = duration <= 30 ? 5 : duration <= 60 ? 10 : 20;
    const ticks: number[] = [];
    for (let t = 0; t <= duration; t += step) {
      ticks.push(t);
    }

    return {
      maxWpm: roundedMax,
      wpmPath: wpmLine,
      wpmAreaPath: area,
      accPath: accLine,
      points: coords,
      xTicks: ticks,
    };
  }, [timeline, duration, plotW, plotH]);

  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]
      : points.length > 0
        ? points[points.length - 1]
        : null;

  return (
    <div className="kc-card">
      <div className="kc-chart-head">
        <div>
          <h3>Grafik Kecepatan &amp; Akurasi Real-Time</h3>
          <p>Kurva WPM dan persentase akurasi diperbarui setiap detik saat Anda mengetik</p>
        </div>
        <div className="kc-chart-legend">
          <span className="kc-legend-item">
            <span className="kc-legend-line sky" aria-hidden="true" />
            <span>WPM{activePoint ? `: ${activePoint.wpm}` : ''}</span>
          </span>
          <span className="kc-legend-item">
            <span className="kc-legend-line dashed" aria-hidden="true" />
            <span>Akurasi{activePoint ? `: ${activePoint.accuracy.toFixed(1)}%` : ''}</span>
          </span>
          {activePoint ? (
            <span className="kc-legend-sec">Detik ke-{activePoint.second}</span>
          ) : null}
        </div>
      </div>

      {timeline.length === 0 ? (
        <div className="kc-chart-empty">
          <p>
            {isActive
              ? 'Mengumpulkan detik pertama pengetikan...'
              : 'Mulai mengetik pada kotak kata di atas untuk melihat grafik WPM dan akurasi secara langsung.'}
          </p>
        </div>
      ) : (
        <div className="kc-chart-svg-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="kc-chart-svg"
            role="img"
            aria-label="Grafik garis kecepatan WPM dan akurasi secara real-time"
          >
            <defs>
              <linearGradient id="kcWpmAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00A1E9" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#00A1E9" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              const wpmVal = Math.round(ratio * maxWpm);
              const accVal = Math.round(ratio * 100);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + plotW}
                    y2={y}
                    stroke="rgba(16, 35, 128, 0.1)"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#4C5885"
                    fontSize="10"
                    fontFamily="var(--mono)"
                  >
                    {wpmVal}
                  </text>
                  <text
                    x={padLeft + plotW + 8}
                    y={y + 4}
                    textAnchor="start"
                    fill="#047857"
                    fontSize="10"
                    fontFamily="var(--mono)"
                  >
                    {accVal}%
                  </text>
                </g>
              );
            })}

            {xTicks.map((tick) => {
              const x = padLeft + (tick / duration) * plotW;
              return (
                <text
                  key={tick}
                  x={x}
                  y={padTop + plotH + 18}
                  textAnchor="middle"
                  fill="#4C5885"
                  fontSize="10"
                  fontFamily="var(--mono)"
                >
                  {tick}s
                </text>
              );
            })}

            {wpmAreaPath ? <path d={wpmAreaPath} fill="url(#kcWpmAreaGrad)" /> : null}
            {accPath ? (
              <path
                d={accPath}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.2"
                strokeDasharray="4 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {wpmPath ? (
              <path
                d={wpmPath}
                fill="none"
                stroke="#102380"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {activePoint ? (
              <g>
                <line
                  x1={activePoint.x}
                  y1={padTop}
                  x2={activePoint.x}
                  y2={padTop + plotH}
                  stroke="rgba(16, 35, 128, 0.25)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.yWpm}
                  r="4.5"
                  fill="#00A1E9"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.yAcc}
                  r="4"
                  fill="#10B981"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
              </g>
            ) : null}

            {points.map((pt, idx) => (
              <rect
                key={pt.second}
                x={pt.x - Math.max(plotW / duration / 2, 6)}
                y={padTop}
                width={Math.max(plotW / duration, 12)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
};

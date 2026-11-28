import React from 'react';
import type { HudSnapshot } from '../game/types';

interface StyleRankCrestProps {
  hud: HudSnapshot;
}

interface RankVisualTheme {
  primary: string;
  secondary: string;
  glow: string;
  stylishTag?: string;
}

const RANK_THEMES: Record<string, RankVisualTheme> = {
  D: { primary: '#94a3b8', secondary: '#e2e8f0', glow: 'rgba(148,163,184,0.45)' },
  C: { primary: '#38bdf8', secondary: '#bae6fd', glow: 'rgba(56,189,248,0.55)' },
  B: { primary: '#4ade80', secondary: '#bbf7d0', glow: 'rgba(74,222,128,0.6)' },
  A: { primary: '#facc15', secondary: '#fef08a', glow: 'rgba(250,204,21,0.68)' },
  S: {
    primary: '#fb7185',
    secondary: '#fecdd3',
    glow: 'rgba(251,113,133,0.8)',
    stylishTag: 'STYLISH',
  },
  SS: {
    primary: '#f43f5e',
    secondary: '#fda4af',
    glow: 'rgba(244,63,94,0.9)',
    stylishTag: 'SMOKIN STYLISH!',
  },
  SSS: {
    primary: '#fde047',
    secondary: '#fb7185',
    glow: 'rgba(253,224,71,0.95)',
    stylishTag: 'STYLISH · ECLIPSE!!',
  },
};

const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const StyleRankCrest: React.FC<StyleRankCrestProps> = ({ hud }) => {
  const showStyleCrest = hud.comboCount > 0 || hud.stylePoints > 0 || hud.styleRank !== 'D';
  if (!showStyleCrest) return null;

  const rankTheme = RANK_THEMES[hud.styleRank] || RANK_THEMES.D;
  const styleProgress = Math.max(0, Math.min(1, hud.stylePoints / 100));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - styleProgress);
  const isTripleS = hud.styleRank === 'SSS';
  const isDoubleS = hud.styleRank === 'SS';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-16 sm:right-6 sm:top-20 z-20 flex flex-col items-end select-none"
    >
      <div className="relative flex items-center gap-2 sm:gap-3">
        {/* Rank Title & Stylish Callout */}
        <div className="flex flex-col items-end text-right">
          {rankTheme.stylishTag && (
            <span
              key={`tag-${hud.styleRank}`}
              className="animate-dmc-hit-pulse font-display font-black italic text-[11px] sm:text-sm tracking-[0.22em] uppercase"
              style={{
                color: rankTheme.secondary,
                textShadow: `0 0 12px ${rankTheme.glow}, 0 2px 4px rgba(0,0,0,0.9)`,
              }}
            >
              {rankTheme.stylishTag}
            </span>
          )}

          <span
            key={`title-${hud.styleRank}`}
            className="animate-dmc-hit-pulse font-display font-extrabold italic text-sm sm:text-xl tracking-[0.14em] uppercase leading-tight"
            style={{
              color: rankTheme.primary,
              textShadow: `0 0 14px ${rankTheme.glow}, 0 2px 6px rgba(0,0,0,0.95)`,
            }}
          >
            {hud.styleTitle}
          </span>

          {hud.comboCount > 0 && (
            <div
              key={hud.comboCount}
              className="animate-dmc-hit-pulse mt-0.5 flex items-baseline gap-1.5"
            >
              <span
                className="font-display font-black italic text-xl sm:text-3xl leading-none tabular-nums text-white"
                style={{
                  textShadow: `0 0 10px ${rankTheme.glow}, 0 2px 6px rgba(0,0,0,0.95)`,
                }}
              >
                {hud.comboCount}
              </span>
              <span className="font-display font-bold text-[10px] sm:text-xs tracking-[0.18em] text-[#e2e8f0] uppercase">
                {hud.comboCount === 1 ? 'HIT' : 'HITS'}
              </span>
            </div>
          )}

          {hud.lastMoveName && (
            <span className="mt-0.5 text-[10px] sm:text-xs font-mono-num uppercase tracking-wider text-[#cbd5e1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {hud.lastMoveName}
            </span>
          )}
        </div>

        {/* Circular Radial Style Gauge + Prominent Letter Grade */}
        <div className="relative flex items-center justify-center w-24 h-24 sm:w-32 sm:h-32 shrink-0">
          <svg
            viewBox="0 0 120 120"
            className="absolute inset-0 w-full h-full -rotate-90"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="dmcStyleArc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={rankTheme.secondary} />
                <stop offset="100%" stopColor={rankTheme.primary} />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="rgba(7, 8, 14, 0.72)"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="6"
            />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS + 7}
              fill="none"
              stroke={rankTheme.primary}
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="6 4"
            />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="url(#dmcStyleArc)"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              style={{
                transition: 'stroke-dashoffset 110ms linear',
                filter: `drop-shadow(0 0 6px ${rankTheme.glow})`,
              }}
            />
          </svg>

          <div
            key={hud.styleRank}
            className="animate-dmc-rank-slam relative flex items-center justify-center"
          >
            <span
              className={`font-display font-black italic leading-none tracking-tighter ${
                isTripleS
                  ? 'text-3xl sm:text-[2.6rem]'
                  : isDoubleS
                    ? 'text-4xl sm:text-5xl'
                    : 'text-5xl sm:text-6xl'
              }`}
              style={{
                backgroundImage: `linear-gradient(180deg, #ffffff 10%, ${rankTheme.secondary} 45%, ${rankTheme.primary} 100%)`,
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                filter: `drop-shadow(0 0 12px ${rankTheme.glow}) drop-shadow(0 3px 4px rgba(0,0,0,0.95))`,
              }}
            >
              {hud.styleRank}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

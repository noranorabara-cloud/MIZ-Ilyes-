import React, { useRef, useState } from 'react';
import { getUiCopy } from '../game/i18n/translations';
import type { HudSnapshot, InputAction, Language, WeaponId } from '../game/types';

interface TouchControlsProps {
  scale: number;
  opacity: number;
  language: Language;
  hud: HudSnapshot | null;
  onMove: (x: number, y: number) => void;
  onAction: (action: InputAction) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  scale,
  opacity,
  language,
  hud,
  onMove,
  onAction,
  onSelectWeapon,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const copy = getUiCopy(language);
  const clampedScale = Math.max(0.65, Math.min(1.45, scale || 1));
  const clampedOpacity = Math.max(0.3, Math.min(1, opacity || 0.88));
  const maxRadius = 46 * clampedScale;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const pressAction = (action: InputAction, e: React.PointerEvent) => {
    e.stopPropagation();
    setPressedKey(action);
    onAction(action);
  };

  const s = (px: number) => Math.round(px * clampedScale);
  const hit = (px: number) => Math.max(44, Math.round(px * clampedScale));

  const energy = hud?.energy ?? 0;
  const lockedOn = hud?.lockedOn ?? false;
  const activeWeapon = hud?.weapon ?? 'sword';
  const triggerActive = hud?.eclipseTriggerActive ?? false;

  const parryCd = hud?.parryCooldownPct ?? 0;
  const dodgeCd = hud?.dodgeCooldownPct ?? 0;
  const specialCd = hud?.specialCooldownPct ?? 0;
  const eclipseCd = hud?.eclipseTriggerCooldownPct ?? 0;

  const rightPad = 14;
  const bottomPad = 14;

  return (
    <div
      dir="ltr"
      style={{ opacity: clampedOpacity }}
      className="pointer-events-none fixed inset-0 z-30 select-none transition-opacity duration-150"
    >
      {/* === BOTTOM-LEFT: Sculpted Gothic Compass Virtual Stick + Lock-On === */}
      <div
        className="absolute"
        style={{ left: 14, bottom: bottomPad, width: s(208), height: s(174) }}
      >
        {/* Lock-On Jewel */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('lockOn', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchLock}
          style={{
            width: hit(48),
            height: hit(48),
            left: s(138),
            top: s(2),
            transform: pressedKey === 'lockOn' ? 'scale(0.9)' : 'scale(1)',
          }}
          className={`pointer-events-auto absolute rounded-xl border-2 flex flex-col items-center justify-center transition-transform touch-none shadow-[0_6px_20px_rgba(0,0,0,0.75)] ${
            lockedOn
              ? 'border-[#fb7185] bg-gradient-to-b from-[#4c0519]/95 to-[#1f0610]/95 shadow-[0_0_18px_rgba(225,29,72,0.7)]'
              : 'border-[#94a3b8]/55 bg-gradient-to-b from-[#161925]/92 to-[#090a10]/95'
          }`}
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-lg border border-white/15" />
          <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="7"
              fill="none"
              stroke={lockedOn ? '#fde047' : '#cbd5e1'}
              strokeWidth="1.8"
            />
            <path
              d="M12 2v4M12 18v4M2 12h4M18 12h4"
              stroke={lockedOn ? '#fde047' : '#cbd5e1'}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="12" cy="12" r="2.2" fill={lockedOn ? '#fb7185' : '#e2e8f0'} />
          </svg>
          <span className="text-[8px] font-bold tracking-wider text-white/90 leading-none mt-0.5">
            {copy.touchLock}
          </span>
        </button>

        {/* Movement Virtual Joystick */}
        <div
          ref={stickRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            stickPointerId.current = e.pointerId;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (stickPointerId.current === e.pointerId) {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (stickPointerId.current === e.pointerId) resetStick();
          }}
          onPointerCancel={(e) => {
            if (stickPointerId.current === e.pointerId) resetStick();
          }}
          style={{
            width: Math.max(108, s(134)),
            height: Math.max(108, s(134)),
            left: 0,
            bottom: 0,
          }}
          className="pointer-events-auto absolute rounded-full border-2 border-[#94a3b8]/65 bg-gradient-to-b from-[#131521]/80 to-[#06070c]/90 flex items-center justify-center touch-none shadow-[0_10px_28px_rgba(0,0,0,0.82)]"
        >
          <div className="pointer-events-none absolute inset-2 rounded-full border border-white/15" />
          <div className="pointer-events-none absolute inset-5 rounded-full border border-dashed border-[#fb7185]/25" />

          {/* Directional chevrons */}
          <span className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 text-[9px] text-white/45">
            ▲
          </span>
          <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] text-white/45">
            ▼
          </span>
          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-white/45">
            ◀
          </span>
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-white/45">
            ▶
          </span>

          <div
            style={{
              width: Math.max(44, s(54)),
              height: Math.max(44, s(54)),
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
            className="rounded-full border-2 border-[#f8fafc]/65 bg-gradient-to-b from-[#475569] via-[#1e293b] to-[#0f172a] shadow-[0_4px_14px_rgba(0,0,0,0.8)] flex items-center justify-center"
          >
            <span className="w-3 h-3 rounded-full bg-[#e11d48]/85 shadow-[0_0_8px_rgba(225,29,72,0.8)]" />
          </div>
        </div>
      </div>

      {/* === RIGHT-EDGE WEAPON CRESTS + PARRY JEWEL === */}
      <div
        className="pointer-events-auto absolute flex flex-col items-center touch-none"
        style={{
          right: rightPad,
          bottom: bottomPad + s(160),
          gap: Math.max(4, s(5)),
        }}
      >
        {(
          [
            {
              id: 'sword' as WeaponId,
              border: 'border-[#c9a66b]',
              bg: 'from-[#5a0d14]/95 to-[#1c0507]/95',
              glow: 'shadow-[0_0_16px_rgba(220,38,38,0.75)]',
              path: 'M19 5L8 16M5 19l3-3M7 13l4 4',
              stroke: '#fecdd3',
            },
            {
              id: 'scythe' as WeaponId,
              border: 'border-[#c084fc]',
              bg: 'from-[#3b0764]/95 to-[#160726]/95',
              glow: 'shadow-[0_0_16px_rgba(192,132,252,0.75)]',
              path: 'M6 19L16 5c3 1.5 4 5 2 8-1.5-2-3.5-3-5.5-3',
              stroke: '#f3e8ff',
            },
            {
              id: 'dual_blades' as WeaponId,
              border: 'border-[#38bdf8]',
              bg: 'from-[#0c4a6e]/95 to-[#061c2e]/95',
              glow: 'shadow-[0_0_16px_rgba(56,189,248,0.75)]',
              path: 'M6 18L16 6M18 18L8 6',
              stroke: '#bae6fd',
            },
            {
              id: 'twin_pistols' as WeaponId,
              border: 'border-[#ead3a8]',
              bg: 'from-[#422006]/95 to-[#160c04]/95',
              glow: 'shadow-[0_0_16px_rgba(245,158,11,0.75)]',
              path: 'M4 9h11l2 2h3M7 9l-2 7M12 13h7M14 13l-2 6',
              stroke: '#fef3c7',
            },
          ] as const
        ).map((w) => {
          const active = activeWeapon === w.id;
          return (
            <button
              key={w.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setPressedKey(w.id);
                onSelectWeapon(w.id);
              }}
              onPointerUp={() => setPressedKey(null)}
              onPointerCancel={() => setPressedKey(null)}
              aria-label={w.id}
              style={{
                width: hit(42),
                height: hit(42),
                transform: pressedKey === w.id ? 'scale(0.9)' : 'scale(1)',
              }}
              className={`relative rounded-[4px] border-2 flex items-center justify-center transition-transform bg-gradient-to-b ${
                active ? `${w.border} ${w.bg} ${w.glow}` : 'border-[#c9a66b]/30 bg-[#0b0908]/88 opacity-80'
              }`}
            >
              <div className="pointer-events-none absolute inset-[2px] rounded-[2px] border border-white/15" />
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <path
                  d={w.path}
                  fill="none"
                  stroke={w.stroke}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          );
        })}

        {/* Parry Shield Medallion */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('parry', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchParry}
          style={{
            width: hit(48),
            height: hit(48),
            transform: pressedKey === 'parry' ? 'scale(0.9)' : 'scale(1)',
          }}
          className="relative overflow-hidden rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#422006]/95 to-[#160c04]/95 flex flex-col items-center justify-center transition-transform shadow-[0_0_18px_rgba(250,204,21,0.45)]"
        >
          <div className="pointer-events-none absolute inset-[2px] rounded-lg border border-white/15" />
          {parryCd > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
              style={{ height: `${Math.round(parryCd * 100)}%` }}
            />
          )}
          <svg viewBox="0 0 24 24" className="relative z-10 w-4 h-4" aria-hidden="true">
            <path
              d="M12 3l7 3v5c0 4.8-3 8.6-7 10-4-1.4-7-5.2-7-10V6l7-3z"
              fill="none"
              stroke="#fde047"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          <span className="relative z-10 text-[8px] font-bold tracking-wider text-[#fef08a] leading-none mt-0.5">
            {copy.touchParry}
          </span>
        </button>
      </div>

      {/* === BOTTOM-RIGHT RADIAL GOTHIC COMBAT ARC === */}
      <div
        className="pointer-events-none absolute"
        style={{ right: rightPad, bottom: bottomPad, width: s(276), height: s(162) }}
      >
        {/* 1. HEAVY ATTACK (Primary Crimson Medallion) */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('heavy', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchHeavy}
          style={{
            width: hit(78),
            height: hit(78),
            right: 0,
            bottom: 0,
            transform: pressedKey === 'heavy' ? 'scale(0.92)' : 'scale(1)',
          }}
          className="pointer-events-auto absolute rounded-full border-2 border-[#fb7185] bg-gradient-to-b from-[#881337]/95 via-[#4c0519]/95 to-[#18040c]/95 flex flex-col items-center justify-center transition-transform shadow-[0_0_26px_rgba(225,29,72,0.65)] touch-none"
        >
          <div className="pointer-events-none absolute inset-[4px] rounded-full border border-[#fecdd3]/30" />
          <svg viewBox="0 0 28 28" className="w-7 h-7" aria-hidden="true">
            <path
              d="M5 23L22 6M13 6l9 0 0 9M7 15l6 6"
              fill="none"
              stroke="#ffe4e6"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[9px] font-bold tracking-wider text-[#ffe4e6] leading-none mt-0.5">
            {copy.touchHeavy}
          </span>
        </button>

        {/* 2. LIGHT ATTACK (Sapphire Slash Orb) */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('light', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchLight}
          style={{
            width: hit(60),
            height: hit(60),
            right: s(88),
            bottom: s(6),
            transform: pressedKey === 'light' ? 'scale(0.9)' : 'scale(1)',
          }}
          className="pointer-events-auto absolute rounded-full border-2 border-[#38bdf8] bg-gradient-to-b from-[#075985]/95 to-[#081c2e]/95 flex flex-col items-center justify-center transition-transform shadow-[0_0_18px_rgba(56,189,248,0.5)] touch-none"
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-[#bae6fd]/30" />
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <path
              d="M5 19L19 5M14 4l6 1-1 6"
              fill="none"
              stroke="#e0f2fe"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[8px] font-bold tracking-wider text-[#e0f2fe] leading-none mt-0.5">
            {copy.touchLight}
          </span>
        </button>

        {/* 3. ECLIPSE AWAKENING */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('eclipseTrigger', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchEclipse}
          style={{
            width: hit(52),
            height: hit(52),
            right: s(158),
            bottom: s(12),
            transform: pressedKey === 'eclipseTrigger' ? 'scale(0.9)' : 'scale(1)',
          }}
          className={`pointer-events-auto absolute overflow-hidden rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
            triggerActive
              ? 'border-[#fde047] bg-gradient-to-b from-[#991b1b]/95 to-[#3b0712]/95 shadow-[0_0_22px_rgba(253,224,71,0.78)]'
              : energy >= 50
                ? 'border-[#e11d48] bg-gradient-to-b from-[#4c0519]/95 to-[#1a050c]/95 shadow-[0_0_16px_rgba(225,29,72,0.6)]'
                : 'border-[#64748b]/60 bg-[#0b0d14]/85 opacity-70'
          }`}
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-white/20" />
          {eclipseCd > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
              style={{ height: `${Math.round(eclipseCd * 100)}%` }}
            />
          )}
          <svg viewBox="0 0 24 24" className="relative z-10 w-5 h-5" aria-hidden="true">
            <circle cx="12" cy="12" r="7" fill="none" stroke="#fda4af" strokeWidth="1.9" />
            <circle cx="14.5" cy="11" r="4.5" fill="#0b0d14" />
          </svg>
          <span className="relative z-10 text-[7px] font-bold tracking-wider text-white leading-none">
            {copy.touchEclipse}
          </span>
        </button>

        {/* 4. SHADOW DODGE */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('dodge', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchDodge}
          style={{
            width: hit(54),
            height: hit(54),
            right: s(134),
            bottom: s(74),
            transform: pressedKey === 'dodge' ? 'scale(0.9)' : 'scale(1)',
          }}
          className="pointer-events-auto absolute overflow-hidden rounded-full border-2 border-[#7dd3fc] bg-gradient-to-b from-[#1e293b]/95 to-[#090d16]/95 flex flex-col items-center justify-center transition-transform shadow-lg touch-none"
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-white/15" />
          {dodgeCd > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
              style={{ height: `${Math.round(dodgeCd * 100)}%` }}
            />
          )}
          <svg viewBox="0 0 24 24" className="relative z-10 w-4 h-4" aria-hidden="true">
            <path
              d="M4 14h10l-3-3m3 3l-3 3M17 7l3 5-3 5"
              fill="none"
              stroke="#bae6fd"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="relative z-10 text-[8px] font-bold tracking-wider text-[#e0f2fe] leading-none mt-0.5">
            {copy.touchDodge}
          </span>
        </button>

        {/* 5. WEAPON SPECIAL ART */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('special', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchSpecial}
          style={{
            width: hit(54),
            height: hit(54),
            right: s(70),
            bottom: s(96),
            transform: pressedKey === 'special' ? 'scale(0.9)' : 'scale(1)',
          }}
          className={`pointer-events-auto absolute overflow-hidden rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
            energy >= 35
              ? 'border-[#c084fc] bg-gradient-to-b from-[#4c1d95]/95 to-[#1b0836]/95 shadow-[0_0_18px_rgba(168,85,247,0.6)]'
              : 'border-[#64748b]/60 bg-[#0b0d14]/85 opacity-70'
          }`}
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-white/15" />
          {specialCd > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
              style={{ height: `${Math.round(specialCd * 100)}%` }}
            />
          )}
          <svg viewBox="0 0 24 24" className="relative z-10 w-4 h-4" aria-hidden="true">
            <path
              d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"
              stroke="#f3e8ff"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
          <span className="relative z-10 text-[8px] font-bold tracking-wider text-[#f3e8ff] leading-none mt-0.5">
            {copy.touchSpecial}
          </span>
        </button>

        {/* 6. JUMP */}
        <button
          type="button"
          onPointerDown={(e) => pressAction('jump', e)}
          onPointerUp={() => setPressedKey(null)}
          onPointerCancel={() => setPressedKey(null)}
          aria-label={copy.touchJump}
          style={{
            width: hit(50),
            height: hit(50),
            right: s(4),
            bottom: s(92),
            transform: pressedKey === 'jump' ? 'scale(0.9)' : 'scale(1)',
          }}
          className="pointer-events-auto absolute rounded-full border-2 border-white/75 bg-gradient-to-b from-[#334155]/95 to-[#0f172a]/95 flex flex-col items-center justify-center transition-transform shadow-lg touch-none"
        >
          <div className="pointer-events-none absolute inset-[3px] rounded-full border border-white/20" />
          <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
            <path
              d="M12 18V6m0 0l-5 5m5-5l5 5"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[8px] font-bold tracking-wider text-white leading-none mt-0.5">
            {copy.touchJump}
          </span>
        </button>
      </div>
    </div>
  );
};

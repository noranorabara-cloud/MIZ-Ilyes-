import React, { useRef, useState } from 'react';
import { getUiCopy } from '../game/i18n/translations';
import type { HudSnapshot, InputAction, Language, WeaponId } from '../game/types';
import { TouchControls } from './TouchControls';

interface TouchControls3DProps {
  scale: number;
  opacity: number;
  language: Language;
  hud: HudSnapshot | null;
  onMove: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onAction: (action: InputAction) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
}

export const TouchControls3D: React.FC<TouchControls3DProps> = ({
  scale,
  opacity,
  language,
  hud,
  onMove,
  onCameraDrag,
  onAction,
  onSelectWeapon,
}) => {
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const [looking, setLooking] = useState(false);
  const copy = getUiCopy(language);

  return (
    <div dir="ltr" className="pointer-events-none fixed inset-0 z-25">
      {/* Open-area right-half 3D camera touch orbit surface behind combat buttons */}
      <div
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLook.current = { x: e.clientX, y: e.clientY };
          setLooking(true);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLook.current.x;
          const dy = e.clientY - lastLook.current.y;
          lastLook.current = { x: e.clientX, y: e.clientY };
          onCameraDrag(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
            setLooking(false);
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
            setLooking(false);
          }
        }}
        className="pointer-events-auto absolute right-0 top-14 bottom-44 left-[36%] touch-none"
        aria-label={copy.touchCameraHint}
      >
        {!looking && (
          <div className="pointer-events-none absolute right-4 top-2 px-2 py-0.5 rounded bg-[#09080f]/60 border border-white/10 text-[9px] font-mono-num text-white/55">
            {copy.touchCameraHint}
          </div>
        )}
      </div>

      {/* Existing sculpted gothic joystick, weapon crests, parry, and combat arc */}
      <TouchControls
        scale={scale}
        opacity={opacity}
        language={language}
        hud={hud}
        onMove={onMove}
        onAction={onAction}
        onSelectWeapon={onSelectWeapon}
      />
    </div>
  );
};

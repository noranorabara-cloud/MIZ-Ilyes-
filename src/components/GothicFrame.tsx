import React from 'react';

export const GothicBackdrop: React.FC<{
  children: React.ReactNode;
  zIndexClass?: string;
}> = ({ children, zIndexClass = 'z-40' }) => (
  <div
    className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-6 bg-[#040303]/92`}
    style={{
      backgroundImage:
        'radial-gradient(circle at 50% 28%, rgba(136, 19, 34, 0.16), rgba(8, 6, 5, 0.96) 58%, #020202 100%)',
    }}
  >
    {children}
  </div>
);

export const GothicCornerThorns: React.FC = () => (
  <>
    {/* Top-Left Etched Brass Bracket */}
    <svg
      viewBox="0 0 64 64"
      className="pointer-events-none absolute top-0 left-0 w-11 h-11 text-[#c9a66b]/70"
      aria-hidden="true"
    >
      <path d="M2 34 L2 2 L34 2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 26 L6 6 L26 6" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
      <polygon points="8,8 12,4 16,8 12,12" fill="#991b1b" stroke="#c9a66b" strokeWidth="0.9" />
    </svg>

    {/* Top-Right Etched Brass Bracket */}
    <svg
      viewBox="0 0 64 64"
      className="pointer-events-none absolute top-0 right-0 w-11 h-11 text-[#c9a66b]/70"
      aria-hidden="true"
    >
      <path d="M62 34 L62 2 L30 2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M58 26 L58 6 L38 6" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.65" />
      <polygon points="56,8 52,4 48,8 52,12" fill="#991b1b" stroke="#c9a66b" strokeWidth="0.9" />
    </svg>

    {/* Bottom-Left Etched Brass Bracket */}
    <svg
      viewBox="0 0 64 64"
      className="pointer-events-none absolute bottom-0 left-0 w-11 h-11 text-[#c9a66b]/55"
      aria-hidden="true"
    >
      <path d="M2 30 L2 62 L34 62" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6 38 L6 58 L26 58" fill="none" stroke="currentColor" strokeWidth="0.85" opacity="0.6" />
      <circle cx="9" cy="55" r="1.8" fill="#c9a66b" />
    </svg>

    {/* Bottom-Right Etched Brass Bracket */}
    <svg
      viewBox="0 0 64 64"
      className="pointer-events-none absolute bottom-0 right-0 w-11 h-11 text-[#c9a66b]/55"
      aria-hidden="true"
    >
      <path d="M62 30 L62 62 L30 62" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M58 38 L58 58 L38 58" fill="none" stroke="currentColor" strokeWidth="0.85" opacity="0.6" />
      <circle cx="55" cy="55" r="1.8" fill="#c9a66b" />
    </svg>
  </>
);

export const GothicPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`animate-modal-reveal relative w-full rounded-[2px] border border-[#c9a66b]/45 bg-gradient-to-b from-[#13100d] via-[#0b0908] to-[#060504] text-[#ebe3d4] shadow-[0_32px_96px_rgba(0,0,0,0.96),inset_0_0_0_1px_rgba(201,166,107,0.14)] overflow-hidden ${className}`}
  >
    <GothicCornerThorns />
    {children}
  </div>
);

export const GothicDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`relative flex items-center justify-center w-full py-0.5 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c9a66b]/45 to-[#c9a66b]/70" />
    <span className="mx-2.5 w-1.5 h-1.5 rotate-45 border border-[#c9a66b]/85 bg-[#991b1b]" />
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#c9a66b]/45 to-[#c9a66b]/70" />
  </div>
);

export const GothicCloseButton: React.FC<{
  onClick: () => void;
  label?: string;
}> = ({ onClick, label = 'Close' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className="min-w-[40px] min-h-[40px] rounded-[2px] border border-[#c9a66b]/45 bg-[#120e0b] text-[#c9a66b] hover:border-[#ead3a8] hover:text-[#ebe3d4] hover:bg-[#221312] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
  >
    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
      <path
        d="M4 4 L12 12 M12 4 L4 12"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  </button>
);

export const ThornyMenuRow: React.FC<{
  label: string;
  selected?: boolean;
  onMouseEnter?: () => void;
  onFocus?: () => void;
  onClick: () => void;
  hint?: string;
}> = ({ label, selected = false, onMouseEnter, onFocus, onClick, hint }) => (
  <button
    type="button"
    onMouseEnter={onMouseEnter}
    onFocus={onFocus}
    onClick={onClick}
    className={`group relative flex items-center justify-between gap-4 w-full min-h-[44px] px-5 py-2.5 text-start transition-all cursor-pointer ${
      selected ? 'text-[#ead3a8]' : 'text-[#9e9589] hover:text-[#ebe3d4]'
    }`}
  >
    {selected ? (
      <span className="pointer-events-none absolute inset-0 ds-selection-beam" />
    ) : (
      <span className="pointer-events-none absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-[#c9a66b]/18 to-transparent" />
    )}

    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
      <span
        className={`w-1.5 h-1.5 rotate-45 transition-opacity shrink-0 ${
          selected ? 'bg-[#dc2626] border border-[#ead3a8] opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />
      <span className="font-display text-base tracking-[0.06em] whitespace-nowrap truncate">
        {label}
      </span>
    </span>

    <span className="relative z-10 flex items-center gap-2 shrink-0">
      {hint && (
        <span className="text-[11px] font-mono-num text-[#9e9589] max-w-[130px] truncate">
          {hint}
        </span>
      )}
    </span>
  </button>
);

export const ThornySpineDecor: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 40 320"
    className={`w-6 h-auto shrink-0 text-[#c9a66b]/65 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <line x1="20" y1="8" x2="20" y2="312" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
    <line x1="15" y1="26" x2="15" y2="294" stroke="currentColor" strokeWidth="0.6" opacity="0.32" />
    <line x1="25" y1="26" x2="25" y2="294" stroke="currentColor" strokeWidth="0.6" opacity="0.32" />
    {[34, 92, 160, 228, 286].map((y) => (
      <g key={y}>
        <polygon points={`20,${y - 6} 25,${y} 20,${y + 6} 15,${y}`} fill="#1a1410" stroke="#c9a66b" strokeWidth="1" />
        <circle cx="20" cy={y} r="1.3" fill={y === 160 ? '#dc2626' : '#c9a66b'} />
      </g>
    ))}
  </svg>
);

interface NakshLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

/**
 * Custom 4-point celestial compass / star brand mark for NAKSH AI.
 */
export function NakshLogo({ size = 'md', showTagline = false }: NakshLogoProps) {
  const iconDims =
    size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';
  const textSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className={`${iconDims} shrink-0`}
      >
        <defs>
          <linearGradient id="nakshGold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="45%" stopColor="#F2BB58" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <linearGradient id="nakshCyan" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26C7E8" />
            <stop offset="100%" stopColor="#7654DA" />
          </linearGradient>
        </defs>
        {/* Outer Celestial Astrolabe Ring */}
        <circle cx="24" cy="24" r="18" stroke="url(#nakshCyan)" strokeWidth="1.5" strokeOpacity="0.65" />
        <circle cx="24" cy="24" r="12" stroke="#F2BB58" strokeWidth="1" strokeOpacity="0.45" strokeDasharray="2 3" />
        {/* Primary 4-Point Polar Star */}
        <path
          d="M24 3L27.6 20.4L45 24L27.6 27.6L24 45L20.4 27.6L3 24L20.4 20.4L24 3Z"
          fill="url(#nakshGold)"
        />
        {/* Diagonal Minor Rays */}
        <path
          d="M24 13L26 22L35 24L26 26L24 35L22 26L13 24L22 22L24 13Z"
          fill="#26C7E8"
          fillOpacity="0.38"
        />
        <circle cx="24" cy="24" r="3" fill="#FFFFFF" />
      </svg>

      <span className="flex flex-col leading-none">
        <span className={`font-display ${textSize} font-bold tracking-tight text-white`}>
          NAKSH <span className="text-[#F2BB58]">AI</span>
        </span>
        {showTagline && (
          <span className="text-[11px] font-mono tracking-wider text-[#26C7E8] mt-1">
            Discover. Learn. Evolve.
          </span>
        )}
      </span>
    </span>
  );
}

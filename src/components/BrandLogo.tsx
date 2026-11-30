import { useId } from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Custom vector-grade "Sacred Manuscript & Antique Gold" emblem
 * combining an open sacred manuscript, classical cross, and subtle acoustic
 * soundwaves inside a deep obsidian (#15181E) rounded-square badge with
 * warm antique gold metallic gradients (#F3E5AB -> #D4AF37).
 */
export function BrandLogo({ className = 'h-8 w-8 sm:h-9 sm:w-9' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `brand-bg-${uid}`;
  const borderId = `brand-border-${uid}`;
  const haloId = `brand-halo-${uid}`;
  const goldId = `brand-gold-${uid}`;
  const goldSoftId = `brand-gold-soft-${uid}`;
  const goldFaintId = `brand-gold-faint-${uid}`;
  const pageFillId = `brand-page-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
      data-brand-emblem="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="512" y2="512">
          <stop offset="0%" stopColor="#1A1E26" />
          <stop offset="55%" stopColor="#15181E" />
          <stop offset="100%" stopColor="#0D0F12" />
        </linearGradient>
        <linearGradient id={borderId} gradientUnits="userSpaceOnUse" x1="16" y1="16" x2="496" y2="496">
          <stop offset="0%" stopColor="#F3E5AB" stopOpacity="0.86" />
          <stop offset="50%" stopColor="#D4AF37" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#A67C1E" stopOpacity="0.76" />
        </linearGradient>
        <radialGradient id={haloId} gradientUnits="userSpaceOnUse" cx="256" cy="236" r="150">
          <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.2" />
          <stop offset="68%" stopColor="#D4AF37" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} gradientUnits="userSpaceOnUse" x1="96" y1="90" x2="416" y2="430">
          <stop offset="0%" stopColor="#F3E5AB" />
          <stop offset="45%" stopColor="#E4C668" />
          <stop offset="100%" stopColor="#D4AF37" />
        </linearGradient>
        <linearGradient id={goldSoftId} gradientUnits="userSpaceOnUse" x1="110" y1="110" x2="400" y2="420">
          <stop offset="0%" stopColor="#F3E5AB" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={goldFaintId} gradientUnits="userSpaceOnUse" x1="120" y1="110" x2="392" y2="260">
          <stop offset="0%" stopColor="#F3E5AB" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={pageFillId} gradientUnits="userSpaceOnUse" x1="256" y1="232" x2="256" y2="422">
          <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.13" />
          <stop offset="100%" stopColor="#15181E" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      {/* Rounded-square dark obsidian badge with antique gold hairline border */}
      <rect
        x="10"
        y="10"
        width="492"
        height="492"
        rx="108"
        fill={`url(#${bgId})`}
        stroke={`url(#${borderId})`}
        strokeWidth="12"
      />
      <rect
        x="28"
        y="28"
        width="456"
        height="456"
        rx="92"
        fill="none"
        stroke="#D4AF37"
        strokeOpacity="0.16"
        strokeWidth="3"
      />

      {/* Subtle golden radiance */}
      <circle cx="256" cy="236" r="146" fill={`url(#${haloId})`} />

      {/* Subtle acoustic soundwaves flanking the cross */}
      <path
        d="M178 136a78 78 0 0 0 0 80"
        fill="none"
        stroke={`url(#${goldSoftId})`}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M144 114a112 112 0 0 0 0 124"
        fill="none"
        stroke={`url(#${goldFaintId})`}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M334 136a78 78 0 0 1 0 80"
        fill="none"
        stroke={`url(#${goldSoftId})`}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M368 114a112 112 0 0 1 0 124"
        fill="none"
        stroke={`url(#${goldFaintId})`}
        strokeWidth="10"
        strokeLinecap="round"
      />

      {/* Classical radiant cross above the open manuscript */}
      <g
        stroke={`url(#${goldId})`}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d="M256 96V208M212 140H300" strokeWidth="17" />
        <circle cx="256" cy="96" r="5.5" fill="#F3E5AB" stroke="none" />
        <circle cx="212" cy="140" r="5" fill="#F3E5AB" stroke="none" />
        <circle cx="300" cy="140" r="5" fill="#F3E5AB" stroke="none" />
      </g>

      {/* Open sacred manuscript / codex */}
      <path
        d="M106 232c52 0 108 14 150 44 42-30 98-44 150-44v150c-52 0-108 12-150 40-42-28-98-40-150-40V232z"
        fill={`url(#${pageFillId})`}
        stroke={`url(#${goldId})`}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <path
        d="M256 276v146"
        stroke={`url(#${goldId})`}
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M126 396c44 2 90 12 130 34 40-22 86-32 130-34"
        fill="none"
        stroke={`url(#${goldSoftId})`}
        strokeWidth="10"
        strokeLinecap="round"
      />

      {/* Illuminated script lines on open pages */}
      <g
        stroke={`url(#${goldSoftId})`}
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      >
        <path d="M144 276c28 2 52 9 72 20" />
        <path d="M144 314c28 2 52 9 72 20" />
        <path d="M144 350c22 2 42 7 58 15" />

        <path d="M368 276c-28 2-52 9-72 20" />
        <path d="M368 314c-28 2-52 9-72 20" />
        <path d="M368 350c-22 2-42 7-58 15" />
      </g>
    </svg>
  );
}

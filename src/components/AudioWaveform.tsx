interface AudioWaveformProps {
  /** 'gold' renders luminous antique gold bars; 'contrast' uses currentColor for solid gold buttons */
  tone?: 'gold' | 'contrast';
  size?: 'sm' | 'md';
  className?: string;
}

const BAR_DELAYS = ['0ms', '150ms', '300ms', '90ms'] as const;
const BAR_DURATIONS = ['720ms', '640ms', '800ms', '680ms'] as const;

/**
 * Smooth 4-bar animated audio equalizer indicator shown inside active speaker
 * buttons whenever window.speechSynthesis is actively speaking.
 */
export function AudioWaveform({
  tone = 'gold',
  size = 'md',
  className = '',
}: AudioWaveformProps) {
  const heightClass = size === 'sm' ? 'h-3.5 gap-[2px]' : 'h-4 gap-[2.5px]';
  const barWidthClass = size === 'sm' ? 'w-[2.5px]' : 'w-[3px]';
  const barColorClass =
    tone === 'contrast'
      ? 'bg-current'
      : 'bg-[#9A6B1E] dark:bg-[#D4AF37]';

  return (
    <span
      aria-hidden="true"
      data-audio-waveform="active"
      className={`inline-flex shrink-0 items-end ${heightClass} ${className}`}
    >
      {BAR_DELAYS.map((delay, idx) => (
        <span
          key={idx}
          className={`animate-wave-bar h-full rounded-full ${barWidthClass} ${barColorClass}`}
          style={{
            animationDelay: delay,
            animationDuration: BAR_DURATIONS[idx],
          }}
        />
      ))}
    </span>
  );
}

import React from 'react';

export const ClariaRingMark: React.FC<{ size?: number; onDark?: boolean }> = ({
  size = 34,
  onDark = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 70 70"
    aria-hidden="true"
    className="shrink-0"
  >
    <circle
      cx="35"
      cy="35"
      r="26"
      fill="none"
      stroke={onDark ? '#14E0CF' : '#0E1116'}
      strokeWidth="5.5"
    />
    <circle
      cx="53.4"
      cy="16.6"
      r="8.5"
      fill="#FFC21A"
      stroke={onDark ? '#1A1F24' : '#FFFFFF'}
      strokeWidth="3"
    />
  </svg>
);

export const ClariaWordmark: React.FC<{
  sizeClass?: string;
  showEndorsement?: boolean;
  onDark?: boolean;
}> = ({ sizeClass = 'text-2xl', showEndorsement = true, onDark = false }) => (
  <span
    className={`font-display font-semibold tracking-[-0.03em] leading-none inline-flex items-baseline whitespace-nowrap ${sizeClass} ${
      onDark ? 'text-white' : 'text-[#0E1116]'
    }`}
  >
    <span>clar</span>
    <span className="relative inline-block">
      ı
      <span
        className="absolute left-1/2 -top-[0.02em] w-[0.22em] h-[0.22em] rounded-full bg-[#FFC21A] -translate-x-1/2"
        aria-hidden="true"
      />
    </span>
    <span>a</span>
    {showEndorsement && (
      <span
        className={`font-sans text-[0.38em] tracking-[0.01em] font-bold ml-2 self-end mb-[0.14em] whitespace-nowrap ${
          onDark ? 'text-[#14E0CF]' : 'text-[#007D73]'
        }`}
      >
        de Credibanco
      </span>
    )}
  </span>
);

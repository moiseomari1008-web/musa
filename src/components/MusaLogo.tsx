import React from 'react';

interface MusaLogoProps {
  className?: string;
  showWordmark?: boolean;
  variant?: 'inline' | 'crest';
  imageUrl?: string;
}

export function MusaLogo({
  className = '',
  showWordmark = true,
  variant = 'inline',
  imageUrl = '/src/assets/images/musa_apparte_logo_1795730793467.jpg',
}: MusaLogoProps) {
  if (variant === 'crest') {
    return (
      <div className={`inline-flex flex-col items-center gap-2 ${className}`}>
        <div className="relative h-20 w-20 overflow-hidden rounded-xl border border-amber-500/30 bg-zinc-950 shadow-sm">
          <img
            src={imageUrl}
            alt="Logo officiel MUSA APPARTE"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
        {showWordmark && (
          <span className="font-display text-lg font-semibold tracking-wider text-stone-900 dark:text-zinc-100 whitespace-nowrap">
            MUSA APPARTE
          </span>
        )}
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 text-amber-700 dark:text-amber-400"
      >
        <path
          d="M5 31H31M8 31V13L18 7L28 13V31M13 31V18H23V31M18 18V31M11 14.5H13.5M22.5 14.5H25M11 22H13.5M22.5 22H25M18 7V4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-xl font-semibold tracking-wider text-stone-900 dark:text-zinc-100 whitespace-nowrap">
          MUSA APPARTE
        </span>
      )}
    </span>
  );
}

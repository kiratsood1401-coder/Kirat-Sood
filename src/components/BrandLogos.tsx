import React from 'react';

interface LogoProps {
  className?: string;
  showText?: boolean;
  inverted?: boolean;
}

/**
 * Official DPSG Meerut Road Crest Logo
 */
export const DpsgLogo: React.FC<LogoProps> = ({
  className = '',
  showText = true,
  inverted = false,
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
        alt="Delhi Public School Ghaziabad Meerut Road crest"
        className="h-10 w-auto shrink-0 object-contain"
      />
      {showText && (
        <span className="leading-tight">
          <span
            className={`font-display block text-xs font-extrabold tracking-wide ${
              inverted ? 'text-white' : 'text-slate-950 dark:text-white'
            }`}
          >
            DPSG Meerut Road
          </span>
          <span
            className={`block text-[10px] font-medium ${
              inverted ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            UDAAN 2026
          </span>
        </span>
      )}
    </span>
  );
};

/**
 * Official DPSG Meerut Road Full Institutional Banner Logo
 * Transparent background with subtle light-mode drop-shadow for crisp legibility on any surface.
 */
export const DpsgFullBanner: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`inline-flex items-center ${className}`}>
      <img
        src="/assets/aistudio/DPSGMR-Full_Logo_aa9f9de1.png"
        alt="Delhi Public School Ghaziabad Meerut Road — IB World School"
        className="h-11 w-auto max-w-full object-contain sm:h-12 drop-shadow-[0_1px_1.5px_rgba(15,23,42,0.7)] dark:drop-shadow-none"
      />
    </div>
  );
};

/**
 * Official PokéVerse Project Logo
 */
export const PokeVerseLogo: React.FC<LogoProps> = ({
  className = '',
  showText = false,
  inverted = false,
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
        alt="PokéVerse Workshop Logo"
        className="h-10 w-auto shrink-0 object-contain"
      />
      {showText && (
        <span className="leading-tight">
          <span
            className={`block text-[10px] font-semibold ${
              inverted ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Digital Arts Studio
          </span>
        </span>
      )}
    </span>
  );
};

interface CardAttributionBarProps {
  visitorNumber: string;
  compact?: boolean;
  className?: string;
}

/**
 * Below-the-card attribution strip:
 * [DPSG Logo] — "Digital Arts / Workshop Team / DPSG MR" + Unique Card Number — [PokéVerse Logo]
 */
export const CardAttributionBar: React.FC<CardAttributionBarProps> = ({
  visitorNumber,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xs dark:border-slate-700 dark:bg-slate-900/95 ${
        compact ? 'px-2 py-1.5 gap-1.5' : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
        alt="DPSG Meerut Road Logo"
        className={`w-auto shrink-0 object-contain ${compact ? 'h-6' : 'h-8'}`}
      />

      <div className="min-w-0 flex-1 text-center leading-tight">
        <p
          className={`font-display font-bold tracking-tight text-slate-900 dark:text-white ${
            compact ? 'text-[9px]' : 'text-[10.5px]'
          }`}
        >
          Digital Arts / Workshop Team / DPSG MR
        </p>
        <p
          className={`font-mono-tabular mt-0.5 font-bold text-slate-600 dark:text-slate-300 ${
            compact ? 'text-[9px]' : 'text-[10px]'
          }`}
        >
          Visitor Card #{visitorNumber}
        </p>
      </div>

      <img
        src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
        alt="PokéVerse Logo"
        className={`w-auto shrink-0 object-contain ${compact ? 'h-5' : 'h-7'}`}
      />
    </div>
  );
};

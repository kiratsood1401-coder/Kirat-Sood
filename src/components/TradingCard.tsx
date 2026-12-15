import React from 'react';
import { Shield, Swords, RotateCw } from 'lucide-react';
import type {
  ArtworkSource,
  CardDesignOptions,
  ElementId,
  PokemonAvatarId,
} from '../types/pokeverse';
import { getElement } from '../data/elements';
import { getPokemonAvatar } from '../data/avatars';
import { extractVisitorNumber } from '../utils/storage';

export interface TradingCardProps {
  creatorName: string;
  nickname?: string;
  element: ElementId;
  serialNumber: string;
  originalPhotoDataUrl: string | null;
  generatedArtworkDataUrl: string | null;
  pokemonAvatarId: PokemonAvatarId | null;
  activeArtworkSource: ArtworkSource;
  design: CardDesignOptions;
  isFlipped?: boolean;
  onToggleFlip?: () => void;
  showFlipButton?: boolean;
  compact?: boolean;
  revealKey?: string | number;
  sideOverride?: 'front' | 'back';
}

export function resolveActiveArtworkUrl(props: {
  originalPhotoDataUrl: string | null;
  generatedArtworkDataUrl: string | null;
  pokemonAvatarId: PokemonAvatarId | null;
  activeArtworkSource: ArtworkSource;
}): {
  imageUrl: string | null;
  sourceLabel: string;
  resolvedSource: ArtworkSource;
  fallbackAvatarId: PokemonAvatarId | null;
} {
  const {
    originalPhotoDataUrl,
    generatedArtworkDataUrl,
    pokemonAvatarId,
    activeArtworkSource,
  } = props;

  if (activeArtworkSource === 'generated' && generatedArtworkDataUrl) {
    return {
      imageUrl: generatedArtworkDataUrl,
      sourceLabel: 'Anime Pokémon Style',
      resolvedSource: 'generated',
      fallbackAvatarId: pokemonAvatarId,
    };
  }
  if (activeArtworkSource === 'original' && originalPhotoDataUrl) {
    return {
      imageUrl: originalPhotoDataUrl,
      sourceLabel: 'Original Photo',
      resolvedSource: 'original',
      fallbackAvatarId: pokemonAvatarId,
    };
  }
  if (activeArtworkSource === 'pokemon' && pokemonAvatarId) {
    return {
      imageUrl: null,
      sourceLabel: 'Pokémon Avatar',
      resolvedSource: 'pokemon',
      fallbackAvatarId: pokemonAvatarId,
    };
  }
  if (generatedArtworkDataUrl) {
    return {
      imageUrl: generatedArtworkDataUrl,
      sourceLabel: 'Anime Pokémon Style',
      resolvedSource: 'generated',
      fallbackAvatarId: pokemonAvatarId,
    };
  }
  if (originalPhotoDataUrl) {
    return {
      imageUrl: originalPhotoDataUrl,
      sourceLabel: 'Original Photo',
      resolvedSource: 'original',
      fallbackAvatarId: pokemonAvatarId,
    };
  }
  return {
    imageUrl: null,
    sourceLabel: pokemonAvatarId ? 'Pokémon Avatar' : 'Workshop Artwork',
    resolvedSource: 'pokemon',
    fallbackAvatarId: pokemonAvatarId,
  };
}

export const TradingCard: React.FC<TradingCardProps> = ({
  creatorName,
  nickname,
  element,
  serialNumber,
  originalPhotoDataUrl,
  generatedArtworkDataUrl,
  pokemonAvatarId,
  activeArtworkSource,
  design,
  isFlipped = false,
  onToggleFlip,
  showFlipButton = false,
  compact = false,
  revealKey,
  sideOverride,
}) => {
  const el = getElement(element);
  const avatar = getPokemonAvatar(pokemonAvatarId);
  const { imageUrl, sourceLabel, resolvedSource } = resolveActiveArtworkUrl({
    originalPhotoDataUrl,
    generatedArtworkDataUrl,
    pokemonAvatarId,
    activeArtworkSource,
  });

  const visitorNumber = extractVisitorNumber(serialNumber);
  const isAnimatedAnime = resolvedSource === 'generated';
  const displayName = creatorName.trim() || 'Young Creator';
  const displayNickname = nickname?.trim() || `${el.shortTag} Apprentice`;
  const alignClass =
    design.nameAlign === 'center'
      ? 'text-center'
      : design.nameAlign === 'right'
        ? 'text-right'
        : 'text-left';

  const strongNames = el.strongAgainst.map((id) => getElement(id).name).join(', ');
  const weakNames = el.weakAgainst.map((id) => getElement(id).name).join(', ');

  const cardFront = (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden rounded-[20px] shadow-lg transition-shadow duration-200 select-none"
      style={{
        backgroundColor: design.frameColor || el.primaryHex,
        padding: compact ? '7px' : '10px',
      }}
    >
      {/* Inner card face */}
      <div
        className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[13px] border border-black/15"
        style={{ backgroundColor: design.bgColor || el.surfaceHex }}
      >
        {/* Subtle top elemental sheen bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ background: el.cardGradient }}
          aria-hidden="true"
        />

        {/* Header Row: Name + HP/Element */}
        <div className={compact ? 'px-2 pt-1.5 pb-1' : 'px-3 pt-2 pb-1'}>
          <div className="flex items-start justify-between gap-2">
            <div className={`min-w-0 flex-1 ${alignClass}`}>
              <p className={`truncate font-semibold text-slate-600 ${compact ? 'text-[9.5px]' : 'text-[11px]'}`}>
                {displayNickname}
              </p>
              <h3
                className={`font-display truncate font-bold tracking-tight text-slate-950 ${
                  compact ? 'text-sm leading-tight' : 'text-lg leading-tight'
                }`}
              >
                {displayName}
              </h3>
            </div>
            <div
              className={`flex shrink-0 items-center gap-1 rounded-md border border-slate-900/10 bg-white/90 font-bold text-slate-900 shadow-xs ${
                compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
              }`}
            >
              <span aria-hidden="true">{el.emoji}</span>
              <span className="font-mono-tabular">HP {el.baseHp}</span>
            </div>
          </div>
        </div>

        {/* Artwork Window */}
        <div className={compact ? 'px-2' : 'px-3'}>
          <div
            key={revealKey}
            className={`animate-artwork-reveal relative aspect-[3/2] w-full overflow-hidden rounded-[10px] border-2 bg-slate-900 shadow-inner ${
              isAnimatedAnime ? 'animate-anime-sheen' : ''
            }`}
            style={{
              borderColor: el.primaryHex,
              boxShadow: `0 0 0 1px rgba(255,255,255,0.4) inset, 0 8px 20px -6px ${el.primaryHex}66`,
            }}
          >
            {imageUrl ? (
              <>
                <img
                  src={imageUrl}
                  alt={`${displayName} — ${sourceLabel}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                {isAnimatedAnime && (
                  <div
                    className="animate-anime-portrait pointer-events-none absolute inset-0"
                    style={{
                      boxShadow: `inset 0 0 24px ${el.secondaryHex}66`,
                    }}
                    aria-hidden="true"
                  />
                )}
              </>
            ) : (
              <div
                className="flex h-full w-full flex-col items-center justify-center p-2 text-center"
                style={{
                  background: `radial-gradient(circle at 50% 42%, ${avatar?.bgHex ?? el.surfaceHex} 0%, ${el.secondaryHex}55 60%, ${el.primaryHex} 100%)`,
                }}
              >
                <div
                  className={`flex items-center justify-center rounded-full border-4 border-white shadow-md ${
                    compact ? 'h-14 w-14' : 'h-18 w-18'
                  }`}
                  style={{ backgroundColor: avatar?.bgHex ?? '#FFFFFF' }}
                >
                  <span className={compact ? 'text-3xl' : 'text-4xl'} aria-hidden="true">
                    {avatar?.emoji ?? el.emoji}
                  </span>
                </div>
                <span className="mt-1.5 rounded bg-white/85 px-2 py-0.5 text-[10px] font-bold tracking-tight text-slate-900">
                  {avatar?.name ?? el.name}
                </span>
              </div>
            )}

            {/* Source indicator */}
            <div className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-slate-950/75 px-1.5 py-0.5 text-[9.5px] font-medium text-white backdrop-blur-xs">
              {el.name} · {sourceLabel}
            </div>
          </div>
        </div>

        {/* Attacks & Stats Section */}
        <div className={`flex flex-1 flex-col justify-center ${compact ? 'px-2 py-1 space-y-1' : 'px-3 py-1.5 space-y-1.5'}`}>
          <div className="flex items-center justify-between border-b border-slate-900/10 pb-1">
            <div className={`flex items-center gap-1 font-semibold text-slate-800 ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
              <Swords className="h-3 w-3 text-slate-600" aria-hidden="true" />
              <span>Quick Attack</span>
            </div>
            <span className={`font-mono-tabular font-bold text-slate-900 ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
              {el.baseAtk} DMG
            </span>
          </div>

          <div className={`rounded-lg border border-slate-900/10 bg-white/80 ${compact ? 'p-1.5' : 'p-2'}`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className={`truncate font-bold text-slate-950 ${compact ? 'text-[10.5px]' : 'text-xs'}`}>
                {el.emoji} {el.moveName}
              </span>
              <span
                className={`font-mono-tabular shrink-0 rounded font-bold ${compact ? 'px-1 py-0.5 text-[9.5px]' : 'px-1.5 py-0.5 text-[10.5px]'}`}
                style={{
                  backgroundColor: el.primaryHex,
                  color: el.textOnAccentHex,
                }}
              >
                {el.baseAtk + 18} DMG
              </span>
            </div>
            {!compact && (
              <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-slate-600">
                {el.moveDescription}
              </p>
            )}
          </div>

          <div className={`flex items-center justify-between gap-2 text-slate-700 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
            <span className="truncate">
              Strong: <strong>{strongNames}</strong>
            </span>
            <span className="font-mono-tabular shrink-0 font-semibold">
              DEF {el.baseDef}
            </span>
          </div>
        </div>

        {/* Bottom-of-Card Brand Band: [DPSG Logo]  Digital Arts / Workshop Team / DPSG MR · #001  [PokéVerse Logo] */}
        <div
          className={`flex shrink-0 items-center justify-between gap-1.5 border-t border-slate-900/15 bg-white/95 ${
            compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
          }`}
        >
          <img
            src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
            alt="DPSG Meerut Road Logo"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-5' : 'h-6'}`}
          />

          <div className="min-w-0 flex-1 text-center leading-tight">
            <p
              className={`font-display truncate font-bold tracking-tight text-slate-950 ${
                compact ? 'text-[7.5px]' : 'text-[9px]'
              }`}
            >
              Digital Arts / Workshop Team / DPSG MR
            </p>
            <p
              className={`font-mono-tabular truncate font-bold text-slate-600 ${
                compact ? 'text-[7.5px]' : 'text-[9px]'
              }`}
            >
              {design.showSerialOnFront ? `Card #${visitorNumber} · ` : ''}
              {design.motto && design.motto !== 'Digital Arts / Workshop Team / DPSG MR'
                ? design.motto
                : 'UDAAN 2026'}
            </p>
          </div>

          <img
            src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
            alt="PokéVerse Logo"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-4' : 'h-5'}`}
          />
        </div>
      </div>
    </div>
  );

  const cardBack = (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden rounded-[20px] shadow-lg select-none"
      style={{
        backgroundColor: design.frameColor || el.primaryHex,
        padding: compact ? '7px' : '10px',
      }}
    >
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[13px] border border-white/15 bg-slate-950 text-slate-100">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 50% 40%, ${el.secondaryHex}, transparent 70%)`,
          }}
          aria-hidden="true"
        />

        {/* Top Back Bar */}
        <div
          className={`relative z-10 flex items-center justify-between border-b border-white/15 ${
            compact ? 'px-2.5 py-1.5 text-[9.5px]' : 'px-3.5 py-2 text-[10.5px]'
          }`}
        >
          <span className="flex items-center gap-1 font-semibold text-amber-300">
            <Shield className="h-3 w-3" aria-hidden="true" />
            UDAAN 2026 · {el.name} Edition
          </span>
          <span className="font-mono-tabular rounded bg-white/10 px-1.5 py-0.5 font-bold text-white">
            #{visitorNumber}
          </span>
        </div>

        {/* Center Crest & Stats */}
        <div className={`relative z-10 my-auto flex flex-col items-center text-center ${compact ? 'px-2.5 py-1.5' : 'px-4 py-2'}`}>
          <div
            className={`flex items-center justify-center rounded-full border-2 border-white/30 shadow-lg ${
              compact ? 'h-14 w-14' : 'h-18 w-18'
            }`}
            style={{ background: el.cardGradient }}
          >
            <span className={compact ? 'text-3xl' : 'text-4xl'} aria-hidden="true">
              {el.emoji}
            </span>
          </div>
          <p className={`font-display mt-2 font-bold text-white ${compact ? 'text-sm' : 'text-lg'}`}>
            {displayName}
          </p>
          <p className={`text-slate-300 ${compact ? 'text-[10px]' : 'text-xs'}`}>{displayNickname}</p>

          <div
            className={`grid w-full grid-cols-3 gap-1.5 rounded-xl border border-white/15 bg-white/5 text-center ${
              compact ? 'mt-2 p-1.5' : 'mt-3 p-2.5'
            }`}
          >
            <div>
              <p className="text-[9px] text-slate-400">HP</p>
              <p className={`font-mono-tabular font-bold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
                {el.baseHp}
              </p>
            </div>
            <div>
              <p className="text-[9px] text-slate-400">ATK</p>
              <p className={`font-mono-tabular font-bold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
                {el.baseAtk}
              </p>
            </div>
            <div>
              <p className="text-[9px] text-slate-400">DEF</p>
              <p className={`font-mono-tabular font-bold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
                {el.baseDef}
              </p>
            </div>
          </div>

          <div
            className={`w-full space-y-0.5 rounded-xl border border-white/10 bg-white/5 text-left ${
              compact ? 'mt-2 p-1.5 text-[9.5px]' : 'mt-2.5 p-2 text-[11px]'
            }`}
          >
            <p className="truncate text-emerald-300">
              Strong vs: <span className="font-semibold text-white">{strongNames}</span>
            </p>
            <p className="truncate text-rose-300">
              Weak vs: <span className="font-semibold text-white">{weakNames}</span>
            </p>
          </div>
        </div>

        {/* Bottom-of-Card Brand Band on Back: [DPSG Logo]  Digital Arts / Workshop Team / DPSG MR · Card #001  [PokéVerse Logo] */}
        <div
          className={`relative z-10 flex shrink-0 items-center justify-between gap-1.5 border-t border-white/15 bg-slate-900/95 ${
            compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
          }`}
        >
          <img
            src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
            alt="DPSG Meerut Road Logo"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-5' : 'h-6'}`}
          />

          <div className="min-w-0 flex-1 text-center leading-tight">
            <p
              className={`font-display truncate font-bold tracking-wide text-amber-300 ${
                compact ? 'text-[7.5px]' : 'text-[9px]'
              }`}
            >
              Digital Arts / Workshop Team / DPSG MR
            </p>
            <p
              className={`font-mono-tabular truncate font-semibold text-slate-300 ${
                compact ? 'text-[7.5px]' : 'text-[9px]'
              }`}
            >
              Card #{visitorNumber} · {serialNumber}
            </p>
          </div>

          <img
            src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
            alt="PokéVerse Logo"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-4' : 'h-5'}`}
          />
        </div>
      </div>
    </div>
  );

  if (sideOverride === 'front') {
    return <div className="aspect-[5/7] w-full">{cardFront}</div>;
  }

  if (sideOverride === 'back') {
    return <div className="aspect-[5/7] w-full">{cardBack}</div>;
  }

  return (
    <div className="w-full">
      <div className="card-perspective aspect-[5/7] w-full">
        <div className={`card-inner relative h-full w-full ${isFlipped ? 'is-flipped' : ''}`}>
          <div className="card-face absolute inset-0">{cardFront}</div>
          <div className="card-face card-face-back absolute inset-0">{cardBack}</div>
        </div>
      </div>
      {showFlipButton && onToggleFlip && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={onToggleFlip}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:focus-visible:outline-slate-200 whitespace-nowrap"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            {isFlipped ? 'Show Card Front' : 'Flip to Card Back'}
          </button>
        </div>
      )}
    </div>
  );
};

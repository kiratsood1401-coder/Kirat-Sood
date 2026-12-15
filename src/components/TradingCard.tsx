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
import { CardAttributionBar } from './BrandLogos';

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
  showAttributionBar?: boolean;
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
  showAttributionBar = true,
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
        padding: compact ? '8px' : '12px',
      }}
    >
      {/* Inner card face */}
      <div
        className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[12px] border border-black/15"
        style={{ backgroundColor: design.bgColor || el.surfaceHex }}
      >
        {/* Subtle top elemental sheen bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ background: el.cardGradient }}
          aria-hidden="true"
        />

        {/* Header Row: Name + HP/Element */}
        <div className={`px-3 pt-2.5 pb-1.5 ${compact ? 'px-2.5 pt-2 pb-1' : ''}`}>
          <div className="flex items-start justify-between gap-2">
            <div className={`min-w-0 flex-1 ${alignClass}`}>
              <p className="truncate text-[11px] font-semibold text-slate-600">
                {displayNickname}
              </p>
              <h3
                className={`font-display truncate font-bold tracking-tight text-slate-950 ${
                  compact ? 'text-base leading-tight' : 'text-xl leading-tight'
                }`}
              >
                {displayName}
              </h3>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 rounded-md border border-slate-900/10 bg-white/90 px-2 py-1 text-xs font-bold text-slate-900 shadow-xs">
              <span aria-hidden="true">{el.emoji}</span>
              <span className="font-mono-tabular">HP {el.baseHp}</span>
            </div>
          </div>
        </div>

        {/* Artwork Window */}
        <div className={`px-3 ${compact ? 'px-2.5' : ''}`}>
          <div
            key={revealKey}
            className={`animate-artwork-reveal relative aspect-[4/3] w-full overflow-hidden rounded-[10px] border-2 bg-slate-900 shadow-inner ${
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
                className="flex h-full w-full flex-col items-center justify-center p-3 text-center"
                style={{
                  background: `radial-gradient(circle at 50% 42%, ${avatar?.bgHex ?? el.surfaceHex} 0%, ${el.secondaryHex}55 60%, ${el.primaryHex} 100%)`,
                }}
              >
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white shadow-md"
                  style={{ backgroundColor: avatar?.bgHex ?? '#FFFFFF' }}
                >
                  <span className={compact ? 'text-4xl' : 'text-5xl'} aria-hidden="true">
                    {avatar?.emoji ?? el.emoji}
                  </span>
                </div>
                <span className="mt-2 rounded bg-white/85 px-2 py-0.5 text-xs font-bold tracking-tight text-slate-900">
                  {avatar?.name ?? el.name}
                </span>
              </div>
            )}

            {/* Source indicator */}
            <div className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-slate-950/75 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
              {el.name} · {sourceLabel}
            </div>
          </div>
        </div>

        {/* Attacks & Stats Section */}
        <div className={`flex flex-1 flex-col justify-between px-3 py-2.5 ${compact ? 'px-2.5 py-2' : ''}`}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between border-b border-slate-900/10 pb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Swords className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span>Quick Attack</span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-slate-900">
                {el.baseAtk} DMG
              </span>
            </div>

            <div className="rounded-lg border border-slate-900/10 bg-white/80 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-950">
                  {el.emoji} {el.moveName}
                </span>
                <span
                  className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: el.primaryHex,
                    color: el.textOnAccentHex,
                  }}
                >
                  {el.baseAtk + 18} DMG
                </span>
              </div>
              {!compact && (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600">
                  {el.moveDescription}
                </p>
              )}
            </div>
          </div>

          {/* Card Footer: Matchup + Serial */}
          <div className="mt-2 space-y-1 border-t border-slate-900/10 pt-1.5 text-[10px] text-slate-700">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">
                Strong: <strong>{strongNames}</strong>
              </span>
              <span className="font-mono-tabular shrink-0 font-semibold">
                DEF {el.baseDef}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span className="truncate italic">
                {design.motto || 'Digital Arts / Workshop Team / DPSG MR'}
              </span>
              {design.showSerialOnFront && (
                <span className="font-mono-tabular shrink-0 rounded bg-slate-900/10 px-1.5 py-0.5 font-bold text-slate-950">
                  #{visitorNumber}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const cardBack = (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden rounded-[20px] shadow-lg select-none"
      style={{
        backgroundColor: design.frameColor || el.primaryHex,
        padding: compact ? '8px' : '12px',
      }}
    >
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[12px] border border-white/15 bg-slate-950 p-4 text-slate-100">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 50% 40%, ${el.secondaryHex}, transparent 70%)`,
          }}
          aria-hidden="true"
        />

        {/* Back Header: DPSG Logo - "Digital Arts / Workshop Team / DPSG MR" - PokéVerse Logo */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
          <img
            src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
            alt="DPSG Meerut Road crest"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-6' : 'h-7'}`}
          />
          <div className="min-w-0 flex-1 text-center leading-tight">
            <p className="truncate text-[9px] font-bold tracking-wide text-amber-300">
              Digital Arts / Workshop Team / DPSG MR
            </p>
            <p className="font-mono-tabular text-[9px] font-semibold text-slate-300">
              Card #{visitorNumber} · UDAAN 2026
            </p>
          </div>
          <img
            src="/assets/aistudio/PokeV_rse_Workshop_Logo_b70f585e.png"
            alt="PokéVerse"
            className={`w-auto shrink-0 object-contain ${compact ? 'h-4.5' : 'h-5'}`}
          />
        </div>

        <div className="relative z-10 my-auto flex flex-col items-center text-center">
          <div
            className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/30 shadow-lg"
            style={{ background: el.cardGradient }}
          >
            <span className="text-4xl" aria-hidden="true">
              {el.emoji}
            </span>
          </div>
          <p className="font-display mt-3 text-lg font-bold text-white">{displayName}</p>
          <p className="text-xs text-slate-300">{displayNickname}</p>

          <div className="mt-4 grid w-full grid-cols-3 gap-2 rounded-xl border border-white/15 bg-white/5 p-2.5 text-center">
            <div>
              <p className="text-[10px] text-slate-400">HP</p>
              <p className="font-mono-tabular text-sm font-bold text-white">{el.baseHp}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">ATK</p>
              <p className="font-mono-tabular text-sm font-bold text-white">{el.baseAtk}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400">DEF</p>
              <p className="font-mono-tabular text-sm font-bold text-white">{el.baseDef}</p>
            </div>
          </div>

          <div className="mt-3 w-full space-y-1 rounded-xl border border-white/10 bg-white/5 p-2.5 text-left text-[11px]">
            <p className="text-emerald-300">
              Strong vs: <span className="font-semibold text-white">{strongNames}</span>
            </p>
            <p className="text-rose-300">
              Weak vs: <span className="font-semibold text-white">{weakNames}</span>
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-2.5 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <Shield className="h-3 w-3" aria-hidden="true" />
            {serialNumber}
          </span>
          <span>{el.name} Edition</span>
        </div>
      </div>
    </div>
  );

  if (sideOverride === 'front') {
    return (
      <div className="w-full">
        <div className="aspect-[5/7] w-full">{cardFront}</div>
        {showAttributionBar && (
          <CardAttributionBar visitorNumber={visitorNumber} compact={compact} />
        )}
      </div>
    );
  }

  if (sideOverride === 'back') {
    return (
      <div className="w-full">
        <div className="aspect-[5/7] w-full">{cardBack}</div>
        {showAttributionBar && (
          <CardAttributionBar visitorNumber={visitorNumber} compact={compact} />
        )}
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="card-perspective aspect-[5/7] w-full">
        <div className={`card-inner relative h-full w-full ${isFlipped ? 'is-flipped' : ''}`}>
          <div className="card-face absolute inset-0">{cardFront}</div>
          <div className="card-face card-face-back absolute inset-0">{cardBack}</div>
        </div>
      </div>
      {showAttributionBar && (
        <CardAttributionBar visitorNumber={visitorNumber} compact={compact} />
      )}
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

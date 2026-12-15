import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Check,
  Flame,
  Info,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  ArenaTransferPayload,
  ArtworkSource,
  BattleLogEntry,
  ElementId,
  OperatorSettings,
  PokeVerseCard,
  PokemonAvatarId,
  TrainerConfig,
} from '../types/pokeverse';
import { ELEMENTS, getElement, getTypeMatchup } from '../data/elements';
import { POKEMON_AVATARS, getPokemonAvatar } from '../data/avatars';
import {
  downscaleUploadedImage,
  generateLocalCharacterArtwork,
} from '../utils/artworkGenerator';
import { PhotoCropModal } from './PhotoCropModal';
import { resolveActiveArtworkUrl } from './TradingCard';
import { DpsgLogo, PokeVerseLogo } from './BrandLogos';

interface BattleArenaPageProps {
  cards: PokeVerseCard[];
  pendingTransfer: ArenaTransferPayload | null;
  onDismissTransfer: () => void;
  onBackToStudio: () => void;
  settings: OperatorSettings;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

interface ActiveCombatantState {
  config: TrainerConfig;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  energy: number;
  maxEnergy: number;
  isDefending: boolean;
}

function createDefaultTrainer(slot: 'blue' | 'red'): TrainerConfig {
  return {
    slot,
    name: slot === 'blue' ? 'Blue Trainer' : 'Red Trainer',
    nickname: slot === 'blue' ? 'Player 1' : 'Player 2',
    element: slot === 'blue' ? 'water' : 'fire',
    originalPhotoDataUrl: null,
    generatedArtworkDataUrl: null,
    pokemonAvatarId: slot === 'blue' ? 'squirtle' : 'charmander',
    activeArtworkSource: 'pokemon',
    sourceCardId: null,
    sourceSerialNumber: null,
  };
}

function cardToTrainer(card: PokeVerseCard, slot: 'blue' | 'red'): TrainerConfig {
  return {
    slot,
    name: card.creatorName,
    nickname: card.nickname || `${getElement(card.element).shortTag} Trainer`,
    element: card.element,
    originalPhotoDataUrl: card.originalPhotoDataUrl,
    generatedArtworkDataUrl: card.generatedArtworkDataUrl,
    pokemonAvatarId: card.pokemonAvatarId,
    activeArtworkSource: card.activeArtworkSource,
    sourceCardId: card.id,
    sourceSerialNumber: card.serialNumber,
  };
}

function playTone(enabled: boolean, freq: number, durationMs: number, type: OscillatorType = 'triangle') {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // Ignore audio context restrictions
  }
}

export const BattleArenaPage: React.FC<BattleArenaPageProps> = ({
  cards,
  pendingTransfer,
  onDismissTransfer,
  onBackToStudio,
  settings,
  onNotify,
}) => {
  const [phase, setPhase] = useState<'setup' | 'battle' | 'victory'>('setup');
  const [blueConfig, setBlueConfig] = useState<TrainerConfig>(() => createDefaultTrainer('blue'));
  const [redConfig, setRedConfig] = useState<TrainerConfig>(() => createDefaultTrainer('red'));
  const [showMatchupChart, setShowMatchupChart] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [cropTarget, setCropTarget] = useState<{
    slot: 'blue' | 'red';
    dataUrl: string;
  } | null>(null);
  const [generatingSlot, setGeneratingSlot] = useState<'blue' | 'red' | null>(null);

  // Active battle state
  const [blueState, setBlueState] = useState<ActiveCombatantState | null>(null);
  const [redState, setRedState] = useState<ActiveCombatantState | null>(null);
  const [activeTurn, setActiveTurn] = useState<'blue' | 'red'>('blue');
  const [turnNumber, setTurnNumber] = useState(1);
  const [battleLog, setBattleLog] = useState<BattleLogEntry[]>([]);
  const [winnerSlot, setWinnerSlot] = useState<'blue' | 'red' | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const blueFileRef = useRef<HTMLInputElement | null>(null);
  const redFileRef = useRef<HTMLInputElement | null>(null);

  const transferredCard = pendingTransfer
    ? cards.find((c) => c.id === pendingTransfer.cardId) ?? null
    : null;

  useEffect(() => {
    if (transferredCard) {
      setLiveAnnouncement(
        `Card ${transferredCard.serialNumber} (${transferredCard.creatorName}) is ready to load into Blue or Red Trainer.`
      );
    }
  }, [transferredCard]);

  const updateTrainer = (
    slot: 'blue' | 'red',
    updater: (prev: TrainerConfig) => TrainerConfig
  ) => {
    if (slot === 'blue') setBlueConfig(updater);
    else setRedConfig(updater);
  };

  const handleLoadStudioCard = (slot: 'blue' | 'red', cardId: string) => {
    const card = cards.find((c) => c.id === cardId);
    if (!card) return;
    updateTrainer(slot, () => cardToTrainer(card, slot));
    onNotify(
      `Loaded ${card.creatorName} (${card.serialNumber}) as ${slot === 'blue' ? 'Blue Trainer' : 'Red Trainer'}.`,
      'success'
    );
  };

  const handleUploadPhoto = async (
    slot: 'blue' | 'red',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) {
      onNotify('Please select a JPG, PNG, or WebP image file.', 'error');
      return;
    }
    try {
      const scaled = await downscaleUploadedImage(file, settings.maxUploadDimension);
      setCropTarget({ slot, dataUrl: scaled });
    } catch {
      onNotify('Could not read that photo on this device.', 'error');
    }
  };

  const handleGenerateTrainerArt = async (slot: 'blue' | 'red') => {
    const cfg = slot === 'blue' ? blueConfig : redConfig;
    setGeneratingSlot(slot);
    try {
      const art = await generateLocalCharacterArtwork({
        sourcePhotoDataUrl:
          cfg.originalPhotoDataUrl && cfg.activeArtworkSource !== 'pokemon'
            ? cfg.originalPhotoDataUrl
            : cfg.originalPhotoDataUrl && !cfg.pokemonAvatarId
              ? cfg.originalPhotoDataUrl
              : null,
        pokemonAvatarId: cfg.pokemonAvatarId,
        elementId: cfg.element,
        stylePreset: settings.defaultArtStyle,
        settings,
        characterName: cfg.name,
      });
      updateTrainer(slot, (prev) => ({
        ...prev,
        generatedArtworkDataUrl: art,
        activeArtworkSource: 'generated',
      }));
      onNotify('Generated trainer art on this device. Original photo kept intact.', 'success');
    } catch {
      onNotify('Could not generate trainer artwork.', 'error');
    } finally {
      setGeneratingSlot(null);
    }
  };

  const startBattle = () => {
    const makeCombatant = (cfg: TrainerConfig): ActiveCombatantState => {
      const el = getElement(cfg.element);
      return {
        config: {
          ...cfg,
          name: cfg.name.trim() || (cfg.slot === 'blue' ? 'Blue Trainer' : 'Red Trainer'),
        },
        hp: el.baseHp,
        maxHp: el.baseHp,
        atk: el.baseAtk,
        def: el.baseDef,
        energy: 2,
        maxEnergy: 5,
        isDefending: false,
      };
    };

    const blue = makeCombatant(blueConfig);
    const red = makeCombatant(redConfig);
    setBlueState(blue);
    setRedState(red);
    setActiveTurn('blue');
    setTurnNumber(1);
    setWinnerSlot(null);
    setBattleLog([
      {
        id: 'start',
        turn: 0,
        actorSlot: 'blue',
        actorName: 'Arena',
        actionName: 'Match Start',
        message: `${blue.config.name} (${getElement(blue.config.element).name}) vs ${red.config.name} (${getElement(red.config.element).name})! Blue Trainer moves first.`,
        effectiveness: 'neutral',
        damage: 0,
      },
    ]);
    setPhase('battle');
    setLiveAnnouncement(`Battle started! ${blue.config.name} goes first.`);
    playTone(soundEnabled, 520, 140);
  };

  const handleAction = (action: 'quick' | 'legendary' | 'defend' | 'charge') => {
    if (phase !== 'battle' || !blueState || !redState) return;

    const actor = activeTurn === 'blue' ? blueState : redState;
    const target = activeTurn === 'blue' ? redState : blueState;
    const actorEl = getElement(actor.config.element);
    const matchup = getTypeMatchup(actor.config.element, target.config.element);

    let nextActor = { ...actor, isDefending: false };
    let nextTarget = { ...target };
    let damage = 0;
    let actionName = '';
    let message = '';
    let effectiveness: BattleLogEntry['effectiveness'] = 'neutral';

    if (action === 'quick') {
      actionName = 'Quick Attack';
      const raw = actor.atk * matchup.multiplier - target.def * 0.25;
      const defended = target.isDefending ? raw * 0.5 : raw;
      damage = Math.max(8, Math.round(defended));
      nextTarget.hp = Math.max(0, target.hp - damage);
      nextTarget.isDefending = false;
      nextActor.energy = Math.min(actor.maxEnergy, actor.energy + 1);
      effectiveness = matchup.label;
      message = `${actor.config.name} used Quick Attack for ${damage} damage!${
        target.isDefending ? ' (Shield halved impact)' : ''
      }${matchup.label === 'super' ? ' Super Effective!' : matchup.label === 'resisted' ? ' Resisted.' : ''}`;
      playTone(soundEnabled, matchup.label === 'super' ? 660 : 420, 130);
    } else if (action === 'legendary') {
      if (actor.energy < 3) return;
      actionName = actorEl.moveName;
      const raw = (actor.atk + 18) * matchup.multiplier - target.def * 0.2;
      const defended = target.isDefending ? raw * 0.5 : raw;
      damage = Math.max(16, Math.round(defended));
      nextTarget.hp = Math.max(0, target.hp - damage);
      nextTarget.isDefending = false;
      nextActor.energy = actor.energy - 3;
      effectiveness = matchup.label;
      message = `${actor.config.name} unleashed ${actorEl.moveName} for ${damage} damage!${
        target.isDefending ? ' (Shield halved impact)' : ''
      }${matchup.label === 'super' ? ' Super Effective!' : matchup.label === 'resisted' ? ' Resisted.' : ''}`;
      playTone(soundEnabled, 780, 180, 'sawtooth');
    } else if (action === 'defend') {
      actionName = 'Defend';
      const heal = 8;
      nextActor.isDefending = true;
      nextActor.hp = Math.min(actor.maxHp, actor.hp + heal);
      nextActor.energy = Math.min(actor.maxEnergy, actor.energy + 1);
      effectiveness = 'support';
      message = `${actor.config.name} raised an Elemental Shield (-50% next hit), recovered ${heal} HP, and gained +1 Energy.`;
      playTone(soundEnabled, 340, 120, 'sine');
    } else {
      actionName = 'Charge Energy';
      const prevE = actor.energy;
      nextActor.energy = Math.min(actor.maxEnergy, actor.energy + 2);
      effectiveness = 'support';
      message = `${actor.config.name} charged elemental energy (${prevE} → ${nextActor.energy}).`;
      playTone(soundEnabled, 580, 140, 'sine');
    }

    if (activeTurn === 'blue') {
      setBlueState(nextActor);
      setRedState(nextTarget);
    } else {
      setRedState(nextActor);
      setBlueState(nextTarget);
    }

    const entry: BattleLogEntry = {
      id: `${turnNumber}-${Date.now()}`,
      turn: turnNumber,
      actorSlot: activeTurn,
      actorName: actor.config.name,
      actionName,
      message,
      effectiveness,
      damage,
    };

    setBattleLog((prev) => [entry, ...prev]);

    if (nextTarget.hp <= 0) {
      setWinnerSlot(activeTurn);
      setPhase('victory');
      setLiveAnnouncement(`${actor.config.name} wins the battle!`);
      playTone(soundEnabled, 880, 260);
    } else {
      const nextSlot = activeTurn === 'blue' ? 'red' : 'blue';
      setActiveTurn(nextSlot);
      setTurnNumber((t) => t + 1);
      setLiveAnnouncement(`${message} Now ${nextTarget.config.name}'s turn.`);
    }
  };

  const renderTrainerBuilder = (slot: 'blue' | 'red', cfg: TrainerConfig) => {
    const isBlue = slot === 'blue';
    const fileRef = isBlue ? blueFileRef : redFileRef;
    const el = getElement(cfg.element);
    const avatar = getPokemonAvatar(cfg.pokemonAvatarId);
    const { imageUrl, sourceLabel } = resolveActiveArtworkUrl({
      originalPhotoDataUrl: cfg.originalPhotoDataUrl,
      generatedArtworkDataUrl: cfg.generatedArtworkDataUrl,
      pokemonAvatarId: cfg.pokemonAvatarId,
      activeArtworkSource: cfg.activeArtworkSource,
    });

    return (
      <div
        className={`rounded-2xl border-2 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm ${
          isBlue ? 'border-blue-500' : 'border-rose-500'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <p className={`text-xs font-bold ${isBlue ? 'text-blue-700 dark:text-blue-400' : 'text-rose-700 dark:text-rose-400'}`}>
              {isBlue ? 'Blue Trainer · Player 1' : 'Red Trainer · Player 2'}
            </p>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              {cfg.name || (isBlue ? 'Blue Trainer' : 'Red Trainer')}
            </h2>
          </div>
          {cfg.sourceSerialNumber && (
            <span className="font-mono-tabular rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              Studio Card: {cfg.sourceSerialNumber}
            </span>
          )}
        </div>

        {/* Bring in a Saved Studio Card */}
        {cards.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <label
              htmlFor={`arena-import-${slot}`}
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Load Saved Card from PokéVerse Studio
            </label>
            <select
              id={`arena-import-${slot}`}
              value={cfg.sourceCardId ?? ''}
              onChange={(e) => {
                if (e.target.value) handleLoadStudioCard(slot, e.target.value);
              }}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">-- Build custom trainer or pick a saved card --</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.serialNumber} — {c.creatorName} ({getElement(c.element).name})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Trainer Name & Nickname */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`arena-name-${slot}`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Trainer Name
            </label>
            <input
              id={`arena-name-${slot}`}
              type="text"
              maxLength={28}
              value={cfg.name}
              onChange={(e) => updateTrainer(slot, (p) => ({ ...p, name: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor={`arena-nick-${slot}`} className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Title / Nickname
            </label>
            <input
              id={`arena-nick-${slot}`}
              type="text"
              maxLength={32}
              value={cfg.nickname}
              onChange={(e) => updateTrainer(slot, (p) => ({ ...p, nickname: e.target.value }))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        {/* 8 Elements Picker */}
        <div className="mt-4">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Select Element (8 Elements)
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {ELEMENTS.map((item) => {
              const active = cfg.element === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateTrainer(slot, (p) => ({ ...p, element: item.id }))}
                  aria-pressed={active}
                  className={`flex min-h-[42px] flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span className="truncate max-w-full">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Artwork Preview & Switcher (Preserving Original Photo) */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex items-start gap-3">
            <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
              {imageUrl ? (
                <img src={imageUrl} alt={`${cfg.name} ${sourceLabel}`} className="h-full w-full object-cover" />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center text-3xl"
                  style={{ backgroundColor: avatar?.bgHex ?? el.surfaceHex }}
                >
                  {avatar?.emoji ?? el.emoji}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Active Image: {sourceLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadPhoto(slot, e)}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  {cfg.originalPhotoDataUrl ? 'Replace Photo' : 'Upload Photo'}
                </button>
                <button
                  type="button"
                  disabled={generatingSlot === slot}
                  onClick={() => handleGenerateTrainerArt(slot)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {generatingSlot === slot ? 'Generating...' : 'Generate Art'}
                </button>
              </div>

              {/* Switch between Original Photo / Generated Art / Pokémon Avatar */}
              <div className="flex flex-wrap gap-1">
                {(['original', 'generated', 'pokemon'] as ArtworkSource[]).map((src) => {
                  const enabled =
                    (src === 'original' && Boolean(cfg.originalPhotoDataUrl)) ||
                    (src === 'generated' && Boolean(cfg.generatedArtworkDataUrl)) ||
                    (src === 'pokemon' && Boolean(cfg.pokemonAvatarId));
                  if (!enabled) return null;
                  const label =
                    src === 'original'
                      ? 'Original Photo'
                      : src === 'generated'
                        ? 'Anime Pokémon Style'
                        : 'Pokémon Avatar';
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() =>
                        updateTrainer(slot, (p) => ({ ...p, activeArtworkSource: src }))
                      }
                      className={`rounded px-2 py-1 text-[10px] font-semibold ${
                        cfg.activeArtworkSource === src
                          ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-white text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact 10 Pokémon Avatars row */}
          <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-700">
            <p className="mb-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Pokémon Avatar Choices (10)
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {POKEMON_AVATARS.map((av) => {
                const selected = cfg.pokemonAvatarId === av.id && cfg.activeArtworkSource === 'pokemon';
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() =>
                      updateTrainer(slot, (p) => ({
                        ...p,
                        pokemonAvatarId: av.id as PokemonAvatarId,
                        activeArtworkSource: 'pokemon',
                      }))
                    }
                    title={av.name}
                    aria-label={`${av.name} avatar`}
                    className={`flex min-h-[38px] items-center justify-center rounded-lg border text-base transition-colors ${
                      selected
                        ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                        : 'border-slate-200 bg-white hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span aria-hidden="true">{av.emoji}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Stats preview */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            {el.emoji} <strong className="text-slate-900 dark:text-slate-200">{el.name}</strong> · Move: <strong className="text-slate-900 dark:text-slate-200">{el.moveName}</strong>
          </span>
          <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
            HP {el.baseHp} · ATK {el.baseAtk} · DEF {el.baseDef}
          </span>
        </div>
      </div>
    );
  };

  const renderCombatantCard = (state: ActiveCombatantState, slot: 'blue' | 'red') => {
    const isBlue = slot === 'blue';
    const isTurn = phase === 'battle' && activeTurn === slot;
    const isWinner = phase === 'victory' && winnerSlot === slot;
    const el = getElement(state.config.element);
    const avatar = getPokemonAvatar(state.config.pokemonAvatarId);
    const { imageUrl, sourceLabel } = resolveActiveArtworkUrl({
      originalPhotoDataUrl: state.config.originalPhotoDataUrl,
      generatedArtworkDataUrl: state.config.generatedArtworkDataUrl,
      pokemonAvatarId: state.config.pokemonAvatarId,
      activeArtworkSource: state.config.activeArtworkSource,
    });
    const hpPercent = Math.max(0, Math.round((state.hp / state.maxHp) * 100));

    return (
      <div
        className={`relative rounded-2xl border-2 p-5 transition-all ${
          isWinner
            ? 'border-amber-400 bg-slate-900 shadow-lg ring-2 ring-amber-400/50'
            : isTurn
              ? isBlue
                ? 'border-blue-400 bg-slate-900 shadow-lg ring-2 ring-blue-400/40'
                : 'border-rose-400 bg-slate-900 shadow-lg ring-2 ring-rose-400/40'
              : 'border-slate-700 bg-slate-900/75'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={`text-xs font-bold ${isBlue ? 'text-blue-400' : 'text-rose-400'}`}>
              {isBlue ? 'Blue Trainer (P1)' : 'Red Trainer (P2)'}
              {isTurn && ' · ACTIVE TURN'}
              {isWinner && ' · WINNER'}
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold text-white">
              {state.config.name}
            </h3>
            <p className="text-xs text-slate-300">
              {state.config.nickname} · {el.emoji} {el.name}
            </p>
          </div>

          {state.isDefending && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-2.5 py-1 text-xs font-semibold text-cyan-200">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Shield Active
            </span>
          )}
        </div>

        {/* Artwork Window */}
        <div
          className={`relative mt-4 aspect-[16/10] w-full overflow-hidden rounded-xl border-2 bg-slate-950 ${
            state.config.activeArtworkSource === 'generated' && imageUrl ? 'animate-anime-sheen' : ''
          }`}
          style={{ borderColor: el.primaryHex }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`${state.config.name} (${sourceLabel})`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center"
              style={{
                background: `radial-gradient(circle, ${avatar?.bgHex ?? el.surfaceHex}, ${el.primaryHex})`,
              }}
            >
              <span className="text-6xl" aria-hidden="true">
                {avatar?.emoji ?? el.emoji}
              </span>
              <span className="mt-1 rounded bg-white/85 px-2 py-0.5 text-xs font-bold text-slate-900">
                {avatar?.name ?? el.name}
              </span>
            </div>
          )}
        </div>

        {/* Health & Energy Bars */}
        <div className="mt-4 space-y-3">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
              <span>Health</span>
              <span className="font-mono-tabular">
                HP: {state.hp} / {state.maxHp}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-200 ${
                  hpPercent > 50
                    ? 'bg-emerald-500'
                    : hpPercent > 25
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-200">
            <span className="font-semibold">Energy</span>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3, 4].map((pip) => (
                <span
                  key={pip}
                  className={`h-3 w-5 rounded-sm ${
                    pip < state.energy ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
              <span className="font-mono-tabular ml-1 font-bold">
                {state.energy}/{state.maxEnergy}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-xs text-slate-300">
            <span className="font-mono-tabular">ATK {state.atk} · DEF {state.def}</span>
            <span>Move: {el.moveName}</span>
          </div>
        </div>
      </div>
    );
  };

  const activeCombatant = activeTurn === 'blue' ? blueState : redState;
  const defendingCombatant = activeTurn === 'blue' ? redState : blueState;
  const activeMatchup =
    activeCombatant && defendingCombatant
      ? getTypeMatchup(activeCombatant.config.element, defendingCombatant.config.element)
      : null;

  return (
    <div className="space-y-8 pb-16">
      {/* Accessible Live Announcement Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Arena Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <img
              src="/assets/aistudio/DPSGMR-Logo_97c04526.png"
              alt="DPSG Meerut Road Logo"
              className="h-10 w-auto shrink-0 object-contain"
            />
            <span className="font-display text-xs font-bold text-slate-900 dark:text-slate-100">
              Digital Arts / Workshop Team / DPSG MR
            </span>
            <PokeVerseLogo />
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                PokéVerse Battle Arena
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Local 2-Player Pass & Play on this device · 8 Balanced Elements · Bring cards from the Studio
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
            <button
              type="button"
              onClick={() => setShowMatchupChart((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              {showMatchupChart ? 'Hide 8-Element Chart' : '8-Element Chart'}
            </button>
            <a
              href="DPSG-PokeVérse-UDAAN-2026.html"
              onClick={(e) => {
                e.preventDefault();
                onBackToStudio();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Card Studio
            </a>
          </div>
        </div>

        {/* Studio-to-Arena Transfer Prompt */}
        {transferredCard && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800/70 dark:bg-blue-950/50">
            <div className="text-sm text-slate-900 dark:text-white">
              <p className="font-bold">
                Card Ready from Studio: {transferredCard.creatorName} ({transferredCard.serialNumber})
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Choose which trainer corner should use this card:
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleLoadStudioCard('blue', transferredCard.id);
                  onDismissTransfer();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Load as Blue Trainer (P1)
              </button>
              <button
                type="button"
                onClick={() => {
                  handleLoadStudioCard('red', transferredCard.id);
                  onDismissTransfer();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Load as Red Trainer (P2)
              </button>
              <button
                type="button"
                onClick={onDismissTransfer}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Collapsible 8-Element Advantage Chart */}
        {showMatchupChart && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <h2 className="font-display text-sm font-bold text-slate-950 dark:text-white mb-3">
              Eight-Element Strengths & Weaknesses (1.35× Super Effective · 0.75× Resisted)
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {ELEMENTS.map((el) => (
                <div
                  key={el.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <p className="font-bold text-slate-950 dark:text-white">
                    {el.emoji} {el.name} — {el.moveName}
                  </p>
                  <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                    Strong vs: {el.strongAgainst.map((id) => getElement(id).name).join(', ')}
                  </p>
                  <p className="text-rose-700 dark:text-rose-400">
                    Weak vs: {el.weakAgainst.map((id) => getElement(id).name).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* SETUP PHASE */}
      {phase === 'setup' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {renderTrainerBuilder('blue', blueConfig)}
            {renderTrainerBuilder('red', redConfig)}
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Both trainers ready? Take turns on this device using Quick Attack, Legendary Move, Defend, and Charge Energy.
            </p>
            <button
              type="button"
              onClick={startBattle}
              className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-950 px-8 py-3 text-base font-bold text-white shadow-sm hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <Swords className="h-5 w-5" aria-hidden="true" />
              Start Local Battle
            </button>
          </div>
        </section>
      )}

      {/* ACTIVE BATTLE OR VICTORY PHASE */}
      {(phase === 'battle' || phase === 'victory') && blueState && redState && (
        <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5 sm:p-8 text-white shadow-lg space-y-6">
          {/* Turn / Winner Banner */}
          {phase === 'victory' && winnerSlot ? (
            <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 p-6 text-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-display mt-3 text-3xl font-extrabold text-white">
                {(winnerSlot === 'blue' ? blueState : redState).config.name} Wins!
              </h2>
              <p className="mt-1 text-sm text-amber-200">
                {winnerSlot === 'blue' ? 'Blue Trainer (Player 1)' : 'Red Trainer (Player 2)'} claimed victory in {turnNumber} turns!
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={startBattle}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Play Again (Same Trainers)
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
                >
                  Create New Trainers
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-5 py-3.5">
              <div>
                <p className="font-mono-tabular text-xs text-slate-400">Turn {turnNumber}</p>
                <p className="font-display text-lg font-bold text-white">
                  {activeTurn === 'blue' ? 'Blue Trainer (Player 1)' : 'Red Trainer (Player 2)'}’s Turn — {activeCombatant?.config.name}
                </p>
              </div>
              {activeMatchup && (
                <p className="text-xs font-medium text-slate-300">
                  Matchup: {activeMatchup.note}
                </p>
              )}
            </div>
          )}

          {/* Two Trainer Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {renderCombatantCard(blueState, 'blue')}
            {renderCombatantCard(redState, 'red')}
          </div>

          {/* 4 Action Buttons */}
          {phase === 'battle' && activeCombatant && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <p className="mb-3 text-xs font-semibold text-slate-300">
                Choose an action for {activeCombatant.config.name}:
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleAction('quick')}
                  className="flex min-h-[60px] flex-col items-start justify-center rounded-xl bg-white px-4 py-3 text-left text-slate-950 transition-colors hover:bg-slate-100"
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Swords className="h-4 w-4" aria-hidden="true" />
                    Quick Attack
                  </span>
                  <span className="text-[11px] text-slate-600">0 Energy · +1 Energy gained</span>
                </button>

                <button
                  type="button"
                  disabled={activeCombatant.energy < 3}
                  onClick={() => handleAction('legendary')}
                  className="flex min-h-[60px] flex-col items-start justify-center rounded-xl bg-amber-400 px-4 py-3 text-left text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    {getElement(activeCombatant.config.element).moveName}
                  </span>
                  <span className="text-[11px] text-slate-800">
                    Legendary Move · Costs 3 Energy
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction('defend')}
                  className="flex min-h-[60px] flex-col items-start justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-3 text-left text-white transition-colors hover:bg-cyan-500/25"
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <Shield className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    Defend
                  </span>
                  <span className="text-[11px] text-cyan-200">
                    0 Energy · -50% hit, +8 HP, +1 Energy
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction('charge')}
                  className="flex min-h-[60px] flex-col items-start justify-center rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 py-3 text-left text-white transition-colors hover:bg-violet-500/25"
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold">
                    <BatteryCharging className="h-4 w-4 text-violet-300" aria-hidden="true" />
                    Charge Energy
                  </span>
                  <span className="text-[11px] text-violet-200">
                    0 Energy · +2 Energy (max 5)
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Readable Battle Log */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                <Zap className="h-4 w-4 text-amber-400" aria-hidden="true" />
                Battle Log
              </h3>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="text-xs font-semibold text-slate-300 hover:text-white underline"
              >
                Exit to Trainer Setup
              </button>
            </div>
            <ul className="max-h-52 space-y-2 overflow-y-auto pr-1 text-xs">
              {battleLog.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-lg bg-slate-950/70 px-3 py-2 text-slate-200"
                >
                  <span>
                    <span className="font-mono-tabular mr-2 text-slate-400">
                      {item.turn > 0 ? `[T${item.turn}]` : '[Start]'}
                    </span>
                    {item.message}
                  </span>
                  {item.damage > 0 && (
                    <span className="font-mono-tabular shrink-0 font-bold text-amber-300">
                      -{item.damage} HP
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {cropTarget && (
        <PhotoCropModal
          sourceDataUrl={cropTarget.dataUrl}
          onConfirm={(cropped) => {
            updateTrainer(cropTarget.slot, (prev) => ({
              ...prev,
              originalPhotoDataUrl: cropped,
              activeArtworkSource: 'original',
            }));
            setCropTarget(null);
            onNotify('Trainer photo cropped locally on this device.', 'success');
          }}
          onCancel={() => setCropTarget(null)}
        />
      )}
    </div>
  );
};

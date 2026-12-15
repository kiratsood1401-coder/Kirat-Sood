import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crop,
  Download,
  ImagePlus,
  Layers,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ArtStylePreset,
  ArtworkSource,
  ElementId,
  OperatorSettings,
  PokeVerseCard,
  PokemonAvatarId,
} from '../types/pokeverse';
import type { StudioDraftState } from '../utils/storage';
import {
  extractVisitorNumber,
  formatSerialNumber,
  formatVisitorNumber,
} from '../utils/storage';
import { ELEMENTS, getElement } from '../data/elements';
import { POKEMON_AVATARS, getPokemonAvatar } from '../data/avatars';
import {
  downscaleUploadedImage,
  generateLocalCharacterArtwork,
} from '../utils/artworkGenerator';
import { downloadTradingCardPng } from '../utils/cardExporter';
import { TradingCard } from './TradingCard';
import { PhotoCropModal } from './PhotoCropModal';
import { DpsgFullBanner, PokeVerseLogo } from './BrandLogos';

interface StudioPageProps {
  draft: StudioDraftState;
  resetKey: number;
  onUpdateDraft: (updater: (prev: StudioDraftState) => StudioDraftState) => void;
  onResetDraft: () => void;
  cards: PokeVerseCard[];
  nextSerialIndex: number;
  settings: OperatorSettings;
  onSaveCard: (
    draft: StudioDraftState,
    forceNewVisitor?: boolean
  ) => { savedCard?: PokeVerseCard; error?: string };
  onReopenCard: (card: PokeVerseCard) => void;
  onGoToPrint: (cardId: string) => void;
  onSendToArena: (card: PokeVerseCard) => void;
  onNavigateArena: () => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const STEPS = [
  { num: 1, label: 'Name & Title' },
  { num: 2, label: 'Image Source' },
  { num: 3, label: 'Element' },
  { num: 4, label: 'Create Art' },
  { num: 5, label: 'Approve' },
  { num: 6, label: 'Card Design' },
  { num: 7, label: 'Front & Back' },
  { num: 8, label: 'Save & Share' },
];

const ART_STYLES: { id: ArtStylePreset; label: string; hint: string }[] = [
  {
    id: 'anime-pokemon',
    label: 'Anime Pokémon Style',
    hint: 'Cel-shaded anime ink portrait + animated card aura',
  },
  { id: 'cel-shaded', label: 'Cel-Shaded Hero', hint: 'Crisp vivid festival portrait lighting' },
  { id: 'elemental-aura', label: 'Elemental Aura', hint: 'Balanced glow matching your element' },
  { id: 'comic-ink', label: 'Comic Ink', hint: 'Bold contrast with studio halftone accents' },
  { id: 'pixel-pop', label: 'Pixel Pop', hint: 'Playful retro pixel-art character pass' },
];

const BG_SWATCHES = ['#FFF7ED', '#F0F9FF', '#F0FDF4', '#FEFCE8', '#F5F3FF', '#F1F5F9', '#ECFEFF', '#FFFBEB', '#FFFFFF'];
const FRAME_SWATCHES = ['#EA580C', '#0284C7', '#16A34A', '#CA8A04', '#7C3AED', '#334155', '#0891B2', '#92400E', '#0F172A'];

export const StudioPage: React.FC<StudioPageProps> = ({
  draft,
  resetKey,
  onUpdateDraft,
  onResetDraft,
  cards,
  nextSerialIndex,
  settings,
  onSaveCard,
  onReopenCard,
  onGoToPrint,
  onSendToArena,
  onNavigateArena,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const studioAnchorRef = useRef<HTMLElement | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [pendingCropUrl, setPendingCropUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [showBothSides, setShowBothSides] = useState(false);
  const [revealCounter, setRevealCounter] = useState(0);
  const [lastSavedCard, setLastSavedCard] = useState<PokeVerseCard | null>(null);

  useEffect(() => {
    if (resetKey > 0) {
      setLastSavedCard(null);
      setPendingCropUrl(null);
      setCardFlipped(false);
      setShowBothSides(false);
    }
  }, [resetKey]);

  const selectedElement = getElement(draft.element);
  const editingCard = draft.editingCardId
    ? cards.find((c) => c.id === draft.editingCardId) ?? null
    : null;
  const previewSerial = editingCard
    ? editingCard.serialNumber
    : formatSerialNumber(nextSerialIndex);
  const previewVisitorNumber = extractVisitorNumber(previewSerial);
  const nextVisitorNumber = formatVisitorNumber(nextSerialIndex);

  const step = draft.currentStep;

  const setStep = (nextStep: number) => {
    const bounded = Math.max(1, Math.min(8, nextStep));
    onUpdateDraft((prev) => ({ ...prev, currentStep: bounded }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Please choose a JPG, PNG, or WebP image file.', 'error');
      return;
    }
    try {
      const scaled = await downscaleUploadedImage(file, settings.maxUploadDimension);
      setPendingCropUrl(scaled);
    } catch {
      onNotify('Could not open that photo on this device. Please try another file.', 'error');
    }
  };

  const handleConfirmCrop = (croppedDataUrl: string) => {
    setPendingCropUrl(null);
    onUpdateDraft((prev) => ({
      ...prev,
      originalPhotoDataUrl: croppedDataUrl,
      activeArtworkSource: 'original',
      artworkApproved: false,
    }));
    setRevealCounter((c) => c + 1);
    onNotify('Original photo saved on this device.', 'success');
  };

  const handleRemoveOriginalPhoto = () => {
    onUpdateDraft((prev) => {
      const nextSource: ArtworkSource = prev.generatedArtworkDataUrl
        ? 'generated'
        : 'pokemon';
      return {
        ...prev,
        originalPhotoDataUrl: null,
        activeArtworkSource: nextSource,
        artworkApproved: false,
      };
    });
    onNotify('Original photo removed. Your other choices remain available.', 'info');
  };

  const handleSelectPokemon = (avatarId: PokemonAvatarId) => {
    onUpdateDraft((prev) => ({
      ...prev,
      pokemonAvatarId: avatarId,
      activeArtworkSource: 'pokemon',
      artworkApproved: false,
    }));
    setRevealCounter((c) => c + 1);
  };

  const handleSelectElement = (elementId: ElementId) => {
    const el = getElement(elementId);
    onUpdateDraft((prev) => ({
      ...prev,
      element: elementId,
      design: {
        ...prev.design,
        bgColor: el.surfaceHex,
        frameColor: el.primaryHex,
      },
    }));
  };

  const handleGenerateArtwork = async (styleOverride?: ArtStylePreset) => {
    const style = styleOverride ?? draft.artStyleUsed;
    setIsGenerating(true);
    try {
      const usePhotoBase =
        draft.originalPhotoDataUrl && draft.activeArtworkSource !== 'pokemon'
          ? draft.originalPhotoDataUrl
          : draft.originalPhotoDataUrl && !draft.pokemonAvatarId
            ? draft.originalPhotoDataUrl
            : draft.activeArtworkSource === 'pokemon'
              ? null
              : draft.originalPhotoDataUrl;

      const artUrl = await generateLocalCharacterArtwork({
        sourcePhotoDataUrl: usePhotoBase,
        pokemonAvatarId: draft.pokemonAvatarId,
        elementId: draft.element,
        stylePreset: style,
        settings,
        characterName: draft.creatorName,
      });

      onUpdateDraft((prev) => ({
        ...prev,
        generatedArtworkDataUrl: artUrl,
        activeArtworkSource: 'generated',
        artStyleUsed: style,
        artworkApproved: false,
      }));
      setRevealCounter((c) => c + 1);
      onNotify(
        style === 'anime-pokemon'
          ? 'Animated portrait into Anime Pokémon Style on this device. Your original photo is preserved.'
          : 'Generated stylized character artwork on this device. Your original photo is preserved.',
        'success'
      );
    } catch {
      onNotify('Could not generate artwork on this device. Try selecting an avatar or retrying.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = (forceNewVisitor = false): PokeVerseCard | null => {
    if (!draft.creatorName.trim()) {
      onNotify('Please enter a character or visitor name in Step 1 before saving.', 'error');
      setStep(1);
      return null;
    }
    const approvedDraft: StudioDraftState = {
      ...draft,
      artworkApproved: true,
    };
    const result = onSaveCard(approvedDraft, forceNewVisitor);
    if (result.error || !result.savedCard) {
      onNotify(result.error || 'Could not save card.', 'error');
      return null;
    }
    setLastSavedCard(result.savedCard);
    const savedNum = extractVisitorNumber(result.savedCard.serialNumber);
    onNotify(`Visitor Card #${savedNum} (${result.savedCard.serialNumber}) saved!`, 'success');
    return result.savedCard;
  };

  const handleSaveAndPrint = () => {
    const saved = handleSave();
    if (saved) onGoToPrint(saved.id);
  };

  const handleSaveAndBattle = () => {
    const saved = handleSave();
    if (saved) onSendToArena(saved);
  };

  const handleDownloadCardPng = async (cardOverride?: PokeVerseCard) => {
    try {
      const target = cardOverride ?? {
        creatorName: draft.creatorName,
        nickname: draft.nickname,
        element: draft.element,
        serialNumber: previewSerial,
        originalPhotoDataUrl: draft.originalPhotoDataUrl,
        generatedArtworkDataUrl: draft.generatedArtworkDataUrl,
        pokemonAvatarId: draft.pokemonAvatarId,
        activeArtworkSource: draft.activeArtworkSource,
        design: draft.design,
      };
      const fileName = await downloadTradingCardPng(target);
      onNotify(`Downloaded ${fileName}!`, 'success');
    } catch {
      onNotify('Could not export card image on this device.', 'error');
    }
  };

  const availableImageCount =
    (draft.originalPhotoDataUrl ? 1 : 0) +
    (draft.generatedArtworkDataUrl ? 1 : 0) +
    (draft.pokemonAvatarId ? 1 : 0);

  const selectedAvatar = getPokemonAvatar(draft.pokemonAvatarId);

  return (
    <div className="space-y-12 pb-16">
      {/* Workshop Hero Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-4">
                <DpsgFullBanner />
                <PokeVerseLogo showText />
              </div>
              <p className="text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-400">
                UDAAN 2026 · Digital Arts Workshop · 8 Elemental Themes
              </p>
              <h1 className="font-display mt-2.5 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl text-balance dark:text-white">
                Turn your portrait or avatar into an elemental trading card.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Welcome to PokéVerse at UDAAN 2026! Follow eight simple steps to frame your photo or pick a Pokémon avatar, choose one of eight elements, generate studio artwork locally on this device, customize your collectible card, print it, and challenge a friend in the Battle Arena.
              </p>
            </div>

            <div className="mt-7 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    studioAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 dark:focus-visible:outline-white whitespace-nowrap"
                >
                  Start Creating Your Card
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="DPSG-PokeVérse-Battle-Arena.html"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateArena();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Swords className="h-4 w-4 text-slate-700 dark:text-slate-300" aria-hidden="true" />
                  Visit Battle Arena
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  On-device privacy: Photos never leave this device
                </span>
                <span aria-hidden="true">·</span>
                <span>Current Card: <strong className="font-mono-tabular text-slate-900 dark:text-white">#{previewVisitorNumber}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Saved in Studio: <strong className="font-mono-tabular text-slate-900 dark:text-white">{cards.length}</strong></span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/workshop_hero_art_1797306000751.jpg"
                  alt="Students creating elemental trading cards at the UDAAN 2026 Digital Arts Workshop"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-amber-50 via-sky-50 to-violet-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-6 text-center">
                  <div className="grid grid-cols-4 gap-2 text-2xl" aria-hidden="true">
                    {ELEMENTS.map((el) => (
                      <span
                        key={el.id}
                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-xs border border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                      >
                        {el.emoji}
                      </span>
                    ))}
                  </div>
                  <p className="font-display mt-4 text-base font-bold text-slate-900 dark:text-white">
                    Eight Elements · Endless Art
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    UDAAN 2026 Digital Arts Workshop
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Guided 8-Step Studio Workspace */}
      <section ref={studioAnchorRef} aria-label="PokéVerse Card Studio" className="space-y-6">
        {/* Step Progress Rail */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Card Creation Studio — Step {step} of 8: {STEPS[step - 1].label}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {editingCard
                  ? `Editing Visitor Card #${previewVisitorNumber} (${editingCard.serialNumber}). Click "Next Visitor" to create Card #${nextVisitorNumber}.`
                  : `Creating Visitor Card #${previewVisitorNumber} — move back or ahead anytime; your progress and original photo stay intact.`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                Card #{previewVisitorNumber}
              </span>
              {editingCard && (
                <button
                  type="button"
                  onClick={() => {
                    onResetDraft();
                    setLastSavedCard(null);
                    onNotify(`Started fresh Visitor Card #${nextVisitorNumber}.`, 'info');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Next Visitor (#{nextVisitorNumber})
                </button>
              )}
            </div>
          </div>

          <nav aria-label="Studio Steps" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {STEPS.map((s) => {
              const isCurrent = s.num === step;
              const isCompleted =
                (s.num === 1 && draft.creatorName.trim().length > 0) ||
                (s.num === 2 && availableImageCount > 0) ||
                (s.num === 3 && Boolean(draft.element)) ||
                (s.num === 4 && Boolean(draft.generatedArtworkDataUrl || draft.originalPhotoDataUrl || draft.pokemonAvatarId)) ||
                (s.num === 5 && draft.artworkApproved) ||
                (s.num === 6 && s.num < step) ||
                (s.num === 7 && s.num < step) ||
                (s.num === 8 && Boolean(lastSavedCard || editingCard));

              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-200 ${
                    isCurrent
                      ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                      : isCompleted
                        ? 'border-emerald-200 bg-emerald-50/70 text-slate-900 hover:bg-emerald-100/70 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100 dark:hover:bg-emerald-950/70'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`font-mono-tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-white text-slate-950 dark:bg-slate-950 dark:text-white'
                        : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isCompleted && !isCurrent ? <Check className="h-3 w-3" aria-hidden="true" /> : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Two-column Studio Layout: Step Controls (Left) + Live Card Preview (Right) */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left Panel: Active Step Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            {/* STEP 1: Name & Nickname */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    1. Name Your Character
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Enter your name (or a hero name) and an optional nickname or character title that appears at the top of your card.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="studio-creator-name" className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Character or Creator Name <span className="text-rose-600 dark:text-rose-400">*</span>
                    </label>
                    <input
                      id="studio-creator-name"
                      type="text"
                      maxLength={32}
                      placeholder="e.g., Aarav Sharma or Flame Striker"
                      value={draft.creatorName}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({ ...prev, creatorName: e.target.value }))
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white dark:focus:ring-white/15"
                    />
                  </div>

                  <div>
                    <label htmlFor="studio-nickname" className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Nickname or Character Title <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="studio-nickname"
                      type="text"
                      maxLength={36}
                      placeholder="e.g., Guardian of UDAAN, Sketch Master"
                      value={draft.nickname}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({ ...prev, nickname: e.target.value }))
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white dark:focus:ring-white/15"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Choose or Upload Image */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    2. Choose a Photo or Pokémon Avatar
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Upload a photograph from this device or pick one of the ten workshop avatars. You can keep both and switch anytime.
                  </p>
                </div>

                {/* Privacy reassurance box */}
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-slate-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">On-Device Photo Processing</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-emerald-100/80">
                      Your photograph is cropped and styled locally inside your browser. It is never uploaded to external servers or third-party AI services.
                    </p>
                  </div>
                </div>

                {/* Photo upload area */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Your Photograph (Original Photo)</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {draft.originalPhotoDataUrl
                          ? 'Original photo saved safely. Generating artwork will not erase it.'
                          : 'Upload a portrait, drawing, or photo from this device.'}
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                      id="studio-photo-upload"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
                      >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        {draft.originalPhotoDataUrl ? 'Replace Photo' : 'Upload Photo'}
                      </button>

                      {draft.originalPhotoDataUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPendingCropUrl(draft.originalPhotoDataUrl)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                          >
                            <Crop className="h-3.5 w-3.5" aria-hidden="true" />
                            Re-Crop
                          </button>
                          <button
                            type="button"
                            onClick={handleRemoveOriginalPhoto}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/60 whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {draft.originalPhotoDataUrl && (
                    <div className="mt-4 flex items-center gap-4">
                      <img
                        src={draft.originalPhotoDataUrl}
                        alt="Original uploaded photograph"
                        className="h-20 w-28 rounded-lg border border-slate-300 object-cover dark:border-slate-700"
                      />
                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        <p className="font-semibold text-slate-900 dark:text-white">Label: Original Photo</p>
                        <p className="mt-0.5">
                          {draft.activeArtworkSource === 'original'
                            ? 'Currently selected for your card.'
                            : 'Stored safely — switch back anytime in Step 4.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* 10 Pokémon Avatars */}
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Or Choose a Workshop Pokémon Avatar (10 Choices)
                    </h4>
                    {selectedAvatar && (
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Selected: <strong>{selectedAvatar.name}</strong>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {POKEMON_AVATARS.map((av) => {
                      const isSelected = draft.pokemonAvatarId === av.id;
                      const isActiveOnCard = isSelected && draft.activeArtworkSource === 'pokemon';
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => handleSelectPokemon(av.id)}
                          aria-pressed={isSelected}
                          className={`flex min-h-[86px] flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                            isActiveOnCard
                              ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                              : isSelected
                                ? 'border-slate-900 bg-slate-100 text-slate-900 dark:border-slate-400 dark:bg-slate-800 dark:text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="flex h-10 w-10 items-center justify-center rounded-full text-2xl"
                            style={{ backgroundColor: av.bgHex }}
                            aria-hidden="true"
                          >
                            {av.emoji}
                          </span>
                          <span className="mt-1.5 text-xs font-bold">{av.name}</span>
                          <span
                            className={`text-[10px] ${
                              isActiveOnCard
                                ? 'text-slate-300 dark:text-slate-600'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {av.archetype}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Choose One of Eight Elements */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    3. Choose One of the Eight Elements
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Each element sets your card’s lighting, theme colors, signature Legendary Move, and Battle Arena strengths and weaknesses.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ELEMENTS.map((el) => {
                    const isSelected = draft.element === el.id;
                    return (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => handleSelectElement(el.id)}
                        aria-pressed={isSelected}
                        className={`flex min-h-[92px] flex-col justify-between rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                          isSelected
                            ? 'border-slate-950 bg-slate-950 text-white shadow-sm dark:border-white dark:bg-white dark:text-slate-950'
                            : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-lg"
                              style={{ backgroundColor: el.surfaceHex }}
                              aria-hidden="true"
                            >
                              {el.emoji}
                            </span>
                            <div>
                              <p className="font-display text-base font-bold">{el.name}</p>
                              <p
                                className={`text-xs ${
                                  isSelected
                                    ? 'text-slate-300 dark:text-slate-600'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                Move: {el.moveName}
                              </p>
                            </div>
                          </div>
                          <span
                            className="h-4 w-4 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: el.primaryHex }}
                            aria-hidden="true"
                          />
                        </div>
                        <p
                          className={`mt-2.5 text-xs leading-relaxed ${
                            isSelected
                              ? 'text-slate-300 dark:text-slate-700'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {el.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Selected element matchup summary */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedElement.emoji} {selectedElement.name} Arena Balance
                  </p>
                  <p className="mt-1">
                    Strong against <strong>{selectedElement.strongAgainst.map((id) => getElement(id).name).join(' & ')}</strong> · Weak against <strong>{selectedElement.weakAgainst.map((id) => getElement(id).name).join(' & ')}</strong> · HP {selectedElement.baseHp} / ATK {selectedElement.baseAtk} / DEF {selectedElement.baseDef}
                  </p>
                </div>
              </div>
            )}

            {/* STEP 4: Generate & Review Character Artwork */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    4. Animate into Anime Pokémon Style or Keep Original
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Transform your photo into an animated Anime Pokémon Style portrait on this device, or keep your original photograph untouched. You can compare and switch anytime!
                  </p>
                </div>

                {/* Style Preset Selector */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    On-Device Anime & Illustration Style
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {ART_STYLES.map((preset) => {
                      const active = draft.artStyleUsed === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleGenerateArtwork(preset.id)}
                          disabled={isGenerating}
                          className={`flex min-h-[54px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold">{preset.label}</p>
                            <p
                              className={`text-[11px] ${
                                active
                                  ? 'text-slate-300 dark:text-slate-600'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {preset.hint}
                            </p>
                          </div>
                          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGenerateArtwork()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    {isGenerating
                      ? 'Animating Portrait...'
                      : draft.generatedArtworkDataUrl
                        ? 'Regenerate Anime Pokémon Art'
                        : 'Animate Photo to Anime Style'}
                  </button>
                  {draft.originalPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateDraft((prev) => ({
                          ...prev,
                          activeArtworkSource: 'original',
                          artworkApproved: false,
                        }));
                        setRevealCounter((c) => c + 1);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      Keep Original Photo
                    </button>
                  )}
                </div>

                {/* Switch between Original Photo, Generated Art, and Pokémon Avatar */}
                <div>
                  <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Choose Which Image Appears on Your Card
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {/* Original Photo Option */}
                    <button
                      type="button"
                      disabled={!draft.originalPhotoDataUrl}
                      onClick={() => {
                        onUpdateDraft((prev) => ({
                          ...prev,
                          activeArtworkSource: 'original',
                          artworkApproved: false,
                        }));
                        setRevealCounter((c) => c + 1);
                      }}
                      className={`flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                        draft.activeArtworkSource === 'original' && draft.originalPhotoDataUrl
                          ? 'border-slate-950 ring-2 ring-slate-950 bg-slate-50 dark:border-white dark:ring-white dark:bg-slate-800'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 disabled:opacity-50'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800">
                        {draft.originalPhotoDataUrl ? (
                          <img
                            src={draft.originalPhotoDataUrl}
                            alt="Original Photo"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                            No photo uploaded
                          </div>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Original Photo</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {draft.originalPhotoDataUrl ? 'Your unedited cropped photo' : 'Upload in Step 2'}
                        </p>
                      </div>
                    </button>

                    {/* Generated Art Option */}
                    <button
                      type="button"
                      disabled={!draft.generatedArtworkDataUrl}
                      onClick={() => {
                        onUpdateDraft((prev) => ({
                          ...prev,
                          activeArtworkSource: 'generated',
                          artworkApproved: false,
                        }));
                        setRevealCounter((c) => c + 1);
                      }}
                      className={`flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                        draft.activeArtworkSource === 'generated' && draft.generatedArtworkDataUrl
                          ? 'border-slate-950 ring-2 ring-slate-950 bg-slate-50 dark:border-white dark:ring-white dark:bg-slate-800'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 disabled:opacity-50'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800">
                        {draft.generatedArtworkDataUrl ? (
                          <img
                            src={draft.generatedArtworkDataUrl}
                            alt="Generated Character Art"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                            Click Generate above
                          </div>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Anime Pokémon Style</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {draft.generatedArtworkDataUrl ? `${selectedElement.name} animated portrait` : 'Ready to animate'}
                        </p>
                      </div>
                    </button>

                    {/* Pokémon Avatar Option */}
                    <button
                      type="button"
                      disabled={!selectedAvatar}
                      onClick={() => {
                        onUpdateDraft((prev) => ({
                          ...prev,
                          activeArtworkSource: 'pokemon',
                          artworkApproved: false,
                        }));
                        setRevealCounter((c) => c + 1);
                      }}
                      className={`flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                        draft.activeArtworkSource === 'pokemon' && selectedAvatar
                          ? 'border-slate-950 ring-2 ring-slate-950 bg-slate-50 dark:border-white dark:ring-white dark:bg-slate-800'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 disabled:opacity-50'
                      }`}
                    >
                      <div
                        className="flex aspect-[4/3] w-full items-center justify-center"
                        style={{ backgroundColor: selectedAvatar?.bgHex ?? '#F1F5F9' }}
                      >
                        <span className="text-5xl" aria-hidden="true">
                          {selectedAvatar?.emoji ?? '⚡'}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Pokémon Avatar</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {selectedAvatar ? selectedAvatar.name : 'Select in Step 2'}
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: Approve the Avatar */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    5. Approve Character Artwork
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Review your selected character image on the card preview. Once you like how it looks, approve it to continue to card design.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4 dark:border-slate-800 dark:bg-slate-800/60">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Active Selection:{' '}
                        {draft.activeArtworkSource === 'original'
                          ? 'Original Photo'
                          : draft.activeArtworkSource === 'generated'
                            ? 'Anime Pokémon Style'
                            : `Pokémon Avatar (${selectedAvatar?.name ?? 'Workshop'})`}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Element: {selectedElement.emoji} {selectedElement.name} · Character: {draft.creatorName || 'Unnamed Creator'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                        draft.artworkApproved
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                      }`}
                    >
                      {draft.artworkApproved ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Approved
                        </>
                      ) : (
                        'Awaiting Approval'
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateDraft((prev) => ({
                          ...prev,
                          artworkApproved: true,
                          currentStep: 6,
                        }));
                        onNotify('Character artwork approved! Now customize your trading card.', 'success');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Approve Artwork & Design Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      Switch Image Choice
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: Design the Trading Card */}
            {step === 6 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    6. Design Your Trading Card
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Customize printed text, alignment, element theme, frame color, and card background. Every change updates your card preview immediately.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="design-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Printed Name
                    </label>
                    <input
                      id="design-name"
                      type="text"
                      maxLength={32}
                      value={draft.creatorName}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({ ...prev, creatorName: e.target.value }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="design-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Printed Nickname / Title
                    </label>
                    <input
                      id="design-title"
                      type="text"
                      maxLength={36}
                      value={draft.nickname}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({ ...prev, nickname: e.target.value }))
                      }
                      className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="design-motto" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Card Footer Line / Motto
                  </label>
                  <input
                    id="design-motto"
                    type="text"
                    maxLength={44}
                    value={draft.design.motto}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        design: { ...prev.design, motto: e.target.value },
                      }))
                    }
                    className="mt-1 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                {/* Element Theme Quick Switch */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Element Theme
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ELEMENTS.map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => handleSelectElement(el.id)}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          draft.element === el.id
                            ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span aria-hidden="true">{el.emoji}</span>
                        {el.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Name Alignment */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Name Alignment
                  </span>
                  <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            design: { ...prev.design, nameAlign: align },
                          }))
                        }
                        className={`min-h-[36px] rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                          draft.design.nameAlign === align
                            ? 'bg-white text-slate-950 shadow-xs dark:bg-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Colors */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Card Background Color
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {BG_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              design: { ...prev.design, bgColor: hex },
                            }))
                          }
                          aria-label={`Background color ${hex}`}
                          className={`h-8 w-8 rounded-lg border-2 ${
                            draft.design.bgColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-slate-950 dark:border-white scale-105'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom background color"
                        value={draft.design.bgColor}
                        onChange={(e) =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            design: { ...prev.design, bgColor: e.target.value },
                          }))
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Card Frame Color
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {FRAME_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            onUpdateDraft((prev) => ({
                              ...prev,
                              design: { ...prev.design, frameColor: hex },
                            }))
                          }
                          aria-label={`Frame color ${hex}`}
                          className={`h-8 w-8 rounded-lg border-2 ${
                            draft.design.frameColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-slate-950 dark:border-white scale-105'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Custom frame color"
                        value={draft.design.frameColor}
                        onChange={(e) =>
                          onUpdateDraft((prev) => ({
                            ...prev,
                            design: { ...prev.design, frameColor: e.target.value },
                          }))
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.design.showSerialOnFront}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        design: { ...prev.design, showSerialOnFront: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-slate-900 dark:accent-white"
                  />
                  Show serial number ({previewSerial}) on front of card
                </label>
              </div>
            )}

            {/* STEP 7: Preview Front & Back */}
            {step === 7 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    7. Preview Card Front & Back
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Flip the collectible card on the right or view both faces side by side below to make sure your name, artwork, and serial number look sharp.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCardFlipped((f) => !f)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    {cardFlipped ? 'Flip Preview to Front' : 'Flip Preview to Back'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBothSides((b) => !b)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    {showBothSides ? 'Hide Side-by-Side' : 'Show Front & Back Side-by-Side'}
                  </button>
                </div>

                {showBothSides && (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 pt-2">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">Front Face</p>
                      <TradingCard
                        creatorName={draft.creatorName}
                        nickname={draft.nickname}
                        element={draft.element}
                        serialNumber={previewSerial}
                        originalPhotoDataUrl={draft.originalPhotoDataUrl}
                        generatedArtworkDataUrl={draft.generatedArtworkDataUrl}
                        pokemonAvatarId={draft.pokemonAvatarId}
                        activeArtworkSource={draft.activeArtworkSource}
                        design={draft.design}
                        sideOverride="front"
                        compact
                      />
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">Back Face</p>
                      <TradingCard
                        creatorName={draft.creatorName}
                        nickname={draft.nickname}
                        element={draft.element}
                        serialNumber={previewSerial}
                        originalPhotoDataUrl={draft.originalPhotoDataUrl}
                        generatedArtworkDataUrl={draft.generatedArtworkDataUrl}
                        pokemonAvatarId={draft.pokemonAvatarId}
                        activeArtworkSource={draft.activeArtworkSource}
                        design={draft.design}
                        sideOverride="back"
                        compact
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 8: Save, Print or Battle */}
            {step === 8 && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                    8. Save, Print or Enter the Battle Arena
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Save your finished card to assign its official UDAAN 2026 serial number, open the Print Studio to print a keepsake copy, or bring it into the Battle Arena!
                  </p>
                </div>

                {!draft.creatorName.trim() && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
                    Please enter a character name in Step 1 before saving your card.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    {editingCard ? `Update Card #${previewVisitorNumber}` : `Save Card #${previewVisitorNumber}`}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadCardPng()}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download Card (PNG)
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAndPrint}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    Save & Print Studio
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAndBattle}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Swords className="h-4 w-4" aria-hidden="true" />
                    Save & Send to Arena
                  </button>
                </div>

                {editingCard && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                    <span className="text-slate-700 dark:text-slate-300">
                      Ready for the next workshop visitor? Create a brand-new card with number{' '}
                      <strong className="font-mono-tabular text-slate-950 dark:text-white">#{nextVisitorNumber}</strong>.
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleSave(true)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-700"
                      >
                        Save as Card #{nextVisitorNumber}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetDraft();
                          setLastSavedCard(null);
                          onNotify(`Ready for next visitor — Card #${nextVisitorNumber}!`, 'info');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-800"
                      >
                        Start Next Visitor (#{nextVisitorNumber})
                      </button>
                    </div>
                  </div>
                )}

                {lastSavedCard && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
                    <p className="font-bold">
                      Visitor Card #{extractVisitorNumber(lastSavedCard.serialNumber)} Saved: {lastSavedCard.creatorName} ({lastSavedCard.serialNumber})
                    </p>
                    <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-200/80">
                      Ready to print at the workshop desk or challenge another visitor in the local two-player Battle Arena.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetDraft();
                          setLastSavedCard(null);
                          onNotify(`Ready for next visitor — Card #${nextVisitorNumber}!`, 'info');
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Create Next Visitor Card (#{nextVisitorNumber})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step Footer Navigation */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5 dark:border-slate-800">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep(step - 1)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </button>

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Step {step} of 8
              </span>

              {step < 8 ? (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  Next: {STEPS[step].label}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Finish & Save
                </button>
              )}
            </div>
          </div>

          {/* Right Panel: Persistent Live Collectible Card Preview */}
          <aside className="lg:sticky lg:top-20 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Live Card Preview
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {selectedElement.emoji} {selectedElement.name} · Visitor Card #{previewVisitorNumber}
                  </p>
                </div>
                <span className="font-mono-tabular rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  #{previewVisitorNumber} · {cardFlipped ? 'Back' : 'Front'}
                </span>
              </div>

              <div className="mx-auto max-w-[330px]">
                <TradingCard
                  creatorName={draft.creatorName}
                  nickname={draft.nickname}
                  element={draft.element}
                  serialNumber={previewSerial}
                  originalPhotoDataUrl={draft.originalPhotoDataUrl}
                  generatedArtworkDataUrl={draft.generatedArtworkDataUrl}
                  pokemonAvatarId={draft.pokemonAvatarId}
                  activeArtworkSource={draft.activeArtworkSource}
                  design={draft.design}
                  isFlipped={cardFlipped}
                  onToggleFlip={() => setCardFlipped((f) => !f)}
                  showFlipButton
                  revealKey={revealCounter}
                />
                <div className="mt-2.5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => handleDownloadCardPng()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download Card Image (PNG)
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Recently Created Cards Gallery (Reopen / Print / Battle) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              Saved Workshop Cards ({cards.length})
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Reopen any saved card to edit it, print a copy, or bring it into the Battle Arena.
            </p>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No cards saved yet. Complete the studio steps above to mint your first UDAAN 2026 card!
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.slice(0, 6).map((card) => {
              const el = getElement(card.element);
              return (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display truncate text-base font-bold text-slate-950 dark:text-white">
                          {card.creatorName}
                        </p>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                          {card.nickname || `${el.name} Creator`}
                        </p>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {card.serialNumber}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      {el.emoji} {el.name} · {card.printed ? 'Printed' : 'Not yet printed'}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onReopenCard(card);
                        studioAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      Edit in Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadCardPng(card)}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      Download PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => onGoToPrint(card.id)}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToArena(card)}
                      className="min-h-[36px] rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
                    >
                      Battle
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {pendingCropUrl && (
        <PhotoCropModal
          sourceDataUrl={pendingCropUrl}
          onConfirm={handleConfirmCrop}
          onCancel={() => setPendingCropUrl(null)}
        />
      )}
    </div>
  );
};

import type {
  ArenaTransferPayload,
  CardDesignOptions,
  OperatorSettings,
  PokeVerseCard,
} from '../types/pokeverse';
import { getElement } from '../data/elements';

export const STORAGE_KEYS = {
  CARDS: 'dpsg_pokeverse_cards_v1',
  COUNTER: 'dpsg_pokeverse_serial_counter_v1',
  DRAFT: 'dpsg_pokeverse_studio_draft_v1',
  SETTINGS: 'dpsg_pokeverse_operator_settings_v1',
  ARENA_TRANSFER: 'dpsg_pokeverse_arena_transfer_v1',
} as const;

export const DEFAULT_OPERATOR_SETTINGS: OperatorSettings = {
  defaultArtStyle: 'anime-pokemon',
  auraIntensity: 'balanced',
  includeWorkshopStamp: true,
  maxUploadDimension: 900,
  autoMarkPrintedOnPrint: true,
};

export interface StudioDraftState {
  editingCardId: string | null;
  creatorName: string;
  nickname: string;
  element: PokeVerseCard['element'];
  originalPhotoDataUrl: string | null;
  generatedArtworkDataUrl: string | null;
  pokemonAvatarId: PokeVerseCard['pokemonAvatarId'];
  activeArtworkSource: PokeVerseCard['activeArtworkSource'];
  artStyleUsed: PokeVerseCard['artStyleUsed'];
  artworkApproved: boolean;
  design: CardDesignOptions;
  currentStep: number;
}

export function createInitialDraft(
  defaultStyle: OperatorSettings['defaultArtStyle'] = 'anime-pokemon'
): StudioDraftState {
  const fire = getElement('fire');
  return {
    editingCardId: null,
    creatorName: '',
    nickname: '',
    element: 'fire',
    originalPhotoDataUrl: null,
    generatedArtworkDataUrl: null,
    pokemonAvatarId: 'charmander',
    activeArtworkSource: 'pokemon',
    artStyleUsed: defaultStyle,
    artworkApproved: false,
    design: {
      nameAlign: 'left',
      bgColor: fire.surfaceHex,
      frameColor: fire.primaryHex,
      motto: 'Digital Arts / Workshop Team / DPSG MR',
      showSerialOnFront: true,
    },
    currentStep: 1,
  };
}

export function formatVisitorNumber(index: number): string {
  return String(Math.max(1, index)).padStart(3, '0');
}

export function extractVisitorNumber(serialNumber: string): string {
  const match = serialNumber.match(/(\d+)\s*$/);
  return match ? match[1].padStart(3, '0') : serialNumber;
}

export function formatSerialNumber(index: number): string {
  return `UDAAN-2026-${formatVisitorNumber(index)}`;
}

export function loadCards(): PokeVerseCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CARDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCards(cards: PokeVerseCard[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(cards));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Browser storage is full. Please export a backup in the Operator Console and clear older cards.'
        : 'Could not save cards to browser storage.';
    return { ok: false, error: message };
  }
}

export function loadNextSerialIndex(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.COUNTER);
    const parsed = raw ? parseInt(raw, 10) : 1;
    if (Number.isFinite(parsed) && parsed >= 1) return parsed;
    return 1;
  } catch {
    return 1;
  }
}

export function saveNextSerialIndex(nextIndex: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.COUNTER, String(Math.max(1, nextIndex)));
  } catch {
    // Ignore storage write failure
  }
}

export function loadOperatorSettings(): OperatorSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_OPERATOR_SETTINGS;
    return { ...DEFAULT_OPERATOR_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_OPERATOR_SETTINGS;
  }
}

export function saveOperatorSettings(settings: OperatorSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadStudioDraft(): StudioDraftState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const fallback = createInitialDraft();
    return {
      ...fallback,
      ...parsed,
      design: {
        ...fallback.design,
        ...(parsed.design || {}),
      },
    };
  } catch {
    return null;
  }
}

export function saveStudioDraft(draft: StudioDraftState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draft));
  } catch {
    // Ignore quota failures on auto-draft
  }
}

export function clearStudioDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  } catch {
    // Ignore
  }
}

export function saveArenaTransfer(payload: ArenaTransferPayload): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ARENA_TRANSFER, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

export function loadArenaTransfer(): ArenaTransferPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ARENA_TRANSFER);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearArenaTransfer(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.ARENA_TRANSFER);
  } catch {
    // Ignore
  }
}

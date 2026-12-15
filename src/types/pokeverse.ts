export type ElementId =
  | 'fire'
  | 'water'
  | 'nature'
  | 'lightning'
  | 'cosmic'
  | 'shadow'
  | 'ice'
  | 'earth';

export type PokemonAvatarId =
  | 'pikachu'
  | 'squirtle'
  | 'charmander'
  | 'bulbasaur'
  | 'eevee'
  | 'jigglypuff'
  | 'gengar'
  | 'lucario'
  | 'snorlax'
  | 'mewtwo';

export type ArtworkSource = 'original' | 'generated' | 'pokemon';

export type ArtStylePreset =
  | 'anime-pokemon'
  | 'cel-shaded'
  | 'elemental-aura'
  | 'comic-ink'
  | 'pixel-pop';

export type NameAlignment = 'left' | 'center' | 'right';

export interface ElementDefinition {
  id: ElementId;
  name: string;
  shortTag: string;
  emoji: string;
  description: string;
  primaryHex: string;
  secondaryHex: string;
  surfaceHex: string;
  textOnAccentHex: string;
  cardGradient: string;
  badgeClasses: string;
  moveName: string;
  moveDescription: string;
  strongAgainst: [ElementId, ElementId];
  weakAgainst: [ElementId, ElementId];
  baseHp: number;
  baseAtk: number;
  baseDef: number;
}

export interface PokemonAvatarOption {
  id: PokemonAvatarId;
  name: string;
  emoji: string;
  suggestedElement: ElementId;
  archetype: string;
  accentHex: string;
  bgHex: string;
  tagline: string;
}

export interface CardDesignOptions {
  nameAlign: NameAlignment;
  bgColor: string;
  frameColor: string;
  motto: string;
  showSerialOnFront: boolean;
}

export interface PokeVerseCard {
  id: string;
  serialNumber: string;
  serialIndex: number;
  creatorName: string;
  nickname: string;
  element: ElementId;
  /** Original cropped/uploaded photo kept untouched separately from generated art */
  originalPhotoDataUrl: string | null;
  /** Stylized character artwork generated locally on-device */
  generatedArtworkDataUrl: string | null;
  /** Selected copyright-safe Pokémon avatar ID */
  pokemonAvatarId: PokemonAvatarId | null;
  /** Which artwork is currently active on the trading card */
  activeArtworkSource: ArtworkSource;
  artStyleUsed: ArtStylePreset;
  artworkApproved: boolean;
  design: CardDesignOptions;
  printed: boolean;
  printedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorSettings {
  defaultArtStyle: ArtStylePreset;
  auraIntensity: 'subtle' | 'balanced' | 'vibrant';
  includeWorkshopStamp: boolean;
  maxUploadDimension: 600 | 900 | 1200;
  autoMarkPrintedOnPrint: boolean;
}

export interface ArenaTransferPayload {
  cardId: string;
  serialNumber: string;
  transferredAt: string;
}

export type AppPage = 'studio' | 'print' | 'arena' | 'operator';

export interface TrainerConfig {
  slot: 'blue' | 'red';
  name: string;
  nickname: string;
  element: ElementId;
  originalPhotoDataUrl: string | null;
  generatedArtworkDataUrl: string | null;
  pokemonAvatarId: PokemonAvatarId | null;
  activeArtworkSource: ArtworkSource;
  sourceCardId: string | null;
  sourceSerialNumber: string | null;
}

export interface BattleLogEntry {
  id: string;
  turn: number;
  actorSlot: 'blue' | 'red';
  actorName: string;
  actionName: string;
  message: string;
  effectiveness: 'super' | 'resisted' | 'neutral' | 'support';
  damage: number;
}

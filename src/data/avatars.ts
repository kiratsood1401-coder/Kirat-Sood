import type { PokemonAvatarId, PokemonAvatarOption } from '../types/pokeverse';

/**
 * Ten copyright-safe Pokémon-inspired workshop avatar choices using clean emoji & emblem styling.
 * No external copyrighted artwork is fetched or bundled.
 */
export const POKEMON_AVATARS: PokemonAvatarOption[] = [
  {
    id: 'pikachu',
    name: 'Pikachu',
    emoji: '⚡',
    suggestedElement: 'lightning',
    archetype: 'Electric Spark',
    accentHex: '#EAB308',
    bgHex: '#FEF9C3',
    tagline: 'Bright cheeks & quick studio sparks',
  },
  {
    id: 'squirtle',
    name: 'Squirtle',
    emoji: '💧',
    suggestedElement: 'water',
    archetype: 'Tiny Tide',
    accentHex: '#0284C7',
    bgHex: '#E0F2FE',
    tagline: 'Playful splash & cool shell defense',
  },
  {
    id: 'charmander',
    name: 'Charmander',
    emoji: '🔥',
    suggestedElement: 'fire',
    archetype: 'Tail Flame',
    accentHex: '#EA580C',
    bgHex: '#FFEDD5',
    tagline: 'Warm ember spirit & fearless courage',
  },
  {
    id: 'bulbasaur',
    name: 'Bulbasaur',
    emoji: '🌿',
    suggestedElement: 'nature',
    archetype: 'Seed Sprout',
    accentHex: '#16A34A',
    bgHex: '#DCFCE7',
    tagline: 'Sunlit leaves & steady workshop calm',
  },
  {
    id: 'eevee',
    name: 'Eevee',
    emoji: '🦊',
    suggestedElement: 'earth',
    archetype: 'Adaptable Companion',
    accentHex: '#B45309',
    bgHex: '#FEF3C7',
    tagline: 'Endless potential across every element',
  },
  {
    id: 'jigglypuff',
    name: 'Jigglypuff',
    emoji: '🎵',
    suggestedElement: 'cosmic',
    archetype: 'Melody Star',
    accentHex: '#DB2777',
    bgHex: '#FCE7F3',
    tagline: 'Dreamy chorus & festival stage charm',
  },
  {
    id: 'gengar',
    name: 'Gengar',
    emoji: '👻',
    suggestedElement: 'shadow',
    archetype: 'Midnight Trickster',
    accentHex: '#4F46E5',
    bgHex: '#E0E7FF',
    tagline: 'Cheeky grin & shadowy inkcraft',
  },
  {
    id: 'lucario',
    name: 'Lucario',
    emoji: '🥊',
    suggestedElement: 'ice',
    archetype: 'Aura Guardian',
    accentHex: '#0891B2',
    bgHex: '#CFFAFE',
    tagline: 'Focused stance & crystal aura sense',
  },
  {
    id: 'snorlax',
    name: 'Snorlax',
    emoji: '😴',
    suggestedElement: 'earth',
    archetype: 'Gentle Giant',
    accentHex: '#78350F',
    bgHex: '#FDE68A',
    tagline: 'Cozy naps & immovable defense',
  },
  {
    id: 'mewtwo',
    name: 'Mewtwo',
    emoji: '🔮',
    suggestedElement: 'cosmic',
    archetype: 'Astral Legend',
    accentHex: '#7C3AED',
    bgHex: '#EDE9FE',
    tagline: 'Psychic starlight & cosmic precision',
  },
];

export const POKEMON_AVATAR_MAP: Record<PokemonAvatarId, PokemonAvatarOption> =
  POKEMON_AVATARS.reduce((acc, avatar) => {
    acc[avatar.id] = avatar;
    return acc;
  }, {} as Record<PokemonAvatarId, PokemonAvatarOption>);

export function getPokemonAvatar(id: PokemonAvatarId | null | undefined): PokemonAvatarOption | null {
  if (!id) return null;
  return POKEMON_AVATAR_MAP[id] ?? null;
}

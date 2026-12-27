/* The rooms and the outfits of the buddy. This file has no React, because the extension reads it too. */

export type RoomId = 'study' | 'blossom' | 'cafe' | 'seaside' | 'cabin' | 'attic';
export type OutfitId = 'flower' | 'glasses' | 'beret' | 'nightcap' | 'headphones' | 'crown';

/** An item has a price, or it opens with a number of finished works. The study is free. */
export type Item = { label: string } & ({ kind: 'room'; id: RoomId } | { kind: 'outfit'; id: OutfitId }) &
  ({ price: number } | { works: number });

export const ITEMS: readonly Item[] = [
  { kind: 'room', id: 'study', label: 'Green study', works: 0 },
  { kind: 'room', id: 'blossom', label: 'Blossom room', works: 3 },
  { kind: 'room', id: 'cafe', label: 'Rainy café', price: 200 },
  { kind: 'room', id: 'seaside', label: 'Seaside', price: 250 },
  { kind: 'room', id: 'cabin', label: 'Snowy cabin', works: 8 },
  { kind: 'room', id: 'attic', label: 'Starry attic', price: 350 },
  { kind: 'outfit', id: 'flower', label: 'Flower', works: 1 },
  { kind: 'outfit', id: 'glasses', label: 'Round glasses', price: 60 },
  { kind: 'outfit', id: 'beret', label: 'Beret', price: 80 },
  { kind: 'outfit', id: 'nightcap', label: 'Nightcap', price: 100 },
  { kind: 'outfit', id: 'headphones', label: 'Headphones', price: 150 },
  { kind: 'outfit', id: 'crown', label: 'Tiny crown', works: 12 },
];
export type ItemId = Item['id'];
export const itemOf = (id: ItemId) => ITEMS.find((item) => item.id === id);

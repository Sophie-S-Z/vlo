/* The rooms and the outfits of the buddy. This file has no React, because the extension reads it too. */

export type RoomId =
  | 'study'
  | 'blossom'
  | 'cafe'
  | 'train'
  | 'bakery'
  | 'cabin'
  | 'seaside'
  | 'greenhouse'
  | 'mushroom'
  | 'attic'
  | 'reef'
  | 'moon';
export type OutfitId =
  | 'flower'
  | 'ribbon'
  | 'glasses'
  | 'party'
  | 'beret'
  | 'straw'
  | 'nightcap'
  | 'wizard'
  | 'frog'
  | 'headphones'
  | 'strawberry'
  | 'crown';

/** An item has a price, or it opens with a number of finished works. The study is free. */
export type Item = { label: string } & ({ kind: 'room'; id: RoomId } | { kind: 'outfit'; id: OutfitId }) &
  ({ price: number } | { works: number });

/*
 * The first work gives 30 coins and the flower, so each writer has something new after 300 words. Almost each
 * of the first eight works opens an item.
 */
export const ITEMS: readonly Item[] = [
  { kind: 'room', id: 'study', label: 'Green study', works: 0 },
  { kind: 'room', id: 'blossom', label: 'Blossom room', works: 2 },
  { kind: 'room', id: 'cafe', label: 'Rainy café', price: 30 },
  { kind: 'room', id: 'bakery', label: 'Little bakery', price: 40 },
  { kind: 'room', id: 'cabin', label: 'Snowy cabin', works: 4 },
  { kind: 'room', id: 'seaside', label: 'Seaside', price: 50 },
  { kind: 'room', id: 'greenhouse', label: 'Greenhouse', price: 60 },
  { kind: 'room', id: 'mushroom', label: 'Mushroom house', works: 6 },
  { kind: 'room', id: 'train', label: 'Night train', price: 70 },
  { kind: 'room', id: 'attic', label: 'Starry attic', price: 80 },
  { kind: 'room', id: 'reef', label: 'Under the sea', price: 90 },
  { kind: 'room', id: 'moon', label: 'Moon base', price: 100 },
  { kind: 'outfit', id: 'flower', label: 'Flower', works: 1 },
  { kind: 'outfit', id: 'ribbon', label: 'Red ribbon', price: 10 },
  { kind: 'outfit', id: 'glasses', label: 'Round glasses', price: 15 },
  { kind: 'outfit', id: 'beret', label: 'Beret', price: 20 },
  { kind: 'outfit', id: 'party', label: 'Party hat', works: 3 },
  { kind: 'outfit', id: 'straw', label: 'Straw hat', price: 25 },
  { kind: 'outfit', id: 'nightcap', label: 'Nightcap', price: 30 },
  { kind: 'outfit', id: 'wizard', label: 'Wizard hat', works: 5 },
  { kind: 'outfit', id: 'frog', label: 'Frog hat', price: 40 },
  { kind: 'outfit', id: 'headphones', label: 'Headphones', price: 45 },
  { kind: 'outfit', id: 'strawberry', label: 'Strawberry hat', price: 50 },
  { kind: 'outfit', id: 'crown', label: 'Tiny crown', works: 8 },
];
export type ItemId = Item['id'];
export const itemOf = (id: ItemId) => ITEMS.find((item) => item.id === id);

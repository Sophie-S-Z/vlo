import { LOOKS, type Look, type Pose } from './figures';

/* The five writing buddies. The owner picked each look from mock designs (2026-12-27). */

export type BuddyId = 'bunny' | 'kitten' | 'bear' | 'ghost' | 'penguin';

export interface Buddy {
  id: BuddyId;
  /** The short name in the picker, such as "The bunny". */
  label: string;
  /** What the buddy looks like, for a screen reader. */
  looks: string;
  /** What the buddy writes, for the picker. */
  writes: string;
  /** What the buddy calls its short, medium and long works. */
  forms: { short: string; medium: string; long: string };
  look: Look;
  /** The small things that it does while the writer rests: the pose and the word for it. */
  habits: readonly (readonly [Pose, string])[];
}

export const BUDDIES: readonly Buddy[] = [
  {
    id: 'bunny',
    label: 'The bunny',
    looks: 'A white bunny with one ear up and one floppy ear',
    writes: 'Writes small poems about the garden.',
    forms: { short: 'a garden poem', medium: 'a nature essay', long: 'a novel' },
    look: LOOKS.bunny,
    habits: [
      ['hop', 'Frolicking'],
      ['hum', 'Humming'],
      ['gaze', 'Woolgathering'],
      ['sip', 'Sipping clover tea'],
      ['stretch', 'Stretching'],
      ['dream', 'Daydreaming'],
    ],
  },
  {
    id: 'kitten',
    label: 'The kitten',
    looks: 'A white calico kitten with a ginger ear and a dark ear',
    writes: 'Writes mysteries between naps.',
    forms: { short: 'a poem of clues', medium: 'a mystery story', long: 'a mystery novel' },
    look: LOOKS.kitten,
    habits: [
      ['gaze', 'Watching a moth'],
      ['stretch', 'Stretching'],
      ['hop', 'Pouncing'],
      ['hum', 'Purring'],
      ['sip', 'Lapping up milk'],
      ['dream', 'Dreaming of fish'],
    ],
  },
  {
    id: 'bear',
    label: 'The bear cub',
    looks: 'A honey-colored bear cub in a slate scarf',
    writes: 'Writes cozy stories for long winters.',
    forms: { short: 'a lullaby', medium: 'a cozy story', long: 'a winter novel' },
    look: LOOKS.bear,
    habits: [
      ['sip', 'Sipping cocoa'],
      ['dream', 'Thinking of honey'],
      ['hum', 'Humming'],
      ['read', 'Reading'],
      ['hop', 'Bumbling about'],
      ['stretch', 'Stretching'],
    ],
  },
  {
    id: 'ghost',
    label: 'The little ghost',
    looks: 'A round white ghost with a pink bow and big eyes',
    writes: 'Writes soft, spooky poems at night.',
    forms: { short: 'a soft poem', medium: 'a ghost story', long: 'a memoir' },
    look: LOOKS.ghost,
    habits: [
      ['hop', 'Floating about'],
      ['read', 'Reading old letters'],
      ['hum', 'Humming'],
      ['gaze', 'Moongazing'],
      ['sip', 'Sipping tea'],
      ['dream', 'Daydreaming'],
    ],
  },
  {
    id: 'penguin',
    label: 'The penguin',
    looks: 'A round penguin with a dark back and an orange beak',
    writes: 'Writes adventures across cold seas.',
    forms: { short: 'a postcard poem', medium: 'a travel essay', long: 'an adventure novel' },
    look: LOOKS.penguin,
    habits: [
      ['stretch', 'Flapping'],
      ['gaze', 'Watching for snow'],
      ['hop', 'Waddling'],
      ['read', 'Reading a map'],
      ['sip', 'Sipping cold tea'],
      ['dream', 'Dreaming of fish'],
    ],
  },
];

export const NAME_MAX = 24;

/** The name with no spaces at its ends, or null when it is empty or longer than 24 characters. */
export function cleanName(text: string): string | null {
  const name = text.trim();
  return name === '' || Array.from(name).length > NAME_MAX ? null : name;
}

const BY_ID = Object.fromEntries(BUDDIES.map((b) => [b.id, b])) as Record<BuddyId, Buddy>;
export const buddyOf = (id: BuddyId): Buddy => BY_ID[id];

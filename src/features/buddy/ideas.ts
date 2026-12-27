/* The prompts of the buddy's Ideas panel (design 8.3), in Vlo's own words: 20 for each kind of writing. */

export type IdeaGroup = 'novel' | 'memoir' | 'poetry';

export const IDEA_GROUPS: { value: IdeaGroup; label: string }[] = [
  { value: 'novel', label: 'Story' },
  { value: 'memoir', label: 'Memoir' },
  { value: 'poetry', label: 'Poem' },
];

export const IDEAS: Readonly<Record<IdeaGroup, readonly string[]>> = {
  novel: [
    'A character finds a letter that was never sent. Write the moment when they open it.',
    'Two people wait for the same train for different reasons. Let one of them speak first.',
    'Write a scene in which your character lies, and the reader knows it before the other characters do.',
    'Your character must leave home tonight. What do they take, and what do they leave on purpose?',
    'Write the first meeting of two rivals, but let them be kind to each other.',
    'A storm closes the only road out of town. Show who is glad about it.',
    'Your character keeps a secret object in a drawer. Describe the drawer, then the object.',
    'Write a phone call in which only one side of the talk is on the page.',
    'A stranger knows your character by name. Show how your character answers.',
    'Write a scene in a kitchen at three in the morning.',
    'Your character wins something that they did not want. What happens the next day?',
    'Give your villain one small habit that makes the reader like them for a moment.',
    'Write an argument about something small that is really about something large.',
    'Your character returns to a place from their childhood, and it is smaller than they remember.',
    'Two characters must share one umbrella. Let the walk change how they feel about each other.',
    'Write the last hour of a shop on the day it closes for good.',
    'Your character hears a song that they have not heard in years. Where does it take them?',
    'A map in an old book has one place circled in ink. Send your character there.',
    'Write a scene with no dialogue, in which two people make a decision together.',
    'Your character makes a promise that they cannot keep. Write the moment they know it.',
  ],
  memoir: [
    'Describe a room that you lived in. Walk through it slowly, one object at a time.',
    'Write about a meal that you still remember. Who cooked it, and who was at the table?',
    'Write about a time when you were brave, though nobody saw it.',
    'Describe the hands of a person whom you love.',
    'Write about the first time that you felt like an adult.',
    'Which smell takes you back to a single day? Write that day.',
    'Write about a gift that you gave or got, and what it really meant.',
    'Describe a journey by car, bus or train from your childhood.',
    'Write about a rule in your family that nobody ever said out loud.',
    'Tell about a time when you were wrong, and what you learned from it.',
    'Write about a friend whom you lost touch with. Where are they now, in your mind?',
    'Describe the view from a window that you looked out of every day.',
    'Write about a season of your life, and the weather that you remember from it.',
    'Write about a piece of clothing that you kept for too long.',
    'Tell about a day when everything went wrong, and one thing that went right.',
    'Write about a teacher who changed how you saw yourself.',
    'Describe a sound from the house where you grew up.',
    'Write about a moment when you felt at home in a strange place.',
    'Write a letter to yourself on the day before a big change.',
    'Tell the story of a scar, a mark or a small injury.',
  ],
  poetry: [
    'Write a poem that is a list of things in your pocket.',
    'Write a poem to an object in your kitchen, as if it were a friend.',
    'Begin each line with the words "I remember".',
    'Write a poem about a color without the name of the color.',
    'Write a poem of eight lines about the first minute after you wake up.',
    'Write a poem in which the weather is a person.',
    'Take one sentence that someone said to you today, and build a poem around it.',
    'Write a poem about a door: who goes in, and who never comes back out.',
    'Write a poem with one long line and then one very short line, again and again.',
    'Write a poem that asks five questions and answers none of them.',
    'Write about a bird that you saw, and what it did not know about you.',
    'Write a poem about your name: its sound, its history and who gave it to you.',
    'Write a poem that happens in one second.',
    'Write a poem about something that you lost, and where you think it is now.',
    'Write a poem as instructions: how to wait, how to leave or how to stay.',
    'Write a poem about the light in a room at the end of the day.',
    'Write a poem in which each stanza is in a different room of a house.',
    'Write a poem about a sound that you can hear right now.',
    'Write a poem that starts small and ends with the whole sky.',
    'Write a love poem to a place, not a person.',
  ],
};

/** The prompts that fit a project: memoir for a memoir, poems for poetry, and stories for the rest. */
export function ideaGroupOf(templates: readonly string[]): IdeaGroup {
  if (templates.includes('memoir')) return 'memoir';
  if (templates.includes('poetry')) return 'poetry';
  return 'novel';
}

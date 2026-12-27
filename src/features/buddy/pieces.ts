import type { BuddyId } from './buddies';

/*
 * The works of the buddies: hand-written titles and first lines, with no AI. Each list follows the order of
 * `SIZES` in works.ts: short, short, medium, short, medium, long, three times.
 */

export interface Piece {
  title: string;
  /** The first line, which the writer reads under the cover. */
  line: string;
}

const piece = (title: string, line: string): Piece => ({ title, line });

export const PIECES: Record<BuddyId, readonly Piece[]> = {
  bunny: [
    piece('The Carrot Moon', 'Tonight the moon is orange, and I am hungry.'),
    piece('Rain on the Lettuce', 'Every leaf holds out a hand.'),
    piece('How to Share a Garden', 'The snail got here first, so I asked the snail.'),
    piece('To the Last Dandelion', 'You waited until everyone was looking at the roses.'),
    piece('My Left Ear', 'One ear stands up for news. The other prefers gossip.'),
    piece(
      'The Hill Behind the Hill',
      'Nobody in the warren had seen the far side, and nobody would admit it.',
    ),
    piece('Small Hours', 'At four in the morning the grass belongs to me.'),
    piece('Clover, Counted', 'One, two, three, and then a bee.'),
    piece('A Field Guide to Hiding', 'The best place is always the one you find second.'),
    piece('Puddle', 'I looked in, and the sky had long ears.'),
    piece('Letters to a Scarecrow', 'Dear sir, you have not moved since Tuesday, and I admire it.'),
    piece('The Year of Good Radishes', 'Grandmother kept one seed in her cheek all winter and told no one.'),
    piece('Dew', 'The spider has hung out all her washing.'),
    piece('Song for a Slow Worm', 'You are not late. The morning is early.'),
    piece('What the Mole Knows', 'He has read the whole garden from underneath.'),
    piece('First Frost', 'The pond has put its lid on.'),
    piece('In Praise of Crumbs', 'A crumb is a whole cake to somebody with patience.'),
    piece('The Bridge of Willow', 'They built it for one crossing, and it stood for ninety years.'),
  ],
  kitten: [
    piece('Four Clues and a Feather', 'The feather was not guilty. It only looked that way.'),
    piece('Midnight, Kitchen', 'Something ticked. It was not the clock.'),
    piece('The Case of the Missing Yarn', 'It rolled out at noon, and it did not roll back.'),
    piece('Alibi', 'I was asleep. Ask the sunbeam.'),
    piece('Whiskers in the Fog', 'By the time the fog lifted, the fish shop was empty.'),
    piece('The Cat Who Knew', 'She knew on Monday, and she let them search until Friday.'),
    piece('A Glass, Pushed', 'It stood too near the edge. So did I.'),
    piece('Suspects', 'The dog has mud. The bird has motive.'),
    piece('The Locked Pantry', 'There were two keys, and one of them was in the soup.'),
    piece('Note Under the Door', 'It said only: stop purring, they can hear you.'),
    piece('Nine Lives, One Witness', 'I had used up six before anyone asked me a question.'),
    piece('The Lantern Street Affair', 'Every lamp on the street went out but one, and it was ours.'),
    piece('Paw Print, Left', 'It walked in. It never walked out.'),
    piece('The Moth Did It', 'It came toward the light like somebody with nothing to lose.'),
    piece('A Quiet Box', 'The box was empty, and still it was warm.'),
    piece('Red Thread', 'I pulled one end, and the whole town moved.'),
    piece('The Clockmaker’s Alibi', 'All forty clocks agreed, which was how I knew he lied.'),
    piece(
      'The Tide Comes in at Nine',
      'The harbor master wrote the time down twice, in two different hands.',
    ),
  ],
  bear: [
    piece('Honey, a Short History', 'First there was a flower with nothing to do.'),
    piece('Good Night, Stairs', 'You creak because you care.'),
    piece('A Den by the River', 'The river talked all night, so we built the bedroom facing it.'),
    piece('Soup', 'It is snowing, and I own a spoon.'),
    piece('The Long Winter Nap', 'He set one alarm for spring and one for pancakes.'),
    piece('The House That Kept Warm', 'When the last guest left, the house went on holding out its coat.'),
    piece('Mittens on a String', 'You cannot lose half of anything you love.'),
    piece('Woodsmoke', 'It goes up like a letter with no address.'),
    piece('Honey for Breakfast', 'The jar was empty, and everyone looked at the ceiling.'),
    piece('To My Second Blanket', 'The first one holds me. You hold the first one.'),
    piece('The Owl Next Door', 'She worked nights, and we learned to wave at dusk.'),
    piece('Eleven Kinds of Snow', 'My aunt could name them all, and she saved the last one for me.'),
    piece('Kettle', 'Sing when you are ready. I have all evening.'),
    piece('Lamp in the Window', 'Somebody is late, so nobody is asleep.'),
    piece('The Bee Who Stayed In', 'She had read the forecast, and she trusted it.'),
    piece('Pine Needles', 'The floor of the forest is a very old bed.'),
    piece('A Chair for Everyone', 'There were nine chairs and ten of us, so Papa got the saw.'),
    piece('The Lighthouse in the Woods', 'No ship ever came, and he lit it anyway.'),
  ],
  ghost: [
    piece('Boo, Softly', 'I only wanted to say it to someone.'),
    piece('The Attic Light', 'It is on. It is always on. Come up.'),
    piece('The Guest in Room Six', 'She paid for one night in 1902, and she is very neat.'),
    piece('Sheets', 'Ironed at last. I feel like a new century.'),
    piece('The Stair That Counts', 'There are thirteen steps going up and twelve coming down.'),
    piece('Things I Walked Through', 'It began with a door, and it was an accident.'),
    piece('Draft', 'You said the window was open. I said nothing.'),
    piece('Cold Spot', 'Stand here a moment. This is where I keep the summer.'),
    piece('A Party for the Piano', 'It played by itself for years before it asked for company.'),
    piece('Mirror', 'I checked again. Still very handsome. Still not there.'),
    piece('Letters Without Stamps', 'The postman cannot see me, but he always takes the envelope.'),
    piece('My First Hundred Years', 'Nobody tells you how much of it is waiting for the kettle.'),
    piece('Moonlight, Folded', 'I keep it in the drawer with the good spoons.'),
    piece('Whose Footsteps', 'They stop when I stop. They are shy, I think.'),
    piece('The Friendly Cellar', 'Everyone was afraid of the dark, and the dark was very sorry.'),
    piece('Almost Morning', 'I am thinner now. The birds sing through me.'),
    piece('A Chain With One Link', 'The old ones rattle. I have a bell, and I am proud of it.'),
    piece('The House Remembers', 'It kept the height of every child on the kitchen door, and then mine.'),
  ],
  penguin: [
    piece('Postcard From the Ice', 'The weather is white. Wish you were here.'),
    piece('Slide, Then Swim', 'The first step is your stomach.'),
    piece('Notes From the Edge', 'On the map it says nothing here, and the map is wrong.'),
    piece('Hello, Whale', 'I waved for an hour. You blinked. It was enough.'),
    piece('How to Pack for the Cold', 'Bring one fish more than you need, and then one more.'),
    piece('The Long Way Across', 'We left on the first thin ice of autumn with a sail made of curtains.'),
    piece('Compass', 'It says north. My feet say lunch.'),
    piece('Iceberg, Leaving', 'You were only ever visiting.'),
    piece('The Island of Lost Gloves', 'We counted four hundred, and every one was a left.'),
    piece('Green Sky', 'Somebody has shaken out a curtain over the pole.'),
    piece('A Short Walk to the Sea', 'It took nine days, and I would not call it short.'),
    piece('The Captain’s Umbrella', 'It had crossed three oceans and had never once been opened.'),
    piece('Pebble', 'I brought you the best one. It took all day.'),
    piece('Waves, in Order', 'Big, small, small, big, and then the one with my hat.'),
    piece('Dinner With a Seal', 'I arrived early, sat near the exit, and was charmed.'),
    piece('Fog Horn', 'It says the same word all night, and it is always right.'),
    piece('On Falling Over', 'I have done it in eleven countries, and I can recommend six.'),
    piece('South Until Morning', 'The crew had voted, and the stars had voted, and the stars had won.'),
  ],
};

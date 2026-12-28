import type { ThemeName } from './types.ts';

export type Cast = 'cian' | 'sarah' | 'fredo' | 'gooise' | 'pengiu' | 'cora' | 'martin' | 'bowie' | 'will';
export type Mood = 'happy' | 'sad' | 'angry' | 'surprised' | 'sly' | 'nervous' | 'scared' | 'laugh' | 'neutral' | 'fond';
export interface Actor { x: number; f?: 1 | -1; mood?: Mood; anim?: string; evil?: boolean; caged?: boolean; y?: number; /** height above the floor in art units, for sitting on someone */ on?: number; s?: number; hidden?: boolean }
export interface Line { who: Cast | 'story'; text: string; mood?: Mood; set?: Partial<Record<Cast, Partial<Actor>>>; fx?: string }
export interface Scene { theme: ThemeName; night?: boolean; music: string; prop?: string; cast: Partial<Record<Cast, Actor>>; lines: Line[] }

/** Stage x runs 0 (left) to 100 (right). `set` changes persist until changed again. */
export const SCENES: Record<string, Scene> = {
  intro: {
    theme: 'meadow', music: 'meadow', prop: 'cafe',
    cast: { cian: { x: 22, mood: 'happy' }, sarah: { x: 35, mood: 'happy' }, gooise: { x: 58, f: -1, mood: 'happy' }, pengiu: { x: 70, f: -1, mood: 'happy' }, fredo: { x: 112, f: -1, mood: 'happy' }, will: { x: 47, f: -1, hidden: true } },
    lines: [
      { who: 'story', text: 'The Insomnia coffee shop, Puddlewick. A perfect day. Four friends, one table, nineteen sandwiches.' },
      { who: 'sarah', text: 'Nobody touches a sandwich until I say so.', mood: 'sly' },
      { who: 'will', text: 'Hands are on the table until you say so, Mommy.', mood: 'happy', set: { will: { hidden: false }, cian: { mood: 'surprised' }, sarah: { mood: 'laugh' } } },
      { who: 'gooise', text: 'HONK! Who drank my pond?!', mood: 'surprised', set: { will: { hidden: true }, cian: { mood: 'surprised' }, sarah: { mood: 'surprised' } }, fx: 'shake' },
      { who: 'pengiu', text: 'He is right. It was a pond this morning. Now it is an espresso.', mood: 'sad' },
      { who: 'sarah', text: 'The three Moon Pearls keep it full. Somebody must have taken them!', mood: 'angry' },
      { who: 'fredo', text: 'Ribbit-hello! Did somebody say Moon Pearls?', mood: 'happy', set: { fredo: { x: 85, anim: 'hop' } } },
      { who: 'fredo', text: 'Fredo is the name. Friendly frog, expert guide, and I know EXACTLY where those pearls are! Freddo, anyone?', mood: 'happy' },
      { who: 'sarah', text: 'Is that a chocolate frog? Fredo, YOU are a frog.', mood: 'surprised' },
      { who: 'fredo', text: 'And I am delicious. THEY are delicious! I have only had six since breakfast.', mood: 'nervous' },
      { who: 'cian', text: 'A guide who brings chocolate. That is very lucky.', mood: 'happy' },
      { who: 'pengiu', text: 'That is very suspicious.', mood: 'neutral' },
      { who: 'fredo', text: 'Suspicious? Me? Look at this hat. It is a STRAW hat.', mood: 'nervous' },
      { who: 'sarah', text: 'Come on, Cian. Two heroes, three pearls, one very upset goose.', mood: 'happy' },
      { who: 'gooise', text: 'HONK means hurry!', mood: 'angry', fx: 'honk' },
    ],
  },
  pre2: {
    theme: 'forest', music: 'forest',
    cast: { cian: { x: 20, mood: 'happy' }, sarah: { x: 33, mood: 'happy' }, fredo: { x: 60, f: -1, mood: 'happy' }, gooise: { x: 76, f: -1, mood: 'happy' }, pengiu: { x: 88, f: -1, mood: 'happy' } },
    lines: [
      { who: 'cian', text: 'One pearl down. I only fell in the pond a normal amount.', mood: 'happy' },
      { who: 'fredo', text: 'Marvellous! Shall I mind that pearl for you?', mood: 'sly' },
      { who: 'cian', text: 'No need. I will keep it safe under my pellow.', mood: 'happy' },
      { who: 'fredo', text: 'Under your WHAT?', mood: 'surprised' },
      { who: 'cian', text: 'My pellow. You put your head on it.', mood: 'neutral' },
      { who: 'fredo', text: 'That is a PILLOW.', mood: 'angry' },
      { who: 'cian', text: 'That is what I said. Pellow.', mood: 'laugh' },
      { who: 'sarah', text: 'Leave it, Fredo. I have tried.', mood: 'laugh' },
      { who: 'pengiu', text: 'There is an I in it. There has always been an I in it.', mood: 'sad' },
      { who: 'gooise', text: 'I like Fredo. He told me I have a very capturable neck.', mood: 'happy' },
      { who: 'pengiu', text: 'Captivating. He meant captivating.', mood: 'neutral' },
      { who: 'fredo', text: 'Ha ha! Yes! That one. To the woods!', mood: 'nervous', set: { fredo: { anim: 'hop' } } },
    ],
  },
  pre3: {
    theme: 'marsh', music: 'marsh',
    cast: { cian: { x: 18, mood: 'neutral' }, sarah: { x: 31, mood: 'neutral' }, fredo: { x: 84, f: 1, mood: 'sly' }, gooise: { x: 48, f: 1, mood: 'neutral' }, pengiu: { x: 60, f: 1, mood: 'neutral' } },
    lines: [
      { who: 'fredo', text: 'Yes, Your Slimeness. Two pearls. The fools suspect nothing... oh! You are HERE! Hello!', mood: 'sly', set: { fredo: { f: -1 } } },
      { who: 'sarah', text: 'Who were you talking to?', mood: 'surprised' },
      { who: 'fredo', text: 'My... wife. She is a log. She is cross because I would not go ice skating.', mood: 'nervous' },
      { who: 'cian', text: 'Why not?', mood: 'surprised' },
      { who: 'fredo', text: 'I thought we would get hurt.', mood: 'sad' },
      { who: 'pengiu', text: 'Hurt? On ICE? I am a penguin. We just call that walking.', mood: 'surprised', set: { sarah: { f: -1, mood: 'nervous' }, cian: { mood: 'nervous' } } },
      { who: 'pengiu', text: 'Why did you two just look at each other?', mood: 'neutral', set: { pengiu: { f: -1 } } },
      { who: 'pengiu', text: 'He measured me in my sleep, Cian. With a tape measure.', mood: 'scared' },
      { who: 'gooise', text: 'He measured me too! He is making us jumpers!', mood: 'fond' },
      { who: 'sarah', text: 'Keep your eyes open. Something about this marsh stinks, and it is not only the marsh.', mood: 'neutral', set: { sarah: { f: 1 } } },
    ],
  },
  pre4: {
    theme: 'castle', night: true, music: 'castle',
    cast: { cian: { x: 20, mood: 'neutral' }, sarah: { x: 33, mood: 'neutral' }, gooise: { x: 48, mood: 'neutral' }, pengiu: { x: 58, mood: 'scared' }, fredo: { x: 82, f: -1, mood: 'sly' } },
    lines: [
      { who: 'cian', text: 'Three pearls! So now we go home and fill the pond?', mood: 'happy' },
      { who: 'fredo', text: 'Almost! First, a tiny ceremony. In this perfectly ordinary castle.', mood: 'sly' },
      { who: 'pengiu', text: 'There is a portrait of you above the gate. You are wearing a crown.', mood: 'scared' },
      { who: 'fredo', text: 'That is my cousin. Also called Fredo. Also me. I mean, ALSO GREEN.', mood: 'nervous' },
      { who: 'sarah', text: 'Cian. Stay close.', mood: 'angry' },
    ],
  },
  betrayal: {
    theme: 'castle', night: true, music: 'betrayal', prop: 'altar',
    cast: { cian: { x: 14, mood: 'neutral' }, sarah: { x: 26, mood: 'neutral' }, gooise: { x: 78, f: -1, mood: 'neutral' }, pengiu: { x: 89, f: -1, mood: 'neutral' }, fredo: { x: 54, f: -1, mood: 'sly' } },
    lines: [
      { who: 'fredo', text: 'Pop the pearls on the altar. That is it. One... two... three...', mood: 'sly', fx: 'pearls' },
      { who: 'fredo', text: 'Thank you, Cian. Thank you, Sarah. I could never have reached them. Short legs, you see.', mood: 'neutral', set: { fredo: { f: 1 } } },
      { who: 'sarah', text: 'Fredo? Why are the pearls glowing?', mood: 'surprised', set: { cian: { mood: 'surprised' } } },
      { who: 'fredo', text: 'Do you know how many coffees I was invited to? In my whole life?', mood: 'angry', fx: 'dim' },
      { who: 'fredo', text: 'NONE. I sat in that pond and I watched. Every. Single. Sandwich.', mood: 'angry', fx: 'dim', set: { gooise: { mood: 'scared' }, pengiu: { mood: 'scared' } } },
      { who: 'fredo', text: 'And have you SEEN the price of a Freddo lately?!', mood: 'angry', fx: 'dim' },
      { who: 'fredo', text: 'So I drank your pond. And now I shall have the MOON!', mood: 'angry', fx: 'transform', set: { fredo: { evil: true, f: -1, s: 1.45, mood: 'angry', anim: 'roar' }, cian: { mood: 'scared' }, sarah: { mood: 'scared' } } },
      { who: 'fredo', text: 'BEHOLD! Fredo the Friendly is no more. Bow to FREDO, THE TOAD KING!', mood: 'laugh', fx: 'thunder' },
      { who: 'pengiu', text: 'I would just like it noted that I said "suspicious" on day one.', mood: 'scared' },
      { who: 'fredo', text: 'You two will look lovely in my throne room. SEIZE THEM!', mood: 'laugh', fx: 'cages', set: { gooise: { caged: true, mood: 'scared' }, pengiu: { caged: true, mood: 'scared' } } },
      { who: 'gooise', text: 'HOOOOONK! He was NOT making us jumpers!', mood: 'sad', fx: 'honk' },
      { who: 'cian', text: 'Gooise! Pengiu! We are coming for you!', mood: 'angry', set: { sarah: { mood: 'angry' } } },
      { who: 'fredo', text: 'Then I hope you can swim in ooze. Flood the tower! Ribbit, ribbit, HA HA HA!', mood: 'laugh', fx: 'thunder', set: { fredo: { x: 125, anim: 'hop' }, gooise: { x: 135 }, pengiu: { x: 145 } } },
      { who: 'sarah', text: 'Climb, Cian! CLIMB!', mood: 'scared', fx: 'shake' },
    ],
  },
  pre5: {
    theme: 'castle', night: true, music: 'castle',
    cast: { cian: { x: 38, mood: 'neutral' }, sarah: { x: 56, f: -1, mood: 'neutral' } },
    lines: [
      { who: 'cian', text: 'We trusted him. I gave him half of my chicken wrap, Sarah. The GOOD half.', mood: 'sad' },
      { who: 'sarah', text: 'Then let us go and get it back. And our friends. In that order of loudness.', mood: 'angry', set: { cian: { mood: 'neutral' } } },
      { who: 'cian', text: 'Quick question. Did you feed Martin, Cora and Bowie before we left?', mood: 'nervous', set: { sarah: { mood: 'surprised' } } },
      { who: 'sarah', text: 'I thought YOU fed them.', mood: 'surprised' },
      { who: 'cian', text: '...Oar?', mood: 'nervous' },
      { who: 'sarah', text: 'Slingshot. Ready?', mood: 'angry' },
      { who: 'cian', text: 'Together.', mood: 'happy', set: { sarah: { mood: 'happy' } } },
    ],
  },
  bossintro: {
    theme: 'throne', night: true, music: 'betrayal', prop: 'throne',
    cast: { cian: { x: 14, mood: 'angry' }, sarah: { x: 26, mood: 'angry' }, fredo: { x: 66, f: -1, evil: true, s: 1.6, mood: 'sly' }, gooise: { x: 81, y: 30, f: -1, caged: true, mood: 'sad' }, pengiu: { x: 93, y: 30, f: -1, caged: true, mood: 'sad' } },
    lines: [
      { who: 'fredo', text: 'You climbed my tower. You broke my doors. You trod on my spikes!', mood: 'angry' },
      { who: 'cian', text: 'They were very pointy. Two stars.', mood: 'angry' },
      { who: 'gooise', text: 'CIAN! SARAH! The food here is FLIES!', mood: 'happy', fx: 'honk' },
      { who: 'sarah', text: 'Last chance, Fredo. Let them go, and there is a Freddo in it for you.', mood: 'neutral' },
      { who: 'fredo', text: 'A Freddo? ...Is it a caramel one? NO! Too late! The Toad King eats ALONE!', mood: 'surprised' },
      { who: 'fredo', text: 'AND IT IS PRONOUNCED PILLOW! RIBBIT, FOR THE LAST TIME!', mood: 'angry', fx: 'thunder', set: { fredo: { anim: 'roar' } } },
    ],
  },
  rescue: {
    theme: 'throne', night: true, music: 'betrayal', prop: 'throne',
    cast: { cian: { x: 7, anim: 'hurt', mood: 'sad' }, sarah: { x: 18, anim: 'hurt', mood: 'sad' }, fredo: { x: 68, f: -1, evil: true, s: 1.5, mood: 'laugh' }, gooise: { x: 81, y: 30, f: -1, caged: true, mood: 'scared' }, pengiu: { x: 93, y: 30, f: -1, caged: true, mood: 'scared' }, martin: { x: -45, mood: 'angry' }, cora: { x: -32, mood: 'angry' }, bowie: { x: -20, mood: 'angry' } },
    lines: [
      { who: 'fredo', text: 'HA HA! Look at you! One heart each and not a sandwich between you!', mood: 'laugh', fx: 'thunder' },
      { who: 'cian', text: 'Sarah... I thought we would get hurt.', mood: 'sad' },
      { who: 'sarah', text: 'We DID get hurt, Cian.', mood: 'sad' },
      { who: 'fredo', text: 'Now hold still, while I squash you as flat as a PILLOW!', mood: 'angry', set: { fredo: { anim: 'roar' } } },
      { who: 'cian', text: '...pellow.', mood: 'neutral' },
      { who: 'fredo', text: 'STOP IT! THAT IS THE LAST... wait. What is that noise?', mood: 'surprised', fx: 'shake', set: { fredo: { anim: 'idle' } } },
      { who: 'martin', text: 'AWOOOOOO! Get AWAY from my people!', mood: 'angry', fx: 'shake', set: { martin: { x: 31 }, cora: { x: 43 }, bowie: { x: 53 }, cian: { anim: 'idle', mood: 'surprised' }, sarah: { anim: 'idle', mood: 'surprised' } } },
      { who: 'sarah', text: 'MARTIN! CORA! BOWIE!', mood: 'happy', set: { cian: { mood: 'happy' } } },
      { who: 'cora', text: 'Nobody gave us our dinner. We have come to complain.', mood: 'angry' },
      { who: 'bowie', text: 'I knocked every single vase off your stairs on the way up. No reason.', mood: 'neutral' },
      { who: 'fredo', text: 'Two cats and a dog? I am the TOAD KING! What are you going to do, SIT on me?', mood: 'laugh' },
      { who: 'martin', text: '...Yes.', mood: 'angry', fx: 'cages', set: { martin: { x: 56, anim: 'attack' }, cora: { x: 67, on: 246, anim: 'attack' }, bowie: { x: 79, f: -1, anim: 'attack' }, fredo: { anim: 'dizzy', mood: 'surprised' } } },
      { who: 'gooise', text: 'HOOONK! BITE HIS BOTTOM, MARTIN!', mood: 'laugh', fx: 'honk', set: { gooise: { anim: 'cheer' }, pengiu: { anim: 'cheer', mood: 'laugh' } } },
      { who: 'cian', text: 'They saved us! Up you get, Sarah. Let us finish this. TOGETHER!', mood: 'angry', set: { cian: { anim: 'cheer' }, sarah: { anim: 'cheer', mood: 'happy' } } },
    ],
  },
  ending: {
    theme: 'meadow', music: 'victory', prop: 'feast',
    cast: { cian: { x: 24, mood: 'happy' }, sarah: { x: 38, mood: 'happy' }, gooise: { x: 58, f: -1, mood: 'fond' }, pengiu: { x: 70, f: -1, mood: 'happy' }, fredo: { x: 118, f: -1, mood: 'sad', s: 0.62 }, martin: { x: 10, mood: 'happy' }, cora: { x: 48, mood: 'happy' }, bowie: { x: 95, f: -1, mood: 'neutral' } },
    lines: [
      { who: 'story', text: 'The crown cracked, the pearls flew home, and Puddlewick pond filled right up to the brim.' },
      { who: 'gooise', text: 'FREE! I am FREE! I am never being captured again until at least Thursday!', mood: 'happy', fx: 'honk', set: { gooise: { anim: 'cheer' } } },
      { who: 'pengiu', text: 'You came back for us. I am not crying. Penguins just leak.', mood: 'fond' },
      { who: 'cora', text: 'WE came back for you. They were lying on the floor.', mood: 'neutral' },
      { who: 'cian', text: 'That is true. Best dog and best cats in the whole world.', mood: 'laugh' },
      { who: 'martin', text: 'I sat on a KING! Are those sandwiches? Are they MY sandwiches?', mood: 'happy', set: { martin: { anim: 'cheer' } } },
      { who: 'sarah', text: 'Wait. Who is that behind the bush?', mood: 'surprised', set: { fredo: { x: 86 }, martin: { anim: 'idle' } } },
      { who: 'fredo', text: 'Ribbit. I seem to have shrunk. And I am sorry. I am small and sorry.', mood: 'sad' },
      { who: 'gooise', text: 'He drank my POND.', mood: 'angry' },
      { who: 'fredo', text: 'I gave it back! Mostly! I just... wanted to come for coffee.', mood: 'sad' },
      { who: 'sarah', text: 'Then you should have asked, you daft frog. Sit down. You are holding the umbrella.', mood: 'happy', set: { fredo: { x: 82, mood: 'surprised' } } },
      { who: 'bowie', text: 'I pushed your coffee off the table, frog. Now we are even.', mood: 'happy' },
      { who: 'fredo', text: 'That is fair. How long do I hold it for?', mood: 'surprised' },
      { who: 'pengiu', text: 'All of the summers.', mood: 'happy' },
      { who: 'cian', text: 'To the greatest goose rescue there ever was!', mood: 'laugh', set: { cian: { anim: 'cheer' }, sarah: { anim: 'cheer', mood: 'laugh' }, gooise: { anim: 'cheer', mood: 'laugh' }, pengiu: { anim: 'cheer', mood: 'laugh' }, fredo: { anim: 'cheer', mood: 'happy' }, martin: { anim: 'cheer', mood: 'laugh' }, cora: { anim: 'cheer', mood: 'laugh' }, bowie: { anim: 'cheer', mood: 'laugh' } }, fx: 'confetti' },
      { who: 'gooise', text: 'HONK!', mood: 'laugh', fx: 'honk' },
    ],
  },
};

export const PRE_SCENE: Record<number, string> = { 1: 'intro', 2: 'pre2', 3: 'pre3', 4: 'pre4', 5: 'pre5' };

/** How long a line stays up if nobody presses anything. */
export const lineMs = (text: string) => 5000 + text.length * 75;

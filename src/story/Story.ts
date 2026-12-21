/**
 * The written world of ODDSPHERE. Every line the player reads about the vale
 * lives here so the voices, stones, loading chapters and endings stay
 * consistent with one another.
 *
 * The short version of the story:
 * - Threshold was the last walled town of a high vale. Its people kept a
 *   great bell, a door called the Veil, and a sky that turned around them.
 * - One night the sky came loose. The valley broke into six pieces and the
 *   pieces drifted apart. The roads rose or fell with them.
 * - Threshold kept one light back from the sky ("the Quiet Star") and waited
 *   for someone who could return.
 * - The wanderer is the bell-ringer's apprentice, the only one who learned to
 *   fall upward. They come back to gather the six voices the islands kept and
 *   carry them to the door on the Veil.
 * - Tallow is a small lantern-wisp who kept the gate warm while the wanderer
 *   was away.
 */

export interface VoiceDef {
  speaker: string;
  text: string;
}

export interface InscriptionDef {
  id: string;
  title: string;
  island: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  text: string;
}

export const ISLAND_EPITHETS: Record<string, string> = {
  threshold: 'the last wall',
  shard: 'the town that fell',
  watcher: 'the lamp that kept watch',
  ember: 'the forge and the bell',
  garden: 'the roots that held',
  veil: 'the door home',
};

/** The six echoes: one remembered voice on each island. Each one is a person. */
export const ECHO_VOICES: Record<string, VoiceDef> = {
  threshold: {
    speaker: 'The Keeper',
    text: 'I told you to run. You ran upward. I should have known you would find a way back.',
  },
  shard: {
    speaker: 'Wren, nine years old',
    text: 'Mama said not to look down. I looked. The town was flying.',
  },
  watcher: {
    speaker: 'The Watcher',
    text: 'I watched you learn to fall upward. No one else ever did.',
  },
  ember: {
    speaker: 'Brann, bell-ringer',
    text: 'I rang the bell to save the roads. The roads rose. I am sorry it was not enough.',
  },
  garden: {
    speaker: 'The orchard-keeper',
    text: 'The old tree held what it could. Bring our voices to the door on the Veil. It will know us by them.',
  },
  veil: {
    speaker: 'A voice at the door',
    text: 'Six voices. One breath. Come home.',
  },
};

/** The six keepsakes: small human objects the islands kept safe. */
export const KEEPSAKES: Record<string, VoiceDef> = {
  threshold: { speaker: 'A keepsake', text: 'A brass hammer. The handle is worn where two hands held it.' },
  shard: { speaker: 'A keepsake', text: 'A child’s tin cup, dented and cold.' },
  watcher: { speaker: 'A keepsake', text: 'A stone eye, polished smooth by a thumb.' },
  ember: { speaker: 'A keepsake', text: 'A cracked bell-clapper, still warm to the touch.' },
  garden: { speaker: 'A keepsake', text: 'A seed tin full of dry petals. Someone meant to plant them.' },
  veil: { speaker: 'A keepsake', text: 'A door key without teeth. It was never meant for the lock.' },
};

/** Worn stones that teach the roads and the old rules. Each can be read once. */
export const INSCRIPTIONS: InscriptionDef[] = [
  {
    id: 'arch',
    title: 'The gate stone',
    island: 'threshold',
    x: -3.25,
    y: 0,
    z: 6.15,
    yaw: 1.66,
    text: 'THRESHOLD · Here the vale held. When the sky came loose, we kept one light back from it — and waited for whoever could return.',
  },
  {
    id: 'waystone',
    title: 'The waystone',
    island: 'threshold',
    x: -1.75,
    y: 0,
    z: -2.75,
    yaw: 0.35,
    text: 'Three roads leave this stone. West, to the town that fell. East, to the forge and the bell. East again, to the broken span — and the span will not carry a walker. Only the shrine’s speed can cross it.',
  },
  {
    id: 'lower',
    title: 'The lower stone',
    island: 'shard',
    x: -12.9,
    y: 0.7,
    z: 4.4,
    yaw: 1.86,
    text: 'THE LOWER TOWN stood here, beneath Threshold’s south wall. One rope held the two together, and one night the rope was let go. What the deep kept, it kept gently.',
  },
  {
    id: 'forge',
    title: 'The forge stone',
    island: 'ember',
    x: 16.55,
    y: 1.2,
    z: -9.75,
    yaw: -0.82,
    text: 'The forge cast the bell to call the stones out of the deep. Ring it, and it will remember them.',
  },
  {
    id: 'orchard',
    title: 'The orchard stone',
    island: 'garden',
    x: -3.4,
    y: 2.4,
    z: -26.6,
    yaw: -2.2,
    text: 'THE ORCHARD fed the vale while the sky still turned. When the others drifted, the Great Tree set its roots and held this island to the air. Where the ring of light breathes upward, the Veil is close enough to touch.',
  },
];

/** Tallow, the lantern-wisp who keeps the gate. The wanderer's small friend. */
export const TALLOW = {
  name: 'Tallow',
  intro: 'You came back. I kept the gate warm.',
  mechanism: 'The mechanism is awake. The shrine has been waiting for you.',
  span: 'The span refuses gravity. Only the shrine can lend you speed enough to cross.',
  bell: 'Listen. The stones remember being a bridge.',
  hiddenPath: 'Look north, past the courtyard. A light where there was none.',
  veil: 'I never came this high. The door is listening.',
  allVoices: 'They are all here now. Say nothing. Just walk to the door.',
};

export const STORY = {
  tagline: 'Six islands kept apart. One light kept back.',
  loadingLead: 'Six islands. One bell. A door that remembers.',
  loadingNote: 'Sound on · about twenty minutes',
  loadingNoteTouch: 'Sound on · a short odyssey',
  titleEyebrow: 'A quiet odyssey in six islands',
  loadingChapters: [
    'Shaping the sky',
    'Waking the islands',
    'Gathering the light',
    'Finding the wanderer',
    'Tuning the resonance',
    'Aligning the spheres',
  ],
  ending: {
    eyebrow: 'The door remembers',
    title: 'Come home',
    lines: [
      'Six voices went through the door together. The islands keep their places, and the sky keeps turning.',
      'Threshold kept one light back from the sky. It was always someone who could return.',
    ],
  },
  credits: [
    'ODDSPHERE is a small odyssey made in code. The vale, the wanderer, the words, the sounds and the light were all built for this game.',
    'Built with Three.js, Rapier, GSAP and Vite. Set in Cormorant Garamond and Karla, both under the SIL Open Font License.',
    'For anyone who ever looked at the sky and wondered whether it could be put back.',
  ],
} as const;

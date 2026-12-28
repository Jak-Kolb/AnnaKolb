// What we know about particular pictures, keyed by the SHA-256 of the file itself, so a note
// follows a picture through a rename and never attaches to a different one.
//
// alt          what the picture shows, for people who can't see it
// description  words shown beside a work, supplied by Anna
// photoAlt, paintingAlt   the same as alt, for one side of a pair
// pair         where the seam is, when the build step can't tell. null keeps the sheet whole.
//              { width, height, paintSide: 'left' | 'right', gutter: [first white column, one past the last] }

const TUXEDO_CAT = 'e4b63a783c86db23150861e86e7c336059d9c61b32d8cd14a9fd1a40703694d1';
const SUN_DOG = '58488e1b26955a1f64d1befa597917c2d53ed9ad625dbf007498aaab724438c6';
const SHAGGY_DOG = 'c24756bc89e2d152a73b802b3cb30fedbd6c73e86e7e8977a94e7339a27d465d';
const DECK_DOG = 'baf5928b25c8416d3cdd23b36442c0c8ee9e2eb5f260b4a7e3c2742a36604271';
const RED_CAR = 'ee350cdbd1b51360620c81d7db2b3ec3b6e7699ce5dbf3966a5ce584e58d8bc7';
const TURQUOISE_TRUCK = '54e850b1b8a6d6ad0edee151fbfb6b4e93cb65304db2db969fef74627f856256';
const MUSHROOMS = '92e4220bf1558b1c3bfdb7c137cfcd106db898a623a474e98b1b36b7de920d53';
const CHOPPY_SEA = 'c074471c3744efba3ad6d452d76739fd40e2618bb6a431459f356455127ca3f6';
const PINK_FLOWERS = '95cb3532b2c0ae70c879a33b7c2eed73afbd63a7a6c66fd2bea71edf06c0b109';
const AURORA = '20277520b0a3dc28845c147f076049c1a7a9ec71883865ad56ce6f4db498d381';
const AUTUMN_TREES = '6695ff30244c1c9624e4385301893624c2126b3b28b69166d64cbf204c131511';
const WAVE = '9571b6b52e33e0f293c77d111945e4ae35fb5bb7ac0d1a969957948b0870a858';

export const notes = {
  [TUXEDO_CAT]: {
    alt: 'A photograph of a wide-eyed black and white cat with a pink nose, beside its watercolor portrait.',
    photoAlt: 'A black and white cat with a pink nose and wide green eyes, its head tilted a little.',
    paintingAlt: 'The cat in watercolor, at the same tilt, with pale whiskers crossing dark cheeks.',
    pair: { width: 1179, height: 659, paintSide: 'right', gutter: [587, 592] },
  },
  [SUN_DOG]: {
    alt: 'A photograph of a long-eared brown and white dog lifting its nose into the sun, beside its painted portrait.',
    photoAlt: 'A long-eared brown and white dog lifts its nose into the sun, eyes closed.',
    paintingAlt: 'The dog in watercolor, nose lifted, with a name in looping script below the chin.',
    pair: { width: 1179, height: 656, paintSide: 'right', gutter: [587, 592] },
  },
  [SHAGGY_DOG]: {
    alt: 'A photograph of a shaggy white dog by the water, beside its painted portrait.',
    photoAlt: 'A shaggy white dog sits on the sand by the water.',
    paintingAlt: 'The dog painted in loose gray strokes around a glossy black nose.',
    pair: { width: 1179, height: 656, paintSide: 'right', gutter: [587, 592] },
  },
  [DECK_DOG]: {
    alt: 'A painted portrait of a black and white dog, beside a photograph of the dog on a wooden deck.',
    photoAlt: 'A black and white dog with long curly ears sits on a wooden deck.',
    paintingAlt: 'The dog in watercolor, with dark feathery ears and a white blaze.',
    pair: { width: 1179, height: 644, paintSide: 'left', gutter: [587, 592] },
  },
  [RED_CAR]: { alt: 'A red sports car seen from behind, its bright edges picked out on dark paper.' },
  [TURQUOISE_TRUCK]: { alt: 'An open turquoise truck with a red inscription on its grille, against a pale blue sky.' },
  [MUSHROOMS]: { alt: 'A cluster of lilac mushrooms on curved stems, growing from a mossy trunk.' },
  [CHOPPY_SEA]: { alt: 'Choppy blue waves meet a thin pink horizon beneath a heavy sky.' },
  [PINK_FLOWERS]: { alt: 'Pink flowers built from broad strokes of green, yellow and deep blue.' },
  [AURORA]: { alt: 'Blue curtains of light above snowy peaks, reflected in a still lake.' },
  [AUTUMN_TREES]: { alt: 'Dark branches rise through orange and yellow leaves, against a narrow strip of blue.' },
  [WAVE]: { alt: 'A dark wave folds into a sweep of white foam.' },
};

// First choices for particular places on the site. Anything no longer in the library is skipped.
export const picks = {
  opening: [TUXEDO_CAT, SUN_DOG, SHAGGY_DOG],
  cars: [RED_CAR, TURQUOISE_TRUCK],
  landscapes: [AURORA, CHOPPY_SEA],
  about: [PINK_FLOWERS, MUSHROOMS],
  paint: [PINK_FLOWERS, WAVE, AURORA, AUTUMN_TREES],
};

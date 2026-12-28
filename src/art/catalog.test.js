import { buildLibrary, publicAsset, rawKey } from './catalog';
import { housePortraits as listed } from '../data/notes';

const HASH = (letter) => letter.repeat(64);

const row = (file, category = file.split('/')[0]) => ({
  id: 1,
  src: `/imgs/${file}`,
  title: 'IMG_0001',
  category,
});

const entry = (letter, more = {}) => ({
  hash: HASH(letter),
  width: 1200,
  height: 600,
  status: 'ready',
  variants: [{ width: 384, height: 192, path: `ak-media/img/${letter}-384.webp` }],
  pair: null,
  detail: null,
  ...more,
});

const pair = { paintSide: 'right', gutter: [595, 605] };

const NO_PICKS = { opening: [], cars: [], landscapes: [], paint: [] };

const build = (rows, files, { notes = {}, picks = {}, housePortraits = [], base = '' } = {}) =>
  buildLibrary({
    artworks: rows,
    catalog: files && { version: 1, files },
    notes,
    picks: { ...NO_PICKS, ...picks },
    housePortraits,
    base,
  });

describe('addresses', () => {
  test('are encoded once, whatever the file is called', () => {
    expect(publicAsset('imgs/red cars/50% #1?.png', '')).toBe('/imgs/red%20cars/50%25%20%231%3F.png');
  });

  test('stay relative in the copied preview', () => {
    expect(publicAsset('ak-media/catalog.js', '.')).toBe('./ak-media/catalog.js');
    expect(publicAsset('./ak-media/catalog.js', '.')).toBe('./ak-media/catalog.js');
  });

  test('keep a full address as it is', () => {
    expect(publicAsset('https://cdn.example/a b.webp', '')).toBe('https://cdn.example/a b.webp');
  });

  test('lead back to the name used in the catalog', () => {
    expect(rawKey('/imgs/cars/a b.png', '')).toBe('cars/a b.png');
    expect(rawKey('./imgs/cars/a b.png', '.')).toBe('cars/a b.png');
    expect(rawKey('https://cdn.example/x/imgs/cars/a.png', 'https://cdn.example/x')).toBe('cars/a.png');
  });
});

describe('collections', () => {
  test('list the known folders even when they are empty', () => {
    const { collections } = build([], {});
    expect(collections.map((c) => [c.key, c.works.length])).toEqual([
      ['animals', 0],
      ['cars', 0],
      ['house-portraits', 0],
      ['houses', 0],
      ['abstract', 0],
      ['canvas', 0],
    ]);
  });

  test('gather the different spellings of the abstract folders', () => {
    const { byKey } = build(
      [row('Abstract_Art/a.png'), row('works-on-canvas/b.png'), row('abstract/c.png')],
      {
        'Abstract_Art/a.png': entry('a'),
        'works-on-canvas/b.png': entry('b'),
        'abstract/c.png': entry('c'),
      }
    );
    expect(byKey.abstract.works.map((w) => w.hash)).toEqual([HASH('a'), HASH('c')]);
    expect(byKey.canvas.works.map((w) => w.hash)).toEqual([HASH('b')]);
  });

  test('give a new folder a readable name and an address of its own', () => {
    const { collections, byKey } = build([row('NYC_street scenes/a.png')], { 'NYC_street scenes/a.png': entry('a') });
    const added = byKey['NYC_street scenes'];
    expect(added.label).toBe('NYC street scenes');
    expect(new URLSearchParams(added.href.split('?')[1]).get('collection')).toBe('NYC_street scenes');
    expect(collections.map((c) => c.key)).toEqual(['animals', 'cars', 'house-portraits', 'houses', 'NYC_street scenes', 'abstract', 'canvas']);
  });

  test('show the same file once', () => {
    const { byKey } = build([row('cars/a.png'), row('cars/a-1.png')], {
      'cars/a.png': entry('a'),
      'cars/a-1.png': entry('a'),
    });
    expect(byKey.cars.works).toHaveLength(1);
  });

  test('keep files that cannot be shown apart from the rest', () => {
    const { byKey } = build([row('cars/a.HEIC'), row('cars/b.png')], {
      'cars/a.HEIC': entry('a', { status: 'unsupported', width: null, height: null, variants: [] }),
      'cars/b.png': entry('b'),
    });
    expect(byKey.cars.works.map((w) => w.hash)).toEqual([HASH('b')]);
    expect(byKey.cars.unsupported).toHaveLength(1);
  });

  test('never carry a file name into a label', () => {
    const { byKey } = build([row('animals/IMG_0001.PNG')], { 'animals/IMG_0001.PNG': entry('a') });
    const [work] = byKey.animals.works;
    expect(work.label).toBe('Animal portrait 1 of 1');
    expect(JSON.stringify([work.alt, work.label, work.key, work.description])).not.toMatch(/IMG_/);
  });

  test('fall back to the original files without a catalog', () => {
    const { byKey } = build([row('cars/a b.png'), row('cars/c.HEIC')], null);
    expect(byKey.cars.works.map((w) => [w.src, w.variants])).toEqual([['/imgs/cars/a%20b.png', []]]);
    expect(byKey.cars.unsupported).toHaveLength(1);
  });

  test('ignore a catalog from another version', () => {
    const { byKey } = buildLibrary({
      artworks: [row('cars/a.png')],
      catalog: { version: 2, files: { 'cars/a.png': entry('a') } },
      notes: {},
      picks: NO_PICKS,
      base: '',
    });
    expect(byKey.cars.works[0].hash).toBeNull();
  });
});

describe('pairs', () => {
  const only = (file, notes) =>
    build([row('animals/a.png')], { 'animals/a.png': file }, { notes }).byKey.animals.works[0];

  test('come from the catalog', () => {
    expect(only(entry('a', { pair }), {}).pair).toMatchObject(pair);
  });

  test('can be turned off by a note', () => {
    expect(only(entry('a', { pair }), { [HASH('a')]: { pair: null } }).pair).toBeNull();
  });

  test('can be set by a note that fits the picture', () => {
    const own = { width: 1200, height: 600, paintSide: 'left', gutter: [500, 510] };
    expect(only(entry('a'), { [HASH('a')]: { pair: own } }).pair).toMatchObject({ paintSide: 'left', gutter: [500, 510] });
  });

  test('stay whole outside the animals, even with a note', () => {
    const own = { width: 1200, height: 600, paintSide: 'left', gutter: [500, 510] };
    const { byKey } = build([row('Pets/a.png')], { 'Pets/a.png': entry('a', { pair }) }, { notes: { [HASH('a')]: { pair: own } } });
    expect(byKey.Pets.works[0].pair).toBeNull();
  });

  test('are dropped when the note was written for another size', () => {
    const own = { width: 999, height: 600, paintSide: 'left', gutter: [500, 510] };
    expect(only(entry('a', { pair }), { [HASH('a')]: { pair: own } }).pair).toBeNull();
  });
});

describe('picks', () => {
  test('prefer the chosen pair, then any pair, then any work', () => {
    const rows = [row('animals/a.png'), row('animals/b.png'), row('animals/c.png')];
    const files = { 'animals/a.png': entry('a'), 'animals/b.png': entry('b', { pair }), 'animals/c.png': entry('c', { pair }) };
    const first = (r, picks) => build(r, files, { picks }).picks.opening[0].hash;
    expect(first(rows, { opening: [HASH('c')] })).toBe(HASH('c'));
    expect(first(rows, { opening: [HASH('d')] })).toBe(HASH('b'));
    expect(first(rows.slice(0, 1), {})).toBe(HASH('a'));
  });

  test('follow a picture into a renamed folder', () => {
    const { picks } = build([row('Motors/a.png')], { 'Motors/a.png': entry('a') }, { picks: { cars: [HASH('a')] } });
    expect(picks.cars[0].category).toBe('Motors');
  });

  test('are simply missing when their picture is gone', () => {
    const { picks } = build([], {}, { picks: { opening: [HASH('a')], landscapes: [HASH('b')], paint: [HASH('c')] } });
    expect(picks).toEqual({ opening: [], cars: [], landscapes: [], paint: [] });
  });
});

describe('house portraits and miscellaneous', () => {
  const files = (names) => Object.fromEntries(Object.entries(names).map(([file, letter]) => [file, entry(letter)]));
  const groups = (names, housePortraits = [HASH('a')]) => {
    const { byKey } = build(Object.keys(names).map((file) => row(file)), files(names), { housePortraits });
    return [byKey['house-portraits'], byKey.houses].map((group) => group.works.map((work) => work.hash[0]).join(''));
  };

  test('split the houses folder by the list, and new uploads are miscellaneous', () => {
    expect(groups({ 'houses/a.png': 'a', 'houses/b.png': 'b', 'houses/new.png': 'c' })).toEqual(['a', 'bc']);
  });

  test('follow folders with those names', () => {
    expect(groups({ 'house portraits/b.png': 'b', 'Miscellaneous/c.png': 'c' })).toEqual(['b', 'c']);
    const { collections } = build([row('House_Portraits/b.png'), row('miscellaneous/c.png')], null);
    expect(collections.map((c) => c.key)).toEqual(['animals', 'cars', 'house-portraits', 'houses', 'abstract', 'canvas']);
  });

  test('show a picture that sits in two places once', () => {
    expect(groups({ 'houses/a.png': 'a', 'house portraits/a.png': 'a' })).toEqual(['a', '']);
    expect(groups({ 'houses/b.png': 'b', 'house portraits/b.png': 'b' })).toEqual(['b', '']);
    expect(groups({ 'houses/a.png': 'a', 'miscellaneous/a.png': 'a' })).toEqual(['', 'a']);
  });

  test('keep a listed picture that moves between folders', () => {
    expect(groups({ 'house portraits/a.png': 'a' })).toEqual(['a', '']);
    expect(groups({ 'miscellaneous/a.png': 'a' })).toEqual(['', 'a']);
    expect(groups({ 'cars/a.png': 'a' })).toEqual(['', '']);
  });

  test('are all miscellaneous without a catalog', () => {
    const { byKey } = build([row('houses/a.png')], null, { housePortraits: [HASH('a')] });
    expect([byKey['house-portraits'].works.length, byKey.houses.works.length]).toEqual([0, 1]);
  });

  test('are chosen by the whole fingerprint of each picture', () => {
    expect(listed).toHaveLength(4);
    listed.forEach((hash) => expect(hash).toMatch(/^[0-9a-f]{64}$/));
  });
});

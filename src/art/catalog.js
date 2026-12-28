// Turns the generated list of artwork and the prepared catalog into the collections the pages show.
// The generated list alone decides what is published. Its ids are positions and its titles are
// file names, so neither is ever used here.

const BASE = process.env.PUBLIC_URL || '';

// The copied, serverless preview is built with PUBLIC_URL=. and has no server to answer requests.
export const IS_PREVIEW = BASE === '.';

// "imgs/cars/red car.png" (a path under public/) as an address the browser can load.
export function publicAsset(rawPath, base = BASE) {
  if (/^([a-z][a-z\d+.-]*:|\/|\.\/)/i.test(rawPath)) return rawPath; // already an address
  return `${base}/${rawPath.split('/').map(encodeURIComponent).join('/')}`;
}

// "/imgs/cars/red car.png" in the generated list as the catalog's "cars/red car.png".
export function rawKey(src, base = BASE) {
  const prefix = `${base}/imgs/`;
  return src.startsWith(prefix) ? src.slice(prefix.length) : src.slice(src.indexOf('/imgs/') + 6);
}

const KNOWN = [
  { key: 'animals', label: 'Animal Portraits', one: 'Animal portrait', href: '/artwork/animal-portraits', layout: 'animals', folders: ['animals'] },
  { key: 'cars', label: 'Car Portraits', one: 'Car portrait', href: '/artwork/car-portraits', layout: 'cars', folders: ['cars'] },
  { key: 'house-portraits', label: 'House Portraits', one: 'House portrait', href: '/artwork/house-portraits', layout: 'mixed', folders: ['house portraits'] },
  { key: 'houses', label: 'Miscellaneous', one: 'Miscellaneous work', href: '/artwork/miscellaneous', layout: 'mixed', folders: ['houses', 'miscellaneous'] },
  { key: 'abstract', label: 'Gallery', one: 'Abstract work', href: '/abstract-art/gallery', layout: 'abstract', folders: ['abstract', 'abstract art', 'abstract art gallery'] },
  { key: 'canvas', label: 'Works on Canvas', one: 'Work on canvas', href: '/abstract-art/works-on-canvas', layout: 'canvas', folders: ['canvas', 'works on canvas'] },
];

const normalized = (folder) => folder.toLowerCase().replace(/[\s_-]+/g, ' ').trim();

function describeFolder(folder) {
  const known = KNOWN.find((item) => item.folders.includes(normalized(folder)));
  if (known) return known;
  const words = folder.replace(/[_-]+/g, ' ').trim() || folder;
  const label = words.charAt(0).toUpperCase() + words.slice(1);
  return {
    key: folder,
    label,
    one: `${label} work`,
    href: `/artwork?${new URLSearchParams({ collection: folder })}`,
    layout: 'mixed',
  };
}

// The two groups made out of one folder stay out of the menu and the lists while they are empty.
export const isHidden = ({ key, works, unsupported }) =>
  (key === 'house-portraits' || key === 'houses') && !works.length && !unsupported.length;

const wholeNumbers = (values) => values.every(Number.isInteger);

function resolvePair(entry, note) {
  const own = note.pair;
  if (own === null) return null;
  let found = entry.pair;
  if (own !== undefined) {
    const fits =
      own.width === entry.width &&
      own.height === entry.height &&
      (own.paintSide === 'left' || own.paintSide === 'right') &&
      Array.isArray(own.gutter) &&
      own.gutter.length === 2 &&
      wholeNumbers(own.gutter) &&
      own.gutter[0] > 0 &&
      own.gutter[0] < own.gutter[1] &&
      own.gutter[1] < own.width;
    found = fits ? own : null;
  }
  return (
    found && {
      paintSide: found.paintSide,
      gutter: found.gutter,
      photoAlt: note.photoAlt || '',
      paintingAlt: note.paintingAlt || '',
    }
  );
}

function makeWork(row, collectionKey, entry, note, base) {
  const raw = rawKey(row.src, base);
  return {
    key: `${collectionKey}-${entry ? entry.hash.slice(0, 20) : raw}`,
    hash: entry ? entry.hash : null,
    src: publicAsset(`imgs/${raw}`, base),
    category: collectionKey,
    width: entry ? entry.width : null,
    height: entry ? entry.height : null,
    variants: entry ? entry.variants.map((v) => ({ width: v.width, height: v.height, src: publicAsset(v.path, base) })) : [],
    alt: note.alt || '',
    description: note.description || '',
    pair: entry && collectionKey === 'animals' ? resolvePair(entry, note) : null, // everything else stays whole
    detail: entry && entry.detail ? publicAsset(entry.detail.path, base) : null,
  };
}

// catalog may be null when it could not be loaded. The site then shows the original files.
export function buildLibrary({ artworks, catalog, notes, picks, housePortraits = [], base = BASE }) {
  const prepared = Boolean(catalog && catalog.version === 1 && catalog.files);
  const usable = prepared ? catalog.files : {};
  const byKey = {};
  const seen = {};
  const add = ({ key, label, one, href, layout }) => {
    byKey[key] = { key, label, one, href, layout, works: [], unsupported: [] };
    seen[key] = new Set();
  };
  KNOWN.forEach(add);

  const entryOf = (row) => {
    const raw = rawKey(row.src, base);
    return Object.prototype.hasOwnProperty.call(usable, raw) ? usable[raw] : null;
  };
  // The "houses" folder holds both kinds. A folder with either name says which a picture is, and
  // otherwise the list does.
  const inFolder = (name) =>
    new Set(artworks.filter((row) => normalized(row.category) === name).map((row) => entryOf(row)?.hash));
  const namedMisc = inFolder('miscellaneous');
  const namedHouses = inFolder('house portraits');
  const isHouse = (hash) => !namedMisc.has(hash) && (namedHouses.has(hash) || housePortraits.includes(hash));

  for (const row of artworks) {
    const raw = rawKey(row.src, base);
    const entry = entryOf(row);
    const moved = entry && normalized(row.category) === 'houses' && isHouse(entry.hash);
    const folder = describeFolder(moved ? 'house portraits' : row.category);
    if (!Object.prototype.hasOwnProperty.call(byKey, folder.key)) add(folder);
    const identity = entry ? entry.hash : raw;
    if (seen[folder.key].has(identity)) continue; // the same file twice
    seen[folder.key].add(identity);
    const work = makeWork(row, folder.key, entry, (entry && notes[entry.hash]) || {}, base);
    const unreadable = entry ? entry.status === 'unsupported' : /\.hei[cf]$/i.test(raw);
    byKey[folder.key][unreadable ? 'unsupported' : 'works'].push(work);
  }

  // Animals, cars and the rest first, then any new folders, then abstract art.
  const extras = Object.values(byKey).filter((c) => !KNOWN.some((k) => k.key === c.key));
  const collections = [
    ...['animals', 'cars', 'house-portraits', 'houses'].map((key) => byKey[key]),
    ...extras,
    ...['abstract', 'canvas'].map((key) => byKey[key]),
  ];
  // A name for every work, even before anyone has described it.
  for (const { one, works, unsupported } of collections) {
    works.forEach((work, i) => {
      work.label = `${one} ${i + 1} of ${works.length}`;
    });
    unsupported.forEach((work, i) => {
      work.label = `Additional image ${i + 1} of ${unsupported.length}`;
    });
  }

  const all = collections.flatMap((collection) => collection.works);
  const find = (hashes) => hashes.map((hash) => all.find((work) => work.hash === hash)).filter(Boolean);
  const first = (...lists) => (lists.find((list) => list.length) || []).slice();
  const animals = byKey.animals.works;
  const chosen = {
    // One pair to open with, or failing that any one work, shown whole.
    opening: first(
      find(picks.opening).filter((work) => work.pair),
      animals.filter((work) => work.pair).slice(0, 1),
      animals.slice(0, 1),
      all.slice(0, 1)
    ),
    cars: first(find(picks.cars), byKey.cars.works.slice(0, 1)),
    landscapes: find(picks.landscapes),
    paint: find(picks.paint).filter((work) => work.detail),
  };
  return { prepared, collections, byKey, picks: chosen };
}

export async function loadCatalog() {
  const url = publicAsset('ak-media/catalog.json');
  if (IS_PREVIEW) {
    if (!window.__AK_CATALOG__) {
      await new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = publicAsset('ak-media/catalog.js');
        script.onload = resolve;
        script.onerror = resolve;
        document.head.appendChild(script);
      });
    }
    return window.__AK_CATALOG__ || null;
  }
  try {
    const response = await fetch(url);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

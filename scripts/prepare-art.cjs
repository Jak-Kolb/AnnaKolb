// Prepares web sizes of the artwork before every build and `npm start`.
//
// Reads public/imgs/<collection>/* (kept up to date by the Drive sync, never changed here) and
// writes public/ak-media/: stripped WebP sizes and catalog.json, which the site reads at startup.
// A problem with one picture, or with this whole step, never stops the build: the site then
// shows the original files.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SETTINGS = { schema: 1, widths: [384, 768, 1280, 1920], quality: 85, effort: 4 };
const DETAIL = { width: 800, height: 200, maxBytes: 24 * 1024, maxLuminance: 0.165 };
const PAIR_RULE = 1; // raise this number after any change to measurePair
const PAIR_FOLDER = 'animals';
const WEB_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'svg', 'avif']);
const AT_ONCE = 2;

const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const short = (value) => sha256(value).slice(0, 12);
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];

// ---- Animal sheets -----------------------------------------------------------------------------

// Most animal pictures are one sheet: the photograph, a thin white seam, the painting. Returns
// where the seam is when the painting is clearly on the right, and null whenever in doubt.
async function measurePair(bytes) {
  const sharp = require('sharp');
  const upright = await sharp(bytes)
    .rotate()
    .flatten({ background: '#fff' })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = upright.info;
  if (channels !== 3 || width / height < 1.55 || width / height > 2) return null;

  const small = await sharp(upright.data, { raw: { width, height, channels } })
    .resize(600, Math.round((600 * height) / width), { kernel: 'lanczos3', fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const px = small.data;
  const w = small.info.width;
  const h = small.info.height;

  // The seam is the column where most rows change abruptly.
  let seam = 0;
  let most = 0;
  for (let x = 240; x <= 360; x += 1) {
    let votes = 0;
    for (let y = 0; y < h; y += 1) {
      const a = (y * w + x - 3) * 3;
      const b = (y * w + x + 3) * 3;
      const change = Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]);
      if (change / 3 > 18) votes += 1;
    }
    if (votes > most) {
      most = votes;
      seam = x;
    }
  }
  if (most < 0.8 * h) return null;

  // Bare paper is one even colour along the top; a photograph is not.
  const top = Math.floor(0.12 * h);
  const evenness = (from, to) => {
    const strip = [[], [], []];
    for (let y = 0; y < top; y += 1) {
      for (let x = from; x < to; x += 1) {
        for (let c = 0; c < 3; c += 1) strip[c].push(px[(y * w + x) * 3 + c]);
      }
    }
    const middle = strip.map((values) => median([...values]));
    let even = 0;
    for (let i = 0; i < strip[0].length; i += 1) {
      if (middle.every((m, c) => Math.abs(strip[c][i] - m) <= 14)) even += 1;
    }
    return even / strip[0].length;
  };
  if (evenness(seam, w) - evenness(0, seam) < 0.25) return null;

  const gutter = findGutter(upright.data, width, height, (seam * width) / w);
  return gutter && { paintSide: 'right', gutter };
}

// The exact white columns near x, as [first, one past the last].
function findGutter(data, width, height, x) {
  const reach = 0.015 * width;
  const from = Math.max(0, Math.ceil(x - reach));
  const to = Math.min(width - 1, Math.floor(x + reach));
  const bands = [];
  for (let col = from; col <= to; col += 1) {
    let white = 0;
    for (let y = 0; y < height; y += 1) {
      const i = (y * width + col) * 3;
      if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) white += 1;
    }
    if (white <= 0.97 * height) continue;
    const last = bands[bands.length - 1];
    if (last && last[1] === col) last[1] = col + 1;
    else bands.push([col, col + 1]);
  }
  if (bands.length !== 1) return null;
  const [[left, right]] = bands;
  const cutOff = left === from || right === to + 1;
  return cutOff || right - left > 0.02 * width ? null : [left, right];
}

// ---- Lettering ---------------------------------------------------------------------------------

// Darkens light paint, keeping its hue, so letters filled with it stay readable on white. Used
// only for the small strip behind KOLB, never for a picture of the painting.
function softenLight(pixels, channels) {
  const cap = DETAIL.maxLuminance;
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toByte = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  for (let i = 0; i < pixels.length; i += channels) {
    const rgb = [0, 1, 2].map((c) => toLinear(pixels[i + c] / 255));
    const y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    if (y <= 0) continue;
    const scale = (cap * (1 - Math.exp(-y / cap))) / y;
    for (let c = 0; c < 3; c += 1) pixels[i + c] = toByte(rgb[c] * scale);
  }
}

async function paintStrip(sharp, bytes, focus) {
  const { data, info } = await sharp(bytes)
    .rotate()
    .flatten({ background: '#fff' })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const width = Math.floor(Math.min(info.width * focus.width, info.height * 4));
  const height = Math.floor(width / 4);
  const place = (centre, size, all) => Math.round(Math.min(Math.max(centre * all - size / 2, 0), all - size));
  const strip = await sharp(data, { raw: info })
    .extract({ left: place(focus.x, width, info.width), top: place(focus.y, height, info.height), width, height })
    .resize(Math.min(DETAIL.width, width), Math.min(DETAIL.height, height), { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  softenLight(strip.data, strip.info.channels);
  for (let quality = 80; ; quality -= 10) {
    const out = await sharp(strip.data, { raw: strip.info }).webp({ quality, effort: 6 }).toBuffer();
    if (out.length <= DETAIL.maxBytes || quality <= 20) {
      return { bytes: out, width: strip.info.width, height: strip.info.height };
    }
  }
}

// ---- One picture -------------------------------------------------------------------------------

async function encodeSizes(sharp, bytes, hash, settings) {
  const { data, info } = await sharp(bytes)
    .rotate()
    .toColourspace('srgb')
    .png({ compressionLevel: 0 })
    .toBuffer({ resolveWithObject: true });
  const widths = [...settings.widths.filter((w) => w < info.width), info.width].filter(
    (w) => Math.max(w, (w * info.height) / info.width) <= 16383 // the WebP limit
  );
  const files = [];
  for (const width of widths) {
    const out = await sharp(data)
      .resize({ width })
      .webp({ quality: settings.quality, effort: settings.effort, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });
    files.push({
      name: `${hash.slice(0, 16)}-${width}-${sha256(out.data).slice(0, 8)}.webp`,
      width,
      height: out.info.height,
      bytes: out.data,
    });
  }
  return { width: info.width, height: info.height, files };
}

// Browsers can still show the original when only our conversion failed.
async function describeFailure(sharp, bytes) {
  try {
    const meta = await sharp(bytes).metadata();
    if (WEB_FORMATS.has(meta.format)) {
      const turned = (meta.orientation || 1) >= 5;
      return {
        status: 'original',
        width: turned ? meta.height : meta.width,
        height: turned ? meta.width : meta.height,
      };
    }
  } catch {
    // Not an image this step can read.
  }
  return { status: 'unsupported', width: null, height: null };
}

// ---- Cache -------------------------------------------------------------------------------------

function readRecord(dir, name) {
  try {
    const record = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'));
    const files = record.files.map((file) => {
      const bytes = fs.readFileSync(path.join(dir, file.name));
      if (sha256(bytes) !== file.sha256) throw new Error('damaged');
      return { ...file, bytes };
    });
    return { ...record, files };
  } catch {
    return null;
  }
}

function writeRecord(dir, name, record) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const file of record.files) fs.writeFileSync(path.join(dir, file.name), file.bytes);
    const files = record.files.map(({ bytes, ...file }) => ({ ...file, sha256: sha256(bytes) }));
    // The record goes last, so an interrupted run is never mistaken for a finished one.
    fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify({ ...record, files }));
  } catch {
    // No cache is fine; the next build does the work again.
  }
}

// ---- The whole step ----------------------------------------------------------------------------

function listArtwork(imgs) {
  const keys = [];
  for (const folder of fs.readdirSync(imgs, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    for (const file of fs.readdirSync(path.join(imgs, folder.name), { withFileTypes: true })) {
      if (file.isFile() && !file.name.startsWith('.')) keys.push(`${folder.name}/${file.name}`);
    }
  }
  return keys.sort();
}

function writeCatalog(out, files) {
  const json = JSON.stringify({ version: 1, files });
  const data = JSON.stringify(json).replace(/[<>\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  // The copied, serverless preview can't fetch JSON, so it loads the same data as a script.
  fs.writeFileSync(path.join(out, 'catalog.js'), `window.__AK_CATALOG__=JSON.parse(${data});\n`);
  fs.writeFileSync(path.join(out, 'catalog.json'), json);
}

async function prepareArt({ root = path.join(__dirname, '..'), logger = console, settings: changes, details } = {}) {
  const imgs = path.join(root, 'public/imgs');
  const out = path.join(root, 'public/ak-media');
  const previews = path.join(root, 'scripts/heic-previews');
  const cacheRoot = path.join(root, 'node_modules/.cache/ak-media');
  const settings = { ...SETTINGS, ...changes };
  const summary = { ready: 0, original: 0, unsupported: 0, hits: 0, misses: 0, encoded: 0, pairs: 0 };

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });

  const sharp = require('sharp');
  const focusPoints =
    details || JSON.parse(fs.readFileSync(path.join(__dirname, 'paint-details.json'), 'utf8'));
  const versions = { sharp: sharp.versions.sharp, vips: sharp.versions.vips, webp: sharp.versions.webp };
  const cache = path.join(cacheRoot, short(JSON.stringify([settings, DETAIL, PAIR_RULE, versions])));

  // Identical files share one set of sizes.
  const files = {};
  const byHash = new Map();
  for (const key of listArtwork(imgs)) {
    const hash = sha256(fs.readFileSync(path.join(imgs, key)));
    if (!byHash.has(hash)) byHash.set(hash, []);
    byHash.get(hash).push(key);
    files[key] = null; // keeps the catalog in a stable order
  }

  const publish = (file) => {
    fs.writeFileSync(path.join(out, 'img', file.name), file.bytes);
    return { width: file.width, height: file.height, path: `ak-media/img/${file.name}` };
  };

  async function prepare(hash, keys) {
    const dir = path.join(cache, hash);
    const original = fs.readFileSync(path.join(imgs, keys[0]));
    const helper = path.join(previews, `${hash}.jpg`);
    const helperBytes = fs.existsSync(helper) ? fs.readFileSync(helper) : null;
    let worked = false;

    const sizesName = `sizes-${helperBytes ? short(helperBytes) : 'own'}`;
    let sizes = readRecord(dir, sizesName);
    let readable = sizes && sizes.from === 'preview' ? helperBytes : original;
    if (!sizes) {
      worked = true;
      const attempts = helperBytes ? [original, helperBytes] : [original];
      for (const bytes of attempts) {
        try {
          sizes = { from: bytes === original ? 'original' : 'preview', ...(await encodeSizes(sharp, bytes, hash, settings)) };
          readable = bytes;
          break;
        } catch {
          // Try the clean preview next, if there is one.
        }
      }
      if (sizes) {
        summary.encoded += sizes.files.length;
        writeRecord(dir, sizesName, sizes);
      }
    }
    if (!sizes) {
      const failure = await describeFailure(sharp, original);
      summary[failure.status] += keys.length;
      summary.misses += 1;
      for (const key of keys) {
        logger.warn(`  ${failure.status === 'original' ? 'kept as uploaded' : 'can’t be shown'}: ${key}`);
        files[key] = { hash, ...failure, variants: [], pair: null, detail: null };
      }
      return;
    }

    let pair = null;
    if (keys.some((key) => key.startsWith(`${PAIR_FOLDER}/`))) {
      let record = readRecord(dir, 'pair');
      if (!record) {
        worked = true;
        record = { pair: await measurePair(readable).catch(() => null), files: [] };
        writeRecord(dir, 'pair', record);
      }
      pair = record.pair;
    }

    let strip = null;
    if (Object.prototype.hasOwnProperty.call(focusPoints, hash)) {
      const focus = focusPoints[hash];
      const name = `strip-${short(JSON.stringify(focus))}`;
      let record = readRecord(dir, name);
      if (!record) {
        worked = true;
        try {
          const made = await paintStrip(sharp, readable, focus);
          record = { files: [{ name: `${hash.slice(0, 16)}-strip-${sha256(made.bytes).slice(0, 8)}.webp`, ...made }] };
          summary.encoded += 1;
          writeRecord(dir, name, record);
        } catch {
          record = null; // KOLB falls back to the next strip, or to plain ink
        }
      }
      if (record) strip = publish(record.files[0]);
    }

    summary[worked ? 'misses' : 'hits'] += 1;
    const variants = sizes.files.map(publish);
    for (const key of keys) {
      const ownPair = key.startsWith(`${PAIR_FOLDER}/`) ? pair : null;
      if (ownPair) summary.pairs += 1;
      summary.ready += 1;
      files[key] = {
        hash,
        width: sizes.width,
        height: sizes.height,
        variants,
        status: 'ready',
        pair: ownPair,
        detail: strip,
      };
    }
  }

  const queue = [...byHash];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (queue.length) {
        const [hash, keys] = queue.shift();
        await prepare(hash, keys);
      }
    })
  );

  writeCatalog(out, files);

  // Sizes made with older settings are of no more use.
  try {
    for (const name of fs.readdirSync(cacheRoot)) {
      if (name !== path.basename(cache)) fs.rmSync(path.join(cacheRoot, name), { recursive: true, force: true });
    }
  } catch {
    // There is no cache to tidy.
  }

  logger.log(
    `Artwork: ${summary.ready} ready (${summary.pairs} pairs), ${summary.original} kept as uploaded, ` +
      `${summary.unsupported} unsupported. Reused ${summary.hits}, prepared ${summary.misses}, ` +
      `${summary.encoded} files encoded.`
  );
  return summary;
}

module.exports = { prepareArt, measurePair, softenLight };

if (require.main === module) {
  prepareArt().catch((error) => {
    console.warn(`Artwork sizes were not prepared (${error.message}). The site will use the original files.`);
    try {
      const out = path.join(__dirname, '../public/ak-media');
      fs.mkdirSync(out, { recursive: true });
      writeCatalog(out, {});
    } catch {
      // The site also copes without a catalog.
    }
  });
}

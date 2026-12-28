// Run with: node --test scripts/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const { prepareArt, measurePair, softenLight } = require('./prepare-art.cjs');

const quiet = { log() {}, warn() {} };

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ak-art-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['public/imgs/animals', 'public/imgs/cars', 'scripts/heic-previews']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
  }
  return root;
}

const put = (root, key, bytes) => fs.writeFileSync(path.join(root, 'public/imgs', key), bytes);
const run = (root, options) => prepareArt({ root, logger: quiet, ...options });
const catalogOf = (root) =>
  JSON.parse(fs.readFileSync(path.join(root, 'public/ak-media/catalog.json'), 'utf8'));
const outputs = (root) => fs.readdirSync(path.join(root, 'public/ak-media/img')).sort();

// A busy "photograph" beside flat paper, with a white seam between them.
async function sheet({ width = 1179, height = 656, seam = [587, 592], paintSide = 'right', seed = 1 } = {}) {
  const data = Buffer.alloc(width * height * 3);
  let n = seed;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 3;
      const inSeam = seam && x >= seam[0] && x < seam[1];
      const onLeft = x < (seam ? seam[0] : width / 2);
      const paper = onLeft === (paintSide === 'left');
      n = (n * 1103515245 + 12345) % 2147483648;
      const v = inSeam ? 255 : paper ? 214 : ((Math.floor(x / 24) + Math.floor(y / 24)) % 2) * 90 + (n % 9);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

test('finds the seam of a sheet with the painting on the right', async () => {
  assert.deepStrictEqual(await measurePair(await sheet()), { paintSide: 'right', gutter: [587, 592] });
});

test('measures a seam in another place and size', async () => {
  const wide = await sheet({ width: 1920, height: 1080, seam: [968, 978] });
  assert.deepStrictEqual(await measurePair(wide), { paintSide: 'right', gutter: [968, 978] });
});

test('leaves doubtful sheets whole', async () => {
  assert.strictEqual(await measurePair(await sheet({ paintSide: 'left' })), null, 'painting on the left');
  assert.strictEqual(await measurePair(await sheet({ height: 1179 })), null, 'square');
  assert.strictEqual(await measurePair(await sheet({ seam: null })), null, 'no white seam');
  assert.strictEqual(await measurePair(await sheet({ seam: [570, 610] })), null, 'seam too wide');
});

test('writes stripped sizes, never larger than the source', async (t) => {
  const root = workspace(t);
  const withMeta = await sharp(await sheet())
    .jpeg()
    .withMetadata({ exif: { IFD0: { Copyright: 'private' } } })
    .toBuffer();
  put(root, 'animals/a b#1.PNG', withMeta);
  const summary = await run(root);
  const entry = catalogOf(root).files['animals/a b#1.PNG'];
  assert.strictEqual(summary.ready, 1);
  assert.strictEqual(entry.status, 'ready');
  assert.match(entry.hash, /^[0-9a-f]{64}$/);
  assert.deepStrictEqual([entry.width, entry.height], [1179, 656]);
  assert.deepStrictEqual(entry.variants.map((v) => v.width), [384, 768, 1179]);
  for (const variant of entry.variants) {
    assert.match(variant.path, /^ak-media\/img\/[0-9a-f]+-\d+-[0-9a-f]+\.webp$/);
    const meta = await sharp(path.join(root, 'public', variant.path)).metadata();
    assert.strictEqual(meta.width, variant.width);
    assert.strictEqual(meta.exif, undefined);
  }
});

test('turns a rotated photograph upright', async (t) => {
  const root = workspace(t);
  const raw = await sharp({ create: { width: 500, height: 300, channels: 3, background: '#357' } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  put(root, 'cars/turned.jpg', raw);
  await run(root);
  const entry = catalogOf(root).files['cars/turned.jpg'];
  assert.deepStrictEqual([entry.width, entry.height], [300, 500]);
});

test('only animals are measured for a pair, even with identical bytes', async (t) => {
  const root = workspace(t);
  const bytes = await sheet();
  put(root, 'cars/same.png', bytes);
  put(root, 'animals/same.png', bytes);
  await run(root);
  const { files } = catalogOf(root);
  assert.strictEqual(files['cars/same.png'].pair, null);
  assert.deepStrictEqual(files['animals/same.png'].pair, { paintSide: 'right', gutter: [587, 592] });
});

test('a warm run resizes nothing and gives the same output', async (t) => {
  const root = workspace(t);
  put(root, 'animals/a.png', await sheet());
  put(root, 'cars/b.png', await sheet({ seed: 7 }));
  const cold = await run(root);
  const before = [catalogOf(root), outputs(root)];
  const warm = await run(root);
  assert.deepStrictEqual([cold.misses, cold.hits], [2, 0]);
  assert.deepStrictEqual([warm.misses, warm.hits, warm.encoded], [0, 2, 0]);
  assert.deepStrictEqual([catalogOf(root), outputs(root)], before);
});

test('rename reuses, change re-encodes, deletion leaves nothing behind', async (t) => {
  const root = workspace(t);
  const imgs = path.join(root, 'public/imgs');
  put(root, 'animals/a.png', await sheet());
  put(root, 'cars/b.png', await sheet({ seed: 7 }));
  await run(root);
  fs.renameSync(path.join(imgs, 'animals/a.png'), path.join(imgs, 'animals/renamed.png'));
  assert.strictEqual((await run(root)).misses, 0);
  put(root, 'cars/b.png', await sheet({ seed: 9 }));
  assert.strictEqual((await run(root)).misses, 1);
  fs.rmSync(path.join(imgs, 'cars/b.png'));
  await run(root);
  const { files } = catalogOf(root);
  assert.deepStrictEqual(Object.keys(files), ['animals/renamed.png']);
  assert.strictEqual(outputs(root).length, files['animals/renamed.png'].variants.length);
});

test('repairs a damaged cache and works without one', async (t) => {
  const root = workspace(t);
  put(root, 'cars/b.png', await sheet());
  await run(root);
  const good = catalogOf(root);
  const cache = path.join(root, 'node_modules/.cache/ak-media');
  const [version] = fs.readdirSync(cache);
  const [hash] = fs.readdirSync(path.join(cache, version));
  const entry = path.join(cache, version, hash);
  fs.writeFileSync(path.join(entry, fs.readdirSync(entry).find((f) => f.endsWith('.webp'))), 'broken');
  const repaired = await run(root);
  assert.strictEqual(repaired.misses, 1);
  assert.deepStrictEqual(catalogOf(root), good);

  fs.rmSync(cache, { recursive: true });
  fs.writeFileSync(cache, 'a file where the cache folder should be');
  const uncached = await run(root);
  assert.strictEqual(uncached.ready, 1);
  assert.deepStrictEqual(catalogOf(root), good);
});

test('new settings start a new cache', async (t) => {
  const root = workspace(t);
  put(root, 'cars/b.png', await sheet());
  await run(root);
  const changed = await run(root, { settings: { quality: 60 } });
  assert.strictEqual(changed.misses, 1);
  assert.strictEqual(fs.readdirSync(path.join(root, 'node_modules/.cache/ak-media')).length, 1);
});

test('an unreadable upload is listed as unsupported unless a clean preview exists', async (t) => {
  const root = workspace(t);
  const bytes = Buffer.from('not an image');
  put(root, 'cars/phone.HEIC', bytes);
  put(root, 'cars/ok.png', await sheet());
  const without = await run(root);
  assert.strictEqual(without.unsupported, 1);
  assert.deepStrictEqual(catalogOf(root).files['cars/phone.HEIC'].variants, []);
  assert.strictEqual(catalogOf(root).files['cars/phone.HEIC'].width, null);

  const hash = require('crypto').createHash('sha256').update(bytes).digest('hex');
  const preview = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#a63' } })
    .jpeg()
    .toBuffer();
  fs.writeFileSync(path.join(root, 'scripts/heic-previews', `${hash}.jpg`), preview);
  const withPreview = await run(root);
  assert.strictEqual(withPreview.unsupported, 0);
  const entry = catalogOf(root).files['cars/phone.HEIC'];
  assert.deepStrictEqual([entry.status, entry.hash, entry.width], ['ready', hash, 800]);

  fs.rmSync(path.join(root, 'public/imgs/cars/phone.HEIC'));
  await run(root);
  assert.strictEqual(catalogOf(root).files['cars/phone.HEIC'], undefined);
});

test('the lettering strip is small, 4:1 and dark enough on white', async (t) => {
  const root = workspace(t);
  const bytes = await sheet({ width: 1600, height: 900, seam: [790, 800] });
  put(root, 'cars/flowers.png', bytes);
  const hash = require('crypto').createHash('sha256').update(bytes).digest('hex');
  await run(root, { details: { [hash]: { x: 0.9, y: 0.9, width: 0.8 } } });
  const { detail } = catalogOf(root).files['cars/flowers.png'];
  assert.deepStrictEqual([detail.width, detail.height], [800, 200]);
  const file = path.join(root, 'public', detail.path);
  assert.ok(fs.statSync(file).size <= 24 * 1024);
  const { channels } = await sharp(file).stats();
  assert.ok(Math.max(...channels.map((c) => c.max)) < 130, 'white paper has been darkened');
});

test('softenLight keeps every colour at 4.5:1 or better against white', () => {
  const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  for (const rgb of [[255, 255, 255], [255, 220, 40], [250, 120, 160], [20, 40, 70], [0, 0, 0]]) {
    const pixel = Buffer.from(rgb);
    softenLight(pixel, 3);
    const y = 0.2126 * linear(pixel[0]) + 0.7152 * linear(pixel[1]) + 0.0722 * linear(pixel[2]);
    assert.ok(1.05 / (y + 0.05) >= 4.5, `${rgb} became ${[...pixel]}`);
  }
});

test('links and loose files are not collections', async (t) => {
  const root = workspace(t);
  put(root, 'cars/b.png', await sheet());
  fs.writeFileSync(path.join(root, 'public/imgs/newsletter-header.jpg'), 'x');
  fs.symlinkSync(path.join(root, 'public/imgs/cars/b.png'), path.join(root, 'public/imgs/cars/link.png'));
  await run(root);
  assert.deepStrictEqual(Object.keys(catalogOf(root).files), ['cars/b.png']);
});

test('the preview script carries the same catalog as plain data', async (t) => {
  const root = workspace(t);
  put(root, "cars/<script>'.png", await sheet());
  await run(root);
  const source = fs.readFileSync(path.join(root, 'public/ak-media/catalog.js'), 'utf8');
  assert.ok(!source.includes('<'));
  const window = {};
  new Function('window', source)(window);
  assert.deepStrictEqual(window.__AK_CATALOG__, catalogOf(root));
});

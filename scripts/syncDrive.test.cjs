// Runs the real sync script against a pretend drive in a throwaway folder.
//   node --test scripts/*.test.cjs
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const sharp = require('sharp');

const REPO = path.join(__dirname, '..');
const NODE_MODULES = path.dirname(path.dirname(require.resolve('sharp/package.json')));

// Loaded ahead of the sync script: the drive and the deploy hook never leave this machine.
// A "FAKEHEIC" file is a HEIC header followed by an ordinary picture, because nothing here can
// write real HEIC. Every other file goes to the real decoder.
const PRELOAD = `
const fs = require('fs');
const { Readable } = require('stream');
const Module = require('module');
const drive = JSON.parse(fs.readFileSync(process.env.FAKE_DRIVE, 'utf8'));
const names = Object.keys(drive);
const list = async ({ q }) => {
  const parent = q.match(/^'([^']+)' in parents/)[1];
  if (q.includes('vnd.google-apps.folder')) {
    return { data: { files: names.map((name, i) => ({ id: 'folder' + i, name })) } };
  }
  return { data: { files: drive[names[Number(parent.slice(6))]] } };
};
const get = async ({ fileId }) => {
  fs.appendFileSync(process.env.FAKE_DRIVE + '.log', fileId + '\\n');
  const file = Object.values(drive).flat().find((f) => f.id === fileId);
  if (file.refused) throw new Error('403 from the drive');
  if (!file.breaks) return { data: fs.createReadStream(file.source) };
  let sent = false;
  return { data: new Readable({ read() {
    if (sent) return;
    sent = true;
    this.push(Buffer.from('half a pic'));
    setTimeout(() => this.destroy(new Error('connection lost')), 20);
  } }) };
};
const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'googleapis') {
    return { google: { auth: { GoogleAuth: class {} }, drive: () => ({ files: { list, get } }) } };
  }
  if (request === 'axios') return { post: async () => {} };
  const real = load.call(this, request, ...rest);
  if (request !== 'heic-convert') return real;
  return async (options) => {
    const at = options.buffer.indexOf('FAKEHEIC');
    return at < 0 ? real(options) : options.buffer.subarray(at + 8);
  };
};
`;

function site(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'public/imgs', 'src/data', 'source']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  const script = fs.readFileSync(path.join(__dirname, 'syncDrive.js'), 'utf8')
    .replace(/https:\/\/api\.vercel\.com[^"]*/g, 'http://127.0.0.1:9/disabled');
  assert.ok(!script.includes('api.vercel.com'));
  fs.writeFileSync(path.join(root, 'scripts/syncDrive.js'), script);
  const helper = path.join(__dirname, 'heicToJpg.js');
  if (fs.existsSync(helper)) fs.copyFileSync(helper, path.join(root, 'scripts/heicToJpg.js'));
  fs.writeFileSync(path.join(root, 'preload.js'), PRELOAD);

  let count = 0;
  const at = (relative) => path.join(root, 'public/imgs', relative);
  return {
    // A file as the drive lists it.
    file(name, bytes, extra) {
      count += 1;
      const id = `id${count}`;
      const source = path.join(root, 'source', id);
      fs.writeFileSync(source, bytes);
      return { id, name, source, modifiedTime: new Date(Date.UTC(2026, 0, count)).toISOString(), ...extra };
    },
    local(relative, bytes) {
      fs.mkdirSync(path.dirname(at(relative)), { recursive: true });
      fs.writeFileSync(at(relative), bytes);
    },
    read: (relative) => fs.readFileSync(at(relative)),
    listing() {
      const out = [];
      for (const folder of fs.readdirSync(at('')).sort()) {
        for (const name of fs.readdirSync(at(folder)).sort()) out.push(`${folder}/${name}`);
      }
      return out;
    },
    sync(drive) {
      const spec = path.join(root, 'drive.json');
      fs.writeFileSync(spec, JSON.stringify(drive));
      fs.rmSync(`${spec}.log`, { force: true });
      const output = execFileSync(process.execPath, ['-r', path.join(root, 'preload.js'), 'scripts/syncDrive.js'], {
        cwd: root,
        env: { ...process.env, NODE_PATH: NODE_MODULES, SERVICE_ACCOUNT_JSON: '{}', FAKE_DRIVE: spec },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      assert.match(output, /Sync complete!/);
      const list = fs.readFileSync(path.join(root, 'src/data/artworks.js'), 'utf8');
      return {
        downloads: fs.existsSync(`${spec}.log`) ? fs.readFileSync(`${spec}.log`, 'utf8').trim().split('\n') : [],
        list,
        artworks: [...list.matchAll(/"\/imgs\/([^"]+)",\s+title: "([^"]*)"/g)].map(([, src, title]) => [src, title]),
      };
    },
  };
}

const picture = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: '#a33' } });
const jpeg = (width, height) => picture(width, height).jpeg().toBuffer();
// A photo as a phone stores it: lying on its side, with a note to turn it, and a place.
const phonePhoto = () =>
  picture(4000, 2000)
    .withExif({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '1/1 2/1 3/1' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
const ftyp = (brand) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`), Buffer.alloc(4), Buffer.from(`mif1${brand}`)]);
const fakeHeic = (inside) => Buffer.concat([ftyp('heic'), Buffer.from('FAKEHEIC'), inside]);
const brokenHeic = () => Buffer.concat([ftyp('heic'), Buffer.alloc(400, 7)]);

async function assertCleanJpg(bytes, width, height) {
  const meta = await sharp(bytes).metadata();
  assert.deepStrictEqual(
    [meta.format, meta.width, meta.height, meta.exif, meta.xmp, meta.iptc, meta.icc, meta.orientation],
    ['jpeg', width, height, undefined, undefined, undefined, undefined, undefined]
  );
}

test('a HEIC upload arrives as a JPG, listed under the new name with the same title', async (t) => {
  const s = site(t);
  const result = s.sync({ houses: [s.file('IMG_1.HEIC', fakeHeic(await jpeg())), s.file('IMG_2.heif', fakeHeic(await jpeg()))] });
  assert.deepStrictEqual(s.listing(), ['houses/IMG_1_id1.jpg', 'houses/IMG_2_id2.jpg']);
  assert.deepStrictEqual(result.artworks, [['houses/IMG_1_id1.jpg', 'IMG_1'], ['houses/IMG_2_id2.jpg', 'IMG_2']]);
  await assertCleanJpg(s.read('houses/IMG_1_id1.jpg'), 40, 20);
});

test('a JPEG named .HEIC is re-saved upright, at most 3000 px, with no metadata', async (t) => {
  const s = site(t);
  const source = await phonePhoto();
  assert.ok((await sharp(source).metadata()).exif, 'the source carries metadata');
  s.sync({ houses: [s.file('IMG_3.HEIC', source)] });
  await assertCleanJpg(s.read('houses/IMG_3_id1.jpg'), 1500, 3000);
});

test('a HEIC named .jpg is converted too', async (t) => {
  const s = site(t);
  s.sync({ cars: [s.file('car.jpg', fakeHeic(await jpeg()))] });
  await assertCleanJpg(s.read('cars/car.jpg'), 40, 20);
});

test('other pictures are saved byte for byte, whatever their names say', async (t) => {
  const s = site(t);
  const photo = await phonePhoto();
  const png = await picture().png().toBuffer();
  s.sync({ animals: [s.file('a.PNG', photo), s.file('b.jpg', photo), s.file('c.png', png)] });
  assert.deepStrictEqual(s.listing(), ['animals/a.PNG', 'animals/b.jpg', 'animals/c.png']);
  assert.ok(s.read('animals/a.PNG').equals(photo) && s.read('animals/b.jpg').equals(photo) && s.read('animals/c.png').equals(png));
});

test('X.HEIC beside X.jpg keeps both, and the JPG keeps its name', async (t) => {
  const s = site(t);
  const result = s.sync({ houses: [s.file('X.HEIC', fakeHeic(await jpeg(10, 10))), s.file('X.jpg', await jpeg(30, 30))] });
  assert.deepStrictEqual(s.listing(), ['houses/X.jpg', 'houses/X_id1.jpg']);
  assert.deepStrictEqual(result.artworks, [['houses/X_id1.jpg', 'X'], ['houses/X.jpg', 'X']]);
  assert.strictEqual((await sharp(s.read('houses/X_id1.jpg')).metadata()).width, 10);
});

test('X.HEIC beside X.JPG does not differ from it by capitals alone', async (t) => {
  const s = site(t);
  s.sync({ houses: [s.file('X.HEIC', fakeHeic(await jpeg())), s.file('X.JPG', await jpeg())] });
  assert.deepStrictEqual(s.listing(), ['houses/X.JPG', 'houses/X_id1.jpg']);
});

test('a name with spaces in a folder with spaces', async (t) => {
  const s = site(t);
  const result = s.sync({ 'House Portraits': [s.file('my new house.HEIC', fakeHeic(await jpeg()))] });
  assert.deepStrictEqual(result.artworks, [['house portraits/my_new_house_id1.jpg', 'my new house']]);
  assert.deepStrictEqual(s.listing(), ['house portraits/my_new_house_id1.jpg']);
});

test('the old .HEIC goes once its .jpg is in place, and a second run downloads nothing', async (t) => {
  const s = site(t);
  const bytes = fakeHeic(await jpeg());
  s.local('houses/IMG_4.HEIC', bytes);
  const drive = { houses: [s.file('IMG_4.HEIC', bytes), s.file('old.PNG', await jpeg())] };
  const first = s.sync(drive);
  assert.deepStrictEqual(s.listing(), ['houses/IMG_4_id1.jpg', 'houses/old.PNG']);
  const second = s.sync(drive);
  assert.deepStrictEqual(second.downloads, []);
  assert.strictEqual(second.list, first.list);
});

test('a photo removed from the drive is removed here', async (t) => {
  const s = site(t);
  const keep = s.file('keep.HEIC', fakeHeic(await jpeg()));
  s.sync({ houses: [keep, s.file('gone.HEIC', fakeHeic(await jpeg()))] });
  const result = s.sync({ houses: [keep] });
  assert.deepStrictEqual(s.listing(), ['houses/keep_id1.jpg']);
  assert.deepStrictEqual(result.artworks, [['houses/keep_id1.jpg', 'keep']]);
});

test('one bad photo is skipped and tried again, and the rest still sync', async (t) => {
  const s = site(t);
  const drive = {
    houses: [
      s.file('bad.HEIC', brokenHeic()),
      s.file('notapicture.HEIC', (await jpeg(400, 400)).subarray(0, 300)),
      s.file('cut.jpg', await jpeg(), { breaks: true }),
      s.file('refused.jpg', await jpeg(), { refused: true }),
      s.file('good.HEIC', fakeHeic(await jpeg())),
    ],
  };
  const first = s.sync(drive);
  assert.deepStrictEqual(s.listing(), ['houses/good_id5.jpg']);
  assert.deepStrictEqual(first.artworks, [['houses/good_id5.jpg', 'good']]);
  assert.deepStrictEqual(s.sync(drive).downloads, ['id1', 'id2', 'id3', 'id4']);
});

// A HEIC's sections say how long they are.
const box = (type, inside, claimed = inside.length + 8) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(claimed);
  head.write(type, 4);
  return Buffer.concat([head, inside]);
};

test('a photo cut short is not published with its bottom missing', async (t) => {
  const s = site(t);
  const inside = Buffer.concat([Buffer.from('FAKEHEIC'), await jpeg()]);
  const whole = Buffer.concat([ftyp('heic'), box('mdat', inside), Buffer.from('trailing bytes some phones add')]);
  const cut = Buffer.concat([ftyp('heic'), box('mdat', inside, inside.length + 5000)]);
  s.sync({ houses: [s.file('cut.HEIC', cut), s.file('whole.HEIC', whole)] });
  assert.deepStrictEqual(s.listing(), ['houses/whole_id2.jpg']);
});

test('a photo that fails keeps its older copy and its place in the list', async (t) => {
  const s = site(t);
  const old = fakeHeic(await jpeg());
  s.local('houses/IMG_5.HEIC', old);
  const result = s.sync({ houses: [s.file('IMG_5.HEIC', brokenHeic())] });
  assert.deepStrictEqual(s.listing(), ['houses/IMG_5.HEIC']);
  assert.ok(s.read('houses/IMG_5.HEIC').equals(old));
  assert.deepStrictEqual(result.artworks, [['houses/IMG_5.HEIC', 'IMG_5']]);
});

test('a failed photo does not borrow the picture of another with the same name', async (t) => {
  const s = site(t);
  const other = await jpeg();
  s.local('houses/X.jpg', other);
  const result = s.sync({ houses: [s.file('X.HEIC', brokenHeic()), s.file('X.jpg', other)] });
  assert.deepStrictEqual(s.listing(), ['houses/X.jpg']);
  assert.deepStrictEqual(result.artworks, [['houses/X.jpg', 'X']]);
});

const width = async (s, relative) => (await sharp(s.read(relative)).metadata()).width;

test('a JPG added beside a converted HEIC never takes its picture, even when a download fails', async (t) => {
  const s = site(t);
  const phone = s.file('X.HEIC', fakeHeic(await jpeg(10, 10)));
  s.sync({ houses: [phone] });
  const other = s.file('X.jpg', await jpeg(30, 30), { breaks: true });
  const result = s.sync({ houses: [phone, other] });
  assert.deepStrictEqual(result.artworks, [['houses/X_id1.jpg', 'X']]);
  assert.strictEqual(await width(s, 'houses/X_id1.jpg'), 10);
  s.sync({ houses: [{ ...other, breaks: false }] });
  assert.deepStrictEqual(s.listing(), ['houses/X.jpg']);
  assert.strictEqual(await width(s, 'houses/X.jpg'), 30);
});

test('a HEIC that replaces a removed JPG of the same name shows the new picture', async (t) => {
  const s = site(t);
  s.sync({ houses: [s.file('X.jpg', await phonePhoto())] });
  s.sync({ houses: [s.file('X.HEIC', fakeHeic(await jpeg(10, 10)))] });
  assert.deepStrictEqual(s.listing(), ['houses/X_id2.jpg']);
  await assertCleanJpg(s.read('houses/X_id2.jpg'), 10, 10);
});

test('a HEIC an earlier sync saved under a .jpg name is converted where it is, once', async (t) => {
  const s = site(t);
  const bytes = fakeHeic(await jpeg());
  s.local('cars/car.jpg', bytes);
  const drive = { cars: [s.file('car.jpg', bytes)] };
  assert.deepStrictEqual(s.sync(drive).downloads, []);
  await assertCleanJpg(s.read('cars/car.jpg'), 40, 20);
  assert.deepStrictEqual(s.sync(drive).downloads, []);
});

test('such a copy stays listed if converting it fails', async (t) => {
  const s = site(t);
  s.local('cars/car.jpg', brokenHeic());
  const result = s.sync({ cars: [s.file('car.jpg', brokenHeic())] });
  assert.deepStrictEqual(result.artworks, [['cars/car.jpg', 'car']]);
  assert.ok(s.read('cars/car.jpg').equals(brokenHeic()));
});

test('a name that already looks like a converted one is not shared', async (t) => {
  const s = site(t);
  const result = s.sync({ houses: [s.file('X.HEIC', fakeHeic(await jpeg(10, 10))), s.file('X_id1.jpg', await jpeg(30, 30))] });
  assert.deepStrictEqual(s.listing(), ['houses/X_id1.jpg', 'houses/X_id1_id1.jpg']);
  assert.strictEqual(result.artworks.length, 2);
  assert.strictEqual(await width(s, 'houses/X_id1.jpg'), 30);
  assert.strictEqual(await width(s, 'houses/X_id1_id1.jpg'), 10);
});

test('a new file that fails does not take the picture of an older one with its name', async (t) => {
  const s = site(t);
  const first = s.file('X.jpg', await jpeg(30, 30));
  s.sync({ houses: [first] });
  const result = s.sync({ houses: [first, s.file('X.jpg', await jpeg(10, 10), { breaks: true })] });
  assert.deepStrictEqual(result.artworks, [['houses/X_id1.jpg', 'X']]);
});

test('two HEICs of one name that both fail keep their own older copies', async (t) => {
  const s = site(t);
  const [one, two] = [fakeHeic(await jpeg(10, 10)), fakeHeic(await jpeg(20, 20))];
  s.local('houses/X_id1.HEIC', one);
  s.local('houses/X_id2.HEIC', two);
  const result = s.sync({ houses: [s.file('X.HEIC', brokenHeic()), s.file('X.HEIC', brokenHeic())] });
  assert.deepStrictEqual(result.artworks, [['houses/X_id1.HEIC', 'X'], ['houses/X_id2.HEIC', 'X']]);
  assert.ok(s.read('houses/X_id1.HEIC').equals(one) && s.read('houses/X_id2.HEIC').equals(two));
});

test('the colour profile of a phone photo is applied, not dropped', async () => {
  const { withProfile, toJpg } = require('./heicToJpg');
  const p3 = (await sharp(await picture().withIccProfile('p3').jpeg().toBuffer()).metadata()).icc;
  const untagged = await sharp({ create: { width: 16, height: 16, channels: 3, background: { r: 200, g: 60, b: 60 } } })
    .jpeg({ quality: 100 }).toBuffer();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'colour-'));
  const red = async (bytes) => {
    fs.writeFileSync(path.join(dir, 'in'), bytes);
    await toJpg(path.join(dir, 'in'), path.join(dir, 'out.jpg'));
    return (await sharp(path.join(dir, 'out.jpg')).raw().toBuffer())[0];
  };
  const plain = await red(untagged);
  const managed = await red(withProfile(untagged, p3));
  fs.rmSync(dir, { recursive: true, force: true });
  assert.ok(managed > plain + 10, `the same numbers in Display P3 are a stronger red: ${plain} -> ${managed}`);
});

// While the repository still holds real phone photos, decode one for real and check it against
// the preview that was made by hand.
const previews = path.join(REPO, 'scripts/heic-previews');
const houses = path.join(REPO, 'public/imgs/houses');
const real = fs.existsSync(houses) && fs.readdirSync(houses).find((name) => {
  if (!/\.heic$/i.test(name)) return false;
  const bytes = fs.readFileSync(path.join(houses, name));
  const hash = require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  return fs.existsSync(path.join(previews, `${hash}.jpg`));
});

test('a real phone photo comes out upright and looks like its preview', { skip: !real }, async (t) => {
  const s = site(t);
  const bytes = fs.readFileSync(path.join(houses, real));
  s.sync({ houses: [s.file('real.HEIC', bytes)] });
  const meta = await sharp(s.read('houses/real_id1.jpg')).metadata();
  assert.strictEqual(Math.max(meta.width, meta.height), 3000);
  assert.strictEqual(meta.exif, undefined);
  const hash = require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  const small = (input) => sharp(input).resize(96, 96, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const [made, wanted] = await Promise.all([small(s.read('houses/real_id1.jpg')), small(path.join(previews, `${hash}.jpg`))]);
  const difference = made.reduce((sum, v, i) => sum + Math.abs(v - wanted[i]), 0) / made.length;
  assert.ok(difference < 5, `differs from the preview by ${difference}`);
});

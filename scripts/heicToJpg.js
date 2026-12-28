// Turns a phone photo into a JPG the website can show, for the Drive sync.
const fs = require("fs-extra");
const sharp = require("sharp");
const heicConvert = require("heic-convert");

const LONGEST_SIDE = 3000;
const HEIC_BRANDS = ["mif1", "msf1", "heic", "heix", "hevc", "hevx"];

// Goes by the first bytes, not the name. AVIF files share the "mif1" mark and are left alone.
function isHeic(bytes) {
  if (bytes.toString("latin1", 4, 8) !== "ftyp") return false;
  const brands = bytes.toString("latin1", 8, bytes.readUInt32BE(0));
  return HEIC_BRANDS.includes(brands.slice(0, 4)) && !brands.includes("avif");
}

// The same, for a file already on disk.
function isHeicFile(file) {
  const start = Buffer.alloc(256);
  const handle = fs.openSync(file, "r");
  try {
    return isHeic(start.subarray(0, fs.readSync(handle, start, 0, start.length, 0)));
  } finally {
    fs.closeSync(handle);
  }
}

// A HEIC cut short still "decodes", with green blocks where the rest should be. Each of its main
// sections says how long it is, so a missing end shows. Other bytes after them are ignored.
function isCutShort(bytes) {
  let at = 0;
  while (at + 8 <= bytes.length) {
    let size = bytes.readUInt32BE(at);
    const type = bytes.toString("latin1", at + 4, at + 8);
    if (size === 1 && at + 16 <= bytes.length) size = Number(bytes.readBigUInt64BE(at + 8));
    if (at + size > bytes.length) return type === "meta" || type === "mdat";
    if (size < 8) break;
    at += size;
  }
  return false;
}

// The name a drive file is saved under.
const jpgName = (name) => name.replace(/\.(heic|heif)$/i, ".jpg");

// Puts a colour profile into a JPEG. The HEIC decoder gives bare numbers, and iPhone numbers mean
// Display P3 colours: without the profile they would come out dull.
function withProfile(jpeg, profile) {
  if (!profile) return jpeg;
  const head = Buffer.from("\xff\xe2\0\0ICC_PROFILE\0\x01\x01", "latin1");
  head.writeUInt16BE(head.length - 2 + profile.length, 2);
  return Buffer.concat([jpeg.subarray(0, 2), head, profile, jpeg.subarray(2)]);
}

// Writes the picture in `from` to `to`: upright, in sRGB, with no metadata.
async function toJpg(from, to) {
  let picture = await fs.readFile(from);
  if (isHeic(picture)) {
    if (isCutShort(picture)) throw new Error("the photo is incomplete");
    const { icc } = await sharp(picture).metadata().catch(() => ({}));
    const decoded = await heicConvert({ buffer: picture, format: "JPEG", quality: 1 });
    picture = withProfile(Buffer.from(decoded), icc);
  }
  await sharp(picture)
    .rotate()
    .resize({ width: LONGEST_SIDE, height: LONGEST_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toFile(to);
}

module.exports = { isHeic, isHeicFile, jpgName, withProfile, toJpg };

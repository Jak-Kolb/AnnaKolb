// filepath: c:\Users\fishi\Coding\AnnaKolb\scripts\syncDrive.js
const { google } = require("googleapis");
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const os = require("os");
const { pipeline } = require("stream/promises");
const { isHeic, jpgName, toJpg } = require("./heicToJpg");

// Load service account credentials
// const credentials = require("../anna-kolb-art.json");
// const credentials = JSON.parse(process.env.SERVICE_ACCOUNT_JSON);
let credentials;

if (process.env.SERVICE_ACCOUNT_JSON) {
  credentials = JSON.parse(process.env.SERVICE_ACCOUNT_JSON);
} else {
  credentials = require("../anna-kolb-art.json"); // fallback for local dev
}

// Google Drive parent folder ID
const PARENT_FOLDER_ID = "1Ic3Y2Q0cINejiKT1BMsht0qSfnSgJdFT";
const VERCEL_HOOK_URL =
  "https://api.vercel.com/v1/integrations/deploy/prj_DI7zIt8xyS5MO1RdLRaod8wby4Ed/WcwHSMgmgo";

// Path to the local imgs directory from project root
const LOCAL_IMG_DIR = path.join(__dirname, "..", "public", "imgs");

// Authenticate with Google Drive API
const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/drive.readonly"],
});

const drive = google.drive({ version: "v3", auth });

// Get all subfolders in the parent folder
async function getSubfolders(parentFolderId) {
  const res = await drive.files.list({
    q: `'${parentFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name)",
  });

  return res.data.files;
}

// List image files in a folder with modifiedTime to preserve order
async function listFilesInFolder(folderId) {
  const files = [];
  let pageToken = null;

  do {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
      fields: "nextPageToken, files(id, name, modifiedTime)",
      orderBy: "modifiedTime",
      pageToken,
    });

    files.push(...res.data.files);
    pageToken = res.data.nextPageToken;
  } while (pageToken);

  return files;
}

// Download a file from Drive
async function downloadFile(fileId, destPath) {
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "stream" }
  );
  // Opened only once there is something to write.
  const dest = fs.createWriteStream(destPath);

  // Resolves once the file is fully written, not just fully received.
  await pipeline(res.data, dest);
}

// Add this helper function to sanitize filenames for URLs
function sanitizeFileName(filename) {
  return filename.replace(/\s+/g, "_");
}

// "a.jpg" -> "a_<Drive ID>.jpg"
function withId(filename, id) {
  const ext = path.extname(filename);
  return `${path.basename(filename, ext)}_${id}${ext}`;
}

// Downloads and, for phone photos, converts in a temporary folder, so that only a finished picture
// ever appears at `destPath`.
async function savePicture(file, destPath) {
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "drive-"));
  try {
    let ready = path.join(workDir, "download");
    await downloadFile(file.id, ready);

    const renamed = jpgName(file.name) !== file.name;
    if (renamed || isHeic(await fs.readFile(ready))) {
      const jpg = path.join(workDir, "picture.jpg");
      await toJpg(ready, jpg);
      ready = jpg;
    }
    await fs.move(ready, destPath);
  } finally {
    await fs.remove(workDir);
  }
}

// The copy an earlier run saved for this Drive file, if there is one. A plain name that belongs to
// another file in the folder is not this file's copy.
function olderCopy(categoryDir, file, files) {
  const saved = sanitizeFileName(file.name);
  const others = new Set(
    files.filter((other) => other !== file).map((other) => sanitizeFileName(other.name))
  );
  const plain = [jpgName(saved), saved].filter(
    (name) => name === saved || !others.has(name)
  );
  return [withId(jpgName(saved), file.id), withId(saved, file.id), ...plain].find(
    (name) => fs.existsSync(path.join(categoryDir, name))
  );
}

// Completely rebuild the artworks.js file with the current images
async function rebuildArtworksFile(allImages) {
  const artworksPath = path.join(__dirname, "..", "src", "data", "artworks.js");

  // Create new artworks entries
  let artworksEntries = [];

  // Sort images by modifiedTime if available
  allImages.sort((a, b) => {
    if (a.modifiedTime && b.modifiedTime) {
      return new Date(a.modifiedTime) - new Date(b.modifiedTime);
    }
    return 0;
  });

  // Create artwork entries with sequential IDs
  allImages.forEach((img, index) => {
    const id = index + 1;
    // Sanitize the filename to replace spaces with underscores
    const sanitizedFilename = sanitizeFileName(img.filename);
    const imgPath = `${img.category}/${sanitizedFilename}`;

    artworksEntries.push(`
  {
    id: ${id},
    src: process.env.PUBLIC_URL + ${JSON.stringify(`/imgs/${imgPath}`)},
    title: ${JSON.stringify(img.title || `Art ${id}`)},
    category: ${JSON.stringify(img.category)},
  }`);
  });

  // Create the new artworks.js content
  const newContent = `// filepath: c:\\Users\\fishi\\Coding\\AnnaKolb\\src\\data\\artworks.js
const artworks = [${artworksEntries.join(",")}];

export default artworks;`;

  // Write the updated content back to the file
  fs.writeFileSync(artworksPath, newContent, "utf8");
  console.log(`Rebuilt artworks.js with ${artworksEntries.length} entries`);
}

// Main function to sync files and update artworks.js
async function syncDriveToLocal() {
  try {
    // Ensure the local imgs directory exists
    fs.ensureDirSync(LOCAL_IMG_DIR);

    // Get all category folders
    const categoryFolders = await getSubfolders(PARENT_FOLDER_ID);
    console.log(`Found ${categoryFolders.length} category folders`);

    const allDriveImages = [];
    const localImagesToKeep = new Set();

    // Process each category folder
    for (const folder of categoryFolders) {
      const categoryName = folder.name.toLowerCase();
      console.log(`Processing category: ${categoryName}`);

      // Ensure category directory exists
      const categoryDir = path.join(LOCAL_IMG_DIR, categoryName);
      fs.ensureDirSync(categoryDir);

      // Get all image files in this category
      const files = await listFilesInFolder(folder.id);
      console.log(`Found ${files.length} images in category ${categoryName}`);

      // Pre-scan: find all filenames that appear more than once in this folder
      const filenameCounts = new Map();
      // The same, ignoring capitals, for names we change: IMG.jpg and IMG.JPG are one file on a Mac.
      const looseCounts = new Map();
      for (const file of files) {
        const sanitized = jpgName(sanitizeFileName(file.name));
        filenameCounts.set(sanitized, (filenameCounts.get(sanitized) || 0) + 1);
        const loose = sanitized.toLowerCase();
        looseCounts.set(loose, (looseCounts.get(loose) || 0) + 1);
      }

      // Download each file if it doesn't exist locally
      for (const file of files) {
        // Sanitize the filename to replace spaces with underscores. Phone photos are saved as JPG.
        const original = sanitizeFileName(file.name);
        let sanitizedFilename = jpgName(original);

        // If this filename is shared by multiple Drive files, append the Drive ID
        // to ALL of them so the name is stable regardless of API return order
        const shared =
          filenameCounts.get(sanitizedFilename) > 1 ||
          (sanitizedFilename !== original &&
            looseCounts.get(sanitizedFilename.toLowerCase()) > 1);
        if (shared) {
          sanitizedFilename = withId(sanitizedFilename, file.id);
          console.log(
            `Name collision: using "${sanitizedFilename}" for Drive file "${file.name}" (${file.id})`
          );
        }

        const localFilePath = path.join(categoryDir, sanitizedFilename);

        // Check if the file already exists locally (by Drive ID marker or exact match)
        if (!fs.existsSync(localFilePath)) {
          console.log(
            `Downloading ${file.name} to ${categoryName} as ${sanitizedFilename}...`
          );
          try {
            await savePicture(file, localFilePath);
          } catch (error) {
            // One bad photo must not stop the others. The next run tries it again.
            console.error(
              `Skipping "${file.name}" in ${categoryName}: ${error.message}`
            );
            sanitizedFilename = olderCopy(categoryDir, file, files);
            if (!sanitizedFilename) continue;
            console.log(`Keeping the older copy, ${sanitizedFilename}`);
          }
        } else {
          console.log(
            `${sanitizedFilename} already exists in ${categoryName}, skipping.`
          );
        }

        // Add to the list of files to keep
        localImagesToKeep.add(`${categoryName}/${sanitizedFilename}`);

        // Add to the list of all images (for rebuilding artworks.js)
        allDriveImages.push({
          filename: sanitizedFilename,
          category: categoryName,
          modifiedTime: file.modifiedTime,
          title: path.basename(file.name, path.extname(file.name)),
        });
      }
    }

    // Delete local files that are no longer in Google Drive
    for (const category of await fs.readdir(LOCAL_IMG_DIR)) {
      const categoryDir = path.join(LOCAL_IMG_DIR, category);

      // Skip if not a directory
      if (!fs.statSync(categoryDir).isDirectory()) continue;

      for (const file of await fs.readdir(categoryDir)) {
        const relativePath = `${category}/${file}`;

        if (!localImagesToKeep.has(relativePath)) {
          const filePath = path.join(categoryDir, file);
          console.log(`Deleting ${relativePath} - no longer in Google Drive`);
          await fs.remove(filePath);
        }
      }
    }

    // Rebuild artworks.js with the current images in order
    await rebuildArtworksFile(allDriveImages);

    console.log("Sync complete!");
    console.log("Triggering Vercel redeploy...");
    try {
      await axios.post(VERCEL_HOOK_URL);
      console.log("✅ Vercel redeploy triggered successfully.");
    } catch (error) {
      console.error("❌ Failed to trigger Vercel redeploy:", error.message);
    }
  } catch (error) {
    console.error("Error syncing files:", error);
    console.error(error.stack);
  }
}

syncDriveToLocal();

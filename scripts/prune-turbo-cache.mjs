import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const cacheDir = path.resolve(
  process.env.TURBO_CACHE_DIR ?? path.join(root, ".turbo", "cache")
);

const maxBytes = Number(process.env.TURBO_CACHE_MAX_BYTES ?? 5 * 1024 ** 3);

const maxAgeMs =
  Number(process.env.TURBO_CACHE_MAX_AGE_DAYS ?? 7) * 24 * 60 * 60 * 1000;

const gigabytes = (bytes) => (bytes / 1024 ** 3).toFixed(2);

let entries;

try {
  entries = await readdir(cacheDir, { withFileTypes: true });
} catch (error) {
  if (error?.code === "ENOENT") {
    process.exit(0);
  }

  throw error;
}

const files = await Promise.all(
  entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".tar.zst"))
    .map(async (entry) => {
      const filePath = path.join(cacheDir, entry.name);
      const details = await stat(filePath);

      return {
        bytes: details.size,
        modifiedAt: details.mtimeMs,
        path: filePath,
      };
    })
);

files.sort((left, right) => right.modifiedAt - left.modifiedAt);

const now = Date.now();
let keptBytes = 0;
const toDelete = [];

for (const file of files) {
  const expired = now - file.modifiedAt > maxAgeMs;

  if (expired || keptBytes + file.bytes > maxBytes) {
    toDelete.push(file);
  } else {
    keptBytes += file.bytes;
  }
}

if (!process.argv.includes("--execute")) {
  console.log(`[cache] preview: ${toDelete.length} entries in ${cacheDir}`);

  for (const file of toDelete) {
    console.log(`${file.path} ${file.bytes} bytes`);
  }

  process.exit(0);
}

const removedBytes = await Promise.all(
  toDelete.map(async (file) => {
    try {
      await unlink(file.path);

      return file.bytes;
    } catch (error) {
      if (error?.code === "ENOENT") {
        return file.bytes;
      }

      console.warn(
        `[cache] could not remove ${file.path}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      return 0;
    }
  })
);

const prunedBytes = removedBytes.reduce((total, bytes) => total + bytes, 0);
const pruned = removedBytes.filter((bytes) => bytes > 0).length;

if (pruned > 0) {
  console.log(
    `[cache] pruned ${pruned} entries (${gigabytes(prunedBytes)} GB); kept ${gigabytes(keptBytes)} GB`
  );
}

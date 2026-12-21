import fs from "node:fs/promises";
import path from "node:path";
import { INITIAL_STORE_DATA } from "./seed";
import type { StoreData } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "voxdeskk-store.json");

let writeQueue: Promise<void> = Promise.resolve();
let memoryStore: StoreData | null = null;

async function writeStoreSafely(serialized: string): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, serialized, "utf-8");

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await fs.rename(tmpPath, STORE_PATH);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EPERM" || code === "EBUSY" || code === "EACCES") {
        await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
        continue;
      }
      break;
    }
  }

  // Fallback for Windows Defender / file-watcher rename locks: direct overwrite & clean tmp
  try {
    await fs.writeFile(STORE_PATH, serialized, "utf-8");
  } finally {
    await fs.unlink(tmpPath).catch(() => undefined);
  }
}

async function ensureStoreFile(): Promise<StoreData> {
  if (memoryStore) return memoryStore;
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    memoryStore = JSON.parse(raw) as StoreData;
    return memoryStore;
  } catch {
    const seeded = structuredClone(INITIAL_STORE_DATA);
    memoryStore = seeded;
    await writeStoreSafely(JSON.stringify(seeded, null, 2));
    return seeded;
  }
}

export async function readStore(): Promise<StoreData> {
  // Read fresh copy from memory or disk
  return ensureStoreFile();
}

export async function updateStore<T>(
  mutator: (data: StoreData) => T | Promise<T>
): Promise<T> {
  let result!: T;
  const run = async () => {
    const data = await ensureStoreFile();
    result = await mutator(data);
    await writeStoreSafely(JSON.stringify(data, null, 2));
  };
  const task = writeQueue.then(run, run);
  writeQueue = task.catch(() => undefined);
  await task;
  return result;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);
}

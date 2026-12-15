import { readFile, writeFile } from "node:fs/promises";
import { imageSize } from "image-size";

import { fetchOgImage } from "../lib/og/web-image.ts";

type CollectionImage = { url: string; width: number; height: number } | null;

type RawCollectionItem = {
  id: string;
  type: string;
  url?: string;
  imageUrl?: string;
  image?: CollectionImage;
};

const COLLECTIONS_PATH = new URL("../collections.json", import.meta.url);
const IMAGE_EXTENSIONS = /\.(avif|gif|jpe?g|png|svg|webp)$/i;
const OG_SOURCE_TYPES = new Set(["website", "article", "library", "component", "other"]);
const USER_AGENT = "Mozilla/5.0 (compatible; CollectionsBot/1.0)";

const refresh = process.argv.includes("--refresh");

function isDirectImageUrl(url: string) {
  try {
    return IMAGE_EXTENSIONS.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

async function sourceImageUrl(item: RawCollectionItem) {
  if (item.imageUrl) return item.imageUrl;
  if (!item.url) return null;
  if (item.type === "image" || isDirectImageUrl(item.url)) return item.url;
  if (!OG_SOURCE_TYPES.has(item.type)) return null;
  return fetchOgImage(item.url);
}

async function measureImage(url: string) {
  const response = await fetch(url, {
    headers: { Accept: "image/*", "User-Agent": USER_AGENT },
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const { width, height } = imageSize(new Uint8Array(await response.arrayBuffer()));
  if (!width || !height) throw new Error("unreadable image dimensions");
  return { url, width, height };
}

async function resolveImage(item: RawCollectionItem): Promise<CollectionImage> {
  const url = await sourceImageUrl(item);
  return url ? measureImage(url) : null;
}

const items = JSON.parse(await readFile(COLLECTIONS_PATH, "utf8")) as RawCollectionItem[];
const pending = items.filter((item) => refresh || item.image === undefined);
const failures: string[] = [];

for (const item of pending) {
  try {
    item.image = await resolveImage(item);
    console.log(
      `${item.id}: ${item.image ? `${item.image.width}x${item.image.height}` : "no image"}`,
    );
  } catch (error) {
    failures.push(item.id);
    console.error(`${item.id}: ${(error as Error).message}`);
  }
}

await writeFile(COLLECTIONS_PATH, `${JSON.stringify(items, null, 2)}\n`);

if (failures.length > 0) {
  console.error(`Failed: ${failures.join(", ")}`);
  process.exitCode = 1;
}

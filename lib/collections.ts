import { z } from "zod";

import COLLECTIONS from "../collections.json";

const collectionImageSchema = z.object({
  url: z.url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const collectionItemSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  url: z.url().optional(),
  description: z.string().optional(),
  type: z.enum(["website", "library", "component", "design", "image", "article", "other"]),
  tags: z.array(z.string()),
  imageUrl: z.url().optional(),
  image: collectionImageSchema.nullable(),
  notes: z.string().optional(),
  createdAt: z.iso.datetime(),
});

export type CollectionImage = z.infer<typeof collectionImageSchema>;
export type CollectionItem = z.infer<typeof collectionItemSchema>;

const ITEMS = parseCollections(COLLECTIONS);

function parseCollections(raw: unknown) {
  const result = z.array(collectionItemSchema).safeParse(raw);
  if (result.success) return result.data;

  throw new Error(
    `collections.json is invalid. Run \`pnpm collections:media\` after adding items.\n${z.prettifyError(result.error)}`,
  );
}

export function sortedCollections() {
  return [...ITEMS].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function matchesQuery(item: CollectionItem, query: string) {
  if (!query.trim()) return true;

  const haystack = [item.title, item.description, item.notes, item.url, item.type, ...item.tags]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return query
    .toLowerCase()
    .split(/\s+/)
    .every((term) => haystack.includes(term));
}

export function isImageOnlyItem(item: CollectionItem) {
  return (
    item.type === "image" &&
    !item.title?.trim() &&
    item.tags.length === 0 &&
    !item.description?.trim() &&
    !item.notes?.trim()
  );
}

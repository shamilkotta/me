"use client";

import { useCallback, useState, type MouseEvent, type ReactNode } from "react";
import { Copy, Download } from "lucide-react";

import { isImageOnlyItem, type CollectionImage, type CollectionItem } from "@/lib/collections";
import { collectionImageSrc } from "@/lib/collections-media";

type CollectionCardProps = {
  item: CollectionItem;
  cardRef: (element: HTMLElement | null) => void;
  onActivate: () => void;
};

function cardLabel(item: CollectionItem) {
  const tags = item.tags.length > 0 ? `. Tags: ${item.tags.join(", ")}` : "";
  return `${item.title ?? item.type}${tags}`;
}

function CardText({ item }: { item: CollectionItem }) {
  return (
    <>
      {item.title ? <p className="text-[0.8125rem] leading-snug">{item.title}</p> : null}
      {item.tags.length > 0 ? (
        <p
          className={`line-clamp-2 text-[0.75rem] leading-snug text-muted ${item.title ? "mt-1" : ""}`}
        >
          {item.tags.map((tag) => `#${tag}`).join(" ")}
        </p>
      ) : null}
    </>
  );
}

const IMAGE_BOTTOM_FADE = "clamp(2.5rem, 35%, 5rem)";
const IMAGE_TEXT_OVERLAP = "2.5rem";

function imageBottomMask() {
  return `linear-gradient(to bottom, #000 calc(100% - ${IMAGE_BOTTOM_FADE}), transparent 100%)`;
}

function ImageOverlay({ item }: { item: CollectionItem }) {
  if (!item.title && item.tags.length === 0) return null;

  return (
    <div
      className="pointer-events-none relative z-10 px-3 pb-3 pt-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-focus-within:-translate-y-0.5"
      style={{ marginTop: `calc(-1 * ${IMAGE_TEXT_OVERLAP})` }}
    >
      <CardText item={item} />
    </div>
  );
}

async function fetchImageBlob(imageUrl: string) {
  const response = await fetch(collectionImageSrc(imageUrl));
  if (!response.ok) throw new Error("failed to fetch image");

  return response.blob();
}

function extensionForMime(mime: string) {
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("svg")) return "svg";
  return "png";
}

async function copyImageToClipboard(imageUrl: string) {
  const blob = await fetchImageBlob(imageUrl);
  const type = blob.type || "image/png";
  await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
}

async function downloadImage(imageUrl: string, filename: string) {
  const blob = await fetchImageBlob(imageUrl);
  const extension = extensionForMime(blob.type);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = `${filename}.${extension}`;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

function ImageActions({ imageUrl, itemId }: { imageUrl: string; itemId: string }) {
  const [status, setStatus] = useState<string | null>(null);

  function clearStatus() {
    window.setTimeout(() => setStatus(null), 1500);
  }

  async function handleCopy(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    try {
      await copyImageToClipboard(imageUrl);
      setStatus("copied");
    } catch {
      setStatus("copy failed");
    } finally {
      clearStatus();
    }
  }

  async function handleDownload(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    try {
      await downloadImage(imageUrl, itemId);
      setStatus("downloaded");
    } catch {
      setStatus("download failed");
    } finally {
      clearStatus();
    }
  }

  return (
    <>
      <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          aria-label="Copy image"
          className="bg-bg/90 p-1.5 text-fg backdrop-blur-sm cursor-pointer"
          onClick={handleCopy}
          type="button"
        >
          <Copy className="size-3.5" />
        </button>
        <button
          aria-label="Download image"
          className="bg-bg/90 p-1.5 text-fg backdrop-blur-sm cursor-pointer"
          onClick={handleDownload}
          type="button"
        >
          <Download className="size-3.5" />
        </button>
      </div>
      {status ? (
        <div className="pointer-events-none absolute left-2 top-2 bg-bg/90 px-2 py-1 text-[0.6875rem] backdrop-blur-sm">
          {status}
        </div>
      ) : null}
    </>
  );
}

function CollectionCardShell({
  item,
  cardRef,
  onActivate,
  children,
}: CollectionCardProps & { children: ReactNode }) {
  const isLink = Boolean(item.url && !isImageOnlyItem(item));

  return (
    <article
      aria-label={cardLabel(item)}
      className={`group block rounded-none outline-none focus-visible:ring-2 focus-visible:ring-fg focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${isLink ? "cursor-pointer" : ""}`}
      onClick={(event) => {
        if (!isLink) return;
        if ((event.target as HTMLElement).closest("button")) return;
        onActivate();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        if (event.target !== event.currentTarget) return;
        if (!isLink) return;

        event.preventDefault();
        onActivate();
      }}
      ref={cardRef}
      role={isLink ? "link" : "group"}
      tabIndex={0}
    >
      {children}
    </article>
  );
}

function ImageCard({
  item,
  image,
  cardRef,
  onActivate,
}: CollectionCardProps & { image: CollectionImage }) {
  const src = collectionImageSrc(image.url);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  const imageRef = useCallback((element: HTMLImageElement | null) => {
    if (element?.complete && element.naturalWidth > 0) setStatus("loaded");
  }, []);

  return (
    <CollectionCardShell cardRef={cardRef} item={item} onActivate={onActivate}>
      <div className="relative border border-border bg-bg transition-colors group-focus-within:border-fg/30 group-hover:border-fg/30">
        <div
          className="relative bg-fg/3"
          style={{ aspectRatio: `${image.width} / ${image.height}` }}
        >
          {status === "loading" ? (
            <div aria-hidden className="absolute inset-0 animate-pulse bg-fg/6" />
          ) : null}
          {status === "failed" ? null : (
            <img
              alt=""
              className={`block size-full object-cover transition-opacity duration-300 ${status === "loaded" ? "opacity-100" : "opacity-0"}`}
              decoding="async"
              height={image.height}
              loading="lazy"
              onError={() => setStatus("failed")}
              onLoad={() => setStatus("loaded")}
              ref={imageRef}
              src={src}
              style={{
                maskImage: imageBottomMask(),
                WebkitMaskImage: imageBottomMask(),
              }}
              width={image.width}
            />
          )}
          {status === "loaded" ? <ImageActions imageUrl={image.url} itemId={item.id} /> : null}
        </div>
        <ImageOverlay item={item} />
        {item.title || item.tags.length > 0 ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-1 bg-linear-to-t from-bg from-25% via-bg/90 to-transparent"
            style={{ height: `calc(${IMAGE_BOTTOM_FADE} + ${IMAGE_TEXT_OVERLAP} + 2.5rem)` }}
          />
        ) : null}
      </div>
    </CollectionCardShell>
  );
}

function TextCard({ item, cardRef, onActivate }: CollectionCardProps) {
  return (
    <CollectionCardShell cardRef={cardRef} item={item} onActivate={onActivate}>
      <div className="border border-border p-3 transition-colors group-focus-within:border-fg/30 group-hover:border-fg/30">
        <CardText item={item} />
      </div>
    </CollectionCardShell>
  );
}

export function CollectionCard(props: CollectionCardProps) {
  if (props.item.image) {
    return <ImageCard {...props} image={props.item.image} />;
  }

  return <TextCard {...props} />;
}

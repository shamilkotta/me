export function collectionImageSrc(imageUrl: string) {
  return `/collections/image?url=${encodeURIComponent(imageUrl)}`;
}

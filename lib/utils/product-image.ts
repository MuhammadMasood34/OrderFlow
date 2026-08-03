interface ProductImageLike {
  url: string;
  isPrimary?: boolean;
}

export function getPrimaryImage(
  images: ProductImageLike[],
): string | undefined {
  return images.find((image) => image.isPrimary)?.url ?? images[0]?.url;
}

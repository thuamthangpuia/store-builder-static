/*
 * Resized copies of uploaded images. The API (apps/api/src/lib/images.ts)
 * stores JPEG/PNG/WebP uploads as `<name>.sized.<ext>` with a WebP per width
 * at `<name>.w<width>.webp`, next to the original (same host, /api/media or
 * the CDN). Any other URL (older uploads, GIFs, external images) has no
 * copies and is used as it is. Keep IMAGE_WIDTHS in step with the API.
 */

export const IMAGE_WIDTHS = [160, 480, 1200] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

const SIZED = /\.sized\.[a-z0-9]+$/;

/** The copy `width` px wide, or the original when there are no copies. */
export function imageAt(url: string, width: ImageWidth): string {
  return SIZED.test(url) ? url.replace(SIZED, `.w${width}.webp`) : url;
}

/**
 * `src`, `srcSet` and `sizes` for an <img>. `sizes` says how wide the image
 * is shown (e.g. "(max-width: 640px) 50vw, 280px"); the browser then picks
 * the smallest copy that is sharp enough.
 */
export function responsiveImage(
  url: string,
  sizes: string
): { src: string; srcSet?: string; sizes?: string } {
  if (!SIZED.test(url)) return { src: url };
  return {
    src: imageAt(url, 1200),
    srcSet: IMAGE_WIDTHS.map((w) => `${imageAt(url, w)} ${w}w`).join(', '),
    sizes,
  };
}

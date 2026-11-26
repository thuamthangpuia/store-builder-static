/*
 * WCAG 2 contrast for theme colours (#rrggbb). The same rule as the API's
 * emails (apps/api/src/lib/mail-html.ts, textOn), so a store's buttons get
 * the same text colour on the site and in its emails.
 */

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The WCAG contrast ratio of two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** The two text colours buttons use on the accent. */
export const TEXT_ON = ['#111111', '#ffffff'] as const;

/** Near-black or white text, whichever has more contrast on `hex`. */
export function onColor(hex: string): string {
  const [dark, light] = TEXT_ON;
  return contrastRatio(hex, dark) > contrastRatio(hex, light) ? dark : light;
}

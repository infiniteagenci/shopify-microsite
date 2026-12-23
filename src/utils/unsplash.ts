// Blog images are hosted on Unsplash's CDN, which resizes and picks AVIF/WebP
// from query parameters. The URLs in frontmatter ask for 3000px JPEGs.
const resize = (src: string, params: Record<string, string>) => {
  const url = new URL(src);
  url.search = "";
  for (const [key, value] of Object.entries({ q: "60", fit: "crop", ...params })) {
    url.searchParams.set(key, value);
  }
  return url.href;
};

/** 16:9 responsive attributes for an <img>. */
export function responsiveImage(src: string, widths: number[], sizes: string) {
  const at = (w: number) =>
    resize(src, { auto: "format", w: String(w), h: String(Math.round((w * 9) / 16)) });
  const largest = widths[widths.length - 1];
  return {
    src: at(largest),
    srcset: widths.map((w) => `${at(w)} ${w}w`).join(", "),
    sizes,
    width: largest,
    height: Math.round((largest * 9) / 16),
  };
}

/** 1200x630 JPEG: social crawlers do not negotiate AVIF/WebP. */
export const socialImage = (src: string) =>
  resize(src, { fm: "jpg", w: "1200", h: "630" });

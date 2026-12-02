/**
 * Self-hosted faces for the standalone exports (06b card/report "embedded fonts"). The two WOFF2
 * files become data URLs in this lazily loaded chunk only, so the entry bundle carries neither and
 * an exported document needs no network or sibling file to render in the house faces. The data
 * is local, so the default display policy renders it on first layout without a swap.
 */
import plexMono from "../../../assets/fonts/IBMPlexMono-Regular.woff2?inline";
import sourceSans from "../../../assets/fonts/SourceSans3VF-Upright.ttf.woff2?inline";

export function fontFaces(): string {
  return [
    `@font-face{font-family:"Source Sans 3";src:url("${sourceSans}") format("woff2");font-style:normal;font-weight:200 900}`,
    `@font-face{font-family:"IBM Plex Mono";src:url("${plexMono}") format("woff2");font-style:normal;font-weight:400}`,
  ].join("\n");
}

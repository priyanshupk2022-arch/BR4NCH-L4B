/** Pinned font files (06b §2), shared by unit and browser checks. */
export const PINNED_FONTS = [
  { file: "SourceSans3VF-Upright.ttf.woff2", family: "Source Sans 3", bytes: 170188, sha256: "5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8" },
  { file: "IBMPlexMono-Regular.woff2", family: "IBM Plex Mono", bytes: 49248, sha256: "ba204497f16b6d334cee9d1e963a831b73e3a56e1d6300a8489d18df7214b350" },
] as const;

/** Literal strings inside the verbatim OFL notice text. They are text, never fetched. */
export const OFL_LITERALS = ["http://scripts.sil.org/OFL", "http://www.adobe.com/"] as const;

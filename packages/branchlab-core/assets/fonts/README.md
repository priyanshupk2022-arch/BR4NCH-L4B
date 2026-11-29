# BranchLab fonts

Two unmodified upstream WOFF2 files, pinned by size and SHA-256 (`blueprint/06b-ui-design-and-motion.md` §2). `tests/unit/fonts.test.ts` fails on any other bytes. Both are licensed under the SIL Open Font License 1.1, separately from BranchLab's MIT code and scenario notices.

| File | Face | Bytes | SHA-256 | Upstream |
|---|---|---:|---|---|
| `SourceSans3VF-Upright.ttf.woff2` | Source Sans 3 VF upright, weight 200–900, release 3.052R | 170188 | `5f16566f7a40d39b339ad26be151fa5a1ab1f0c2574c7a2e619765584a1acbd8` | adobe-fonts/source-sans at `ed1808970eb3c7301c9a523bee26473ba0bb62fa`, `WOFF2/VF/SourceSans3VF-Upright.ttf.woff2` |
| `IBMPlexMono-Regular.woff2` | IBM Plex Mono Regular, weight 400 | 49248 | `ba204497f16b6d334cee9d1e963a831b73e3a56e1d6300a8489d18df7214b350` | IBM/plex at `2e90fe366fdc27c12682db13e5aa20ded3d90908`, `packages/plex-mono/fonts/complete/woff2/IBMPlexMono-Regular.woff2` |

License notices, copied verbatim from the same commits:

- `OFL-SourceSans3.md` from adobe-fonts/source-sans `LICENSE.md`
- `OFL-IBMPlexMono.txt` from IBM/plex `packages/plex-mono/LICENSE.txt`

The build copies both notices to `dist/licenses/`, and the footer credits of the site and of every offline HTML file show them in full. The site serves the fonts from content-hashed relative URLs. The offline HTML embeds them as WOFF2 data. No edition requests a remote font.

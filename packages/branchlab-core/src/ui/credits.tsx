/**
 * Font credits (06b §2): upstream copyright and SIL OFL 1.1 notices, verbatim, separate from
 * BranchLab's MIT notice. Bundled as text so the site and every offline HTML file carry them.
 */
import plexMonoNotice from "../../assets/fonts/OFL-IBMPlexMono.txt?raw";
import sourceSansNotice from "../../assets/fonts/OFL-SourceSans3.md?raw";
import { Disclosure } from "./primitives.tsx";

export const FONT_CREDITS = [
  {
    face: "Source Sans 3",
    file: "SourceSans3VF-Upright.ttf.woff2",
    release: "3.052R, variable upright, weight 200–900",
    notice: sourceSansNotice,
  },
  {
    face: "IBM Plex Mono",
    file: "IBMPlexMono-Regular.woff2",
    release: "Regular, weight 400",
    notice: plexMonoNotice,
  },
] as const;

/** Footer disclosure with both font notices in full. */
export function FontCredits() {
  return (
    <Disclosure summary="Font licenses" className="bl-credits">
      <p>
        BranchLab code and scenarios are MIT licensed. The two typefaces below are separate works under the SIL Open Font
        License 1.1 and are embedded unmodified.
      </p>
      {FONT_CREDITS.map((credit) => (
        <section key={credit.file} className="bl-credits__face" aria-label={`${credit.face} license`}>
          <h2 className="bl-credits__title">
            {credit.face} · {credit.release}
          </h2>
          <pre className="bl-credits__notice">{credit.notice}</pre>
        </section>
      ))}
    </Disclosure>
  );
}

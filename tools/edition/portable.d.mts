export class PortableBuildError extends Error {}
export function stampIndex(distDir: string, buildId: string): void;
export function embedFonts(css: string, cssDir: string, distDir: string): { css: string; embedded: { ref: string; bytes: number }[] };
export function makePortable(distDir: string, fileName?: string): string;
export function assertSelfContained(html: string): void;

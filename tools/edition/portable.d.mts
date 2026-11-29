export class PortableBuildError extends Error {}
export function stampIndex(distDir: string, buildId: string): void;
export function makePortable(distDir: string): string;
export function assertSelfContained(html: string): void;

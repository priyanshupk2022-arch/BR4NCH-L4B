export interface SourceItem {
  path: string;
  sha256: string;
}
export interface OutputItem extends SourceItem {
  bytes: number;
}
export function sha256(bytes: string | Uint8Array): string;
export function listFiles(root: string, dir?: string): string[];
export function sourceInventory(root: string): SourceItem[];
export function computeBuildId(root: string): string;
export function outputInventory(distDir: string, exclude?: string[]): OutputItem[];

/**
 * File adapters for exports (03 §4 "Portable representation"). A download is built from bytes
 * already in memory with a Blob URL, so it works from the portable file, offline and in
 * session-only mode with zero network requests.
 */
import type { ExportFile } from "./store.ts";

export function download(file: ExportFile): void {
  const blob = new Blob([file.bytes.slice().buffer], { type: file.type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.rel = "noopener";
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoke after the click has been dispatched; the browser has the blob by then.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

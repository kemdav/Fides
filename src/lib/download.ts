/** browser only. saves text as a file; the marker lets spreadsheet apps read accents and peso signs */
export function downloadTextFile(fileName: string, content: string, mimeType: string): void {
  const body = mimeType.startsWith("text/csv") ? `﻿${content}` : content;
  const url = URL.createObjectURL(new Blob([body], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

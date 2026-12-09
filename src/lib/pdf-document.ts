export type Rgb = readonly [number, number, number];

type Op =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill: Rgb }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: Rgb; width: number }
  | { kind: "text"; text: string; x: number; y: number; size: number; bold: boolean; color: Rgb };

// Helvetica advance widths for ASCII 32..126, per 1000 em, so text can be right aligned and trimmed to a width
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

const clean = (value: string): string => value.replace(/[^\x20-\x7E]/g, " ");

export function textWidth(text: string, size: number, bold = false): number {
  const table = bold ? BOLD : REGULAR;
  let total = 0;
  for (const char of clean(text)) total += table[char.charCodeAt(0) - 32] ?? 556;
  return (total * size) / 1000;
}

/** the text cut with ... so it fits the width */
export function fitText(text: string, size: number, maxWidth: number, bold = false): string {
  const value = clean(text);
  if (textWidth(value, size, bold) <= maxWidth) return value;
  let cut = value;
  while (cut.length > 1 && textWidth(`${cut}...`, size, bold) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

const escapePdfText = (value: string): string => clean(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const color = (rgb: Rgb): string => rgb.map((channel) => (channel / 255).toFixed(3)).join(" ");

/** draws one letter-size page. y counts up from the bottom edge, like PDF itself */
export class PdfPage {
  private readonly ops: Op[] = [];

  rect(x: number, y: number, w: number, h: number, fill: Rgb): void {
    this.ops.push({ kind: "rect", x, y, w, h, fill });
  }

  line(x1: number, y1: number, x2: number, y2: number, stroke: Rgb, width = 0.75): void {
    this.ops.push({ kind: "line", x1, y1, x2, y2, stroke, width });
  }

  text(text: string, x: number, y: number, options: { size?: number; bold?: boolean; color?: Rgb; align?: "left" | "right" | "center" } = {}): void {
    const { size = 10, bold = false, color: ink = [0, 0, 0], align = "left" } = options;
    const width = textWidth(text, size, bold);
    const left = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
    this.ops.push({ kind: "text", text, x: left, y, size, bold, color: ink });
  }

  toBytes(): Uint8Array {
    const stream = this.ops.map((op) => {
      if (op.kind === "rect") return `${color(op.fill)} rg ${op.x} ${op.y} ${op.w} ${op.h} re f`;
      if (op.kind === "line") return `${color(op.stroke)} RG ${op.width} w ${op.x1} ${op.y1} m ${op.x2} ${op.y2} l S`;
      return `BT ${color(op.color)} rg ${op.bold ? "/F2" : "/F1"} ${op.size} Tf 1 0 0 1 ${op.x.toFixed(2)} ${op.y} Tm (${escapePdfText(op.text)}) Tj ET`;
    }).join("\n");
    const encoder = new TextEncoder();
    const objects = [
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
      "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
      `6 0 obj\n<< /Length ${encoder.encode(stream).length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    ];
    let body = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (const object of objects) {
      offsets.push(encoder.encode(body).length);
      body += object;
    }
    const xref = encoder.encode(body).length;
    body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
    body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return encoder.encode(body);
  }
}

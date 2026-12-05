import { useId, useRef, useState, type JSX } from "react";
import { Icon } from "@/components/admin/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const maxDocumentBytes = 5 * 1024 * 1024;
const formats = [
  { mediaType: "application/pdf", extensions: [".pdf"] },
  { mediaType: "image/jpeg", extensions: [".jpg", ".jpeg"] },
  { mediaType: "image/png", extensions: [".png"] },
  { mediaType: "image/webp", extensions: [".webp"] },
];
const acceptedFiles = formats.flatMap(({ mediaType, extensions }) => [mediaType, ...extensions]).join(",");

export type SelectedDocument = { file: File; mediaType: string };

export function AccountDocumentDropzone({ selected, replacing, onSelect }: {
  selected: SelectedDocument | null;
  replacing: boolean;
  onSelect: (selected: SelectedDocument | null) => void;
}): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const descriptionId = useId();
  const errorId = useId();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const label = selected || replacing ? "Replace file" : "Choose a file";

  function reject(message: string): void {
    onSelect(null);
    setError(message);
  }

  function pick(files: FileList): void {
    if (files.length > 1) {
      reject("Choose one file per document.");
      return;
    }

    const file = files.item(0);
    if (!file) return;
    const name = file.name.toLowerCase();
    const format = file.type && file.type !== "application/octet-stream"
      ? formats.find(({ mediaType }) => mediaType === file.type)
      : formats.find(({ extensions }) => extensions.some((extension) => name.endsWith(extension)));

    if (!format) {
      reject("Choose a PDF, JPG, PNG, or WebP file.");
      return;
    }
    if (!file.size || file.size > maxDocumentBytes) {
      reject(file.size ? "Choose a file up to 5 MB." : "The selected file is empty.");
      return;
    }

    setError("");
    onSelect({ file, mediaType: format.mediaType });
  }

  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept={acceptedFiles} hidden onChange={(event) => {
        if (event.currentTarget.files) pick(event.currentTarget.files);
        event.currentTarget.value = "";
      }} />
      <Button
        variant="ghost"
        size="form"
        className={cn(
          "h-auto! min-h-20 w-full justify-start! gap-3! rounded-lg border border-dashed px-4 py-3 text-left whitespace-normal! hover:border-burnt hover:bg-burnt/5!",
          dragging ? "border-burnt bg-burnt/5!" : "border-outline bg-mist/50!",
        )}
        aria-label={label}
        aria-describedby={error ? `${descriptionId} ${errorId}` : descriptionId}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          pick(event.dataTransfer.files);
        }}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-burnt/10 text-burnt-dark">
          <Icon name="upload" className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-burnt">{label}</span>
          <span id={descriptionId} className="mt-0.5 block text-xs/5 font-normal text-muted">PDF, JPG, PNG, or WebP up to 5 MB.</span>
        </span>
      </Button>
      {selected && <p role="status" className="wrap-anywhere text-sm text-body">{selected.file.name}</p>}
      {error && <p id={errorId} role="alert" className="text-sm text-danger-dark">{error}</p>}
    </div>
  );
}

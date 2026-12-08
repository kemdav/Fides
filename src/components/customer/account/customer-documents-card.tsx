"use client";

import { useEffect, useRef, useState, type JSX } from "react";
import Image from "next/image";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import { AccountDocumentDropzone, type SelectedDocument } from "@/components/merchant/account/account-document-dropzone";
import { AccountPreviewDialog, useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button, buttonClasses } from "@/components/ui/button";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";

const documentTypes = [
  { id: "valid-id", title: "Valid ID", description: "Any government-issued ID" },
  { id: "discount-id", title: "Senior Citizen or PWD ID", description: "For discounts at checkout" },
  { id: "medical", title: "Medical Clearance", description: "For treatments that need a doctor’s approval" },
] as const;

type DocumentType = (typeof documentTypes)[number];
type DocumentFile = { name: string; url: string; mediaType: string };
type DocumentFiles = Partial<Record<DocumentType["id"], DocumentFile>>;
type DocumentDialog =
  | { kind: "upload"; type: DocumentType }
  | { kind: "preview" | "remove"; type: DocumentType; file: DocumentFile };

export function CustomerDocumentsCard({ onNotify }: { onNotify: (message: string) => void }): JSX.Element {
  const [files, setFiles] = useState<DocumentFiles>({});
  const urls = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<DocumentDialog>(heading);

  useEffect(() => {
    const created = urls.current;
    return () => {
      created.forEach((url) => URL.revokeObjectURL(url));
      created.clear();
    };
  }, []);

  function replaceFile(type: DocumentType, file: DocumentFile | undefined): void {
    const previous = files[type.id];
    if (previous) {
      URL.revokeObjectURL(previous.url);
      urls.current.delete(previous.url);
    }
    if (file) urls.current.add(file.url);
    setFiles((current) => ({ ...current, [type.id]: file }));
    close();
    onNotify(file ? (previous ? "Document updated" : "Document added") : "Document deleted");
  }

  return (
    <Surface className="w-full min-w-0 border border-hairline">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Supporting Documents</h2>
      <p className="mt-1 text-sm text-muted">Optional files that help the business prepare for your visit.</p>
      <ul className="mt-5 divide-y divide-hairline border-t border-hairline">
        {documentTypes.map((type) => (
          <DocumentRow key={type.id} type={type} file={files[type.id]} onOpen={open} />
        ))}
      </ul>

      {dialog?.kind === "upload" && (
        <UploadDialog type={dialog.type} currentFile={files[dialog.type.id]} onClose={close} onSave={({ file, mediaType }) => {
          const url = URL.createObjectURL(new Blob([file], { type: mediaType }));
          replaceFile(dialog.type, { name: file.name, url, mediaType });
        }} />
      )}
      {dialog?.kind === "preview" && (
        <AccountPreviewDialog title={dialog.type.title} context={dialog.file.name} onClose={close}
          actions={<Button variant="secondary" onClick={close}>Close</Button>}>
          {dialog.file.mediaType.startsWith("image/") ? (
            <div className="relative h-64 overflow-hidden rounded-xl border border-hairline bg-mist">
              <Image src={dialog.file.url} alt={dialog.type.title} fill unoptimized sizes="(max-width: 640px) 100vw, 28rem" className="object-contain" />
            </div>
          ) : (
            <div className="grid justify-items-center gap-2 rounded-xl border border-hairline bg-mist p-6 text-center">
              <Icon name="document" className="size-10 text-burnt-dark" />
              <a href={dialog.file.url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "brand-outline", size: "xs" })}>
                Open PDF in new tab
              </a>
            </div>
          )}
        </AccountPreviewDialog>
      )}
      {dialog?.kind === "remove" && (
        <AccountPreviewDialog title="Delete Document?" onClose={close} actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={() => replaceFile(dialog.type, undefined)}>Delete</Button>
          </>
        }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="wrap-anywhere text-sm text-muted">Remove <strong>{dialog.file.name}</strong> from your documents?</p>
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}

function DocumentRow({ type, file, onOpen }: {
  type: DocumentType;
  file: DocumentFile | undefined;
  onOpen: (dialog: DocumentDialog, trigger: HTMLButtonElement) => void;
}): JSX.Element {
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <li className="flex items-center gap-3 py-4 last:pb-0">
      <span className="grid size-9 shrink-0 place-items-center self-start rounded-lg bg-burnt/10 text-burnt-dark">
        <Icon name="document" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-sm font-semibold">{type.title}</h3>
          {file && <StatusPill tone="success">Added</StatusPill>}
        </div>
        <p className="mt-1 wrap-anywhere text-xs text-muted">{file?.name ?? type.description}</p>
      </div>
      {file ? (
        <>
          <Button variant="ghost" size="xs" className="w-11 shrink-0 p-0! text-muted!" aria-label={`Actions for ${type.title}`}
            aria-haspopup="menu" aria-expanded={Boolean(menuAnchor)}
            onClick={(event) => setMenuAnchor(menuAnchor ? null : event.currentTarget)}>
            <Icon name="more" weight="fill" className="size-5" />
          </Button>
          <RowActionMenu label={`Actions for ${type.title}`} isOpen={Boolean(menuAnchor)} anchorEl={menuAnchor}
            onClose={() => setMenuAnchor(null)}
            items={menuAnchor ? [
              { label: "Preview", onClick: () => onOpen({ kind: "preview", type, file }, menuAnchor) },
              { label: "Replace", onClick: () => onOpen({ kind: "upload", type }, menuAnchor) },
              { label: "Delete", tone: "danger", onClick: () => onOpen({ kind: "remove", type, file }, menuAnchor) },
            ] : []} />
        </>
      ) : (
        <Button variant="brand-outline" size="xs" className="shrink-0" aria-haspopup="dialog" aria-label={`Upload ${type.title}`}
          onClick={(event) => onOpen({ kind: "upload", type }, event.currentTarget)}>
          Upload
        </Button>
      )}
    </li>
  );
}

function UploadDialog({ type, currentFile, onClose, onSave }: {
  type: DocumentType;
  currentFile: DocumentFile | undefined;
  onClose: () => void;
  onSave: (selected: SelectedDocument) => void;
}): JSX.Element {
  const [selected, setSelected] = useState<SelectedDocument | null>(null);

  return (
    <AccountPreviewDialog title={currentFile ? "Replace Document" : "Upload Document"} description={type.title} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (selected) onSave(selected);
      }} actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" disabled={!selected}>Save document</Button>
        </>
      }>
      {currentFile && <p className="wrap-anywhere text-xs text-muted">This will replace {currentFile.name}.</p>}
      <AccountDocumentDropzone selected={selected} replacing={Boolean(currentFile)} onSelect={setSelected} />
    </AccountPreviewDialog>
  );
}

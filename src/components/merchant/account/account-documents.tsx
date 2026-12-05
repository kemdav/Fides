"use client";

import { useEffect, useId, useRef, useState, type JSX } from "react";
import Image from "next/image";
import { Icon } from "@/components/admin/icon";
import { WarningDialogIcon } from "@/components/ui/warning-dialog-icon";
import { StatusPill, Surface, type PillTone } from "@/components/admin/primitives";
import { RowActionMenu } from "@/components/admin/row-action-menu";
import { Button, buttonClasses, type ButtonVariant } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { MANILA_TIMEZONE } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { AccountDocumentDropzone, type SelectedDocument } from "./account-document-dropzone";
import { AccountPreviewDialog, useAccountPreviewDialog } from "./account-preview-dialog";

const documentTypes = [
  { id: "bir", title: "BIR Certificate of Registration (Form 2303)", type: "BIR Form 2303", category: "Tax registration", group: "primary" },
  { id: "permit", title: "Mayor’s / Business Permit", type: "Business Permit", category: "Local government permit", group: "primary" },
  { id: "id", title: "Owner Valid Government ID", type: "Valid ID", category: "Owner identification", group: "primary" },
  { id: "registration", title: "DTI Business Name Certificate", type: "DTI/SEC Registration", category: "Business registration", group: "primary" },
  { id: "lease", title: "Lease / Studio Contract", type: "Lease / Studio Contract", category: "Studio premises", group: "supporting" },
  { id: "clearance", title: "Sanitary / Health Clearance", type: "Sanitary / Health Clearance", category: "Health compliance", group: "supporting" },
  { id: "other", title: "Additional Supporting Document", type: "Additional Supporting Document", category: "Additional records", group: "supporting" },
] as const;

type DocumentDefinition = (typeof documentTypes)[number];
type DocumentType = DocumentDefinition["id"];
type DocumentStatus = "Verified" | "Pending review" | "On file" | "Missing";
type DocumentFile = {
  name: string;
  uploadedAt: string;
  status: Exclude<DocumentStatus, "Missing">;
  preview?: { url: string; mediaType: string };
};
type AccountDocument = DocumentDefinition & { slotId: string; file?: DocumentFile };
type UploadRequest = { kind: "upload"; type: DocumentType | ""; slotId?: string };
type DocumentDialog = UploadRequest | { kind: "preview" | "remove"; document: AccountDocument & { file: DocumentFile } };
type DocumentAction = { label: "Preview" | "Replace" | "Delete" | "Upload"; variant: ButtonVariant; request: DocumentDialog };

const sampleFiles: Partial<Record<DocumentType, DocumentFile>> = {
  bir: { name: "BIR_COR_2303_BellaVita.pdf", uploadedAt: "2026-11-12T01:00:00Z", status: "Verified" },
  permit: { name: "Mayors_Permit_2026.pdf", uploadedAt: "2026-11-12T01:00:00Z", status: "Verified" },
  id: { name: "Primary_ID_MSantos.jpg", uploadedAt: "2026-11-14T01:00:00Z", status: "On file" },
  registration: { name: "DTI_Cert_BellaVita.pdf", uploadedAt: "2026-11-14T01:00:00Z", status: "Pending review" },
};

const initialDocuments: AccountDocument[] = documentTypes
  .filter(({ id }) => id !== "other")
  .map((definition) => ({ ...definition, slotId: definition.id, file: sampleFiles[definition.id] }));

const documentGroups = [
  { id: "primary", title: "Primary Verification Documents" },
  { id: "supporting", title: "Secondary / Supporting Documents" },
] as const;

const statusTone: Record<DocumentStatus, PillTone> = {
  Verified: "success",
  "Pending review": "warning",
  "On file": "neutral",
  Missing: "neutral",
};

const uploadDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: MANILA_TIMEZONE });
const documentOptions = documentTypes.map(({ id, type }) => ({ value: id, label: type }));

export function AccountDocuments({ onNotify }: { onNotify: (message: string) => void }): JSX.Element {
  const [documents, setDocuments] = useState(initialDocuments);
  const nextAdditionalId = useRef(0);
  const previewUrls = useRef(new Map<string, string>());
  const uploadButton = useRef<HTMLButtonElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<DocumentDialog>(uploadButton);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function clearPreview(slotId: string): void {
    const url = previewUrls.current.get(slotId);
    if (!url) return;
    URL.revokeObjectURL(url);
    previewUrls.current.delete(slotId);
  }

  function save(type: DocumentType, selected: SelectedDocument, existingSlotId?: string): void {
    const definition = documentTypes.find(({ id }) => id === type);
    if (!definition) return;

    const addingSlot = type === "other" && !existingSlotId;
    const slotId = addingSlot ? `other-${++nextAdditionalId.current}` : existingSlotId ?? type;
    const replacing = documents.some((document) => document.slotId === slotId && document.file);
    const url = URL.createObjectURL(new Blob([selected.file], { type: selected.mediaType }));
    const file: DocumentFile = {
      name: selected.file.name,
      uploadedAt: new Date().toISOString(),
      status: definition.group === "primary" ? "Pending review" : "On file",
      preview: { url, mediaType: selected.mediaType },
    };
    clearPreview(slotId);
    previewUrls.current.set(slotId, url);
    setDocuments((current) => addingSlot
      ? [...current, { ...definition, slotId, file }]
      : current.map((document) => document.slotId === slotId ? { ...document, file } : document));
    close();
    onNotify(replacing ? "Document updated" : "Document added");
  }

  function remove(document: AccountDocument): void {
    clearPreview(document.slotId);
    setDocuments((current) => document.id === "other"
      ? current.filter(({ slotId }) => slotId !== document.slotId)
      : current.map((slot) => slot.slotId === document.slotId ? { ...slot, file: undefined } : slot));
    close();
    onNotify("Document deleted");
  }

  return (
    <Surface className="@container w-full min-w-0 border border-hairline">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-xl font-semibold">Supporting &amp; Verification Documents</h2>
          <p className="mt-1 text-sm text-muted">Keep business registration, tax, and identification files on file for your workspace.</p>
        </div>
        <Button ref={uploadButton} variant="brand-outline" size="xs" aria-haspopup="dialog"
          onClick={(event) => open({ kind: "upload", type: "" }, event.currentTarget)}>
          <span aria-hidden="true" className="text-lg leading-none">+</span> Upload Document
        </Button>
      </div>
      {documentGroups.map((group) => (
        <section key={group.id} className="mt-5 border-t border-hairline pt-4">
          <h3 className="text-sm font-semibold">{group.title}</h3>
          <ul className="divide-y divide-hairline">
            {documents.filter(({ group: id }) => id === group.id).map((document) => (
              <DocumentRow key={document.slotId} document={document} onOpen={open} />
            ))}
          </ul>
        </section>
      ))}
      {dialog?.kind === "upload" && <DocumentUploadDialog request={dialog} documents={documents} onClose={close} onSave={save} />}
      {dialog?.kind === "preview" && <DocumentPreviewDialog document={dialog.document} onClose={close} />}
      {dialog?.kind === "remove" && (
        <AccountPreviewDialog title="Delete document?" onClose={close} actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={() => remove(dialog.document)}>Delete</Button>
          </>
        }>
          <WarningDialogIcon className="mx-auto mb-4 size-12" />
          <p className="wrap-anywhere text-sm text-muted">Remove <strong>{dialog.document.file.name}</strong> from your documents?</p>
        </AccountPreviewDialog>
      )}
    </Surface>
  );
}

function DocumentRow({ document, onOpen }: {
  document: AccountDocument;
  onOpen: (dialog: DocumentDialog, trigger: HTMLButtonElement) => void;
}): JSX.Element {
  const titleId = useId();
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const { file } = document;
  const fileNameId = `${titleId}-filename`;
  const actionDescription = file ? `${titleId} ${fileNameId}` : titleId;
  const upload: DocumentAction = {
    label: file ? "Replace" : "Upload",
    variant: "brand-outline",
    request: { kind: "upload", type: document.id, slotId: document.slotId },
  };
  const actions: DocumentAction[] = file ? [
    { label: "Preview", variant: "ghost", request: { kind: "preview", document: { ...document, file } } },
    upload,
    { label: "Delete", variant: "ghost", request: { kind: "remove", document: { ...document, file } } },
  ] : [upload];

  return (
    <li className={cn(
      "grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 py-4 last:pb-0",
      file && "sm:grid-cols-[2.25rem_minmax(0,1fr)] sm:@min-[29rem]:grid-cols-[2.25rem_minmax(0,1fr)_auto]",
    )}>
      <span className="grid size-9 place-items-center self-start rounded-lg bg-burnt/10 text-burnt-dark">
        <Icon name="document" className="size-5" />
      </span>
      <div className="min-w-0">
        <h4 id={titleId} className="wrap-anywhere text-sm font-semibold">{document.title}</h4>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-xs text-muted">{document.category}</p>
          <DocumentStatusPill status={file?.status ?? "Missing"} />
        </div>
        {file ? (
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted">
            <span id={fileNameId} className="min-w-0 wrap-anywhere font-semibold text-body">{file.name}</span>
            <time dateTime={file.uploadedAt}>Uploaded {uploadDate.format(new Date(file.uploadedAt))}</time>
          </p>
        ) : <p className="mt-1.5 text-xs text-muted">No file uploaded yet</p>}
      </div>
      <div className={cn("items-center gap-1", file
        ? "hidden sm:col-start-2 sm:flex sm:justify-self-end sm:@min-[29rem]:col-start-3"
        : "flex justify-self-end")}>
        {actions.map(({ label, variant, request }) => (
          <Button key={label} variant={variant} size="xs" aria-haspopup="dialog" aria-describedby={actionDescription}
            onClick={(event) => onOpen(request, event.currentTarget)}
            className={cn(
              label === "Preview" && "text-muted! hover:text-ink!",
              label === "Delete" && "text-muted! hover:bg-danger-bg! hover:text-danger-dark!",
            )}>
            {label}
          </Button>
        ))}
      </div>
      {file && (
        <div className="sm:hidden">
          <Button
            variant="ghost"
            size="xs"
            className="w-11 p-0! text-muted!"
            aria-label="Document actions"
            aria-describedby={actionDescription}
            aria-haspopup="menu"
            aria-expanded={Boolean(menuAnchor)}
            onClick={(event) => setMenuAnchor(menuAnchor ? null : event.currentTarget)}
          >
            <Icon name="more" weight="fill" className="size-5" />
          </Button>
          <RowActionMenu
            label={`Actions for ${document.title}`}
            isOpen={Boolean(menuAnchor)}
            anchorEl={menuAnchor}
            onClose={() => setMenuAnchor(null)}
            items={menuAnchor ? actions.map(({ label, request }) => ({
              label,
              tone: label === "Delete" ? "danger" : "default",
              onClick: () => onOpen(request, menuAnchor),
            })) : []}
          />
        </div>
      )}
    </li>
  );
}

function DocumentStatusPill({ status }: { status: DocumentStatus }): JSX.Element {
  return <StatusPill tone={statusTone[status]}>{status}</StatusPill>;
}

function DocumentUploadDialog({ request, documents, onClose, onSave }: {
  request: UploadRequest;
  documents: AccountDocument[];
  onClose: () => void;
  onSave: (type: DocumentType, selected: SelectedDocument, slotId?: string) => void;
}): JSX.Element {
  const typeLabel = useId();
  const [type, setType] = useState(request.type);
  const [selected, setSelected] = useState<SelectedDocument | null>(null);
  const currentFile = documents.find(({ slotId }) => slotId === (request.slotId ?? type))?.file;

  return (
    <AccountPreviewDialog title={currentFile ? "Replace document" : "Upload document"} onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (type && selected) onSave(type, selected, request.slotId);
      }} actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="brand" type="submit" disabled={!type || !selected}>Save document</Button>
        </>
      }>
      <div>
        <p id={typeLabel} className="mb-2 text-sm font-semibold">Document type</p>
        <SelectField<DocumentType | ""> options={documentOptions} value={type} onChange={setType} labelledBy={typeLabel}
          placeholder="Select a document type" floating disabled={Boolean(request.slotId)} />
        {currentFile && <p className="mt-2 wrap-anywhere text-xs text-muted">This will replace {currentFile.name}.</p>}
      </div>
      <AccountDocumentDropzone selected={selected} replacing={Boolean(currentFile)} onSelect={setSelected} />
    </AccountPreviewDialog>
  );
}

function DocumentPreviewDialog({ document, onClose }: { document: AccountDocument & { file: DocumentFile }; onClose: () => void }): JSX.Element {
  const { file } = document;
  const { preview } = file;
  const details = [
    { label: "Document type", value: document.type },
    { label: "File name", value: file.name },
    { label: "Status", value: <DocumentStatusPill status={file.status} /> },
    { label: "Upload date", value: <time dateTime={file.uploadedAt}>{uploadDate.format(new Date(file.uploadedAt))}</time> },
  ];

  return (
    <AccountPreviewDialog title={document.title} onClose={onClose}
      actions={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <dl className="grid gap-4 sm:grid-cols-2">
        {details.map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 wrap-anywhere text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {preview?.mediaType.startsWith("image/") ? (
        <div className="relative h-64 overflow-hidden rounded-xl border border-hairline bg-mist">
          <Image src={preview.url} alt={document.title} fill unoptimized sizes="(max-width: 640px) 100vw, 28rem" className="object-contain" />
        </div>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border border-hairline bg-mist p-6 text-center">
          <Icon name="document" className="size-10 text-burnt-dark" />
          {preview ? (
            <a href={preview.url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "brand-outline", size: "xs" })}>
              Open PDF in new tab
            </a>
          ) : <p className="text-sm font-semibold">Document preview</p>}
        </div>
      )}
    </AccountPreviewDialog>
  );
}

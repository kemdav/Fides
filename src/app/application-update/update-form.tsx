"use client";

import { useState, type FormEvent } from "react";
import { submitApplicationUpdateAction } from "@/app/actions/application-update";
import { uploadDocument } from "@/app/register/upload-document";
import { Icon } from "@/components/admin/icon";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { businessValueProblem } from "@/features/application-updates/fields";
import type { UpdateRequestView } from "@/features/application-updates/service";
import { cn } from "@/lib/utils";

type OpenRequest = Extract<UpdateRequestView, { state: "open" }>;

const ACCEPTED = ["application/pdf", "image/jpeg", "image/png"];

export function UpdateForm({ token, request }: { token: string; request: OpenRequest }) {
  const [files, setFiles] = useState<Record<string, File>>({});
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(request.fields.map((field) => [field.key, field.value])));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  function choose(key: string, maxBytes: number, file: File | undefined) {
    if (!file) return;
    const problem = !ACCEPTED.includes(file.type)
      ? "Choose a PDF, JPG or PNG file."
      : file.size > maxBytes
        ? `Choose a file up to ${maxBytes / (1024 * 1024)} MB.`
        : "";
    setErrors((current) => ({ ...current, [key]: problem }));
    setFiles((current) => {
      const next = { ...current };
      if (problem) delete next[key];
      else next[key] = file;
      return next;
    });
    setError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    for (const field of request.fields) {
      const problem = businessValueProblem(field.key, values[field.key] ?? "");
      if (problem) problems[field.key] = problem;
    }
    setFieldErrors(problems);
    if (Object.keys(problems).length) {
      setError("Check the details marked below.");
      return;
    }
    const missing = request.documents.filter(({ key }) => !files[key]);
    if (missing.length) {
      setError(`Choose a file for: ${missing.map(({ title }) => title).join(", ")}.`);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const documents: Record<string, { path: string; name: string }> = {};
      for (const { key } of request.documents) {
        const file = files[key];
        if (file) documents[key] = await uploadDocument(key, file);
      }
      const business = Object.fromEntries(request.fields.map((field) => [field.key, (values[field.key] ?? "").trim()]));
      const result = await submitApplicationUpdateAction({ token, documents, business });
      if (result.ok) setDone(true);
      else setError(result.error);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed. Please retry.");
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-3" role="status">
        <h1 className="font-display text-[28px] leading-tight">Update received</h1>
        <p className="text-sm leading-relaxed text-muted">
          {request.businessName} is back in the review queue. We will email you when a decision is made. You can close this page.
        </p>
      </div>
    );
  }

  const expires = new Date(request.expiresAt).toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <header className="space-y-2">
        <h1 className="font-display text-[28px] leading-tight sm:text-[32px]">Update your application</h1>
        <p className="break-words text-sm leading-relaxed text-muted">
          {request.businessName} · {request.referenceCode}
        </p>
        <p className="text-sm leading-relaxed text-muted">This link works once, until {expires}.</p>
      </header>

      {request.note ? (
        <p className="break-words rounded-lg bg-info-bg p-3 text-sm leading-[21px] text-info">{request.note}</p>
      ) : null}

      {request.fields.length ? (
        <div className="space-y-3">
          {request.fields.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <label htmlFor={`field-${field.key}`} className="text-sm font-semibold leading-[21px]">
                {field.label}
              </label>
              <input
                id={`field-${field.key}`}
                value={values[field.key] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                maxLength={field.max}
                disabled={sending}
                inputMode={field.key === "established_year" ? "numeric" : undefined}
                aria-invalid={Boolean(fieldErrors[field.key])}
                className={inputClasses(Boolean(fieldErrors[field.key]))}
              />
              {fieldErrors[field.key] ? (
                <p role="alert" className="text-xs leading-[18px] text-danger">
                  {fieldErrors[field.key]}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <ul className="space-y-3">
        {request.documents.map(({ key, title, hint, maxBytes }) => {
          const file = files[key];
          const problem = errors[key];
          return (
            <li key={key} className={cn("space-y-2 rounded-[14px] border p-4", problem ? "border-danger" : "border-line")}>
              <p className="text-sm font-semibold leading-[21px]">{title}</p>
              <p className="text-xs leading-[18px] text-muted">
                {hint} PDF, JPG or PNG, up to {maxBytes / (1024 * 1024)} MB.
              </p>
              <label
                className={buttonClasses({
                  variant: "secondary",
                  size: "form",
                  className: "w-full cursor-pointer focus-within:ring-2 focus-within:ring-burnt/40 sm:w-auto",
                })}
              >
                <Icon name="file" className="size-5" />
                {file ? "Choose a different file" : "Choose file"}
                <input
                  type="file"
                  accept={ACCEPTED.join(",")}
                  aria-label={`${title} file`}
                  disabled={sending}
                  onChange={(event) => choose(key, maxBytes, event.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              {file ? <p className="break-all text-xs leading-[18px]">{file.name}</p> : null}
              {problem ? (
                <p role="alert" className="text-xs leading-[18px] text-danger">
                  {problem}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      {error ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-xs leading-[18px] text-danger-dark">
          {error}
        </p>
      ) : null}

      <Button type="submit" size="form" variant="brand" className="w-full" disabled={sending}>
        {request.documents.length ? "Send update" : "Send details"}
      </Button>
      {sending ? <MascotLoadingDialog label={request.documents.length ? "Uploading your documents…" : "Sending your details…"} /> : null}
    </form>
  );
}

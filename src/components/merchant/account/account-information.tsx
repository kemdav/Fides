import { useId, useRef, useState, useTransition, type FormEvent, type JSX } from "react";
import Image from "next/image";
import { updateAccountPhotoAction, updateAccountProfileAction } from "@/app/actions/merchant-account";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { AuthField } from "@/components/auth/auth-ui";
import { Button } from "@/components/ui/button";
import { notifyAccountPhotoChanged } from "@/components/ui/sidebar-avatar";
import { MascotLoadingDialog } from "@/components/ui/mascot-loading-dialog";
import { SelectField } from "@/components/ui/select-field";
import { profileSchema, timezoneOptions } from "@/features/merchant-account/schema";
import type { AccountView } from "@/features/merchant-account/service";
import { FILE_LIMITS } from "@/lib/registration/options";
import { fieldErrorsFrom } from "@/lib/result";
import type { FieldErrors } from "@/lib/result";
import { getInitials } from "@/lib/utils";
import { isWebsitePhone, normalizeWebsitePhone, WEBSITE_PHONE_MAX_DIGITS, WEBSITE_PHONE_PREFIX } from "@/lib/website-phone";
import { AccountPreviewDialog, useAccountPreviewDialog } from "./account-preview-dialog";

const profileFields = ["name", "phone"] as const;

export function AccountInformation({ account, onNotify }: {
  account: AccountView;
  onNotify: (title: string, description?: string) => void;
}): JSX.Element {
  const { name, role, email, emailVerified, workspace, photoUrl } = account;
  const [uploading, startUpload] = useTransition();
  const [photoError, setPhotoError] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"profile">();
  const timezoneLabel = timezoneOptions.find(({ value }) => value === account.timezone)?.label;

  function savePhoto(file: File): void {
    if (!FILE_LIMITS.logoTypes.some((type) => file.type === type) || !file.size || file.size > FILE_LIMITS.logoBytes) {
      setPhotoError("Choose a JPG, PNG, or WebP image up to 2 MB.");
      return;
    }
    setPhotoError("");
    const data = new FormData();
    data.set("photo", file);
    startUpload(async () => {
      try {
        const result = await updateAccountPhotoAction(account.slug, data);
        if (result.ok) {
          notifyAccountPhotoChanged();
          onNotify("Photo Updated", "Your profile photo has been changed.");
        }
        else setPhotoError(result.error);
      } catch {
        setPhotoError("Could not save your photo. Try again.");
      }
    });
  }

  return (
    <Surface className="w-full min-w-0 border border-hairline">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Profile Information</h2>
        <Button variant="brand-outline" size="xs" aria-haspopup="dialog" onClick={(event) => open("profile", event.currentTarget)}>
          Edit Profile
        </Button>
      </div>
      <div className="mt-5 flex items-center gap-4 border-t border-hairline pt-5">
        <Button variant="ghost" size="xs"
          className="relative size-16! shrink-0 rounded-full! bg-burnt! p-0! text-lg! text-on-burnt! hover:bg-burnt-dark!"
          aria-label="Change profile photo" title="Change profile photo" disabled={uploading}
          onClick={() => photoInput.current?.click()}>
          {photoUrl ? <Image src={photoUrl} alt="" width={64} height={64} unoptimized className="size-full rounded-full object-cover" /> : getInitials(name)}
          <span className="absolute right-0 -bottom-0.5 grid size-6 place-items-center rounded-full border border-hairline bg-white text-burnt-dark">
            <Icon name="gallery" className="size-3.5" />
          </span>
        </Button>
        <input type="file" ref={photoInput} accept={FILE_LIMITS.logoTypes.join(",")} hidden onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) savePhoto(file);
        }} />
        <div className="min-w-0">
          <h3 className="wrap-anywhere text-lg font-semibold">{name}</h3>
          <p className="mt-0.5 text-sm text-muted">{role}</p>
        </div>
      </div>
      {photoError && <p role="alert" className="mt-3 text-sm text-danger-dark">{photoError}</p>}
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-hairline pt-5">
        <div className="col-span-full min-w-0 sm:col-span-1">
          <dt className="text-sm text-muted">Email address</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
            <span className="min-w-0 wrap-anywhere">{email || "Not provided"}</span>
            {emailVerified && <StatusPill tone="success">Verified</StatusPill>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muted">Phone</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-medium">{account.phone || "Not provided"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muted">Workspace</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-medium">{workspace}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-muted">Timezone</dt>
          <dd className="mt-1 wrap-anywhere text-sm font-medium">{timezoneLabel}</dd>
        </div>
      </dl>
      {uploading && <MascotLoadingDialog label="Uploading profile photo…" />}
      {dialog === "profile" && <EditProfileDialog profile={account} onClose={close} onSave={() => {
        close();
        onNotify("Profile Updated", "Your profile details have been saved.");
      }} />}
    </Surface>
  );
}

function EditProfileDialog({ profile, onClose, onSave }: {
  profile: AccountView;
  onClose: () => void;
  onSave: () => void;
}): JSX.Element {
  const id = useId();
  const [timezone, setTimezone] = useState(profile.timezone);
  const [phoneDigits, setPhoneDigits] = useState(profile.phone.slice(WEBSITE_PHONE_PREFIX.length));
  const [errors, setErrors] = useState<Partial<FieldErrors>>({});
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const result = profileSchema.safeParse({
      name: new FormData(form).get("name"),
      phone: phoneDigits ? WEBSITE_PHONE_PREFIX + phoneDigits : "",
      timezone,
    });
    setError("");
    if (!result.success) {
      const fields = fieldErrorsFrom(result.error.issues);
      setErrors(fields);
      const first = profileFields.find((name) => fields[name]);
      const input = first && form.elements.namedItem(first);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    setErrors({});
    startTransition(async () => {
      try {
        const saved = await updateAccountProfileAction(profile.slug, result.data);
        if (saved.ok) onSave();
        else {
          setErrors(saved.fieldErrors ?? {});
          setError(saved.error);
        }
      } catch {
        setError("Could not save your profile. Try again.");
      }
    });
  }

  return (
    <AccountPreviewDialog title="Edit Profile" description="Update the personal details shown on your account."
      context={`${profile.role} · ${profile.workspace}`} onClose={() => { if (!pending) onClose(); }} onSubmit={submit}
      actions={<>
        <Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button variant="brand" type="submit" disabled={pending} formNoValidate>Save profile</Button>
      </>}>
      {pending && <MascotLoadingDialog label="Saving your profile…" />}
      {error && <p role="alert" className="text-sm text-danger-dark">{error}</p>}
      <AuthField id={`${id}-name`} name="name" label="Full name" type="text" autoComplete="name" maxLength={120}
        defaultValue={profile.name} required disabled={pending} error={errors.name}
        onChange={() => setErrors((current) => ({ ...current, name: undefined }))} />
      <AuthField id={`${id}-phone`} name="phone" type="tel" label="Phone number (optional)" required={false}
        prefixText={WEBSITE_PHONE_PREFIX} className="pl-14" placeholder="9171234567"
        autoComplete="tel-national" inputMode="numeric" pattern="[0-9]*" maxLength={WEBSITE_PHONE_MAX_DIGITS}
        value={phoneDigits} disabled={pending} error={errors.phone}
        onChange={(event) => {
          setPhoneDigits(event.currentTarget.value.replace(/\D/g, "").slice(0, WEBSITE_PHONE_MAX_DIGITS));
          setErrors((current) => ({ ...current, phone: undefined }));
        }}
        onPaste={(event) => {
          const pasted = normalizeWebsitePhone(event.clipboardData.getData("text"));
          if (!pasted.startsWith(WEBSITE_PHONE_PREFIX) || !isWebsitePhone(pasted)) return;
          event.preventDefault();
          setPhoneDigits(pasted.slice(WEBSITE_PHONE_PREFIX.length));
          setErrors((current) => ({ ...current, phone: undefined }));
        }} />
      <div className="space-y-1.5">
        <p id={`${id}-timezone`} className="text-sm font-semibold">Timezone</p>
        <SelectField options={timezoneOptions} value={timezone} onChange={setTimezone} labelledBy={`${id}-timezone`} disabled={pending} floating />
      </div>
    </AccountPreviewDialog>
  );
}

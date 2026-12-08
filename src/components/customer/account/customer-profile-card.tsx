"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type JSX } from "react";
import Image from "next/image";
import { z } from "zod";
import { Icon } from "@/components/admin/icon";
import { StatusPill, Surface } from "@/components/admin/primitives";
import { AuthField } from "@/components/auth/auth-ui";
import { previewCustomer } from "@/components/customer/customer-preview-data";
import { AccountPreviewDialog, useAccountPreviewDialog } from "@/components/merchant/account/account-preview-dialog";
import { Button } from "@/components/ui/button";
import { DatePicker, formatDisplayDate } from "@/components/ui/date-picker";
import { inputClasses } from "@/components/ui/input";
import { getManilaTodayKey } from "@/lib/date-utils";
import { FILE_LIMITS } from "@/lib/registration/options";
import { getInitials } from "@/lib/utils";
import { useTenant } from "@/providers/tenant-provider";

const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(120, "Use 120 characters or fewer."),
  email: z.string().trim().max(254, "Use 254 characters or fewer.").pipe(z.email("Enter a valid email address.")),
  phone: z.string().trim().refine((value) => {
    const digits = value.replace(/\D/g, "").length;
    return /^\+?[\d ()-]+$/.test(value) && digits >= 7 && digits <= 15;
  }, "Enter a phone number with 7 to 15 digits."),
  address: z.string().trim().max(200, "Use 200 characters or fewer."),
  birthday: z.string(),
});

type CustomerProfile = z.infer<typeof profileSchema>;
type ProfileErrors = Partial<Record<keyof CustomerProfile, string[]>>;

const profileFields = [
  { name: "name", label: "Full name", type: "text", autoComplete: "name", maxLength: 120, hint: null },
  { name: "email", label: "Email address", type: "email", autoComplete: "email", maxLength: 254, hint: "Used for sign-in and booking confirmations." },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel", maxLength: 32, hint: "So the business can reach you about your bookings." },
] as const;

const initialProfile: CustomerProfile = {
  name: previewCustomer.name,
  email: "bea.flores@example.com",
  phone: "+63 917 555 0128",
  address: "",
  birthday: "",
};

export function CustomerProfileCard({ onNotify }: { onNotify: (message: string) => void }): JSX.Element {
  const { businessName } = useTenant();
  const [profile, setProfile] = useState(initialProfile);
  const [photoUrl, setPhotoUrl] = useState<string>();
  const [photoError, setPhotoError] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const { dialog, open, close } = useAccountPreviewDialog<"profile">();
  const emailChanged = profile.email.toLowerCase() !== initialProfile.email;

  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function savePhoto(file: File): void {
    if (!FILE_LIMITS.logoTypes.some((type) => file.type === type) || !file.size || file.size > FILE_LIMITS.logoBytes) {
      setPhotoError("Choose a JPG, PNG, or WebP image up to 2 MB.");
      return;
    }
    setPhotoError("");
    setPhotoUrl(URL.createObjectURL(file));
    onNotify("Profile photo updated");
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
        <Button
          variant="ghost"
          size="xs"
          className="relative size-16! shrink-0 rounded-full! bg-burnt/10! p-0! text-lg! text-burnt-dark! hover:bg-burnt/15!"
          aria-label="Change profile photo"
          title="Change profile photo"
          onClick={() => photoInput.current?.click()}
        >
          {photoUrl ? <Image src={photoUrl} alt="" width={64} height={64} unoptimized className="size-full rounded-full object-cover" /> : getInitials(profile.name)}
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
          <h3 className="wrap-anywhere text-lg font-semibold">{profile.name}</h3>
          <p className="mt-0.5 wrap-anywhere text-sm text-muted">{businessName} customer</p>
        </div>
      </div>
      {photoError && <p role="alert" className="mt-3 text-sm text-danger-dark">{photoError}</p>}

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-hairline pt-5">
        <div className="col-span-full min-w-0 sm:col-span-1">
          <dt className="text-sm text-muted">Email address</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
            <span className="min-w-0 wrap-anywhere">{profile.email}</span>
            <StatusPill tone={emailChanged ? "neutral" : "success"}>{emailChanged ? "Unverified" : "Verified"}</StatusPill>
          </dd>
        </div>
        <ProfileDetail label="Phone" value={profile.phone} />
        <ProfileDetail label="Birthday" value={formatDisplayDate(profile.birthday, "long")} />
        <ProfileDetail label="Address" value={profile.address} className="col-span-full sm:col-span-1" />
      </dl>

      {dialog === "profile" && <EditProfileDialog profile={profile} onClose={close} onSave={(updated) => {
        setProfile(updated);
        close();
        onNotify("Profile updated");
      }} />}
    </Surface>
  );
}

function ProfileDetail({ label, value, className = "" }: { label: string; value: string; className?: string }): JSX.Element {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm font-medium">{value || "Not provided"}</dd>
    </div>
  );
}

function EditProfileDialog({ profile, onClose, onSave }: {
  profile: CustomerProfile;
  onClose: () => void;
  onSave: (profile: CustomerProfile) => void;
}): JSX.Element {
  const id = useId();
  const [birthday, setBirthday] = useState(profile.birthday);
  const [errors, setErrors] = useState<ProfileErrors>({});

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const result = profileSchema.safeParse({ ...Object.fromEntries(new FormData(form)), birthday });
    if (result.success) {
      onSave(result.data);
      return;
    }

    const fieldErrors = z.flattenError(result.error).fieldErrors;
    setErrors(fieldErrors);
    const firstInvalid = profileFields.find(({ name }) => fieldErrors[name]);
    const input = firstInvalid && form.elements.namedItem(firstInvalid.name);
    if (input instanceof HTMLInputElement) input.focus();
  }

  return (
    <AccountPreviewDialog title="Edit Profile" description="Update your personal and contact details." onClose={onClose} onSubmit={submit} actions={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="brand" type="submit" formNoValidate>Save profile</Button>
      </>
    }>
      {profileFields.map(({ name, hint, ...field }) => {
        const fieldId = `${id}-${name}`;
        const error = errors[name]?.[0];
        const describedBy = [error && `${fieldId}-error`, hint && `${fieldId}-hint`].filter(Boolean).join(" ");

        return (
          <div key={name} className="space-y-1.5">
            <AuthField id={fieldId} name={name} {...field} defaultValue={profile[name]} required
              error={error} aria-describedby={describedBy || undefined}
              onChange={() => setErrors((current) => ({ ...current, [name]: undefined }))} />
            {hint && <p id={`${fieldId}-hint`} className="text-xs/5 text-muted">{hint}</p>}
          </div>
        );
      })}
      <div className="space-y-2">
        <label htmlFor={`${id}-birthday`} className="block text-sm font-semibold">Birthday <span className="font-normal text-muted">(optional)</span></label>
        <DatePicker id={`${id}-birthday`} value={birthday} onChange={setBirthday} max={getManilaTodayKey()}
          dateFormat="long" ariaLabel="Choose your birthday" />
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-address`} className="block text-sm font-semibold">Address <span className="font-normal text-muted">(optional)</span></label>
        <input id={`${id}-address`} name="address" autoComplete="street-address" maxLength={200} defaultValue={profile.address}
          className={inputClasses()} />
      </div>
    </AccountPreviewDialog>
  );
}

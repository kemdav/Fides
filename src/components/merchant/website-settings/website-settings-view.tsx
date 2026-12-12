"use client";

import { Button, buttonClasses } from "@/components/ui/button";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { inputClasses } from "@/components/ui/input";
import { isWebsitePhone, normalizeWebsitePhone, WEBSITE_PHONE_MAX_DIGITS, WEBSITE_PHONE_PREFIX } from "@/lib/website-phone";
import type {
  WebsiteSettingsData,
  ActiveTab,
  PreviewServiceItem,
  WebsitePreviewPage,
} from "./types";
import { deriveBrandInitials, resolveVisibilityTransition } from "./types";
import { MerchantSidebar } from "../merchant-sidebar";
import { Icon } from "@/components/admin/icon";
import { SelectField } from "@/components/ui/select-field";
import { Checkbox } from "@/components/ui/checkbox";
import {
  PageContent,
  PageHeading,
  StatusPill,
  Surface,
} from "@/components/admin/primitives";
import { ColorPickerField } from "@/components/ui/color-picker-field";
import { storefrontUrl, useStorefrontOrigin } from "@/lib/tenant/use-storefront-origin";
import { WEBSITE_COLOR_PRESETS } from "./website-color-presets";
import {
  suggestLogoPalettes,
  type LogoPaletteSuggestion,
} from "./logo-palette";
import { ConnectDomainModal, WaitingDnsModal } from "./dns-modals";
import { ChangeAddressModal } from "./address-modals";
import {
  ShareWebsiteModal,
  PublishReviewModal,
  PublishedModal,
  DraftSavedModal,
  DiscardModal,
} from "./status-modals";
import { BrandInitialsModal } from "./brand-initials-modal";
import { LivePreviewModal } from "./live-preview-modal";
import { openWebsitePreview } from "./website-preview-session";
import type { Review } from "@/components/reviews/review-data";
import { CustomerReviewsSettings } from "./customer-reviews-settings";
import { defaultReviewDisplay } from "@/lib/validations/review-display";
import { WebsitePhotoUpload } from "./website-photo-upload";
import { AboutPageFields } from "./about-page-fields";
import { ContactLocationPicker } from "./contact-location-picker";
import { StorefrontPreviewFrame } from "./storefront-preview-frame";
import { BrandingTourButton, useBrandingTour } from "@/features/tutorial/branding-tour";
import type { TourProgress } from "@/features/tutorial/model";
import {
  saveWebsiteDraftAction,
  publishWebsiteSettingsAction,
  discardWebsiteDraftAction,
  uploadTenantMediaAction,
} from "@/app/actions/website-settings";
import {
  aboutPhotoFields,
  contactPageFields,
  contactWeekdays,
  COVER_PHOTO_REQUIRED,
  validateWebsiteAsset,
} from "@/lib/validations/website-settings";
import type { AboutPageContent, AboutPhotoAssetType, ContactOpeningHour, ContactPageContent, ContactWeekday, WebsiteAssetType } from "@/lib/validations/website-settings";
import {
  DEFAULT_BRAND_COLORS,
  getBrandBadgeStyle,
  STOREFRONT_GOOGLE_FONTS_HREF,
} from "@/lib/brand-colors";
import { useTenantBranding } from "@/providers/tenant-branding";
import { Switch } from "@/components/ui/switch";
import { PlanUpgradeNotice } from "@/components/merchant/plan-upgrade-notice";
import { PhoneCollapse } from "@/components/ui/phone-collapse";
import { domainVerificationToken } from "@/lib/tenant/domain-dns";

function formatOpeningDayRange(days: readonly ContactWeekday[]): string {
  const selectedDays = contactWeekdays.filter((day) => days.includes(day));
  const ranges: string[] = [];
  const firstDay = selectedDays[0];
  if (!firstDay) return "";
  let start: ContactWeekday = firstDay;
  let previous: ContactWeekday = firstDay;

  for (const day of selectedDays.slice(1)) {
    const previousIndex = contactWeekdays.indexOf(previous);
    if (contactWeekdays.indexOf(day) !== previousIndex + 1) {
      ranges.push(start === previous ? start : `${start} – ${previous}`);
      start = day;
    }
    previous = day;
  }
  ranges.push(start === previous ? start : `${start} – ${previous}`);
  return ranges.join(", ");
}

function getLegacyOpeningHours(
  form: Pick<WebsiteSettingsData, "hoursMonFri" | "hoursSat" | "hoursSun">,
): ContactOpeningHour[] {
  const schedules: ContactOpeningHour[] = [];
  contactWeekdays.forEach((day, index) => {
    const hours = index < 5 ? form.hoursMonFri : index === 5 ? form.hoursSat : form.hoursSun;
    const isClosed = hours.trim().toLowerCase() === "closed";
    const match = hours.match(/^(\d{1,2}):(\d{2})\s*([ap]m)\s*[–-]\s*(\d{1,2}):(\d{2})\s*([ap]m)$/i);
    const parseTime = (hour: string, minute: string, period: string): string => {
      const parsedHour = Number(hour) % 12 + (period.toLowerCase() === "pm" ? 12 : 0);
      return `${String(parsedHour).padStart(2, "0")}:${minute}`;
    };
    const openingHour: ContactOpeningHour = {
      id: day.toLowerCase(),
      days: [day],
      opensAt: match ? parseTime(match[1], match[2], match[3]) : "09:00",
      closesAt: match ? parseTime(match[4], match[5], match[6]) : "18:00",
      isClosed,
      ...(!isClosed && !match && hours.trim() ? { customHours: hours.trim() } : {}),
    };
    const previous = schedules[schedules.length - 1];
    if (
      previous &&
      previous.opensAt === openingHour.opensAt &&
      previous.closesAt === openingHour.closesAt &&
      previous.isClosed === openingHour.isClosed &&
      previous.customHours === openingHour.customHours
    ) {
      previous.days.push(day);
    } else {
      schedules.push(openingHour);
    }
  });
  return schedules;
}

const TYPOGRAPHY_OPTIONS = [
  { value: "Ovo + Mulish", label: "Ovo + Mulish" },
  { value: "Playfair + Inter", label: "Playfair + Inter" },
  {
    value: "Cormorant + Plus Jakarta Sans",
    label: "Cormorant + Plus Jakarta Sans",
  },
  { value: "DM Serif + Montserrat", label: "DM Serif + Montserrat" },
  { value: "Lora + Source Sans 3", label: "Lora + Source Sans 3" },
];

const INITIAL_SETTINGS: WebsiteSettingsData = {
  businessName: "Bella Vita Salon & Spa",
  logoInitials: "BV",
  typography: "Ovo + Mulish",
  ...DEFAULT_BRAND_COLORS,

  headline: "A little time for yourself.",
  supportingMessage:
    "Thoughtful care, experienced specialists, and effortless booking.",
  coverPhotoName: "",
  showFeaturedServices: true,
  showContactDetails: true,

  businessCategory: "Beauty & wellness",
  about: "Thoughtful hair, skin, and wellness care in a calm, welcoming space.",
  businessEmail: "hello@bellavita.ph.com",
  phoneNumber: "+639876543212",
  instagram: "instagram.com/bellavita.example",

  streetAddress: "142 Leviste Street, Salcedo Village ggdre",
  cityProvince: "Makati, Metro Manila fgfgf",
  postalCode: "1227",
  hoursMonFri: "9:00 AM – 6:00 PM",
  hoursSat: "10:00 AM – 5:00 PM",
  hoursSun: "Closed",
  timeZone: "Asia/Manila (UTC+08:00)",
  showOpeningHours: true,
  contactPage: {
    heroHeading: "A little conversation.\nA little more care.",
    heroDescription: "Have a question about our services or your visit? Tell us what's on your mind. We're here to help you find the care that feels right for you.",
    detailsHeading: "Contact Information",
    detailsDescription: "",
    ctaHeading: "Ready for a little time for yourself?",
    ctaDescription: "No need to send an enquiry to book. Explore our services, see prices and durations, and choose a time that works for you.",
  },

  subdomain: "bellavita",
  customDomain: "www.bellavita.example",
  isDomainVerified: false,
  isPublished: true,

  pageTitle: "Bella Vita Salon & Spa | Beauty & Wellness in Cebu",
  metaDescription:
    "Refresh your look and recharge at Bella Vita in Cebu. Explore hair, skin, and wellness services, and book your next appointment online.",
  allowIndexing: true,
  socialTitle: "Your next moment of care starts here.",
  socialDescription:
    "Explore Bella Vita services and book a little time for yourself.",
  socialImageUrl: "",
  socialImageName: "",
};

// Shared field & section header classes
const fieldInput =
  "h-11 w-full min-w-0 rounded-lg border border-outline bg-white px-3 text-sm text-ink placeholder:text-glyph focus:border-burnt focus:outline-none focus:ring-2 focus:ring-focus transition-shadow disabled:bg-mist disabled:text-muted disabled:cursor-not-allowed";

const fieldTextarea =
  "w-full min-w-0 rounded-lg border border-outline bg-white px-3 py-2.5 text-sm text-ink placeholder:text-glyph focus:border-burnt focus:outline-none focus:ring-2 focus:ring-focus transition-shadow leading-relaxed disabled:bg-mist disabled:text-muted disabled:cursor-not-allowed";

const sectionTitle = "text-base font-semibold leading-6 text-ink";
const sectionSubtitle = "mt-1 text-xs leading-relaxed text-muted";

interface WebsiteSettingsViewProps {
  initialData?: Partial<WebsiteSettingsData>;
  initialDraft?: Partial<WebsiteSettingsData> | null;
  tenantSlug: string;
  tenantId: string;
  basePath?: string;
  canEdit?: boolean;
  customDomainAllowed?: boolean;
  isPublished?: boolean;
  previewServices?: PreviewServiceItem[];
  publishedReviews: Review[];
  customDomainToken?: string;
  userName: string;
  userEmail: string;
  userRole: string;
  /** the owner's saved place in the branding guide. null opens it the first time they see the branding tab */
  brandingTour?: TourProgress | null;
}

export function WebsiteSettingsView({
  initialData,
  initialDraft = null,
  tenantSlug,
  tenantId,
  basePath,
  canEdit = true,
  customDomainAllowed = true,
  isPublished = true,
  previewServices = [],
  publishedReviews,
  customDomainToken,
  userName,
  userEmail,
  userRole,
  brandingTour = null,
}: WebsiteSettingsViewProps) {
  const router = useRouter();
  const branding = useTenantBranding();
  const brandingGuide = useBrandingTour({ tenantId, saved: brandingTour });

  // Load Google Fonts for all 5 typography pairings once for live preview
  React.useEffect(() => {
    const linkId = "fides-preview-google-fonts";
    if (document.getElementById(linkId)) return;
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href = STOREFRONT_GOOGLE_FONTS_HREF;
    document.head.appendChild(link);
  }, []);

  // Live published state
  const [savedSettings, setSavedSettings] = React.useState<WebsiteSettingsData>(
    {
      ...INITIAL_SETTINGS,
      isPublished,
      ...(tenantSlug ? { subdomain: tenantSlug } : {}),
      ...initialData,
      phoneNumber: normalizeWebsitePhone(initialData?.phoneNumber ?? INITIAL_SETTINGS.phoneNumber),
    },
  );

  // Current draft state (hydrates from saved draft if present)
  const [form, setForm] = React.useState<WebsiteSettingsData>(() => ({
    ...INITIAL_SETTINGS,
    isPublished,
    ...(tenantSlug ? { subdomain: tenantSlug } : {}),
    ...initialData,
    ...(initialDraft ?? {}),
    phoneNumber: normalizeWebsitePhone(initialDraft?.phoneNumber ?? initialData?.phoneNumber ?? INITIAL_SETTINGS.phoneNumber),
  }));
  const contactOpeningHours: ContactOpeningHour[] =
    form.contactPage?.openingHours ?? getLegacyOpeningHours(form);

  const phoneId = React.useId();
  const phoneInvalid = !isWebsitePhone(form.phoneNumber);
  const phoneDigits = form.phoneNumber.replace(/^\+63/, "").replace(/[^0-9]/g, "");
  const origin = useStorefrontOrigin();
  const websiteUrl = storefrontUrl(origin, form.subdomain);
  const liveWebsiteUrl = storefrontUrl(origin, tenantSlug ?? savedSettings.subdomain);
  // a domain connected before a downgrade can still be changed back or removed
  const canUseDomain = canEdit && (customDomainAllowed || Boolean(savedSettings.customDomain));
  const [hasSavedDraft, setHasSavedDraft] = React.useState<boolean>(
    Boolean(initialDraft),
  );
  const [activeTab, setActiveTab] = React.useState<ActiveTab>("branding");
  const [previewDevice, setPreviewDevice] = React.useState<
    "desktop" | "mobile"
  >("desktop");

  const hasChanges = React.useMemo(() => {
    return (
      hasSavedDraft || JSON.stringify(form) !== JSON.stringify(savedSettings)
    );
  }, [form, savedSettings, hasSavedDraft]);

  // Modals state
  const [isConnectDomainOpen, setIsConnectDomainOpen] = React.useState(false);
  const [isWaitingDnsOpen, setIsWaitingDnsOpen] = React.useState(false);
  const [isChangeAddressOpen, setIsChangeAddressOpen] = React.useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = React.useState(false);
  const [isPublishReviewOpen, setIsPublishReviewOpen] = React.useState(false);
  const [isPublishedOpen, setIsPublishedOpen] = React.useState(false);
  const [isDraftSavedOpen, setIsDraftSavedOpen] = React.useState(false);
  const [isDiscardOpen, setIsDiscardOpen] = React.useState(false);
  const [isInitialsModalOpen, setIsInitialsModalOpen] = React.useState(false);
  const [previewFallbackPage, setPreviewFallbackPage] = React.useState<WebsitePreviewPage | null>(null);
  const [linkCopiedToast, setLinkCopiedToast] = React.useState(false);
  const [copyLinkError, setCopyLinkError] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const [localLogoPreviewUrl, setLocalLogoPreviewUrl] = React.useState<string | null>(null);
  const [logoSuggestion, setLogoSuggestion] = React.useState<{
    logoUrl: string;
    palettes: LogoPaletteSuggestion[] | null;
  } | null>(null);
  const [isUploadingCover, setIsUploadingCover] = React.useState(false);
  const [isUploadingHomepageAbout, setIsUploadingHomepageAbout] = React.useState(false);
  const [isUploadingContactHero, setIsUploadingContactHero] = React.useState(false);
  const [isUploadingSocial, setIsUploadingSocial] = React.useState(false);
  const [uploadingAboutPhoto, setUploadingAboutPhoto] = React.useState<AboutPhotoAssetType | null>(null);
  const isUploadingMedia = isUploadingLogo || isUploadingCover || isUploadingHomepageAbout || isUploadingContactHero || isUploadingSocial || uploadingAboutPhoto !== null;
  const [isSavingDraft, setIsSavingDraft] = React.useState(false);
  const [saveDraftError, setSaveDraftError] = React.useState<string | null>(
    null,
  );
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [lastPublishedState, setLastPublishedState] = React.useState<boolean>(isPublished);
  const [publishError, setPublishError] = React.useState<string | null>(null);

  const pendingLogoUpload = React.useRef<File | null>(null);
  const logoInputRef = React.useRef<HTMLInputElement | null>(null);
  const socialInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!localLogoPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(localLogoPreviewUrl);
    };
  }, [localLogoPreviewUrl]);

  const handleChange = <K extends keyof WebsiteSettingsData>(
    key: K,
    val: WebsiteSettingsData[K],
  ) => {
    if (!canEdit) return;
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updateAboutPage = (patch: Partial<AboutPageContent>) => {
    if (!canEdit) return;
    setForm((previous) => ({ ...previous, aboutPage: { ...previous.aboutPage, ...patch } }));
  };

  const updateContactPage = (patch: Partial<ContactPageContent>) => {
    if (!canEdit) return;
    setForm((previous) => ({ ...previous, contactPage: { ...previous.contactPage, ...patch } }));
  };

  const updateContactOpeningHour = (index: number, patch: Partial<ContactOpeningHour>) => {
    const openingHour = contactOpeningHours[index];
    if (!canEdit || !openingHour) return;
    updateContactPage({
      openingHours: contactOpeningHours.map((current, currentIndex) =>
        currentIndex === index ? { ...current, ...patch } : current,
      ),
    });
  };

  const addContactOpeningHour = () => {
    const day = contactWeekdays.find((candidate) =>
      !contactOpeningHours.some((openingHour) => openingHour.days.includes(candidate)),
    );
    if (day) {
      updateContactPage({
        openingHours: [
          ...contactOpeningHours,
          { id: crypto.randomUUID(), days: [day], opensAt: "09:00", closesAt: "18:00", isClosed: false },
        ],
      });
      return;
    }
    const scheduleToSplit = [...contactOpeningHours].reverse().find((schedule) => schedule.days.length > 1);
    const splitDay = scheduleToSplit?.days[scheduleToSplit.days.length - 1];
    if (!scheduleToSplit || !splitDay) return;
    updateContactPage({
      openingHours: [
        ...contactOpeningHours.map((schedule) =>
          schedule.id === scheduleToSplit.id
            ? { ...schedule, days: schedule.days.filter((scheduleDay) => scheduleDay !== splitDay) }
            : schedule,
        ),
        { ...scheduleToSplit, id: crypto.randomUUID(), days: [splitDay] },
      ],
    });
  };

  const handleRemoveLogo = () => {
    if (!canEdit || isUploadingLogo) return;
    pendingLogoUpload.current = null;
    setLocalLogoPreviewUrl(null);
    handleChange("logoUrl", "");
    setLogoSuggestion(null);
  };

  const handleFileUpload = async (
    file: File,
    assetType: WebsiteAssetType,
  ) => {
    if (!canEdit || isUploadingMedia || isSavingDraft || isPublishing) return;
    const issue = validateWebsiteAsset(file, assetType);
    if (issue) {
      setUploadError(issue);
      return;
    }

    if (assetType === "logo") {
      if (isUploadingLogo) return;
      pendingLogoUpload.current = file;
      setLocalLogoPreviewUrl(URL.createObjectURL(file));
      setIsUploadingLogo(true);
    } else if (assetType === "cover") setIsUploadingCover(true);
    else if (assetType === "homepage-about") setIsUploadingHomepageAbout(true);
    else if (assetType === "contact-hero") setIsUploadingContactHero(true);
    else if (assetType === "social") setIsUploadingSocial(true);
    else setUploadingAboutPhoto(assetType);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("assetType", assetType);

      const res = await uploadTenantMediaAction(formData, tenantId);
      if (assetType === "logo" && pendingLogoUpload.current !== file) return;
      if (res.success && res.data) {
        if (assetType === "logo") {
          handleChange("logoUrl", res.data.url);
          setLocalLogoPreviewUrl(null);
          const palettes = await suggestLogoPalettes(file);
          if (pendingLogoUpload.current !== file) return;
          setLogoSuggestion({ logoUrl: res.data.url, palettes });
        } else if (assetType === "cover") {
          handleChange("coverPhotoName", res.data.filename);
          handleChange("coverPhotoUrl", res.data.url);
        } else if (assetType === "homepage-about") {
          handleChange("homepageAboutPhotoUrl", res.data.url);
        } else if (assetType === "contact-hero") {
          updateContactPage({ heroPhotoUrl: res.data.url });
        } else if (assetType === "social") {
          handleChange("socialImageName", res.data.filename);
          handleChange("socialImageUrl", res.data.url);
        } else {
          updateAboutPage({ [aboutPhotoFields[assetType].url]: res.data.url });
        }
      } else if (!res.success) {
        if (assetType === "logo") setLocalLogoPreviewUrl(null);
        setUploadError(res.error || "Upload failed");
      }
    } catch (err: unknown) {
      if (assetType === "logo" && pendingLogoUpload.current !== file) return;
      if (assetType === "logo") setLocalLogoPreviewUrl(null);
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload file",
      );
    } finally {
      if (assetType === "logo") {
        pendingLogoUpload.current = null;
        setIsUploadingLogo(false);
      } else if (assetType === "cover") setIsUploadingCover(false);
      else if (assetType === "homepage-about") setIsUploadingHomepageAbout(false);
      else if (assetType === "contact-hero") setIsUploadingContactHero(false);
      else if (assetType === "social") setIsUploadingSocial(false);
      else setUploadingAboutPhoto(null);
    }
  };

  const handleMediaInput = (event: React.ChangeEvent<HTMLInputElement>, assetType: WebsiteAssetType) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void handleFileUpload(file, assetType);
  };

  const handleConfirmAddress = (newSubdomain: string) => {
    setForm((prev) => ({ ...prev, subdomain: newSubdomain }));
    setIsChangeAddressOpen(false);
  };

  const handleCopyLink = async () => {
    setCopyLinkError(false);
    try {
      await navigator.clipboard.writeText(storefrontUrl(window.location.origin, form.subdomain));
      setLinkCopiedToast(true);
      setTimeout(() => setLinkCopiedToast(false), 2200);
    } catch {
      setCopyLinkError(true);
    }
  };

  const handleSaveDraft = async () => {
    if (!canEdit || isUploadingMedia) return;
    setIsSavingDraft(true);
    setSaveDraftError(null);
    try {
      const res = await saveWebsiteDraftAction(form, tenantId);
      if (!res.success) {
        setSaveDraftError(res.error || "Failed to save draft.");
        return;
      }
      setHasSavedDraft(true);
      setIsDraftSavedOpen(true);
    } catch (err: unknown) {
      setSaveDraftError(
        err instanceof Error ? err.message : "Failed to save draft.",
      );
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleVisibilityChange = () => {
    if (!canEdit) return;
    handleChange("isPublished", !form.isPublished);
  };

  const handlePublish = async () => {
    if (!canEdit || isUploadingMedia) return;
    setIsPublishing(true);
    setPublishError(null);
    try {
      const res = await publishWebsiteSettingsAction(form, tenantId);
      if (!res.success) {
        setPublishError(res.error || "Failed to publish settings.");
        return;
      }
      const publishedSubdomain = res.data?.subdomain ?? form.subdomain;
      setSavedSettings({ ...form, subdomain: publishedSubdomain });
      setLastPublishedState(form.isPublished);
      branding?.notifyPublished();
      setHasSavedDraft(false);
      setIsPublishReviewOpen(false);
      if (tenantSlug && publishedSubdomain !== tenantSlug) {
        router.replace(`/${publishedSubdomain}/dashboard/settings/website`);
      } else {
        setIsPublishedOpen(true);
        router.refresh();
      }
    } catch (err: unknown) {
      setPublishError(
        err instanceof Error ? err.message : "Failed to publish settings.",
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleClosePublished = () => {
    setIsPublishedOpen(false);
  };

  const handleDiscard = async () => {
    if (!canEdit || isUploadingMedia) return;
    pendingLogoUpload.current = null;
    setLocalLogoPreviewUrl(null);
    setLogoSuggestion(null);
    setForm(savedSettings);
    setHasSavedDraft(false);
    await discardWebsiteDraftAction(tenantId);
    setIsDiscardOpen(false);
  };

  const activeLogoUrl = localLogoPreviewUrl || form.logoUrl || "";
  const previewForm = React.useMemo(
    () => (localLogoPreviewUrl ? { ...form, logoUrl: localLogoPreviewUrl } : form),
    [form, localLogoPreviewUrl],
  );
  const brandBadgeStyle = React.useMemo(
    () => getBrandBadgeStyle(savedSettings.mainColor, savedSettings.accentColor, form.typography),
    [savedSettings.accentColor, savedSettings.mainColor, form.typography],
  );
  const displayInitials =
    form.logoInitials.trim() || deriveBrandInitials(form.businessName);

  const currentLogoSuggestion =
    logoSuggestion?.logoUrl === form.logoUrl ? logoSuggestion : null;
  const suggestedPalettes = currentLogoSuggestion?.palettes;

  const resolvedCoverImage = form.coverPhotoUrl?.trim();
  const coverPhotoMissing = form.isPublished && !resolvedCoverImage;
  const resolvedSocialImage = form.socialImageUrl || resolvedCoverImage;
  const isMobilePreview = previewDevice === "mobile";

  const isLive = savedSettings.isPublished;
  const visibilityTransition = resolveVisibilityTransition(isLive, form.isPublished);

  const tabs: { id: ActiveTab; label: string }[] = [
    { id: "branding", label: "Branding & Landing Page" },
    { id: "about-page", label: "About Us" },
    { id: "contact-page", label: "Contact Us" },
    { id: "website-address", label: "Website Address" },
    { id: "search-sharing", label: "Search & Sharing" },
  ];

  const showAboutPreview = activeTab === "about-page";
  const previewPage: WebsitePreviewPage = showAboutPreview
    ? "about"
    : activeTab === "contact-page"
      ? "contact"
      : "home";

  function openPreview(page: WebsitePreviewPage): void {
    setPreviewFallbackPage(openWebsitePreview(previewForm, previewServices, publishedReviews, tenantSlug, page) ? null : page);
  }

  const websitePreview = (page: WebsitePreviewPage = "home") => (
    <Surface className="flex flex-col gap-4 xl:sticky xl:top-4 xl:max-h-full">
      {/* Preview header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2">
          <Icon name="settings" className="size-4 text-glyph" />
          <h2 className={sectionTitle}>
            {page === "about" ? "About page preview" : page === "contact" ? "Contact page preview" : "Website preview"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {/* Device switcher */}
          <div className="flex items-center border border-hairline rounded-lg p-0.5 bg-mist text-muted">
            {(["desktop", "mobile"] as const).map((device) => (
              <button
                key={device}
                type="button"
                onClick={() => setPreviewDevice(device)}
                className={`p-1 rounded transition-colors ${previewDevice === device ? "bg-powder text-burnt" : "hover:text-ink"}`}
                aria-pressed={previewDevice === device}
                aria-label={`${device} view`}
              >
                {device === "desktop" ? (
                  <Icon name="monitor" className="size-3.5" />
                ) : (
                  <Icon name="smartphone" className="size-3.5" />
                )}
              </button>
            ))}
          </div>
          <span className="inline-flex items-center rounded-md bg-warn-bg px-2 py-1 text-xs font-semibold leading-[18px] text-warn-fg whitespace-nowrap">
            Draft preview
          </span>
        </div>
      </div>

      {/* Browser URL bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-mist border border-hairline text-xs font-mono text-body">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Icon name="globe" className="size-3.5 text-glyph shrink-0" />
          <span className="truncate">
            {page === "home" ? websiteUrl : `${websiteUrl}/${page}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => openPreview(page)}
          className="text-glyph hover:text-ink shrink-0 transition-colors"
          aria-label="Open in full preview"
        >
          <Icon name="external-link" className="size-3.5" />
        </button>
      </div>

      {/* 1:1 live storefront preview frame */}
      <StorefrontPreviewFrame
        key={page}
        data={previewForm}
        slug={tenantSlug}
        services={previewServices}
        reviews={publishedReviews}
        device={previewDevice}
        page={page}
        fitContent
        displayHeight={page === "home" ? (isMobilePreview ? 520 : 460) : (isMobilePreview ? 740 : 680)}
        className={isMobilePreview ? "mx-auto max-w-[290px] shadow-md" : undefined}
      />

      <p className="text-xs text-muted flex shrink-0 items-center gap-1.5 pt-1">
        <Icon name="check" className="w-3.5 h-3.5 shrink-0 text-glyph" />
        <span>
          Only you can see these updates until you publish.
        </span>
      </p>
    </Surface>
  );

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-powder text-ink lg:flex-row">
      {/* Toast notifications */}
      {linkCopiedToast && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 bg-ink text-white px-4 py-2.5 rounded-[10px] shadow-xl flex items-center gap-2 text-xs font-medium max-w-md">
          <Icon name="check" className="w-4 h-4 shrink-0 text-mint" />
          <span>Website link copied to clipboard</span>
        </div>
      )}

      {uploadError && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 bg-danger text-white px-4 py-2.5 rounded-[10px] shadow-xl flex items-center gap-2 text-xs font-medium max-w-md">
          <Icon name="alert" className="w-4 h-4 shrink-0 text-white" />
          <span className="flex-1 min-w-0 break-words">{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="ml-2 shrink-0 font-bold hover:opacity-80"
          >
            ×
          </button>
        </div>
      )}

      {saveDraftError && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto z-50 bg-danger text-white px-4 py-2.5 rounded-[10px] shadow-xl flex items-center gap-2 text-xs font-medium max-w-md">
          <Icon name="alert" className="w-4 h-4 shrink-0 text-white" />
          <span className="flex-1 min-w-0 break-words">{saveDraftError}</span>
          <button
            type="button"
            onClick={() => setSaveDraftError(null)}
            className="ml-2 shrink-0 font-bold hover:opacity-80"
          >
            ×
          </button>
        </div>
      )}

      {/* Sidebar */}
      <MerchantSidebar
        businessName={
          savedSettings.businessName || form.businessName || "Bella Vita"
        }
        userName={userName}
        userEmail={userEmail}
        userRole={userRole}
        basePath={basePath ?? (tenantSlug ? `/${tenantSlug}` : "")}
      />

      {/* Main content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <PageContent>
          {/* Page Heading */}
          <PageHeading
            title="Website Settings"
            description="Set your logo, colors and storefront content. Preview your changes before publishing."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {isLive && tenantSlug ? (
                  <Link
                    href={liveWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses({ variant: "brand-outline", size: "form" })}
                  >
                    View live site
                  </Link>
                ) : null}
                <Button
                  variant="secondary"
                  size="form"
                  className="gap-2"
                  onClick={() => openPreview(previewPage)}
                >
                  <Icon name="eye" className="w-3.5 h-3.5" />
                  Preview website
                </Button>
              </div>
            }
          />

          {previewFallbackPage && (
            <LivePreviewModal isOpen onClose={() => setPreviewFallbackPage(null)} data={previewForm}
              slug={tenantSlug} services={previewServices} reviews={publishedReviews} page={previewFallbackPage} />
          )}

          {/* Website Visibility Status & Toggle */}
          <Surface data-tutorial-target="website-controls" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className={sectionTitle}>Public website visibility</h2>
                <span role="status" className="inline-flex flex-wrap items-center gap-2">
                  <StatusPill tone={isLive ? "success" : "neutral"} className="gap-1.5">
                    <span
                      aria-hidden
                      className={`size-1.5 rounded-full ${isLive ? "bg-success" : "bg-glyph"}`}
                    />
                    {isLive ? "Website is live" : "Website is offline"}
                  </StatusPill>
                  {visibilityTransition === "going-offline" && (
                    <StatusPill tone="warning">
                      Pending: Going offline
                    </StatusPill>
                  )}
                  {visibilityTransition === "going-online" && (
                    <StatusPill tone="info">
                      Pending: Going live
                    </StatusPill>
                  )}
                </span>
              </div>
              <p className={sectionSubtitle}>
                {visibilityTransition === "going-offline" ? (
                  <>
                    Your storefront at{" "}
                    <span className="wrap-anywhere font-mono font-medium text-ink">
                      {liveWebsiteUrl}
                    </span>{" "}
                    stays live until you click Publish changes. Publishing will
                    take it offline and pause customer visits and bookings.
                  </>
                ) : visibilityTransition === "going-online" ? (
                  <>
                    Your storefront is currently offline. Click Publish changes
                    to make{" "}
                    <span className="wrap-anywhere font-mono font-medium text-ink">
                      {websiteUrl}
                    </span>{" "}
                    live to customers.
                  </>
                ) : isLive ? (
                  <>
                    Customers can visit{" "}
                    <span className="wrap-anywhere font-mono font-medium text-ink">
                      {liveWebsiteUrl}
                    </span>
                    , browse services, and book appointments online.
                  </>
                ) : (
                  "Your storefront is hidden from visitors. Turn public access on and publish changes when you’re ready to accept online bookings."
                )}
              </p>
            </div>

            {canEdit ? (
              <div className="flex min-h-11 shrink-0 items-center justify-between gap-4 rounded-lg border border-hairline bg-mist px-3.5 py-2 sm:justify-end">
                <label
                  htmlFor="website-visibility-switch"
                  className="cursor-pointer select-none text-xs font-semibold text-ink"
                >
                  Public access
                </label>
                <Switch
                  id="website-visibility-switch"
                  label="Public website visibility"
                  checked={form.isPublished}
                  disabled={isPublishing || isSavingDraft}
                  onChange={handleVisibilityChange}
                />
              </div>
            ) : null}
          </Surface>

          {/* Staff View-Only Banner */}
          {!canEdit && (
            <div className="rounded-xl border border-warn-fg/30 bg-warn-bg px-4 py-3 text-sm text-warn-fg flex items-start gap-2.5">
              <Icon name="alert" className="w-4 h-4 shrink-0 mt-0.5 text-warn-fg" />
              <div className="min-w-0">
                <p className="font-semibold">View-only access</p>
                <p className="text-xs text-warn-fg mt-0.5">
                  Only business owners can edit or publish website settings. You
                  can still review configurations and preview the website.
                </p>
              </div>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="-mt-1 border-b border-hairline">
            <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6 text-sm font-medium">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-3 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none ${
                    activeTab === tab.id
                      ? "border-burnt text-burnt font-semibold"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* ======================================================================
              TAB 1: BRANDING & HOMEPAGE
             ====================================================================== */}
          {activeTab === "branding" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 2xl:gap-6 items-start">
              {/* Left: Form controls */}
              <div className="xl:col-span-7 min-w-0 space-y-5">
                {/* 01 Brand identity */}
                <Surface className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className={sectionTitle}>Brand Identity</h2>
                      <p className={sectionSubtitle}>
                        Visible across your website.
                      </p>
                    </div>
                    {canEdit && <BrandingTourButton onStart={brandingGuide.start} disabled={brandingGuide.running} />}
                  </div>

                  {/* Business logo */}
                  <div data-tour="brand-logo" className="rounded-xl border border-hairline bg-mist/40 p-4">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                      onChange={(e) => handleMediaInput(e, "logo")}
                    />
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          style={activeLogoUrl ? undefined : brandBadgeStyle}
                          className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 font-display text-2xl font-bold tracking-tight shadow-sm"
                        >
                          {activeLogoUrl ? (
                            <Image
                              src={activeLogoUrl}
                              alt={`${form.businessName || "Business"} logo`}
                              fill
                              unoptimized
                              className="bg-white object-contain p-1"
                            />
                          ) : (
                            displayInitials
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-semibold text-ink">
                            Business logo
                          </span>
                          <p className="mt-0.5 text-xs text-muted">
                            {isUploadingLogo
                              ? "Uploading logo…"
                              : activeLogoUrl
                                ? `Uploaded logo active · Fallback initials: ${displayInitials}`
                                : `Using initials badge (${displayInitials})`}
                          </p>
                          <p className="mt-0.5 text-xs text-subtle">
                            PNG, JPG, SVG, or WebP · max 2 MB
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                          onClick={() => logoInputRef.current?.click()}
                        >
                          <Icon name="upload" className="size-3.5" />
                          {isUploadingLogo ? "Uploading…" : "Upload logo"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={!canEdit}
                          onClick={() => setIsInitialsModalOpen(true)}
                        >
                          <Icon name="sparkles" className="size-3.5" />
                          Initials
                        </Button>
                        {activeLogoUrl && canEdit && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={isUploadingLogo}
                            onClick={handleRemoveLogo}
                            aria-label="Remove uploaded logo"
                          >
                            <Icon name="trash" className="size-3.5 text-danger" />
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Display name & Typography */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div data-tour="brand-name" className="min-w-0">
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Business display name
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={form.businessName}
                        onChange={(e) =>
                          handleChange("businessName", e.target.value)
                        }
                        className={fieldInput}
                      />
                    </div>

                    <div data-tour="brand-typography" className="min-w-0">
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Website typography
                      </label>
                      <SelectField
                        ariaLabel="Website typography"
                        value={form.typography}
                        options={TYPOGRAPHY_OPTIONS}
                        disabled={!canEdit}
                        onChange={(val) => handleChange("typography", val)}
                      />
                    </div>
                  </div>

                  {/* Website color palette */}
                  <div data-tour="brand-colors" className="pt-1">
                    <span className="block text-xs font-semibold text-ink mb-2">
                      Website color palette
                    </span>
                    <div
                      role="status"
                      className={suggestedPalettes ? "sr-only" : undefined}
                    >
                      {canEdit && !isUploadingLogo && currentLogoSuggestion && (
                        suggestedPalettes ? (
                          "Three palettes are ready to preview."
                        ) : (
                          <p className="mb-3 text-xs text-muted">
                            No palette could be generated from this logo.
                          </p>
                        )
                      )}
                    </div>
                    {canEdit && !isUploadingLogo && suggestedPalettes && (
                      <fieldset className="mb-4 min-w-0">
                        <legend className="mb-2 text-xs font-semibold text-ink">
                          Suggested from your logo
                        </legend>
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
                          {suggestedPalettes.map(({ name, colors }) => {
                            const swatches = [
                              { label: "Main", color: colors.mainColor, width: "60%" },
                              { label: "Secondary", color: colors.secondaryColor, width: "30%" },
                              { label: "Accent", color: colors.accentColor, width: "10%" },
                            ];
                            const isApplied =
                              colors.mainColor.toUpperCase() === form.mainColor.toUpperCase() &&
                              colors.secondaryColor.toUpperCase() === form.secondaryColor.toUpperCase() &&
                              colors.accentColor.toUpperCase() === form.accentColor.toUpperCase();

                            return (
                              <button
                                key={name}
                                type="button"
                                aria-pressed={isApplied}
                                onClick={() =>
                                  setForm((previous) => ({ ...previous, ...colors }))
                                }
                                className="flex min-w-0 flex-col gap-2 rounded-[10px] border border-hairline bg-white p-3 text-left transition-colors hover:border-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-pressed:border-burnt aria-pressed:bg-brand-tint"
                              >
                                <span className="text-xs font-semibold text-ink">
                                  {name}
                                </span>
                                <span className="flex h-7 w-full overflow-hidden rounded-md border border-black/10">
                                  {swatches.map(({ label, color, width }) => (
                                    <span
                                      key={label}
                                      title={label + " " + color}
                                      style={{ backgroundColor: color, width }}
                                    >
                                      <span className="sr-only">
                                        {label} {color}
                                      </span>
                                    </span>
                                  ))}
                                </span>
                                <span aria-hidden="true" className="text-xs font-semibold text-burnt">
                                  {isApplied ? "In use" : "Use palette"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-3">
                      {([
                        { type: "main", field: "mainColor", label: "Primary", description: "Backgrounds" },
                        { type: "secondary", field: "secondaryColor", label: "Secondary", description: "Sections & cards" },
                        { type: "accent", field: "accentColor", label: "Accent", description: "Buttons & links" },
                      ] as const).map(({ type, field, label, description }) => (
                        <ColorPickerField
                          key={type}
                          label={label}
                          description={description}
                          value={form[field]}
                          onChange={(color) => handleChange(field, color)}
                          presets={WEBSITE_COLOR_PRESETS[type].presets}
                          disabled={!canEdit}
                        />
                      ))}
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden flex my-3 border border-black/5">
                      <div
                        style={{
                          width: "60%",
                          backgroundColor: form.mainColor,
                        }}
                      />
                      <div
                        style={{
                          width: "30%",
                          backgroundColor: form.secondaryColor,
                        }}
                      />
                      <div
                        style={{
                          width: "10%",
                          backgroundColor: form.accentColor,
                        }}
                      />
                    </div>
                    <p className="text-xs text-muted">
                      Use 60% Main for backgrounds, 30% Secondary for supporting
                      sections, and 10% Accent for key actions. Text on
                      your colors switches between dark and light so it stays
                      readable.
                    </p>
                  </div>
                </Surface>

                {/* 02 Homepage content */}
                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Homepage Content</h2>
                    <p className={sectionSubtitle}>
                      Set the headline, supporting message, and hero imagery on
                      your storefront.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Headline
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={form.headline}
                      onChange={(e) => handleChange("headline", e.target.value)}
                      className={fieldInput}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Supporting message
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={form.supportingMessage}
                      onChange={(e) =>
                        handleChange("supportingMessage", e.target.value)
                      }
                      className={fieldTextarea}
                    />
                  </div>

                  <div className="pt-1 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                    <div className="min-w-0 md:col-span-6">
                      <WebsitePhotoUpload
                        id="homepage-cover-photo"
                        label="Cover photo (required)"
                        url={resolvedCoverImage}
                        hint="PNG, JPEG, or WebP. Recommended size: 1600 ? 900."
                        disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                        uploading={isUploadingCover}
                        onSelect={(file) => { void handleFileUpload(file, "cover"); }}
                        stretch
                      />
                    </div>

                    <div className="min-w-0 md:col-span-6">
                      <WebsitePhotoUpload
                        id="homepage-about-photo"
                        label="About section photo"
                        url={form.homepageAboutPhotoUrl ?? undefined}
                        hint="PNG, JPEG, or WebP up to 3 MB. Uses the cover photo when empty."
                        disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                        uploading={isUploadingHomepageAbout}
                        onSelect={(file) => { void handleFileUpload(file, "homepage-about"); }}
                        onRemove={() => handleChange("homepageAboutPhotoUrl", null)}
                        fixedPreviewHeight
                      />
                    </div>

                    {/* Toggles */}
                    <div className="md:col-span-12 space-y-3 min-w-0">
                      {[
                        {
                          key: "showFeaturedServices" as const,
                          label: "Show featured services",
                          desc: "Help visitors find their next appointment.",
                        },
                        {
                          key: "showContactDetails" as const,
                          label: "Show contact details",
                          desc: "Display your business email and phone.",
                        },
                      ].map(({ key, label, desc }) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-ink block">
                              {label}
                            </span>
                            <span className="text-xs text-muted block">
                              {desc}
                            </span>
                          </div>
                          <Switch
                            checked={form[key]}
                            disabled={!canEdit}
                            label={label}
                            onChange={() => handleChange(key, !form[key])}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </Surface>
                <CustomerReviewsSettings
                  display={form.reviewDisplay ?? defaultReviewDisplay}
                  approved={publishedReviews}
                  disabled={!canEdit}
                  onChange={(display) => handleChange("reviewDisplay", display)}
                />
              </div>

              {/* Right: Website Preview */}
              <div data-tour="brand-preview" className="min-w-0 xl:relative xl:col-span-5 xl:self-stretch">
                <PhoneCollapse title="Website preview" className="xl:absolute xl:inset-0 xl:[&>div]:h-full">
                  {websitePreview(previewPage)}
                </PhoneCollapse>
              </div>
            </div>
          )}

          {/* ======================================================================
              TAB 2: CONTACT US
             ====================================================================== */}
          {activeTab === "contact-page" && (
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
              <div className="min-w-0 space-y-5 xl:col-span-7">
                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Contact page hero</h2>
                    <p className={sectionSubtitle}>
                      Customize the headline, introduction, and photo shown at the top of your Contact Us page.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Headline
                    </label>
                    <textarea
                      rows={2}
                      maxLength={200}
                      disabled={!canEdit}
                      value={form.contactPage?.heroHeading ?? "A little conversation.\nA little more care."}
                      onChange={(event) => updateContactPage({ heroHeading: event.currentTarget.value })}
                      className={fieldTextarea}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      disabled={!canEdit}
                      value={form.contactPage?.heroDescription ?? "Have a question about our services or your visit? Tell us what's on your mind. We're here to help you find the care that feels right for you."}
                      onChange={(event) => updateContactPage({ heroDescription: event.currentTarget.value })}
                      className={fieldTextarea}
                    />
                  </div>
                  <WebsitePhotoUpload
                    id="contact-page-hero-photo"
                    label="Hero photo"
                    url={form.contactPage?.heroPhotoUrl}
                    hint="PNG, JPEG, or WebP up to 3 MB. The default photo is used when no custom photo is uploaded."
                    disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                    uploading={isUploadingContactHero}
                    onSelect={(file) => { void handleFileUpload(file, "contact-hero"); }}
                    onRemove={() => updateContactPage({ heroPhotoUrl: undefined, heroPhotoAlt: undefined })}
                  />
                  <div>
                    <label htmlFor="contact-page-hero-photo-alt" className="block text-xs font-semibold text-ink mb-1.5">
                      Photo description for screen readers
                    </label>
                    <input
                      id="contact-page-hero-photo-alt"
                      type="text"
                      maxLength={200}
                      disabled={!canEdit}
                      value={form.contactPage?.heroPhotoAlt ?? ""}
                      onChange={(event) => updateContactPage({ heroPhotoAlt: event.currentTarget.value })}
                      className={fieldInput}
                    />
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Contact information</h2>
                    <p className={sectionSubtitle}>
                      Customize the information and hours shown to customers on your Contact Us page.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-details-heading" className="mb-1.5 block text-xs font-semibold text-ink">
                        Section heading
                      </label>
                      <input
                        id="contact-details-heading"
                        type="text"
                        maxLength={contactPageFields.detailsHeading.maxLength}
                        disabled={!canEdit}
                        value={form.contactPage?.detailsHeading ?? "Contact Information"}
                        onChange={(event) => updateContactPage({ detailsHeading: event.currentTarget.value })}
                        className={fieldInput}
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-details-description" className="mb-1.5 block text-xs font-semibold text-ink">
                        Section description (optional)
                      </label>
                      <input
                        id="contact-details-description"
                        type="text"
                        maxLength={contactPageFields.detailsDescription.maxLength}
                        disabled={!canEdit}
                        value={form.contactPage?.detailsDescription ?? ""}
                        onChange={(event) => updateContactPage({ detailsDescription: event.currentTarget.value })}
                        className={fieldInput}
                      />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-ink mb-1.5">
                          Business email
                        </label>
                        <input
                          type="email"
                          disabled={!canEdit}
                          value={form.businessEmail}
                          onChange={(e) =>
                            handleChange("businessEmail", e.target.value)
                          }
                          className={fieldInput}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={phoneId} className="mb-1.5 block text-xs font-semibold text-ink">
                          Phone number
                        </label>
                        <div className="relative">
                          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center border-r border-hairline pr-2 text-sm font-semibold text-muted">
                            {WEBSITE_PHONE_PREFIX}
                          </span>
                          <input
                            id={phoneId}
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            pattern="[0-9]*"
                            maxLength={WEBSITE_PHONE_MAX_DIGITS}
                            aria-describedby={phoneInvalid ? `${phoneId}-error` : undefined}
                            aria-invalid={phoneInvalid}
                            disabled={!canEdit}
                            value={phoneDigits}
                            onChange={(event) => {
                              const raw = event.currentTarget.value.trimStart();
                              if (raw.startsWith("+") && !raw.startsWith(WEBSITE_PHONE_PREFIX)) return;
                              const digits = raw.replace(/^\+63/, "").replace(/[^0-9]/g, "").slice(0, WEBSITE_PHONE_MAX_DIGITS);
                              handleChange("phoneNumber", digits ? WEBSITE_PHONE_PREFIX + digits : "");
                            }}
                            onPaste={(event) => {
                              const pasted = normalizeWebsitePhone(event.clipboardData.getData("text"));
                              if (!pasted.startsWith(WEBSITE_PHONE_PREFIX) || !isWebsitePhone(pasted)) return;
                              event.preventDefault();
                              handleChange("phoneNumber", pasted);
                            }}
                            className={`${inputClasses(phoneInvalid)} pl-14`}
                          />
                        </div>
                        {phoneInvalid && (
                          <p id={`${phoneId}-error`} className="mt-1 text-xs text-danger-dark">
                            Enter up to 10 digits after +63.
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Instagram profile
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={form.instagram}
                        onChange={(e) =>
                          handleChange("instagram", e.target.value)
                        }
                        className={fieldInput}
                      />
                    </div>
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Location</h2>
                    <p className={sectionSubtitle}>
                      Shown with your contact details on the website.
                    </p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">
                        Street address
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={form.streetAddress}
                        onChange={(e) =>
                          handleChange("streetAddress", e.target.value)
                        }
                        className={fieldInput}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-ink mb-1.5">
                          City / province
                        </label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={form.cityProvince}
                          onChange={(e) =>
                            handleChange("cityProvince", e.target.value)
                          }
                          className={fieldInput}
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-xs font-semibold text-ink mb-1.5">
                          Postal code
                        </label>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={form.postalCode}
                          onChange={(e) =>
                            handleChange("postalCode", e.target.value)
                          }
                          className={fieldInput}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-ink">Pin the business location</p>
                      <ContactLocationPicker
                        latitude={form.contactPage?.locationLatitude}
                        longitude={form.contactPage?.locationLongitude}
                        disabled={!canEdit || isSavingDraft || isPublishing}
                        onChange={({ latitude, longitude }) => updateContactPage({ locationLatitude: latitude, locationLongitude: longitude })}
                        onClear={() => updateContactPage({ locationLatitude: undefined, locationLongitude: undefined })}
                      />
                    </div>
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Opening Hours</h2>
                    <p className={sectionSubtitle}>
                      Select the days each schedule applies to, then set the
                      opening and closing times. Appointment availability
                      follows Booking settings.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {contactOpeningHours.map((openingHour, index) => {
                      const dayLabel = formatOpeningDayRange(openingHour.days) || "No days selected";
                      return (
                        <div
                          key={openingHour.id}
                          className="overflow-hidden rounded-xl border border-hairline bg-white shadow-card-sm"
                        >
                          {/* ── Header: day toggles + range label + delete ── */}
                          <div className="flex items-center gap-2 border-b border-hairline bg-mist/50 px-3 py-2.5">
                            <div
                              className="flex flex-1 flex-wrap gap-1"
                              role="group"
                              aria-label={`Days for schedule ${index + 1}`}
                            >
                              {contactWeekdays.map((day) => {
                                const isSelected = openingHour.days.includes(day);
                                // a day claimed by another row: visually dim but still clickable
                                // — toggling it on here will move it to this row via the data layer
                                const isElsewhere = !isSelected && contactOpeningHours.some(
                                  (other, otherIndex) => otherIndex !== index && other.days.includes(day),
                                );
                                return (
                                  <button
                                    key={day}
                                    type="button"
                                    disabled={!canEdit}
                                    aria-pressed={isSelected}
                                    aria-label={day}
                                    title={isElsewhere ? `Move ${day} to this schedule` : day}
                                    onClick={() => {
                                      if (isSelected) {
                                        // deselect — keep at least one day
                                        const next = openingHour.days.filter((d) => d !== day);
                                        if (next.length > 0) updateContactOpeningHour(index, { days: next });
                                      } else {
                                        // select — remove from any other row first
                                        const cleaned = contactOpeningHours.map((other, otherIndex) =>
                                          otherIndex !== index
                                            ? { ...other, days: other.days.filter((d) => d !== day) }
                                            : other,
                                        ).filter((other, otherIndex) =>
                                          otherIndex === index || other.days.length > 0,
                                        );
                                        const next = [...openingHour.days, day].sort(
                                          (a, b) => contactWeekdays.indexOf(a) - contactWeekdays.indexOf(b),
                                        );
                                        updateContactPage({
                                          openingHours: cleaned.map((other, otherIndex) =>
                                            otherIndex === index ? { ...other, days: next } : other,
                                          ),
                                        });
                                      }
                                    }}
                                    className={[
                                      "inline-flex h-7 w-8 items-center justify-center rounded-md text-xs font-semibold transition-colors",
                                      "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                                      "disabled:cursor-not-allowed disabled:opacity-40",
                                      isSelected
                                        ? "bg-burnt text-on-burnt shadow-sm"
                                        : isElsewhere
                                          ? "bg-mist text-glyph hover:bg-sky/50 hover:text-ink"
                                          : "bg-powder text-muted hover:bg-sky/60 hover:text-ink",
                                    ].join(" ")}
                                  >
                                    {day.slice(0, 2)}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Formatted range summary */}
                            <span className="hidden shrink-0 max-w-[140px] truncate text-xs font-medium text-ink sm:block">
                              {dayLabel}
                            </span>

                            {/* Delete */}
                            <button
                              type="button"
                              disabled={!canEdit}
                              aria-label={`Delete ${dayLabel} schedule`}
                              title="Delete schedule"
                              onClick={() => updateContactPage({
                                openingHours: contactOpeningHours.filter((_, i) => i !== index),
                              })}
                              className="ml-1 flex size-7 shrink-0 items-center justify-center rounded-lg text-danger-dark transition-colors hover:bg-danger-bg disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Icon name="trash" className="size-3.5" />
                            </button>
                          </div>

                          {/* ── Body: time inputs or closed state ── */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-3 py-3">
                            {openingHour.isClosed ? (
                              <span className="flex-1 rounded-lg border border-hairline bg-mist px-3 py-2 text-sm font-medium text-muted">
                                Closed all day
                              </span>
                            ) : (
                              <div className="flex flex-1 flex-wrap items-end gap-2">
                                <div className="flex min-w-[120px] flex-1 flex-col gap-1">
                                  <label
                                    htmlFor={`contact-hours-${openingHour.id}-opens`}
                                    className="text-xs font-semibold text-ink"
                                  >
                                    Opens
                                  </label>
                                  <input
                                    id={`contact-hours-${openingHour.id}-opens`}
                                    type="time"
                                    disabled={!canEdit}
                                    value={openingHour.opensAt}
                                    onChange={(e) => updateContactOpeningHour(index, { opensAt: e.currentTarget.value })}
                                    className={fieldInput}
                                  />
                                </div>
                                <span aria-hidden="true" className="mb-2.5 shrink-0 text-sm text-glyph">–</span>
                                <div className="flex min-w-[120px] flex-1 flex-col gap-1">
                                  <label
                                    htmlFor={`contact-hours-${openingHour.id}-closes`}
                                    className="text-xs font-semibold text-ink"
                                  >
                                    Closes
                                  </label>
                                  <input
                                    id={`contact-hours-${openingHour.id}-closes`}
                                    type="time"
                                    disabled={!canEdit}
                                    value={openingHour.closesAt}
                                    onChange={(e) => updateContactOpeningHour(index, { closesAt: e.currentTarget.value })}
                                    className={fieldInput}
                                  />
                                </div>
                              </div>
                            )}

                            {/* Closed checkbox — right-aligned, vertically centred with inputs */}
                            <div className="flex shrink-0 self-end pb-0.5">
                              <Checkbox
                                checked={openingHour.isClosed}
                                disabled={!canEdit}
                                label="Closed"
                                onChange={(isClosed) => updateContactOpeningHour(index, { isClosed })}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add schedule */}
                    <button
                      type="button"
                      disabled={!canEdit || contactOpeningHours.length >= contactPageFields.openingHours.maxCount}
                      onClick={addContactOpeningHour}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-burnt/40 bg-brand-tint/40 py-3 text-sm font-semibold text-burnt transition-colors hover:border-burnt/70 hover:bg-brand-tint disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Icon name="clock" className="size-4" />
                      Add hours schedule
                    </button>
                  </div>

                  <div className="border-t border-hairline pt-3">
                    <p className="text-xs text-muted">Time zone · {form.timeZone}</p>
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Closing call to action</h2>
                    <p className={sectionSubtitle}>
                      Customize the heading and message at the bottom of your Contact Us page.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="contact-cta-heading" className="mb-1.5 block text-xs font-semibold text-ink">
                      Heading
                    </label>
                    <textarea
                      id="contact-cta-heading"
                      rows={contactPageFields.ctaHeading.rows}
                      maxLength={contactPageFields.ctaHeading.maxLength}
                      disabled={!canEdit}
                      value={form.contactPage?.ctaHeading ?? "Ready for a little time for yourself?"}
                      onChange={(event) => updateContactPage({ ctaHeading: event.currentTarget.value })}
                      className={fieldTextarea}
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-cta-description" className="mb-1.5 block text-xs font-semibold text-ink">
                      Description
                    </label>
                    <textarea
                      id="contact-cta-description"
                      rows={contactPageFields.ctaDescription.rows}
                      maxLength={contactPageFields.ctaDescription.maxLength}
                      disabled={!canEdit}
                      value={form.contactPage?.ctaDescription ?? "No need to send an enquiry to book. Explore our services, see prices and durations, and choose a time that works for you."}
                      onChange={(event) => updateContactPage({ ctaDescription: event.currentTarget.value })}
                      className={fieldTextarea}
                    />
                  </div>
                </Surface>
              </div>
              <div className="order-first min-w-0 xl:relative xl:order-none xl:col-span-5 xl:self-stretch">
                <div className="xl:absolute xl:inset-0">{websitePreview("contact")}</div>
              </div>
            </div>
          )}

          {showAboutPreview && (
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
              <div className="min-w-0 xl:col-span-7">
                <AboutPageFields
                  data={form}
                  canEdit={canEdit}
                  onDescriptionChange={(value) => handleChange("about", value)}
                  onContentChange={updateAboutPage}
                  uploadDisabled={isUploadingMedia || isSavingDraft || isPublishing}
                  uploadingPhoto={uploadingAboutPhoto}
                  onPhotoUpload={handleFileUpload}
                />
              </div>
              <div className="order-first min-w-0 xl:relative xl:order-none xl:col-span-5 xl:self-stretch">
                <div className="xl:absolute xl:inset-0">{websitePreview("about")}</div>
              </div>
            </div>
          )}

          {/* ======================================================================
              TAB 3: WEBSITE ADDRESS
             ====================================================================== */}
          {activeTab === "website-address" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7 min-w-0 space-y-5">
                <Surface className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className={sectionTitle}>Website Address</h2>
                      <p className={sectionSubtitle}>
                        Share this address with customers so they can book
                        directly.
                      </p>
                    </div>
                    <StatusPill tone={isLive ? "success" : "neutral"} className="gap-1.5 shrink-0">
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${isLive ? "bg-success" : "bg-glyph"}`}
                      />
                      {isLive ? "Live · Secure HTTPS" : "Offline · Secure HTTPS"}
                    </StatusPill>
                  </div>

                  <div className="rounded-lg border border-hairline bg-mist p-4 space-y-3">
                    <span className="text-xs font-semibold text-ink block">
                      Fides website address
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-hairline rounded-lg px-3 py-2 font-mono text-sm text-ink">
                      <span className="min-w-0 wrap-anywhere">
                        {websiteUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="inline-flex items-center gap-1 shrink-0 text-xs text-muted hover:text-ink font-sans transition-colors"
                      >
                        <Icon name="copy" className="w-3.5 h-3.5" />
                        <span>Copy link</span>
                      </button>
                    </div>
                    {copyLinkError && (
                      <p role="alert" className="text-xs text-danger-dark">Couldn&apos;t copy the link. You can select and copy the address above.</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button variant="brand" size="xs"
                        disabled={!canEdit}
                        onClick={() => setIsChangeAddressOpen(true)}
                      >
                        Change website address
                      </Button>
                      <Button variant="secondary" size="xs"
                        onClick={() => setIsShareModalOpen(true)}
                      >
                        Share
                      </Button>
                    </div>
                    <p className="text-xs text-muted">
                      Use 3–40 lowercase letters, numbers, or hyphens. No
                      spaces.
                    </p>
                  </div>

                  <div className="rounded-lg bg-warn-bg border border-warn-bg p-4 space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-warn-fg">
                      <Icon name="alert" className="w-4 h-4 shrink-0" />
                      <span>Changing your address affects shared links</span>
                    </div>
                    <p className="text-sm text-warn-fg leading-relaxed pl-6">
                      Your previous URL may stop working. Update social
                      profiles, QR codes, and promotional links before sharing a
                      new address.
                    </p>
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Custom Domain</h2>
                    <p className={sectionSubtitle}>
                      Connect a domain you already own. Keep the Fides address
                      as a fallback.
                    </p>
                  </div>
                  {!customDomainAllowed && (
                    <PlanUpgradeNotice basePath={basePath ?? `/${tenantSlug ?? ""}`} canChangePlan={userRole === "Business owner"}>
                      A custom domain is not part of your plan.
                    </PlanUpgradeNotice>
                  )}
                  <div>
                    <label htmlFor="custom-domain" className="block text-xs font-semibold text-ink mb-1.5">
                      Domain name
                    </label>
                    <input
                      id="custom-domain"
                      type="text"
                      disabled={!canUseDomain}
                      value={form.customDomain}
                      onChange={(e) =>
                        handleChange("customDomain", e.target.value)
                      }
                      className={`${fieldInput} font-mono`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-mist border border-hairline">
                    <Button variant="brand" size="xs"
                      disabled={!canUseDomain}
                      onClick={() => setIsConnectDomainOpen(true)}
                    >
                      View connection steps
                    </Button>
                    {form.isDomainVerified ? (
                      <span className="inline-flex items-center rounded-md bg-wash px-2 py-1 text-xs font-semibold leading-[18px] text-success whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-success mr-1.5" />
                        Connected · Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-warn-bg px-2 py-1 text-xs font-semibold leading-[18px] text-warn-fg whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-warn-fg mr-1.5" />
                        Pending DNS setup
                      </span>
                    )}
                  </div>
                </Surface>
              </div>

              <div className="xl:col-span-5 min-w-0 space-y-4">
                <Surface className="space-y-4">
                  <div>
                    <h2 className={sectionTitle}>Customer Link</h2>
                  </div>
                  <div className="rounded-lg border border-hairline bg-mist p-4 space-y-1">
                    <span className="text-sm font-bold text-ink block break-words">
                      {form.businessName}
                    </span>
                    <span className="font-mono text-xs text-muted block break-all">
                      {websiteUrl}
                    </span>
                    <span className="text-xs text-subtle block pt-1">
                      Services · Online booking · About &amp; contact
                    </span>
                  </div>
                  <div className="space-y-2 pt-1 text-sm text-muted">
                    <span className="font-semibold text-ink block">
                      Before you make the switch
                    </span>
                    <p>
                      1 Review your new address: choose a memorable name
                      customers can type easily.
                    </p>
                    <p>
                      2 Update your shared links: include social media bios, QR
                      codes, and email signature.
                    </p>
                    <p>
                      3 Check the customer journey: open your website and test
                      booking after publishing.
                    </p>
                  </div>
                </Surface>
              </div>
            </div>
          )}

          {/* ======================================================================
              TAB 4: SEARCH & SHARING
             ====================================================================== */}
          {activeTab === "search-sharing" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7 min-w-0 space-y-5">
                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Search Listing</h2>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-ink">
                        Page title
                      </label>
                      <span className="text-xs text-muted">
                        {form.pageTitle.length} / 60 characters recommended
                      </span>
                    </div>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={form.pageTitle}
                      onChange={(e) =>
                        handleChange("pageTitle", e.target.value)
                      }
                      className={fieldInput}
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                      <label className="text-xs font-semibold text-ink">
                        Meta description
                      </label>
                      <span className="text-xs text-muted">
                        {form.metaDescription.length} / 160 characters
                        recommended
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      disabled={!canEdit}
                      value={form.metaDescription}
                      onChange={(e) =>
                        handleChange("metaDescription", e.target.value)
                      }
                      className={fieldTextarea}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-hairline">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">
                        Allow search engine indexing
                      </p>
                      <p className="text-xs text-muted mt-0.5">
                        Search engines may take time to reflect published
                        changes.
                      </p>
                    </div>
                    <Switch
                      checked={form.allowIndexing}
                      disabled={!canEdit}
                      label="Allow search engine indexing"
                      onChange={() =>
                        handleChange("allowIndexing", !form.allowIndexing)
                      }
                    />
                  </div>
                </Surface>

                <Surface className="space-y-5">
                  <div>
                    <h2 className={sectionTitle}>Social Sharing</h2>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Social preview title
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={form.socialTitle}
                      onChange={(e) =>
                        handleChange("socialTitle", e.target.value)
                      }
                      className={fieldInput}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      Social preview description
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={form.socialDescription}
                      onChange={(e) =>
                        handleChange("socialDescription", e.target.value)
                      }
                      className={fieldTextarea}
                    />
                  </div>
                  <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-4">
                    <input
                      ref={socialInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      disabled={!canEdit}
                      onChange={(e) => handleMediaInput(e, "social")}
                    />
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-hairline bg-mist">
                        {resolvedSocialImage ? (
                          <Image src={resolvedSocialImage} alt="Social preview thumbnail" fill unoptimized className="object-cover" />
                        ) : (
                          <Icon name="gallery" className="absolute inset-0 m-auto size-6 text-glyph" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">
                          {form.socialImageUrl
                            ? form.socialImageName || "Custom social image"
                            : resolvedCoverImage ? "Using your homepage cover photo" : "No social image uploaded"}
                        </p>
                        <p className="text-xs text-muted mt-0.5">
                          Recommended social image size: 1200 × 630
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {form.socialImageUrl && canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            handleChange("socialImageUrl", "");
                            handleChange("socialImageName", "");
                          }}
                          className="text-xs text-muted hover:text-ink underline"
                        >
                          Use cover
                        </button>
                      )}
                      <Button variant="secondary" size="xs"
                        type="button"
                        disabled={!canEdit || isUploadingMedia || isSavingDraft || isPublishing}
                        onClick={() => socialInputRef.current?.click()}
                      >
                        {isUploadingSocial ? "Uploading…" : "Change image"}
                      </Button>
                    </div>
                  </div>
                </Surface>
              </div>

              {/* Right: Previews */}
              <div className="xl:col-span-5 xl:sticky xl:top-6 min-w-0 space-y-4">
                <Surface className="space-y-3">
                  <h2 className={sectionTitle}>Search Preview</h2>
                  <div className="text-sm text-ink font-medium break-words">
                    {form.businessName}
                  </div>
                  <div className="text-xs text-subtle font-mono break-all">
                    {websiteUrl}
                  </div>
                  <h4 className="text-sm font-semibold text-info break-words">
                    {form.pageTitle}
                  </h4>
                  <p className="text-sm text-muted line-clamp-3 break-words">
                    {form.metaDescription}
                  </p>
                </Surface>

                <Surface className="overflow-hidden !p-0">
                  <div className="h-36 sm:h-40 bg-mist overflow-hidden relative">
                    {resolvedSocialImage ? (
                      <Image src={resolvedSocialImage} alt="Social banner" fill unoptimized className="object-cover" />
                    ) : (
                      <Icon name="gallery" className="absolute inset-0 m-auto size-6 text-glyph" />
                    )}
                  </div>
                  <div className="p-4 space-y-1 bg-mist">
                    <span className="font-mono text-xs uppercase font-bold text-subtle block break-all">
                      {form.subdomain.toUpperCase()}.FIDES.APP
                    </span>
                    <h4 className="text-sm font-bold text-ink break-words">
                      {form.socialTitle}
                    </h4>
                    <p className="text-sm text-muted line-clamp-2 break-words">
                      {form.socialDescription}
                    </p>
                    <p className="text-xs text-subtle pt-1">
                      Preview appearance may vary by platform. Existing shares
                      can keep a cached preview.
                    </p>
                  </div>
                </Surface>
              </div>
            </div>
          )}
        </PageContent>

        {/* the guide only points at the branding tab, and only owners can change what it shows */}
        {canEdit && activeTab === "branding" && brandingGuide.spotlight}

        {canEdit && (
          <div className="sticky bottom-0 z-30 mt-auto flex shrink-0 flex-col gap-3 border-t border-hairline bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-4 lg:px-8">
            <div className="min-w-0">
              <span className="text-sm font-semibold text-ink block">
                Draft ·{" "}
                {hasChanges ? "Unpublished changes" : "No unpublished changes"}
              </span>
              <span className="text-xs text-muted hidden sm:block">
                {visibilityTransition === "going-offline"
                  ? "Your current website stays live until you publish taking it offline."
                  : visibilityTransition === "going-online"
                    ? "Publishing will make your website live to customers."
                    : isLive
                      ? "Your current website stays live while you edit."
                      : "You can preview your website while it’s offline."}
              </span>
            </div>

            {coverPhotoMissing && <p className="text-xs text-muted">{COVER_PHOTO_REQUIRED}</p>}

            <div data-tour="website-save" className="grid grid-cols-[minmax(0,1fr)_max-content_minmax(0,1fr)] gap-2 sm:shrink-0 sm:gap-3 max-sm:[&>button]:px-2 max-sm:[&>button]:leading-4 max-sm:[&>button]:whitespace-normal">
              <Button variant="secondary" size="form"
                type="button"
                disabled={!hasChanges || isUploadingMedia}
                onClick={() => setIsDiscardOpen(true)}
              >
                Discard changes
              </Button>
              <Button variant="secondary" size="form"
                type="button"
                disabled={isSavingDraft || isUploadingMedia}
                onClick={handleSaveDraft}
              >
                {isSavingDraft ? "Saving…" : "Save draft"}
              </Button>
              <Button
                variant="brand"
                size="form"
                type="button"
                className={hasChanges ? "ring-2 ring-burnt/30 ring-offset-1" : undefined}
                disabled={!hasChanges || coverPhotoMissing || isPublishing || isSavingDraft || isUploadingMedia}
                onClick={() => setIsPublishReviewOpen(true)}
              >
                {isPublishing ? "Publishing…" : "Publish changes"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <ConnectDomainModal
        isOpen={canEdit && isConnectDomainOpen}
        onClose={() => setIsConnectDomainOpen(false)}
        domainName={form.customDomain}
        verificationToken={
          customDomainToken || domainVerificationToken(tenantId)
        }
        tenantId={tenantId}
        onVerified={() => handleChange("isDomainVerified", true)}
        onCheckStatus={() => setIsWaitingDnsOpen(true)}
      />
      <WaitingDnsModal
        isOpen={isWaitingDnsOpen}
        onClose={() => setIsWaitingDnsOpen(false)}
      />
      <ChangeAddressModal
        isOpen={canEdit && isChangeAddressOpen}
        onClose={() => setIsChangeAddressOpen(false)}
        currentSubdomain={form.subdomain}
        tenantId={tenantId}
        onConfirm={handleConfirmAddress}
      />
      <ShareWebsiteModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        url={websiteUrl}
      />
      <PublishReviewModal
        isOpen={canEdit && isPublishReviewOpen}
        onClose={() => setIsPublishReviewOpen(false)}
        onPublish={handlePublish}
        siteAddress={websiteUrl}
        visibilityTransition={visibilityTransition}
        targetPublished={form.isPublished}
        isPublishing={isPublishing}
        errorMessage={publishError}
      />
      <PublishedModal
        isOpen={isPublishedOpen}
        onClose={handleClosePublished}
        siteAddress={websiteUrl}
        isPublished={lastPublishedState}
      />
      <DraftSavedModal
        isOpen={isDraftSavedOpen}
        onClose={() => setIsDraftSavedOpen(false)}
      />
      <DiscardModal
        isOpen={canEdit && isDiscardOpen}
        onClose={() => setIsDiscardOpen(false)}
        onDiscard={handleDiscard}
      />
      <BrandInitialsModal
        isOpen={canEdit && isInitialsModalOpen}
        onClose={() => setIsInitialsModalOpen(false)}
        currentInitials={form.logoInitials}
        businessName={form.businessName}
        mainColor={savedSettings.mainColor}
        accentColor={savedSettings.accentColor}
        typography={form.typography}
        hasUploadedLogo={Boolean(activeLogoUrl)}
        onSave={(initials) => handleChange("logoInitials", initials)}
      />
    </div>
  );
}

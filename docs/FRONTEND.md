# Frontend reuse guide

Use what already exists before writing new markup. This keeps spacing, heights, colours and focus styles consistent.
Where UI code sits relative to services and queries is described in [ARCHITECTURE](ARCHITECTURE.md) (section 8).
Colour tokens live in `src/app/globals.css` (`burnt`, `burnt-dark`, `powder`, `ink`, `muted`, `subtle`, `line`, `hairline`,
`mist`, `glyph`, `outline`, `danger`, `info-bg`, ...). Use tokens, not hex values.

## Buttons: `buttonClasses` (`src/components/ui/button.tsx`)

```tsx
<Link href="/register" className={buttonClasses({ variant: "brand", size: "cta" })}>Get Started</Link>
<button className={buttonClasses({ variant: "secondary", size: "form" })}>Cancel</button>
```

| Variant | Use |
| --- | --- |
| `brand` / `brand-outline` | Primary and secondary actions on public and merchant pages |
| `secondary` | Neutral outlined button inside forms and dialogs |
| `danger` | Destructive actions |
| `accent`, `solid`, `outline`, `ghost` | Specific cases, see the file |

| Size | Height | Use |
| --- | --- | --- |
| `cta`, `pill` | 48px | Landing and marketing buttons |
| `form`, `formLg` | 48px | Buttons next to form fields and in dialogs |
| `lg` / `md` / `sm` / `xs` | 48 / 40 / 32 / 36px | Dense UIs |

Buttons never move on hover (colour change only) and always show a hand cursor and a focus ring. Admin screens use
`AdminButton` / `AdminLinkButton`, which wrap the same classes.

## Form fields

- `inputClasses(invalid?)` (`src/components/ui/input.tsx`) is the one text-field style (48px, rounded, semibold text).
  Use it on any `<input>`, `<textarea>` or select-like control instead of writing border and focus classes.
- `PasswordInput` (`src/components/ui`) has the show/hide toggle.
- `Checkbox` (`src/components/ui/checkbox.tsx`) is the only checkbox. Do not write `<input type="checkbox">`; use
  `align="start"` for labels that wrap. On/off switches and selectable cards are separate controls.
- `src/components/auth/auth-ui.tsx` has the labelled field set: `AuthField`, `AuthPasswordField`, `AuthSubmit`, `AuthBanner`,
  `AuthCard`, `AuthFootnote`. Use them for any sign-in, reset or contact style form.
- `AdminAuthShell` (`src/components/auth/admin-auth-shell.tsx`) is the two-panel layout for admin auth screens.

## Other shared pieces

- `Switch` turns a setting on or off, `Checkbox` ticks items.
- `SearchField` has the one clear button (the browser's own is hidden).
- `EmptyState` for every empty list, table or panel (dropdown popups and blank field values stay plain text).
- `Pager` under every paged list, with pages loaded by `components/ui/use-server-page.ts`.
- `PageLoading` for `loading.tsx`: it shows the business inside its pages and Fides elsewhere. `Spinner` for waiting.
- `FilterButton` for table filters, `MobileMenu` for small-screen navigation.
- Busy labels end with a single ellipsis character (Saving…).
- PDFs are built on the server with `src/lib/pdf-document.ts` (no PDF library). Show them in a preview dialog from a blob URL with a Download button, as `CustomerReceiptPreview` does, since some phones do not render PDFs inline.

## Phones

- Summary cards go in `MetricGrid`: one per row on phones.
- Tables use `StackTable`, which shows one card per row. Wide comparison grids may keep scrolling.
- Fold secondary sections with `PhoneCollapse`.
- Controls are at least 44px tall on phones (global rule; `data-compact` opts out), text at least 12px.
- Forms use one column on phones (`grid-cols-1 sm:grid-cols-2`). Header buttons are laid out by `PageHeading`.

## Business colours

A business's colours are configured through `lib/brand-colors.ts`. Orange-filled elements use `text-main` or
`text-on-burnt` for the exact configured Main colour.
`text-burnt` takes a darker shade when the exact colour is hard to read as text. Previews use `brandPalette`.

## Navigation

- Public headers (`landing/header.tsx`, `landing/provider-header.tsx`, `storefront/storefront-header.tsx`) share the same rules:
  fixed 64px (mobile) / 88px (desktop) height, no line under links except the current one, `gap-1` between links.
- On phones the menu is the shared full-page `MobileMenu` (`src/components/landing/mobile-menu.tsx`). Pass it links and actions,
  do not build another dropdown.
- Landing links live in `src/components/landing/links.ts`. "Get Started" and "Create an Account" go to `/register`,
- Public legal and help pages (`/privacy`, `/terms`, `/help`) use `LegalPage` (`src/components/legal/legal-page.tsx`) with typed copy from `src/lib/legal/`. `LegalLinks` renders the Terms, Privacy and Help links in the footer and on the sign-in screen. Consent checkboxes link to `landingLinks.terms` and `landingLinks.privacy` in a new tab.
  contact goes to `/contact`. There is no Login button on the landing page by design.

## Cards and modals

- Dialog scrollbars are styled once in `globals.css`. Do not add `scrollbar-width` classes inside a dialog: they bring back the system scrollbar.

- `MetricCard` (`src/components/admin/metric-card.tsx`) is used by admin and merchant pages. Labels and captions wrap on small screens.
- `Modal` (`src/components/ui/modal.tsx`) is the dialog. `size` sets the width (`md`, `form` 540px, `wide` 600px). Admin dialogs spread `adminDialog` from `components/admin/verification-dialogs.tsx`, because their cards draw their own surface and title.

## Icons and text

- Admin and landing use the Solar icon set through `src/components/admin/icon.tsx`. Merchant screens keep their own icon files.
- Do not use text smaller than `text-xs` (12px) in new UI.

## Responsiveness checklist

- Check every new screen at 390px wide: no horizontal scroll, no cut-off labels, tap targets at least 40px.
- Use `min-w-0` on flex and grid children that hold long text, and let labels wrap instead of `truncate` when they carry meaning.

## Routes to know

| Route | Who |
| --- | --- |
| `/` , `/contact`, `/register` | Public |
| `/admin/login` | Fides admins (separate design) |
| `/admin/...` | Admin portal (needs a platform admin) |
| `/[slug]/login` | The one sign-in page for a business: owners, staff and customers (add `?audience=customer` for the customer view). Signed-in visitors are forwarded to their dashboard. Old `/login`, `/dashboard/*` and `/tenant-dashboard` links forward to the signed-in person's workspace dashboard, or to the home page |
| `/[slug]/booking/[token]` | One booking, opened from the Manage booking link in its email; no sign-in |
| `/[slug]/dashboard/...` | Merchant dashboard |
| `/[slug]/...` | Tenant storefront |

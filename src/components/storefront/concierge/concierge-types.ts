/** a bookable service as the concierge shows it */
export type ConciergeService = {
  id: string;
  name: string;
  category: string;
  duration: string;
  price: string;
  /** link into the booking page with this service preselected */
  bookHref: string;
};

export type ConciergeBookingDraft = {
  service: ConciergeService;
  dateLabel: string;
  time: string;
};

/** a booking being put together in the chat */
export type ConciergeDraftState = Partial<ConciergeBookingDraft> & {
  /** the finished booking while one of its details is being changed */
  previous?: ConciergeBookingDraft;
};

/** public business details the concierge can quote */
export type ConciergeBusinessInfo = {
  name: string;
  about?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  hours: { monFri?: string | null; sat?: string | null; sun?: string | null };
  showHours: boolean;
  contactHref: string;
};

export type ConciergeOption =
  | { kind: "reply"; id: string; label: string; detail?: string }
  | { kind: "link"; id: string; label: string; href: string; external?: boolean };

export type ConciergeMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  /** display time, e.g. "2:45 PM"; set in the browser so server and client html match */
  time?: string;
  /** quick replies, shown only under the latest assistant message */
  options?: ConciergeOption[];
  /** booking summary card with a "review booking" action */
  draft?: ConciergeBookingDraft;
};

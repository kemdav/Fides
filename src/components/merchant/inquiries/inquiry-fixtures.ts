export const demoWorkspaceSlug = "bella-vita";

export const inquiryStatuses = ["Unread", "Read", "Resolved"] as const;
export type InquiryStatus = (typeof inquiryStatuses)[number];

export type Inquiry = {
  id: string;
  sender: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  receivedAt: string;
  status: InquiryStatus;
  note: string;
};

export const newStorefrontInquiry: Inquiry = {
  id: "demo-inquiry-01",
  sender: "Isabel Navarro",
  email: "isabel.navarro@example.com",
  phone: "+63 900 000 0101",
  subject: "Bridal hair and makeup",
  message: "Hi Bella Vita! I’m looking for bridal hair and makeup for a January wedding in Quezon City. Do you offer an on-location package for me and three bridesmaids?\n\nI’d love to know what’s included and whether a trial is available on a Saturday.",
  receivedAt: "2026-11-30T01:24:00Z",
  status: "Unread",
  note: "",
};

export const demoInquiries: readonly Inquiry[] = [
  newStorefrontInquiry,
  {
    id: "demo-inquiry-02",
    sender: "Nina Bautista",
    email: "nina.bautista@example.com",
    subject: "Gift voucher for a birthday",
    message: "Hello! I’d like to buy a gift voucher for my sister’s birthday. Can it cover a signature haircut and scalp treatment, and can you send a digital copy for me to forward?",
    receivedAt: "2026-11-29T09:40:00Z",
    status: "Unread",
    note: "",
  },
  {
    id: "demo-inquiry-03",
    sender: "Paolo Villanueva",
    phone: "+63 900 000 0103",
    subject: "Same-day appointments",
    message: "Do you take same-day appointments for a haircut on weekday afternoons? Please call if there’s a slot after 4 PM on Wednesday. I can get to the studio within 20 minutes.",
    receivedAt: "2026-11-29T05:15:00Z",
    status: "Read",
    note: "",
  },
  {
    id: "demo-inquiry-04",
    sender: "Mara de Leon",
    email: "mara.deleon@example.com",
    subject: "Color consultation",
    message: "I’m thinking about going from dark brown to a soft copper. My hair has previous box dye on the ends. Can I book a consultation first to check what’s achievable in one session?",
    receivedAt: "2026-11-28T11:05:00Z",
    status: "Read",
    note: "",
  },
  {
    id: "demo-inquiry-05",
    sender: "Lia Mendoza",
    email: "lia.mendoza@example.com",
    phone: "+63 900 000 0105",
    subject: "Parking near the studio",
    message: "Hi! I’m visiting the studio for the first time this weekend. Is there guest parking in the building, or is there a nearby paid lot you recommend?",
    receivedAt: "2026-11-27T04:50:00Z",
    status: "Resolved",
    note: "Shared the parking directions by email.",
  },
];

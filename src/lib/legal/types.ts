export type LegalSection = {
  id: string;
  heading: string;
  paragraphs?: readonly string[];
  items?: readonly string[];
  faqs?: readonly { question: string; answer: string }[];
};

export type LegalDocument = {
  title: string;
  description: string;
  updated: string;
  intro: string;
  sections: readonly LegalSection[];
};

/** change when the legal copy changes so the page and sitemap agree. */
export const legalUpdatedIso = "2026-12-09";
export const legalUpdatedLabel = "December 9, 2026";

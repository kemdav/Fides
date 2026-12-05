export const primaryDocumentTypes = [
  { id: "bir", title: "BIR Certificate of Registration (Form 2303)", type: "BIR Form 2303", category: "Tax registration", group: "primary" },
  { id: "permit", title: "Mayor’s / Business Permit", type: "Business Permit", category: "Local government permit", group: "primary" },
  { id: "id", title: "Owner Valid Government ID", type: "Valid ID", category: "Owner identification", group: "primary" },
  { id: "registration", title: "DTI Business Name Certificate", type: "DTI/SEC Registration", category: "Business registration", group: "primary" },
] as const;

export const primaryDocumentFiles = {
  bir: { name: "BIR_COR_2303_BellaVita.pdf", uploadedAt: "2026-11-12T01:00:00Z", status: "Verified" },
  permit: { name: "Mayors_Permit_2026.pdf", uploadedAt: "2026-11-12T01:00:00Z", status: "Verified" },
  id: { name: "Primary_ID_MSantos.jpg", uploadedAt: "2026-11-14T01:00:00Z", status: "On file" },
  registration: { name: "DTI_Cert_BellaVita.pdf", uploadedAt: "2026-11-14T01:00:00Z", status: "Pending review" },
} as const;

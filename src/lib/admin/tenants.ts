// sample data for the subscription tiers screen only, until it reads the database
export type Tenant = {
  id: string;
  name: string;
  reference: string;
  owner: string;
  email: string;
  nextBilling: string;
  plan: string;
  price: number;
  access: "active" | "suspended";
};

export const sampleTenants: Tenant[] = [
  {
    id: "aura-skin-clinic",
    name: "Aura Skin Clinic",
    reference: "FID-1024",
    owner: "Amelia Go",
    email: "amelia@aura.example",
    nextBilling: "2026-10-15",
    plan: "Enterprise",
    price: 199,
    access: "suspended",
  },
  {
    id: "olive-and-oak-spa",
    name: "Olive & Oak Spa",
    reference: "FID-1036",
    owner: "Isabella Chua",
    email: "isabella@olive.example",
    nextBilling: "2026-10-12",
    plan: "Business",
    price: 79,
    access: "active",
  },
];

/** whether visitors may see a business website */
export function isSitePublic(status: string, isPublished: boolean | null | undefined): boolean {
  return status === "active" && isPublished === true;
}

/** robots metadata for a public storefront page; owners can opt out of indexing */
export function storefrontRobots(allowIndexing: boolean): { index: boolean; follow: boolean } {
  return { index: allowIndexing, follow: allowIndexing };
}

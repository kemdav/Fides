/** whether visitors may see a business website */
export function isSitePublic(status: string, isPublished: boolean | null | undefined): boolean {
  return status === "active" && isPublished === true;
}

/** drops the only characters that could escape a quoted filter value or act as a wildcard */
export function searchTerm(query: string): string {
  return query
    .replace(/["\\*%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/** an `.or()` filter matching `term` anywhere in any of the columns. `term` must come from searchTerm */
export function matchAny(columns: readonly string[], term: string): string {
  return columns.map((column) => `${column}.ilike."*${term}*"`).join(",");
}

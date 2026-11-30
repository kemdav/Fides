export type Paged<T> = { rows: T[]; total: number; page: number; pages: number };

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * counts first, then reads. the api answers with an error, not an empty list, when asked for rows past the end,
 * so a page that no longer exists (the list shrank) becomes the last one
 */
export async function readPaged<T>(
  page: number,
  size: number,
  count: () => Promise<number>,
  read: (first: number, last: number) => Promise<T[]>
): Promise<Paged<T>> {
  const total = await count();
  const pages = pageCount(total, size);
  const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
  const rows = total ? await read((current - 1) * size, current * size - 1) : [];
  return { rows, total, page: current, pages };
}

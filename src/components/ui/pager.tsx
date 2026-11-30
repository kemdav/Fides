import { Button } from "@/components/ui/button";

/** previous and next for a paged list. nothing when everything fits on one page */
export function Pager({
  page,
  pages,
  disabled = false,
  onPage,
}: {
  page: number;
  pages: number;
  disabled?: boolean;
  onPage: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-end gap-2">
      <Button variant="secondary" size="xs" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="text-xs text-muted">
        Page {page} of {pages}
      </span>
      <Button variant="secondary" size="xs" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

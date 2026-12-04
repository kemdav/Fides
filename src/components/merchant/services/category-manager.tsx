"use client";

import { useId, useState, useTransition } from "react";
import { changeServiceCategoryAction } from "@/app/actions/services";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/empty-state";
import type { CategoryMutation } from "@/features/services/schema";
import type { ServiceCategoryDTO } from "@/types/services";

export function CategoryManager({ tenantId, categories, onClose }: {
  tenantId: string;
  categories: ServiceCategoryDTO[];
  onClose: () => void;
}): React.JSX.Element {
  const titleId = useId();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const active = categories.filter((category) => category.active);
  const archived = categories.filter((category) => !category.active);

  function change(input: CategoryMutation, message: string): void {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await changeServiceCategoryAction(input);
        setFeedback({ error: !result.ok, message: result.ok ? message : result.error });
        if (result.ok) {
          if (input.operation === "create") setName("");
          if (input.operation === "rename") setEditing(null);
        }
      } catch {
        setFeedback({ error: true, message: "Could not save the category. Try again." });
      }
    });
  }

  return (
    <Modal open labelledBy={titleId} onClose={() => { if (!pending) onClose(); }}>
      <div className="space-y-4" aria-busy={pending}>
        <h2 id={titleId} className="font-display text-2xl text-ink">Manage categories</h2>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          change({ tenantId, operation: "create", name }, "Category added.");
        }}>
          <label className="min-w-0 flex-1 basis-40 text-sm font-semibold text-ink">
            New category
            <input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)}
              disabled={pending} className={inputClasses() + " mt-1"} />
          </label>
          <Button type="submit" variant="brand" size="form" disabled={pending}>Add category</Button>
        </form>
        {pending && <p role="status" className="text-sm text-muted">Saving…</p>}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-danger" : "text-sm text-muted"}>{feedback.message}</p>}
        {active.length === 0 && <EmptyState compact title="No active categories" description="Add a category to organize your services." />}
        {active.length > 0 && (
          <ol className="divide-y divide-hairline">
            {active.map((category, index) => {
              const target = { tenantId, id: category.id };
              return (
                <li key={category.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 max-w-full break-words font-semibold text-ink">{category.name}</span>
                    <div className="flex flex-wrap gap-1">
                      <Button variant="secondary" size="sm" disabled={pending || index === 0}
                        aria-label={`Move ${category.name} up`} onClick={() => change({ ...target, operation: "up" }, "Category moved up.")}>Up</Button>
                      <Button variant="secondary" size="sm" disabled={pending || index === active.length - 1}
                        aria-label={`Move ${category.name} down`} onClick={() => change({ ...target, operation: "down" }, "Category moved down.")}>Down</Button>
                      <Button variant="secondary" size="sm" disabled={pending} aria-label={`Rename ${category.name}`}
                        onClick={() => setEditing(category.id)}>Rename</Button>
                      <Button variant="secondary" size="sm" disabled={pending} aria-label={`Archive ${category.name}`}
                        onClick={() => change({ ...target, operation: "archive" }, "Category archived. Existing services kept their category.")}>Archive</Button>
                    </div>
                  </div>
                  {editing === category.id && (
                    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                      event.preventDefault();
                      const newName = new FormData(event.currentTarget).get("name");
                      if (typeof newName === "string") change({ ...target, operation: "rename", name: newName }, "Category renamed.");
                    }}>
                      <label className="min-w-0 flex-1 basis-40 text-sm font-semibold text-ink">
                        Category name
                        <input name="name" required maxLength={80} defaultValue={category.name}
                          disabled={pending} className={inputClasses() + " mt-1"} />
                      </label>
                      <Button type="submit" variant="brand" size="form" disabled={pending}>Save</Button>
                      <Button variant="secondary" size="form" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {archived.length > 0 && (
          <section className="space-y-2 border-t border-hairline pt-3">
            <h3 className="font-semibold text-ink">Archived categories</h3>
            <ul className="space-y-2">
              {archived.map(({ id, name }) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words text-sm text-muted">{name}</span>
                  <Button variant="secondary" size="sm" disabled={pending} aria-label={`Restore ${name}`}
                    onClick={() => change({ tenantId, id, operation: "restore" }, "Category restored.")}>Restore</Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex justify-end">
          <Button variant="secondary" size="form" disabled={pending} onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}

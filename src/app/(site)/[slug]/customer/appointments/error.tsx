"use client";

import type { JSX } from "react";
import { Surface } from "@/components/admin/primitives";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function CustomerAppointmentsError({ reset }: { reset: () => void }): JSX.Element {
  return (
    <Surface className="border border-hairline text-center">
      <EmptyState compact title="Couldn’t load appointments" description="Please try loading your appointments again." />
      <Button variant="brand" onClick={reset}>Try again</Button>
    </Surface>
  );
}

import type { JSX } from "react";
import { StaffSuccessDialog } from "@/components/merchant/staff/staff-confirmation-dialog";

export function CustomerReviewSuccessDialog({ onClose }: { onClose: () => void }): JSX.Element {
  return (
    <StaffSuccessDialog
      title="Review Submitted"
      description="Thank you for sharing your experience."
      onClose={onClose}
    />
  );
}

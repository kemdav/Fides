import type { ReviewVisit } from "@/components/reviews/review-data";
import { previewServices } from "./customer-preview-data";
import type { PreviewBooking } from "./customer-preview-data";

export function toReviewVisit(booking: PreviewBooking): ReviewVisit {
  const service = previewServices[booking.serviceId];
  return {
    appointmentId: booking.reference, service: service.name,
    specialist: booking.staff ?? service.staff, startsAt: booking.startsAt,
  };
}

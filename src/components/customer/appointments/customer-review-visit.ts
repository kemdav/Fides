import type { ReviewVisit } from "@/components/reviews/review-data";
import { bookingTitle } from "@/features/customer-appointments/model";
import type { CustomerBooking } from "@/features/customer-appointments/model";

export function toReviewVisit(booking: CustomerBooking): ReviewVisit {
  return {
    appointmentId: booking.reference, service: bookingTitle(booking),
    specialist: booking.staffName ?? "our team", startsAt: booking.startsAt,
  };
}

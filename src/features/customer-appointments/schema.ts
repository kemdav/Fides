import { z } from "zod";
import {
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  dateKeySchema,
  type CustomerCancelAppointmentInput,
  type CustomerRescheduleAppointmentInput,
} from "../../lib/validations/booking.ts";

export const CUSTOMER_REVIEW_COMMENT_MAX = 500;

export const submitCustomerReviewInputSchema = z.object({
  tenantId: z.uuid("Invalid business identifier."),
  appointmentId: z.uuid("Invalid appointment identifier."),
  rating: z
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Choose a rating between 1 and 5 stars.")
    .max(5, "Choose a rating between 1 and 5 stars."),
  comment: z
    .string()
    .trim()
    .max(
      CUSTOMER_REVIEW_COMMENT_MAX,
      `Written review cannot exceed ${CUSTOMER_REVIEW_COMMENT_MAX} characters.`
    )
    .optional()
    .default(""),
});

export type SubmitCustomerReviewInput = z.infer<
  typeof submitCustomerReviewInputSchema
>;

export const getCustomerRescheduleSlotsInputSchema = z.object({
  tenantId: z.uuid("Invalid business identifier."),
  appointmentId: z.uuid("Invalid appointment identifier."),
  date: dateKeySchema,
});

export type GetCustomerRescheduleSlotsInput = z.infer<
  typeof getCustomerRescheduleSlotsInputSchema
>;

export {
  customerCancelAppointmentInputSchema,
  customerRescheduleAppointmentInputSchema,
  type CustomerCancelAppointmentInput,
  type CustomerRescheduleAppointmentInput,
};

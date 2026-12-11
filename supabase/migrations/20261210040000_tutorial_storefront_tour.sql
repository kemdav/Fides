-- the storefront walkthrough is a second tutorial next to the booking one, saved the same way.

BEGIN;

ALTER TABLE public.customer_tutorial_progress
    DROP CONSTRAINT IF EXISTS customer_tutorial_progress_tour_key_check;

ALTER TABLE public.customer_tutorial_progress
    ADD CONSTRAINT customer_tutorial_progress_tour_key_check
    CHECK (tour_key IN ('booking', 'storefront'));

NOTIFY pgrst, 'reload schema';

COMMIT;

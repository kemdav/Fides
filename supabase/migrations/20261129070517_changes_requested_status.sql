-- ============================================================
-- Fides: "changes requested" application status
--
-- On its own because a new enum value cannot be used in the transaction that
-- adds it.
-- ============================================================

alter type public.application_status add value if not exists 'changes_requested';

-- the pricing page now adds "Staff commission reports" and the locations line from the plan's own settings,
-- so these typed bullets would repeat them, and the admin plan form refuses them
update public.subscription_tiers
set features = array_remove(array_remove(features, 'Automated Commission Tracking'), 'Multi-Branch Management')
where features && array['Automated Commission Tracking', 'Multi-Branch Management']::text[];

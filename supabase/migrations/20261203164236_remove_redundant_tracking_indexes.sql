-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203164236
-- Name: remove_redundant_tracking_indexes

drop index if exists public.cycle_logs_user_start_date_desc_idx; drop index if exists public.daily_checkins_user_entry_date_desc_idx;

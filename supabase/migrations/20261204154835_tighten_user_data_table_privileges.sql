-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261204154835
-- Name: tighten_user_data_table_privileges

REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.cycle_logs, public.daily_checkins FROM authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

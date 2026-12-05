-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203164309
-- Name: move_account_deletion_to_edge_function

drop function if exists public.delete_my_account();

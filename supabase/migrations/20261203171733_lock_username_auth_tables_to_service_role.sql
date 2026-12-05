-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203171733
-- Name: lock_username_auth_tables_to_service_role

create policy "service role manages username accounts" on public.username_accounts for all to service_role using (true) with check (true);
create policy "service role manages auth rate limits" on public.public_auth_rate_limits for all to service_role using (true) with check (true);

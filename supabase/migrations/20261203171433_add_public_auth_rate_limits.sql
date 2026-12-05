-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203171433
-- Name: add_public_auth_rate_limits

create table if not exists public.public_auth_rate_limits (
  key_hash text not null,
  action text not null,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0,
  primary key (key_hash, action)
);
alter table public.public_auth_rate_limits enable row level security;
revoke all on public.public_auth_rate_limits from anon, authenticated, public;
grant all on public.public_auth_rate_limits to service_role;
create or replace function public.consume_public_auth_rate_limit(
  p_key_hash text, p_action text, p_max integer, p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare current_attempts integer;
begin
  insert into public.public_auth_rate_limits(key_hash, action, window_started_at, attempts)
  values (p_key_hash, p_action, now(), 1)
  on conflict (key_hash, action) do update
  set window_started_at = case
        when now() - public.public_auth_rate_limits.window_started_at > make_interval(secs => p_window_seconds)
        then now() else public.public_auth_rate_limits.window_started_at end,
      attempts = case
        when now() - public.public_auth_rate_limits.window_started_at > make_interval(secs => p_window_seconds)
        then 1 else public.public_auth_rate_limits.attempts + 1 end
  returning attempts into current_attempts;
  return current_attempts <= p_max;
end;
$$;
revoke all on function public.consume_public_auth_rate_limit(text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_public_auth_rate_limit(text,text,integer,integer) to service_role;


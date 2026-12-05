-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203171423
-- Name: add_username_accounts

create table if not exists public.username_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  recovery_salt text,
  recovery_hash text,
  created_at timestamptz not null default now(),
  constraint username_accounts_username_format check (username ~ '^[a-z0-9_]{3,20}$')
);
create unique index if not exists username_accounts_username_lower_idx on public.username_accounts (lower(username));
alter table public.username_accounts enable row level security;
revoke all on public.username_accounts from anon, authenticated, public;
grant all on public.username_accounts to service_role;


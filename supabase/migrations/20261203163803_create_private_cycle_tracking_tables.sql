-- Recovered from the applied migration history in the live Jae Bloom Supabase project.
-- Version: 20261203163803
-- Name: create_private_cycle_tracking_tables

create extension if not exists pgcrypto;

create table public.cycle_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  start_date date not null,
  end_date date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint cycle_dates_valid check (end_date is null or end_date >= start_date),
  constraint cycle_notes_length check (char_length(notes) <= 2000),
  constraint cycle_start_not_future check (start_date <= current_date)
);
create unique index cycle_logs_user_start_date_idx on public.cycle_logs(user_id, start_date);
create index cycle_logs_user_start_date_desc_idx on public.cycle_logs(user_id, start_date desc);

create table public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  mood text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint checkin_mood_valid check (mood in ('', 'Good', 'Okay', 'Low', 'Tired', 'Tender')),
  constraint checkin_notes_length check (char_length(notes) <= 4000),
  constraint checkin_date_not_future check (entry_date <= current_date),
  constraint daily_checkins_user_entry_date_key unique (user_id, entry_date)
);
create index daily_checkins_user_entry_date_desc_idx on public.daily_checkins(user_id, entry_date desc);

alter table public.cycle_logs enable row level security;
alter table public.daily_checkins enable row level security;
revoke all on public.cycle_logs, public.daily_checkins from anon, public;
grant select, insert, update, delete on public.cycle_logs, public.daily_checkins to authenticated;

create policy "Users can view their own cycle logs" on public.cycle_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can add their own cycle logs" on public.cycle_logs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own cycle logs" on public.cycle_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own cycle logs" on public.cycle_logs for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users can view their own check-ins" on public.daily_checkins for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can add their own check-ins" on public.daily_checkins for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own check-ins" on public.daily_checkins for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own check-ins" on public.daily_checkins for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger daily_checkins_set_updated_at before update on public.daily_checkins
for each row execute function public.set_updated_at();

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;


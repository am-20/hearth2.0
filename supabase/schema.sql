-- Hearth 2.0 database setup.
-- Paste this whole file into Supabase → SQL Editor → New query, then press Run.
-- It is safe to run more than once, and it does not touch the old Hearth's `workspaces` table.

-- One row per record (event, task, goal, page…), each person seeing only their own.
create sequence if not exists public.records_seq;

create table if not exists public.records (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id         text    not null,
  kind       text    not null,
  data       jsonb   not null default '{}'::jsonb,
  -- When the record was last edited on a device (ms). The newer edit wins.
  updated_at bigint  not null,
  deleted    boolean not null default false,
  -- Goes up on every write, so devices can fetch only what changed since they last looked.
  seq        bigint  not null default nextval('public.records_seq'),
  primary key (user_id, id)
);

create index if not exists records_user_seq on public.records (user_id, seq);

-- An older edit never overwrites a newer one, and every write gets a fresh sequence number.
create or replace function public.records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.seq = nextval('public.records_seq');
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Row Level Security: each signed-in person can only see and change their own records.
alter table public.records enable row level security;

drop policy if exists "Read own records" on public.records;
create policy "Read own records" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Create own records" on public.records;
create policy "Create own records" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Update own records" on public.records;
create policy "Update own records" on public.records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Visitors who are not signed in get nothing at all. Deleting is done by marking
-- records as deleted, so nobody needs to remove rows.
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;
grant usage on sequence public.records_seq to authenticated;

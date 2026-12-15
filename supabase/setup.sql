create table if not exists public.drill_bits (
  id uuid primary key default gen_random_uuid(),
  sr_no integer check (sr_no is null or sr_no > 0),
  bit_id text,
  rig text not null check (rig in ('E-1400-17', 'E-1400-7', 'E-1400-5', 'NG-1500-4', 'NG-1500-8')),
  bit_type text not null,
  bit_size text not null,
  dull_gauge text not null default 'Not recorded',
  bit_hours numeric check (bit_hours is null or bit_hours >= 0),
  taken_by text,
  taken_by_designation text,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.drill_bits
  add column if not exists sr_no integer check (sr_no is null or sr_no > 0);

alter table public.drill_bits
  add column if not exists taken_by_designation text,
  add column if not exists remarks text;

create sequence if not exists public.drill_bits_sr_no_seq;
alter table public.drill_bits
  alter column sr_no set default nextval('public.drill_bits_sr_no_seq');

select setval(
  'public.drill_bits_sr_no_seq',
  coalesce(max(sr_no), 1),
  max(sr_no) is not null
)
from public.drill_bits;

update public.drill_bits
set sr_no = nextval('public.drill_bits_sr_no_seq')
where sr_no is null;

select setval(
  'public.drill_bits_sr_no_seq',
  coalesce(max(sr_no), 1),
  max(sr_no) is not null
)
from public.drill_bits;

grant usage, select on sequence public.drill_bits_sr_no_seq to authenticated;

create unique index if not exists drill_bits_rig_sr_no_unique
  on public.drill_bits (rig, sr_no)
  where sr_no is not null;

create table if not exists public.dashboard_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_dashboard_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.dashboard_admins
    where user_id = (select auth.uid())
  );
$$;

create or replace function public.set_drill_bit_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_drill_bit_updated_at on public.drill_bits;
create trigger set_drill_bit_updated_at
before update on public.drill_bits
for each row execute function public.set_drill_bit_updated_at();

alter table public.drill_bits enable row level security;
alter table public.dashboard_admins enable row level security;

revoke all on table public.drill_bits from anon, authenticated;
grant select on table public.drill_bits to anon, authenticated;
grant insert, update, delete on table public.drill_bits to authenticated;
revoke all on table public.dashboard_admins from anon, authenticated;

revoke all on function public.is_dashboard_admin() from public, anon, authenticated;
grant execute on function public.is_dashboard_admin() to authenticated;

drop policy if exists "Anyone can read drill bits" on public.drill_bits;
create policy "Anyone can read drill bits"
on public.drill_bits
for select
to anon, authenticated
using (true);

drop policy if exists "Admins can add drill bits" on public.drill_bits;
create policy "Admins can add drill bits"
on public.drill_bits
for insert
to authenticated
with check ((select public.is_dashboard_admin()));

drop policy if exists "Admins can update drill bits" on public.drill_bits;
create policy "Admins can update drill bits"
on public.drill_bits
for update
to authenticated
using ((select public.is_dashboard_admin()))
with check ((select public.is_dashboard_admin()));

drop policy if exists "Admins can delete drill bits" on public.drill_bits;
create policy "Admins can delete drill bits"
on public.drill_bits
for delete
to authenticated
using ((select public.is_dashboard_admin()));

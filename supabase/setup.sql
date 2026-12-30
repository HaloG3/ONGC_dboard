create table if not exists public.drill_bits (
  id uuid primary key default gen_random_uuid(),
  bit_id text,
  rig text not null check (rig in ('E-1400-17', 'E-1400-7', 'E-1400-5', 'NG-1500-4', 'NG-1500-8')),
  bit_type text not null,
  bit_size text not null,
  dull_gauge text not null default 'Not recorded',
  bit_grading text,
  employee_cpf text,
  taken_by text,
  taken_by_designation text,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.drill_bits
  add column if not exists bit_grading text,
  add column if not exists employee_cpf text,
  add column if not exists taken_by_designation text,
  add column if not exists remarks text;

alter table public.drill_bits
  drop column if exists sr_no,
  drop column if exists bit_hours;

drop sequence if exists public.drill_bits_sr_no_seq;

create table if not exists public.drill_bit_runs (
  id uuid primary key default gen_random_uuid(),
  drill_bit_id uuid not null references public.drill_bits (id) on delete cascade,
  bit_grading text,
  run_date date not null,
  run_depth numeric not null check (run_depth >= 0),
  pull_out_date date,
  pull_out_depth numeric check (pull_out_depth is null or pull_out_depth >= 0),
  well_id text,
  bit_hours numeric,
  bit_run numeric generated always as (
    case
      when pull_out_depth is not null then pull_out_depth - run_depth
      else null
    end
  ) stored,
  created_at timestamptz not null default now(),
  constraint drill_bit_runs_dates_valid check (
    pull_out_date is null or pull_out_date >= run_date
  ),
  constraint drill_bit_runs_depths_valid check (
    pull_out_depth is null or pull_out_depth >= run_depth
  )
);

do $$
declare
  run_date_type text;
  pull_out_date_type text;
  bit_hours_generation text;
begin
  select is_generated into bit_hours_generation
  from information_schema.columns
  where table_schema = 'public' and table_name = 'drill_bit_runs' and column_name = 'bit_hours';

  if bit_hours_generation = 'ALWAYS' then
    alter table public.drill_bit_runs alter column bit_hours drop expression;
  elsif bit_hours_generation is null then
    alter table public.drill_bit_runs add column bit_hours numeric;
  end if;

  select data_type into run_date_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'drill_bit_runs' and column_name = 'run_date';

  if run_date_type = 'timestamp with time zone' then
    alter table public.drill_bit_runs
      alter column run_date type date using (run_date at time zone 'Asia/Kolkata')::date;
  elsif run_date_type = 'timestamp without time zone' then
    alter table public.drill_bit_runs
      alter column run_date type date using run_date::date;
  end if;

  select data_type into pull_out_date_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'drill_bit_runs' and column_name = 'pull_out_date';

  if pull_out_date_type = 'timestamp with time zone' then
    alter table public.drill_bit_runs
      alter column pull_out_date type date using (pull_out_date at time zone 'Asia/Kolkata')::date;
  elsif pull_out_date_type = 'timestamp without time zone' then
    alter table public.drill_bit_runs
      alter column pull_out_date type date using pull_out_date::date;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.drill_bit_runs'::regclass
      and conname = 'drill_bit_runs_bit_hours_valid'
  ) then
    alter table public.drill_bit_runs
      add constraint drill_bit_runs_bit_hours_valid check (bit_hours is null or bit_hours >= 0);
  end if;
end;
$$;

create unique index if not exists drill_bits_bit_id_unique
  on public.drill_bits (bit_id)
  where bit_id is not null and bit_id <> '';

create index if not exists drill_bit_runs_bit_date_idx
  on public.drill_bit_runs (drill_bit_id, run_date);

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

create or replace function public.create_drill_bit_with_initial_run(
  p_bit jsonb,
  p_initial_run jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_bit_id uuid;
begin
  insert into public.drill_bits (
    bit_id, rig, bit_type, bit_size, dull_gauge, bit_grading, employee_cpf, remarks
  )
  select
    nullif(bit_record.bit_id, ''),
    bit_record.rig,
    bit_record.bit_type,
    bit_record.bit_size,
    bit_record.dull_gauge,
    nullif(bit_record.bit_grading, ''),
    nullif(bit_record.employee_cpf, ''),
    nullif(bit_record.remarks, '')
  from jsonb_to_record(p_bit) as bit_record(
    bit_id text,
    rig text,
    bit_type text,
    bit_size text,
    dull_gauge text,
    bit_grading text,
    employee_cpf text,
    remarks text
  )
  returning id into new_bit_id;

  if p_initial_run is not null then
    insert into public.drill_bit_runs (
      drill_bit_id, bit_grading, well_id, run_date, run_depth,
      pull_out_date, pull_out_depth, bit_hours
    )
    select
      new_bit_id,
      nullif(run_record.bit_grading, ''),
      nullif(run_record.well_id, ''),
      run_record.run_date,
      run_record.run_depth,
      run_record.pull_out_date,
      run_record.pull_out_depth,
      run_record.bit_hours
    from jsonb_to_record(p_initial_run) as run_record(
      bit_grading text,
      well_id text,
      run_date date,
      run_depth numeric,
      pull_out_date date,
      pull_out_depth numeric,
      bit_hours numeric
    );
  end if;

  return new_bit_id;
end;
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
alter table public.drill_bit_runs enable row level security;
alter table public.dashboard_admins enable row level security;

revoke all on table public.drill_bits from anon, authenticated;
grant select on table public.drill_bits to anon, authenticated;
grant insert, update, delete on table public.drill_bits to authenticated;
revoke all on table public.drill_bit_runs from anon, authenticated;
grant select on table public.drill_bit_runs to anon, authenticated;
grant insert, update, delete on table public.drill_bit_runs to authenticated;
revoke all on table public.dashboard_admins from anon, authenticated;

revoke all on function public.is_dashboard_admin() from public, anon, authenticated;
grant execute on function public.is_dashboard_admin() to authenticated;
revoke all on function public.create_drill_bit_with_initial_run(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.create_drill_bit_with_initial_run(jsonb, jsonb) to authenticated;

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

drop policy if exists "Anyone can read drill bit runs" on public.drill_bit_runs;
create policy "Anyone can read drill bit runs"
on public.drill_bit_runs
for select
to anon, authenticated
using (true);

drop policy if exists "Admins can add drill bit runs" on public.drill_bit_runs;
create policy "Admins can add drill bit runs"
on public.drill_bit_runs
for insert
to authenticated
with check ((select public.is_dashboard_admin()));

drop policy if exists "Admins can update drill bit runs" on public.drill_bit_runs;
create policy "Admins can update drill bit runs"
on public.drill_bit_runs
for update
to authenticated
using ((select public.is_dashboard_admin()))
with check ((select public.is_dashboard_admin()));

drop policy if exists "Admins can delete drill bit runs" on public.drill_bit_runs;
create policy "Admins can delete drill bit runs"
on public.drill_bit_runs
for delete
to authenticated
using ((select public.is_dashboard_admin()));

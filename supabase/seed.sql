with seed_data (sr_no, rig, bit_type, bit_size, bit_id, dull_gauge, bit_hours) as (
  values
    (1,  'E-1400-17', 'TCR', '6',      'P11A-1119', 'ok',    null::numeric),
    (2,  'E-1400-17', 'TCR', '6',      '6318033',   'ok',    null::numeric),
    (3,  'E-1400-17', 'TCR', '6',      null,        'ok',    null::numeric),
    (4,  'E-1400-17', 'TCR', '8 1/2',  'BS0604',    'f2/16', null::numeric),
    (5,  'E-1400-17', 'TCR', '8 1/2',  null,        'f1/16', null::numeric),
    (6,  'E-1400-17', 'TCR', '12 1/4', 'RG7066',    'f1/16', null::numeric),
    (7,  'E-1400-17', 'TCR', '17',     null,        'ok',    null::numeric),
    (8,  'E-1400-17', 'PDC', '8 1/2',  'A313133',   'f1/16', null::numeric),
    (9,  'E-1400-17', 'PDC', '8 1/2',  'A321324',   'ok',    null::numeric),
    (10, 'E-1400-17', 'PDC', '8 1/2',  'A313130',   'f4/16', null::numeric),
    (11, 'E-1400-17', 'PDC', '8 1/2',  'SP4422',    'ok',    null::numeric),
    (12, 'E-1400-17', 'PDC', '8 1/2',  'A313127',   'f2/16', null::numeric),
    (13, 'E-1400-17', 'PDC', '8 1/2',  '80713',     'f1/16', null::numeric),
    (14, 'E-1400-17', 'PDC', '12 1/4', 'SP0693',    'f2/16', null::numeric),
    (15, 'E-1400-17', 'PDC', '12 1/4', null,        'f3/16', null::numeric)
)
insert into public.drill_bits (sr_no, rig, bit_type, bit_size, bit_id, dull_gauge, bit_hours)
select
  seed.sr_no,
  seed.rig,
  seed.bit_type,
  seed.bit_size,
  seed.bit_id,
  seed.dull_gauge,
  seed.bit_hours
from seed_data as seed
where not exists (
  select 1
  from public.drill_bits as existing
  where existing.rig = seed.rig
    and existing.bit_type = seed.bit_type
    and existing.bit_size = seed.bit_size
    and existing.bit_id is not distinct from seed.bit_id
    and existing.dull_gauge = seed.dull_gauge
    and existing.bit_hours is not distinct from seed.bit_hours
);

select setval(
  'public.drill_bits_sr_no_seq',
  coalesce(max(sr_no), 1),
  max(sr_no) is not null
)
from public.drill_bits;

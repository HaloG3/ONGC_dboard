with seed_data (rig, bit_type, bit_size, bit_id, dull_gauge) as (
  values
    ('E-1400-17', 'TCR', '6',      'P11A-1119', 'ok'),
    ('E-1400-17', 'TCR', '6',      '6318033',   'ok'),
    ('E-1400-17', 'TCR', '6',      null,        'ok'),
    ('E-1400-17', 'TCR', '8 1/2',  'BS0604',    'f2/16'),
    ('E-1400-17', 'TCR', '8 1/2',  null,        'f1/16'),
    ('E-1400-17', 'TCR', '12 1/4', 'RG7066',    'f1/16'),
    ('E-1400-17', 'TCR', '17',     null,        'ok'),
    ('E-1400-17', 'PDC', '8 1/2',  'A313133',   'f1/16'),
    ('E-1400-17', 'PDC', '8 1/2',  'A321324',   'ok'),
    ('E-1400-17', 'PDC', '8 1/2',  'A313130',   'f4/16'),
    ('E-1400-17', 'PDC', '8 1/2',  'SP4422',    'ok'),
    ('E-1400-17', 'PDC', '8 1/2',  'A313127',   'f2/16'),
    ('E-1400-17', 'PDC', '8 1/2',  '80713',     'f1/16'),
    ('E-1400-17', 'PDC', '12 1/4', 'SP0693',    'f2/16'),
    ('E-1400-17', 'PDC', '12 1/4', null,        'f3/16')
)
insert into public.drill_bits (rig, bit_type, bit_size, bit_id, dull_gauge)
select seed.rig, seed.bit_type, seed.bit_size, seed.bit_id, seed.dull_gauge
from seed_data as seed
where not exists (
  select 1
  from public.drill_bits as existing
  where existing.rig = seed.rig
    and existing.bit_type = seed.bit_type
    and existing.bit_size = seed.bit_size
    and existing.bit_id is not distinct from seed.bit_id
    and existing.dull_gauge = seed.dull_gauge
);

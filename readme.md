website link: [halog3.github.io/ONGC_dboard](https://halog3.github.io/ONGC_dboard/)

drill bit information:

Drill bit information [ONGC Ankleshwar Asset]

Excel file is : [link][1drv.ms/x/c/8ad85779850132c2/IQCpvCLghbsVSpk2GrmryperATyUoohsp5htWvLORb7f4Bc?e=0iETg2](https://1drv.ms/x/c/8ad85779850132c2/IQCpvCLghbsVSpk2GrmryperATyUoohsp5htWvLORb7f4Bc?e=0iETg2)

| SR No | RIG Name  | Type of bit | Size of bit (inch) | Id of bit      | Dull gauge | Bit health (in hours) |
| ----- | --------- | ----------- | ------------------ | -------------- | ---------- | --------------------- |
| 1     | E-1400-17 | TCR         | 6                  | P11A-1119      | ok         |                       |
| 2     | E-1400-17 | TCR         | 6                  | 6318033        | ok         |                       |
| 3     | E-1400-17 | TCR         | 6                  | <no data></no> | ok         |                       |
| 4     | E-1400-17 | TCR         | 8 1/2              | BS0604         | f2/16      |                       |
| 5     | E-1400-17 | TCR         | 8 1/2              | <no data></no> | f1/16      |                       |
| 6     | E-1400-17 | TCR         | 12 1/4             | RG7066         | f1/16      |                       |
| 7     | E-1400-17 | TCR         | 17                 | <no data></no> | ok         |                       |
| 8     | E-1400-17 | PDC         | 8 1/2              | A313133        | f1/16      |                       |
| 9     | E-1400-17 | PDC         | 8 1/2              | A321324        | ok         |                       |
| 10    | E-1400-17 | PDC         | 8 1/2              | A313130        | f4/16      |                       |
| 11    | E-1400-17 | PDC         | 8 1/2              | SP4422         | ok         |                       |
| 12    | E-1400-17 | PDC         | 8 1/2              | A313127        | f2/16      |                       |
| 13    | E-1400-17 | PDC         | 8 1/2              | 80713          | f1/16      |                       |
| 14    | E-1400-17 | PDC         | 12 1/4             | SP0693         | f2/16      |                       |
| 15    | E-1400-17 | PDC         | 12 1/4             | <no data></no> | f3/16      |                       |

## Supabase setup and initial import

1. In the Supabase project, open **SQL Editor** and run [`supabase/setup.sql`](./supabase/setup.sql).
   Run it again after pulling schema updates. It creates/migrates the `drill_bits` table, enables public read-only access, restricts writes to authorized admins, and assigns SR numbers automatically.
2. Run [`supabase/seed.sql`](./supabase/seed.sql) to import the 15 rows above. Blank bit IDs and health values are stored as `NULL`; rerunning the import does not add duplicate rows.
3. Publish the site files. The home page previews six bits and has a **See all bits** button. To add or edit records, sign in at `admin.html` with an account authorized in `dashboard_admins`. The admin form offers the supported bit types and sizes, gauge increments from 0 (OK) to 16, employee name/designation, and remarks. Only rig, bit type, and bit size are required.

website link: [halog3.github.io/ONGC_dboard](https://halog3.github.io/ONGC_dboard/)

drill bit information:

Drill bit information [ONGC Ankleshwar Asset]

Excel file is : [link][1drv.ms/x/c/8ad85779850132c2/IQCpvCLghbsVSpk2GrmryperATyUoohsp5htWvLORb7f4Bc?e=0iETg2](https://1drv.ms/x/c/8ad85779850132c2/IQCpvCLghbsVSpk2GrmryperATyUoohsp5htWvLORb7f4Bc?e=0iETg2)

| RIG Name  | Type of bit | Size of bit (inch) | Id of bit | Dull gauge |
| --------- | ----------- | ------------------ | --------- | ---------- |
| E-1400-17 | TCR         | 6                  | P11A-1119 | ok         |
| E-1400-17 | TCR         | 6                  | 6318033   | ok         |
| E-1400-17 | TCR         | 6                  |           | ok         |
| E-1400-17 | TCR         | 8 1/2              | BS0604    | f2/16      |
| E-1400-17 | TCR         | 8 1/2              |           | f1/16      |
| E-1400-17 | TCR         | 12 1/4             | RG7066    | f1/16      |
| E-1400-17 | TCR         | 17                 |           | ok         |
| E-1400-17 | PDC         | 8 1/2              | A313133   | f1/16      |
| E-1400-17 | PDC         | 8 1/2              | A321324   | ok         |
| E-1400-17 | PDC         | 8 1/2              | A313130   | f4/16      |
| E-1400-17 | PDC         | 8 1/2              | SP4422    | ok         |
| E-1400-17 | PDC         | 8 1/2              | A313127   | f2/16      |
| E-1400-17 | PDC         | 8 1/2              | 80713     | f1/16      |
| E-1400-17 | PDC         | 12 1/4             | SP0693    | f2/16      |
| E-1400-17 | PDC         | 12 1/4             |           | f3/16      |

## Supabase setup and initial import

1. In the Supabase project, open **SQL Editor** and run [`supabase/setup.sql`](./supabase/setup.sql). Run it again after pulling schema updates. It migrates `drill_bits` into the bit master table, creates the related `drill_bit_runs` history table, enables public read-only access, and restricts writes to authorized admins.
2. Run [`supabase/seed.sql`](./supabase/seed.sql) to import the 15 bit records above. Running the import again does not add matching records.
3. Publish the site files. The home page previews six bits and has a **See all bits** button. On mobile, tap a bit ID to expand its details and run history. Sign in at `admin.html` with an account authorized in `dashboard_admins` to manage bits and their runs.

Each run records a grading, well ID, run/pull-out timestamps, and run/pull-out depths. The database derives bit hours from the elapsed timestamps and bit run from pull-out depth minus run depth. A bit's cumulative bit run is the sum of its completed run distances. Run and pull-out timestamps are entered in the administrator's local time; pull-out values may be left blank until the run is complete. Depths use the same unit supplied by the drilling records.

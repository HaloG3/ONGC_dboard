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

1. In the Supabase project, open **SQL Editor** and run [`supabase/setup.sql`](./supabase/setup.sql) before publishing this version. It creates or updates the bit master table and related `drill_bit_runs` history table, converts stored run timestamps to India-local dates, preserves existing calculated hours as editable values, enables public read-only access, and restricts writes to authorized admins. Run it again after future schema updates.
2. Run [`supabase/seed.sql`](./supabase/seed.sql) to import the 15 bit records above. Running the import again does not add matching records.
3. Publish all site files, including `all-bits.html`, `theme.js`, and `help.js`. The dashboard shows inventory summaries, rig and dull-gauge charts, and a carousel for recently added bits. Use **Browse all drill bits** for the searchable full register; on mobile, tap a bit ID to expand its details and run history. Search results on the home page appear only after searching or applying a filter. Sign in at `admin.html` with an account authorized in `dashboard_admins` to manage bits and their runs.

Each bit stores an optional IADC grading and employee CPF number. Each run records an optional well ID, grading, run/pull-out dates, run/pull-out depths, and manually entered bit hours. Bit run is calculated as pull-out depth minus run depth, and average ROP is bit run divided by bit hours; a zero or missing bit-hours value has no average ROP. The initial bit and optional first run are saved together in one PostgreSQL transaction; individual run edits and deletions are single database statements. PostgreSQL constraints preserve data integrity when multiple administrators submit records concurrently. A bit's cumulative bit run is the sum of its completed run distances. Dates are displayed as `DD Mon YYYY`; pull-out values may be left blank until the run is complete. Depths use the same unit supplied by the drilling records. Dull gauge values greater than 6/16 are counted as faults.

Run the focused calculation tests with `node --test tests/calculations.test.mjs`.

# ONGC Drill Bit Tracker

Responsive drill-bit inventory with a public read-only dashboard and a separate administrator page. Supabase provides email/password authentication and PostgreSQL storage; row-level security is the authority for who can change inventory.

## What users can do

- View and search inventory by bit ID, rig, type, size, dull gauge, and holder.
- Filter by the five Ankleshwar rigs and by bit size.
- Open the admin sign-in by clicking the ONGC badge.
- Admins can add, edit, and delete records after signing in.

## One-time setup

### 1. Create the free Supabase project

Create a Supabase project, then open **SQL Editor** and run [`supabase/setup.sql`](./supabase/setup.sql). The script creates the inventory table, an admin allowlist, and row-level security policies:

- Anyone can read inventory.
- Only users listed in `dashboard_admins` can insert, update, or delete.
- The admin allowlist itself cannot be changed through the website.

### 2. Configure the admin account

In Supabase **Authentication → Users**, create/invite the administrator account and set its password. Do not enable public sign-up. Copy that user's UUID and run this in the SQL Editor:

```sql
insert into public.dashboard_admins (user_id)
values ('PASTE_AUTH_USER_UUID_HERE')
on conflict (user_id) do nothing;
```

Only add trusted administrators to this table. An account without an allowlist entry can sign in but cannot manage inventory.

### 3. Connect the static site

In [`supabase-config.js`](./supabase-config.js), set:

- `SUPABASE_URL` to the project's Project URL.
- `SUPABASE_ANON_KEY` to the project's publishable/anon key.

These are public browser values, not passwords. Never put a Supabase `service_role` key in this site. Database security is enforced by the SQL row-level security policies, not by hiding the browser key.

### 4. Host the site

Deploy these six static files to Cloudflare Pages, Netlify, or another static host as the site root:

- `index.html`
- `admin.html`
- `app.js`
- `admin.js`
- `styles.css`
- `supabase-config.js`

Do not upload the PDF or setup notes unless you intend to publish them. No build step or GitHub repository is required. The site uses the free Supabase JavaScript client CDN; Supabase and hosting free-plan limits apply.

## Inventory fields

Tracking ID is optional. Rig, bit type, size, and dull gauge are required. Bit health in hours and Taken By are optional. Rig values are restricted in the database to:

- E-1400-17
- E-1400-7
- E-1400-5
- NG-1500-4
- NG-1500-8

The public dashboard refreshes its inventory every minute. Admin changes are saved directly to Supabase and become visible on the next refresh.

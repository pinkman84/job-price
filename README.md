# Job Pricer

A tool for contractors to price a job and save it for later reference — accessible from
any device, with cloud data, auth, and room to attach photos.

## Stack

- **React + Vite + TypeScript** — single-page app, client-side routed with `react-router-dom`.
- **Supabase** — Postgres database, auth, and file storage in one backend.
- Deployment target: any static host (Vercel/Netlify/Cloudflare Pages) since it's a pure SPA
  talking directly to Supabase.

## Data model

Normalized relational schema, all tables scoped per-user via RLS:

- **`addresses`** — reusable postal address (used for both a client's billing address and a
  job's site address, which are often different).
- **`clients`** — name + billing `address_id`. A client's running balance isn't stored — it's
  derived from `jobs` via the `client_outstanding_totals` view, so it can't drift out of sync.
- **`tax_codes`** — reusable named rates (e.g. `VAT20` → 0.20) you can apply to a job.
- **`suppliers`** / **`materials`** — a material (e.g. "6mm mild steel plate") is reusable, but
  its price is market-driven and varies by supplier, so pricing lives separately in
  **`material_prices`** (material × supplier × cost × timestamp) with a `material_latest_prices`
  view for the current known price per supplier.
- **`jobs`** — core fields (`name`, `client_id`, `address_id`, `status`, `due_date`,
  `date_awarded`), plus `subtotal`, `tax_rate` (a snapshot, independent of `tax_codes.rate` so
  past quotes don't change if a tax code's rate is edited later), and generated `tax_amount` /
  `total` columns. `paid_in_full` and `amount_outstanding` are tracked directly on the job.
- **`job_line_items`** — a job's priced lines (description, quantity, unit cost, optionally
  linked to a `material_id`/`supplier_id`); `subtotal` on the job is the sum of these.
- **`job_images`** — photos, pointing at files in a private Supabase Storage bucket
  (`job-images`).

See [`supabase/schema.sql`](supabase/schema.sql) for the full schema, generated columns, views,
and row-level security policies.

## Getting started

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the schema** — open the SQL editor in your Supabase project and run the contents of
   [`supabase/schema.sql`](supabase/schema.sql). This creates all tables/views, RLS policies, and
   the `job-images` storage bucket.
3. **Configure env vars** — copy `.env.example` to `.env` and fill in your project's URL and anon
   key (Project Settings → API in Supabase).
4. **Install and run**:

   ```bash
   npm install
   npm run dev
   ```

5. **Enable email auth** — Supabase projects have email/password auth on by default. For local
   dev, you can turn off "Confirm email" under Authentication → Providers → Email so sign-up
   works immediately.

6. **Run new migrations** — if your database predates a migration in
   [`supabase/migrations/`](supabase/migrations), run it in the SQL editor (e.g.
   `0004_travel_and_fuel.sql` for travel costing).

## Travel & fuel lookup (optional)

The job form can look up the drive from your home base (Settings) to the job site and the latest
UK average fuel price. Both run as Supabase Edge Functions, so no API key ever reaches the browser.
Without them, you can still type distance, drive time and fuel price in by hand.

- **`travel-estimate`** — driving distance/time via the Google **Routes API** (Compute Routes,
  Essentials tier: no live traffic, 10,000 free requests a month at the time of writing). It's
  only called when you press *Look up*, and the result is saved on the job.
- **`fuel-price`** — latest weekly UK average petrol/diesel pump price from the DESNZ
  [weekly road fuel prices](https://www.gov.uk/government/statistics/weekly-road-fuel-prices)
  statistics on GOV.UK. Free, no key.

Setup:

1. In [Google Cloud Console](https://console.cloud.google.com/): create a project, enable
   **Routes API**, and create an API key. Under the key's *API restrictions*, restrict it to
   Routes API only.
2. **Cap usage so you can never leave the free tier:** APIs & Services → Routes API → Quotas,
   and set *Compute Routes requests per day* to something small (e.g. 100). Optionally add a
   billing budget alert too.
3. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), then from this repo:

   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase secrets set GOOGLE_MAPS_API_KEY=<your-key>
   supabase functions deploy travel-estimate --no-verify-jwt
   supabase functions deploy fuel-price --no-verify-jwt
   ```

   `--no-verify-jwt` is intentional: the functions check the caller is a signed-in user
   themselves. The gateway's own JWT check doesn't work with Supabase's newer API keys and
   fails without CORS headers, which shows up in the browser as a CORS error.
   (On Windows without the CLI installed, prefix each command with `npx`.)
4. In the app, open **Settings** and fill in your home base address, working day length, travel
   rate, van MPG and fuel type.

How a job's travel is priced:

- **Travel time** = round trip × workers × days, charged at the travel rate (£/hr).
- **Working hours left each day** = working day (e.g. 9h) − round trip, shown on the job.
- **Fuel** = round-trip miles × days × vehicles ÷ MPG → litres × pump price.
- Both are added as *Travel* line items when the job is saved. Rate, MPG and fuel price are
  stored on the job, so later changes in Settings don't alter existing quotes.

## Current features

- Email/password auth (sign up, sign in, sign out), gated routes.
- Create, view, edit, and delete jobs with itemized line items, a job site address, tax rate,
  and payment status.
- Typing a client name on the job form finds-or-creates that client, so clients build up as a
  reusable list automatically.
- Job list with status badges and computed totals.
- Material, labour and other-charge lines with per-line margin, fixed UK VAT rates.
- Clients, materials (with supplier prices) and labour rates pages; profile settings.
- Travel costing: distance/drive time to site, travel hours per worker per day, working hours
  left in the day, and a fuel sundry from UK average pump prices.

## Roadmap / not yet built

- Image upload UI for the `job-images` bucket (schema and RLS are already in place).
- A dedicated clients page (view a client's job history and running balance from
  `client_outstanding_totals`).
- PDF/shareable quote export.
- Search/filter/sort on the job list.
- Native iOS/Android wrapper — deferred. The SPA is the priority; if a native app is warranted
  later, wrapping this same Supabase backend (e.g. via Capacitor, or a React Native rewrite
  sharing the data layer) is the planned path rather than building native from scratch.

## Project structure

```
src/
  lib/supabase.ts          Supabase client
  context/AuthContext.tsx  Session state
  components/              Shared components (route guard)
  pages/                   Login, JobsList, JobForm, JobDetail
  types.ts                 Job/Client/Address/Material/Supplier/TaxCode/JobLineItem types
supabase/schema.sql        DB schema + views + RLS + storage bucket, run manually in Supabase
supabase/migrations/       Incremental SQL for existing databases
supabase/functions/        Edge Functions: travel-estimate (Google Routes), fuel-price (GOV.UK)
```

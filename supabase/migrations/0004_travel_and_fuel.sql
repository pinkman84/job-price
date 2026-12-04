-- Run this in the Supabase SQL editor against your existing database.
-- Adds job travel costing: distance/drive time from home base to site, travel
-- hours charged per worker per day, and a fuel sundry per vehicle.

-- ---------------------------------------------------------------------------
-- Profile defaults used when pricing a new job.
-- ---------------------------------------------------------------------------
alter table profiles add column if not exists workday_hours numeric not null default 9;
alter table profiles add column if not exists travel_rate_hourly numeric not null default 0;
alter table profiles add column if not exists vehicle_mpg numeric not null default 35;
alter table profiles add column if not exists fuel_type text not null default 'diesel';
alter table profiles drop constraint if exists profiles_fuel_type_check;
alter table profiles add constraint profiles_fuel_type_check check (fuel_type in ('diesel', 'petrol'));

-- ---------------------------------------------------------------------------
-- Per-job travel inputs. Rate, MPG and fuel price are snapshots taken when the
-- job is priced (like tax_rate), so changing Settings later doesn't silently
-- change an old quote. Distance/time are one way, home base -> site.
-- ---------------------------------------------------------------------------
alter table jobs add column if not exists workers int not null default 1;
alter table jobs add column if not exists days_on_site numeric not null default 1;
alter table jobs add column if not exists vehicles int not null default 1;
alter table jobs add column if not exists travel_one_way_miles numeric;
alter table jobs add column if not exists travel_one_way_minutes numeric;
alter table jobs add column if not exists travel_rate_hourly numeric;
alter table jobs add column if not exists vehicle_mpg numeric;
alter table jobs add column if not exists fuel_price_ppl numeric;
alter table jobs add column if not exists fuel_price_source text;

-- ---------------------------------------------------------------------------
-- Travel time and fuel sundry are stored as line items of their own kind, so
-- the job subtotal and totals keep working unchanged.
-- ---------------------------------------------------------------------------
alter table job_line_items drop constraint if exists job_line_items_kind_check;
alter table job_line_items add constraint job_line_items_kind_check
  check (kind in ('material', 'labour', 'other', 'travel'));

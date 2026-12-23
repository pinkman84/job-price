// Turns data/options.json into supabase/seed.sql. Run with: npm run seed:build
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url)
const options = JSON.parse(readFileSync(new URL('data/options.json', root), 'utf8'))
const sql = (v) => (v == null ? 'null' : `'${String(v).replaceAll("'", "''")}'`)

const keys = options.map((o) => `${o.name}|${o.region ?? ''}`)
const duplicate = keys.find((k, i) => keys.indexOf(k) !== i)
if (duplicate) throw new Error(`Listed twice in data/options.json: ${duplicate}`)

const rows = options.map(
  (o) => `  (${[o.name, o.tagline, o.category, o.emoji, o.region].map(sql).join(', ')})`,
)

writeFileSync(
  new URL('supabase/seed.sql', root),
  `-- Generated from data/options.json by scripts/build-seed.mjs. Do not edit by hand.
-- Safe to re-run: updates what changed and retires options that left the list.
begin;

create temp table incoming (name text, tagline text, category text, emoji text, region text)
  on commit drop;

insert into incoming (name, tagline, category, emoji, region) values
${rows.join(',\n')};

insert into public.options (name, tagline, category, emoji, region)
select name, tagline, category, emoji, region from incoming
on conflict (name, coalesce(region, '')) where group_id is null
do update set tagline = excluded.tagline, category = excluded.category,
              emoji = excluded.emoji, active = true;

update public.options o set active = false
where o.group_id is null and not exists (
  select 1 from incoming i where i.name = o.name and i.region is not distinct from o.region
);

commit;
`,
)
console.log(`Wrote ${options.length} options to supabase/seed.sql`)

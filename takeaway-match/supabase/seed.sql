-- Generated from data/options.json by scripts/build-seed.mjs. Do not edit by hand.
-- Safe to re-run: updates what changed and retires options that left the list.
begin;

create temp table incoming (name text, tagline text, category text, emoji text, region text)
  on commit drop;

insert into incoming (name, tagline, category, emoji, region) values
  ('McDonald''s', 'Burgers and fries', 'burger', '🍟', null),
  ('KFC', 'Fried chicken', 'chicken', '🍗', null),
  ('Burger King', 'Flame-grilled burgers', 'burger', '🍔', null),
  ('Domino''s', 'Pizza', 'pizza', '🍕', null),
  ('Subway', 'Subs and wraps', 'sandwich', '🥪', null),
  ('Nando''s', 'Peri-peri chicken', 'chicken', '🌶️', null),
  ('Greggs', 'Sausage rolls and bakes', 'sandwich', '🥐', null),
  ('Pizza Hut', 'Pizza', 'pizza', '🍕', null),
  ('Papa Johns', 'Pizza', 'pizza', '🍕', null),
  ('Five Guys', 'Burgers and shakes', 'burger', '🍔', null),
  ('Wagamama', 'Ramen and katsu', 'asian', '🍜', null),
  ('Taco Bell', 'Tacos and burritos', 'mexican', '🌮', null),
  ('Popeyes', 'Louisiana fried chicken', 'chicken', '🍗', null),
  ('Wingstop', 'Wings', 'chicken', '🍗', null),
  ('PizzaExpress', 'Pizza and dough balls', 'pizza', '🍕', null),
  ('German Doner Kebab', 'Kebabs', 'kebab', '🥙', null),
  ('Fish and chips', 'From the local chippy', 'chippy', '🐟', null),
  ('Chinese', 'From your local', 'asian', '🥡', null),
  ('Indian', 'Curry night', 'curry', '🍛', null),
  ('Thai', 'Curries and noodles', 'asian', '🍲', null),
  ('Sushi', 'Rolls and nigiri', 'asian', '🍣', null),
  ('Kebab shop', 'From your local', 'kebab', '🥙', null),
  ('Dessert', 'Waffles, ice cream, cake', 'dessert', '🧇', null),
  ('Munchy box', 'A bit of everything', 'kebab', '📦', 'Scotland'),
  ('Blue Lagoon', 'Fish and chips', 'chippy', '🐟', 'Scotland'),
  ('Parmo', 'Teesside''s finest', 'chicken', '🧀', 'North East'),
  ('Rice and three', 'Manchester curry cafe', 'curry', '🍛', 'North West'),
  ('Orange chips', 'Battered Black Country chips', 'chippy', '🍟', 'West Midlands'),
  ('Balti', 'Birmingham balti house', 'curry', '🍛', 'West Midlands'),
  ('Morley''s', 'South London fried chicken', 'chicken', '🍗', 'London'),
  ('Half and half', 'Curry with rice and chips', 'curry', '🍛', 'Wales'),
  ('Boojum', 'Burritos', 'mexican', '🌯', 'Northern Ireland');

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

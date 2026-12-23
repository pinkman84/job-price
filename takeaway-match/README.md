# Takeaway Match (working title)

Everyone in a group swipes on takeaway options. When you all like the same one, it's a match.
One Expo (React Native) codebase for iOS and Android, with Supabase behind it.

This folder is self-contained and shares nothing with Job Pricer.

## Run it

```bash
npm install
npm start
```

With no Supabase details set, it runs as a demo with pretend friends and saves nothing.

## Go live

1. Create a Supabase project just for this app.
2. In the SQL editor, run `supabase/migrations/20261223000000_init.sql`, then `supabase/seed.sql`.
3. Under Authentication, turn on anonymous sign-ins. People only enter a name.
4. Copy `.env.example` to `.env`, fill in the project URL and anon key, and restart `npm start`.

## Change the takeaway list

Edit `data/options.json`. `region: null` means nationwide; otherwise use a name from `src/regions.ts`.
Then run `npm run seed:build` and run the new `supabase/seed.sql` in the SQL editor.
Don't edit `seed.sql` directly.

## How matching works

- Who's deciding is fixed when a round starts. People who join later are in the next round.
- A match needs a yes from everyone in the round, and you can keep swiping after one.
- If everyone finishes without a match, the results show the options with the most votes.
- The app never shows who said no.
- The rules live in the database functions in the migration, not in the app. `src/backend/demo.ts`
  imitates them for the demo, so change both together.

## Not built yet

- Push notifications. Alerts only appear while the app is open.
- Account recovery. Deleting the app or changing phone loses your groups.

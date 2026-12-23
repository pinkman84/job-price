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
2. In the SQL editor, run both files in `supabase/migrations`, oldest first,
   then `supabase/seed.sql`.
3. Under Authentication, turn on anonymous sign-ins. People only enter a name.
4. Copy `.env.example` to `.env`, fill in the project URL and anon key, and restart `npm start`.

## Push notifications

The database sends these through Expo's push service (`supabase/migrations/20261224000000_push.sql`):

- **New round:** "Sam wants to know what you fancy", to everyone but the person who started it.
- **First match of a round:** "Sam wants the same thing as you" ("Everyone wants..." in bigger groups),
  to everyone but the person who made it. Later matches in that round only show in the app.

They need a real build on a real phone. The demo, browsers and Expo Go on Android don't get them.

1. Create a free Expo account, then link the project, which adds its ID to `app.json`:

   ```bash
   npx eas-cli@latest init
   ```

2. **iPhone:** you need a paid Apple Developer account. The build sets up the push key for you.
3. **Android:** create a Firebase project, save its `google-services.json` in this folder, and set
   `expo.android.googleServicesFile` to it in `app.json`. Then upload the Firebase service account key
   with `npx eas-cli@latest credentials`. Never commit that key.
4. Add the two values from `.env` to the Expo project's environment variables. Cloud builds don't
   see `.env`, and without them the build runs as the demo.
5. Build and install it:

   ```bash
   npx eas-cli@latest build --profile preview
   ```

It asks for an app identifier such as `com.yourname.appname`. That can't change once the app is in
the stores, so pick the name first.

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

- Account recovery. Deleting the app or changing phone loses your groups.

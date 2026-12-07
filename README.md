# NarsKaNa

Flashcard and quiz study tool for Filipino nursing reviewees.

## Local setup

1. Node 20+, Docker Desktop running.
2. `npm install`
3. `npx supabase start` then copy `API_URL` and the anon key into `.env.local` (see `.env.example`).
4. `npx supabase db reset` (applies migrations and seeds invite code `LOCALDEV`).
5. `npm run dev`

Tests: `npm test` (app + Edge Function logic), `npx supabase test db` (database rules) and `npm run test:functions-db` (Edge Functions' real data layer; needs Deno and the local stack).

## Invite codes

Sign-up is invite-only. Until the admin page exists, create codes in the Supabase SQL editor:

```sql
insert into public.invite_codes (code, max_uses) values ('CLASSMATES', 10);
```

Local test account (created during development against the local stack only): username `tester1`, email `tester1@narskana.test`, password `localdev-pass-1` (and `tester2` / `tester2@narskana.test` / `localdev-pass-2`). They disappear on `npx supabase db reset`.

## Google sign-in

Google accounts still need an invite: after the first Google sign-in the app asks for an invite code and a username (`/welcome`), and the database (`claim_invite`) checks the code. Until then the account can't save anything.

One-time setup for the hosted project:

1. **Google Cloud Console** → APIs & Services:
   - OAuth consent screen: External, app name NarsKaNa, your support email.
   - Credentials → Create credentials → OAuth client ID → Web application.
     - Authorized JavaScript origins: `http://localhost:5173` and your live site's address.
     - Authorized redirect URI: `https://pelerpygcrauianortdy.supabase.co/auth/v1/callback`
2. **Supabase dashboard** → Authentication → Sign In / Providers → Google: turn it on and paste the Client ID and Client Secret from step 1.
3. **Supabase dashboard** → Authentication → URL Configuration:
   - Site URL: your live site's address (or `http://localhost:5173` until you have one).
   - Redirect URLs: add `http://localhost:5173/**` and your live site's address with `/**`.
4. Apply the database change:
   ```sh
   npx supabase link --project-ref pelerpygcrauianortdy
   npx supabase db push
   ```

## Admin

Make yourself admin in the Supabase SQL editor (then reload the site; an Admin link appears in the header):

```sql
update public.profiles set role = 'admin' where username = '<your username>';
```

The admin page (`/admin`) reviews reported decks (dismiss or unlist) and manages invite codes.

## Install on iPad or phone

NarsKaNa is a website that can also sit on your home screen like an app:

- **iPad / iPhone (Safari):** open the site, tap Share, then **Add to Home Screen**.
- **Android / Chrome:** open the site, then menu → **Install app** (or **Add to Home screen**).

Decks you've opened once can be studied offline (Flashcards and Quiz); your progress uploads when you're back online.

# WanderTrove

Plan trips, add stops, see them on a map, and come back to them. React + TypeScript + Vite, with Supabase (Postgres + Auth + Storage) and Leaflet/OpenStreetMap for the map.

## Setup

1. Create a project at supabase.com.
2. In its SQL editor, run the files in `supabase/migrations/` in order (0001 to 0005), then the files in `supabase/tests/` (every line should say PASS).
3. In Authentication settings, decide whether email confirmation is on (the sign-up page handles both).
4. `cp .env.example .env` and fill in the project URL and the **public** anon key. Never use the `service_role` key here.
5. `npm install`, then `npm run dev`.
6. Regenerate types: `npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts`

## Scripts

`npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` (unit and component tests) · `npm run build` · `npm run e2e` (end-to-end)

## Map

On the trip form, "Find on map" looks a stop up by name with OpenStreetMap's free Nominatim search and saves its position; the trip page then shows the pinned stops on a Leaflet map. No API key is needed. Nominatim's usage policy allows light use only (about one search a second, no search-as-you-type), which is how the app uses it. If the app gets busy, switch `src/lib/geocode.ts` to a paid or self-hosted geocoder.

## Database tests without Docker

`supabase/local_stub.sql` fakes just enough of Supabase for the migrations and SQL tests to run on a plain Postgres. The commands are at the top of that file. `avatars_test.sql` still needs a real local Supabase.

## Deploying

Vercel (`vercel.json`) and Netlify (`public/_redirects`) are both set up to send every address to the app, so links like `/trips/<id>` work when opened directly. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment settings, and add the deployed address under Authentication -> URL Configuration in Supabase.

## End-to-end tests

The Playwright tests in `e2e/` drive a real browser against a real Supabase, so they need a database that is safe to fill with test users.

1. Install Docker, then run `npx supabase start` (it applies the migrations). Email confirmation is off in `supabase/config.jsonc`, which the tests rely on.
2. `cp .env.e2e.example .env.e2e` and paste in `API_URL` and `ANON_KEY` from `npx supabase status -o env`.
3. `npx playwright install chromium`, then `npm run e2e` (or `npx playwright test --ui` to watch).

Never point `.env.e2e` at your real project: each run creates users and trips.

What they cover: sign-up, login, logout and route guards; creating, reordering, editing and deleting trips; that private trips stay private (including direct API calls as another user); public sharing, Explore search and paging; profile, password and picture upload; the stop map; and a phone-sized smoke test.

GitHub Actions (`.github/workflows/ci.yml`) runs the checks, the SQL security tests and the end-to-end tests on every push and pull request.

## Status

- [x] Phase 0: project setup
- [x] Phase 1: database and security rules
- [x] Phase 2: sign-up, login, logout, protected routes
- [x] Phase 3: trips (list, create with stops, detail, edit, delete)
- [x] Phase 4: Explore, public/private toggle, profile (details, avatar, password)
- [x] Phase 5a: unit, component and end-to-end tests; CI
- [x] Phase 5b: mobile and accessibility pass, stop map
- [ ] Phase 6: deploy, production Supabase project

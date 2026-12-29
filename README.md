# Civic Connect

**Report it. Track it. See it fixed.** — a civic issue app for Indian cities, piloting in Noida.

Most complaint apps stop at "complaint registered". Civic Connect is built around the other end:
**a problem only counts as fixed when someone other than the fixer confirms it on the ground.**

It runs in one of two modes, decided at build time:

- **Shared** (Supabase keys set): real accounts and one database for everyone. Starts empty.
- **Demo** (no keys): everything stays on the phone, with invented sample reports. These are not real
  complaints or the real performance of any authority or NGO.

## The loop

1. **Report** — photo, category, pin on the map. Three steps, under a minute. English or Hindi.
2. **Verify** — neighbours tap "I see this too". Three confirmations mark a report as verified.
3. **Own** — each category has a responsible department and a target time. Miss the target and the
   report escalates one level for every further period missed (up to level 3), in public.
4. **Fix** — the authority, an NGO or a citizen takes it up and posts an "after" photo. The app
   records how far from the reported spot the photo was taken.
5. **Confirm** — the fixer cannot close their own work. The reporter, or two other citizens, must
   answer "Is it really fixed?". Officers and NGO staff cannot sign off each other. "Not fixed" reopens it and costs the sector points.
6. **Score** — every sector gets a 0–100 score and an A–E grade.

### Sector score

| Part | Points |
|------|--------|
| Share of reports with a confirmed fix | 45 |
| Share of fixes delivered inside the target time | 25 |
| How little of the open backlog is overdue | 15 |
| Citizen participation (confirmations per report) | 15 |
| Each reopened fix | −3 (max −12) |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm test           # database rules, run against an in-memory Postgres
```

With no `.env` you get the demo. To go live, follow [docs/GO-LIVE.md](docs/GO-LIVE.md).

## Install it on a phone

The app is a PWA. Phones only offer "Install" / "Add to Home screen" over **HTTPS**, so deploy
`dist/` to any static host (Netlify, Vercel, Cloudflare Pages, Firebase Hosting), open the URL in
Chrome on Android and choose **Install app**. On iPhone: Safari → Share → **Add to Home Screen**.
The camera and GPS also need HTTPS.

## Demo script (demo mode: one phone, three roles)

1. As **Citizen**: tap **+**, take a photo, pick a category, confirm the pin, submit.
2. **Me → Demo role → Authority officer** (or NGO partner): open the report, **Take this up**,
   then **Post fix photo**.
3. Switch back to **Citizen**: Home shows "Was this really fixed?" — open it, drag the
   before/after slider, tap **Yes, fixed**. The sector score moves.

## Loopholes closed in shared mode

| Loophole | Rule, enforced in the database |
|----------|--------------------------------|
| Anyone can call themselves an officer | Only an admin gives out roles |
| Fixer, or a colleague, confirms the fix | Fixer never votes; only the reporter or two citizens can close |
| One person reopens closed work to hurt a score | Takes the reporter or two people, with a reason |
| Officer takes up a report and sits on it | Can hand it back; after the target date anyone may fix it |
| Points farming | Points are set by the server, taken back on undo or reopening |
| Spam | 10 reports, 30 comments, 30 fixes, 10 flags and 50 photos per person per day |
| Fake or abusive posts | Flag button, hidden after 5 flags until an admin reviews, accounts can be blocked |
| Double posting on a weak connection | A retry reuses the same report |
| Slow neighbours make a fixer look late | The clock stops when the fix is posted |
| One pothole gives a sector an "E" | No grade below 3 reports |
| Reports far from any listed sector | Counted as "Rest of Noida", not blamed on the nearest one |

## Known gaps

- **Fake GPS.** A phone can lie about where a photo was taken. The distance is a hint; people decide.
- **Several accounts.** Two extra Google accounts can confirm a fix. Blocking is by hand.
- **No hand-off to the Noida Authority.** The app says so on every report.
- **No push or WhatsApp notifications.** People see changes when they open the app.
- **Sector boundaries** are 1.5 km circles around 12 approximate centres, not official limits.
- **Map tiles** come from OpenStreetMap's free servers, which are not meant for heavy use. Set
  `VITE_TILE_URL` to a paid provider before a wide launch.
- **Terms and privacy text** (`src/screens/Legal.tsx`) is a plain-language draft, not legal advice.

## Structure

```
src/
  lib/      types, Noida sectors + categories + SLA, scoring, store (demo), live (Supabase), i18n, sample data
  screens/  Login, Onboarding, Home, MapScreen, Report, IssueDetail, Scores, Me, Moderation, Legal
  ui/       shared components
supabase/
  migrations/  tables, rules and photo storage
  tests/       checks for those rules
```

`firestore.rules` and `firebase-applet-config.json` are left from the earlier Firebase version and are not used.

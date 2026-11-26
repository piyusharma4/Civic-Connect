# Civic Connect

**Report it. Track it. See it fixed.** — a civic issue app for Indian cities, piloting in Noida.

Most complaint apps stop at "complaint registered". Civic Connect is built around the other end:
**a problem only counts as fixed when someone other than the fixer confirms it on the ground.**

> Status: proof of concept. Sample reports in the app are invented for illustration and are not real
> complaints or the real performance of any authority or NGO.

## The loop

1. **Report** — photo, category, pin on the map. Three steps, under a minute. English or Hindi.
2. **Verify** — neighbours tap "I see this too". Three confirmations mark a report as verified.
3. **Own** — each category has a responsible department and a target time. Miss the target and the
   report escalates one level for every further period missed (up to level 3), in public.
4. **Fix** — the authority, an NGO or a citizen takes it up and posts an "after" photo. The app
   records how far from the reported spot the photo was taken.
5. **Confirm** — the fixer cannot close their own work. The reporter, or two other citizens, must
   answer "Is it really fixed?". "Not fixed" reopens it and costs the sector points.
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
```

No API keys are needed. The map uses OpenStreetMap tiles.

## Install it on a phone

The app is a PWA. Phones only offer "Install" / "Add to Home screen" over **HTTPS**, so deploy
`dist/` to any static host (Netlify, Vercel, Cloudflare Pages, Firebase Hosting), open the URL in
Chrome on Android and choose **Install app**. On iPhone: Safari → Share → **Add to Home Screen**.
The camera and GPS also need HTTPS.

## Demo script (one phone, three roles)

1. As **Citizen**: tap **+**, take a photo, pick a category, confirm the pin, submit.
2. **Me → Demo role → Authority officer** (or NGO partner): open the report, **Take this up**,
   then **Post fix photo**.
3. Switch back to **Citizen**: Home shows "Was this really fixed?" — open it, drag the
   before/after slider, tap **Yes, fixed**. The sector score moves.

## What is real and what is not yet

| Works now | Not built yet |
|-----------|---------------|
| Full report → fix → confirm → score loop | Accounts and phone-number login (OTP) |
| Camera capture, compression, before/after | A shared backend — data lives on the device |
| GPS distance check on proof photos | Push / WhatsApp notifications |
| Duplicate detection within 60 m | Real sector boundaries (nearest centre is used) |
| SLA clock and escalation levels | Any real hand-off to an authority system |
| Hindi + English, installable, offline shell | Moderation and abuse controls |

## Structure

```
src/
  lib/      types, Noida sectors + categories + SLA, scoring, store (IndexedDB), i18n, sample data
  screens/  Onboarding, Home, MapScreen, Report, IssueDetail, Scores, Me
  ui/       shared components
```

`firestore.rules` and `firebase-applet-config.json` are left from the earlier version for when the
shared backend is added; the current build does not use them.

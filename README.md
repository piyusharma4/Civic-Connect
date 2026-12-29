# Civic Connect

**Report it. Chase it. See it fixed.** An Android app (and installable web app) for civic problems in Noida.

It does not wait for any office to join. It writes your complaint, opens the official channel, reminds you
to follow up, and counts a problem as fixed only when someone other than the fixer confirms it.

> Independent project. Not part of Noida Authority or the UP government. Version 1 pilot.

## The loop

1. **Report**: photo, category, details, pin, sector.
2. **File it officially**: WhatsApp or phone, with the message written in English or Hindi.
3. **Follow up**: save the complaint number. The app says when to remind and when to take it to UP Jansunwai.
4. **Back it**: neighbours tap "I see this too".
5. **Confirm**: anyone can post an "after" photo; the reporter, or two other people, must confirm it.

## Get the APK

GitHub builds it on every push: **Actions → Android APK → latest run → civic-connect-apk** (a zip with the
APK inside). Open the APK on an Android phone (Android 7 or newer) and allow installing from that source.

## Turn on shared reports (one time)

Until this is done the app works, but reports stay on each phone.

In the [Firebase console](https://console.firebase.google.com/), open the project named in
`firebase-applet-config.json`, then:

1. **Authentication → Sign-in method → Anonymous → Enable.**
2. **Firestore Database →** choose the database named in that same file **→ Rules**, replace everything
   with the contents of `firestore.rules`, and **Publish**.

Publishing these rules stops the older April web version from writing to that database.

No billing account is needed: photos are kept as small documents instead of Cloud Storage.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # screens and follow-up logic
npm run test:rules   # two pretend phones against local Firebase emulators (needs Java 21)
npm run build:app    # web build + copy into android/
```

## What is not built yet

- A web page so neighbours without the app can back a report
- Real sector boundaries (the sector is typed, with a suggestion near a few known points)
- Push notifications for other people's updates (reminders are on your own phone only)
- Moderation beyond flagging (three flags hide a post; delete it in the Firebase console)
- A private release key and a Play Store listing

## Check before wider use

- The helpline numbers in `src/lib/channels.ts` come from public directories. Confirm each one.
- Map tiles come from OpenStreetMap's public servers, which suit a small pilot only.
- Anonymous sign-in is easy to abuse at scale. Add Firebase App Check or phone login before growing.

## Structure

```
src/lib/       types, actions, official channels, storage (phone and shared), translations
src/screens/   Onboarding, Home, MapScreen, Report, IssueDetail, Sectors, Me
android/       Capacitor Android project
tests/         screens, logic, and server rules
```

# Go live

You need free accounts on [Supabase](https://supabase.com), [Vercel](https://vercel.com) and
[Google Cloud](https://console.cloud.google.com).

## 1. Database

1. In Supabase, create a project. Pick the Mumbai region (`ap-south-1`).
2. Open **SQL Editor** and run each file in `supabase/migrations/` once, in name order.

Supabase's security advisor will then list two kinds of notice. Both are how this app is meant to work:
"RLS enabled, no policy" (browsers have no table access at all) and "signed-in users can execute
SECURITY DEFINER function" (those functions check the caller themselves).

## 2. Google sign-in

1. In Supabase, open **Authentication → Sign In / Providers → Google** and copy the callback URL.
2. In Google Cloud, set up the OAuth consent screen, then create an **OAuth client ID** of type
   **Web application** with that callback URL as an authorised redirect URI.
3. Paste the client ID and secret into Supabase and turn Google on.
4. Publish the consent screen, otherwise only listed test users can sign in.

## 3. Hosting

1. In Vercel, import the GitHub repository. It is detected as a Vite project.
2. Add these environment variables, from **Project Settings → API Keys** in Supabase:

   | Name | Value |
   |------|-------|
   | `VITE_SUPABASE_URL` | the project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | the publishable key (`sb_publishable_…`) |
   | `VITE_CONTACT_EMAIL` | an address people can write to |

   Never put the **secret** key here. Everything starting with `VITE_` is visible to anyone.
3. Deploy, and copy the site address.
4. In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to the site address and
   add the address with a trailing `/` to **Redirect URLs**.

## 4. Make yourself admin

Sign in to the site once and finish the welcome screen. Then run this in the SQL Editor, with your email:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

**Me → Moderation** now appears. Use it to make people officers or NGO partners, review flags and block accounts.

## 5. Try it with two people before inviting others

- [ ] Two phones: A reports with a photo, B sees it within a minute and taps "I see this too".
- [ ] Android: Chrome → **Install app**. iPhone: Safari → Share → **Add to Home Screen**, then sign in
      from the installed icon.
- [ ] Camera and location prompts appear on both.
- [ ] C posts a fix, A confirms it, the score changes.
- [ ] A WhatsApp share link opens that report after sign-in.

## Optional: email codes

Supabase's built-in mail only reaches your own team, two messages an hour. For everyone else, connect a mail
service under **Authentication → SMTP**, put `{{ .Token }}` in both the **Magic link** and **Confirm signup**
templates, then set `VITE_EMAIL_LOGIN` to `true` in Vercel and redeploy.

## Keep an eye on

- Free Supabase projects can be paused when nobody uses them, and have storage limits. Check the current
  limits on their pricing page before a public launch.
- Backups: check what your plan includes. Until then, export the database now and then.

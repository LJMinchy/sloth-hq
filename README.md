# Sloth HQ

The back-of-house app for Sloth Coffee Co: guest coffees, roasters, samples, orders, stock, recipes, pricing, cups, merch and supplies.

| | Link |
|---|---|
| **Sloth HQ** (staff) | https://ljminchy.github.io/sloth-hq/ |
| **Customer page** (QR code) | https://ljminchy.github.io/sloth-hq/menu/ |
| **Windows / Mac installers** | [Releases](https://github.com/LJMinchy/sloth-hq/releases) |

New here? Sign in and the app gives you a one-minute tour. You can replay it from **Settings** (top right).

---

## Using it

**Install on a phone**
- iPhone: open HQ in Safari, tap the **☰** menu by the address bar, then **Share**, **Add to Home Screen**, **Add**. Picture guide to send to staff: [install-guide.png](https://ljminchy.github.io/sloth-hq/install-guide.png).
- Android: open HQ in Chrome, tap the **⋮** menu, then **Add to Home screen** or **Install app**.

**Install on a computer:** download from [Releases](https://github.com/LJMinchy/sloth-hq/releases). The app opens the live site, so it always has the latest features without reinstalling. The apps aren't code-signed, so the first time:
- Windows: at "Windows protected your PC", click **More info**, then **Run anyway**.
- Mac: right-click the app, choose **Open**, then **Open** again.

**Add staff:** an admin opens **Settings > Team** and adds the person's name and email. The first time they sign in, they choose **Create your password**. To reset a password, an admin taps **Reset password** next to them in Team. They then choose **Create your password** again.

**QR code:** tap **QR code** on Today (or in Settings) to print or download it. Customers see what's on now and what's coming up, and can vote **Loved it** or **Not for me**. Votes count towards the guest's feedback. The page never links into HQ.

---

## Message board, roles and sloths

- **Board** tab: messages, jobs (assign, claim with “I’ll do it”, mark done), stock requests (requested → ordered → arrived), shout-outs and pinned announcements. Jobs for you and open stock requests also show on Today.
- **Handover notes**: the latest one sits at the top of the board for a day and on Today until you tap “Got it”.
- **On shift**: tap “I’m on shift” on the board, or it comes from Square (clocked-in timecards or a published rota shift, matched by email) once `SQUARE_TOKEN` is set; the token needs Labor and Team (EMPLOYEES_READ, TIMECARDS_READ) permissions. Owners/Managers can send a job to “Everyone on shift” with a push alert.
- **Roles** (Settings → Team → Roles & permissions): Owner, Manager, Shift lead, Barista, Trainee, plus any you add. Board rules are checked by the database; the rest of the app hides or blocks what a role can’t do.
- **Sloth avatars**: everyone makes one on first sign-in; tap your sloth (top of the app) → Edit my sloth.
- Database changes in `supabase/migrations/` run automatically when merged (`.github/workflows/db.yml`, uses the `SUPABASE_ACCESS_TOKEN` secret). Push alerts for the board come from the `board-push` Edge Function, deployed by `functions.yml`.

## Alerts and Square

A scheduled job checks every 30 minutes, between about 6am and 10pm. It does three things:
- takes Square sales off stock;
- sends a push alert when something goes low;
- sends one morning email listing everything that's low.

**Setup**

1. Add the secrets below in GitHub, under **Settings > Secrets and variables > Actions > New repository secret**.
2. Run the job once by hand: **Actions > Alerts and Square sync > Run workflow**.
3. In the app, open **Settings > Alerts & Square**. Turn on alerts on your phone (on iPhone, from the home-screen app), and add the morning email addresses.

| Secret | Needed for | Where to get it |
|---|---|---|
| `SUPABASE_SERVICE_KEY` | Everything | Supabase **Project Settings > API Keys**, the **secret** key (`sb_secret_…`) |
| `RESEND_API_KEY` | Morning email | A free account at resend.com, then **API Keys** |
| `SQUARE_TOKEN` | Square sync | The Square account owner: developer.squareup.com, create an app, then **Credentials > Production access token** |

**Square rules:** in **Settings > Alerts & Square**, tell the app what each Square item uses. For example, "Guest flat white" uses 18g of the espresso guest, and "Beanie" takes 1 off a beanie. Anything sold with no rule shows up as a button, so you can add a rule in one tap. Counting starts from the first sync, so older sales aren't taken off.

**Email from your own address:** until you verify a domain in Resend, the email can only go to the address you signed up to Resend with. After verifying one, add a repository **variable** (not a secret) called `ALERT_FROM`, for example `Sloth HQ <hq@slothcoffeeco.com>`.

---

## Custom domain (optional)

Waiting on whoever manages `slothcoffeeco.com`:

1. They add a **CNAME** record with host `hq` and value `ljminchy.github.io`. This doesn't change the website.
2. In GitHub **Settings > Pages > Custom domain**, enter `hq.slothcoffeeco.com`. Once the check passes, tick **Enforce HTTPS**.
3. Change `site` in `web/config.js`, and set a repository variable `SITE_URL`, both to `https://hq.slothcoffeeco.com/`.
4. Print the QR code again.

Don't fill in step 2 before the record exists, or the github.io link will stop working.

---

## For whoever maintains it

| Folder | What's in it |
|---|---|
| `web/` | The app (`index.html`), the customer page (`menu.html`, plus the `menu/` short link), and `config.js` with the public Supabase URL and key |
| `supabase/schema.sql` | Database tables and access rules. Run the whole file in the Supabase SQL Editor whenever it changes. It's safe to re-run. |
| `jobs/` | The scheduled alerts and Square job |
| `src-tauri/` | Windows and Mac app wrapper |
| `.github/workflows/` | `pages.yml` publishes `web/` on every push, `jobs.yml` runs the scheduled job, `release.yml` builds the installers (from **Run workflow** or a `v*` tag) |

Never put the Supabase secret key, or any other key, in this repo. It's public, and secrets go in GitHub secrets.

**Rebuilding from scratch:**
1. Create a Supabase project and run `schema.sql`. Then, in the SQL Editor, add yourself as admin: `insert into public.staff (email, name, is_admin) values ('you@example.com', 'Your name', true);`
2. In **Authentication > Sign In / Providers > Email**, turn **Confirm email** off.
3. Put the project URL and publishable key in `web/config.js`.
4. In GitHub **Settings > Pages**, set Source to **GitHub Actions**.

# Sloth HQ

The back-of-house app for Sloth Coffee Co: guest coffees, roasters, samples, orders, stock, recipes, pricing, cups, merch and supplies.

- **Staff app:** `web/index.html`, the website and the iPhone home-screen app
- **Customer page:** `web/menu.html`, the guest coffee board for the QR code or a counter screen. It's public and read-only, with no route into the staff app.
- **Windows and Mac apps:** built automatically by GitHub Actions (`.github/workflows/release.yml`)
- **Database:** Supabase (`supabase/schema.sql`)

## One-time setup

1. **Supabase:** create a project (London region). In **SQL Editor**, paste all of `supabase/schema.sql` and run it. Then run the last line of that file with your own email so you become the first admin.
2. **Sign-in:** in Supabase **Authentication > Sign In / Providers > Email**, switch **Confirm email** off and save. Staff sign in with email and password, so no email setup (SMTP) is needed. Only emails on the Team list can see anything.
3. **Keys:** put the Project URL and the anon public key into `web/config.js`.
4. **Website:** in GitHub **Settings > Pages**, set Source to **GitHub Actions**. The site appears at `https://<your-username>.github.io/sloth-hq/` and the customer page at `.../sloth-hq/menu.html`.
5. **Updates:** when `supabase/schema.sql` changes, run the whole file again in the SQL Editor. It's safe to re-run.

## Phones

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the site in Chrome, then **Install app**.

## Windows and Mac apps

Go to **Actions > Build Windows and Mac apps > Run workflow**, or push a tag such as `v1.0.1`. When it finishes (about 15 minutes), the installers are on the **Releases** page.

The apps aren't code-signed yet, so the first time:
- **Windows:** at "Windows protected your PC", click **More info > Run anyway**.
- **Mac:** right-click the app, choose **Open**, then **Open** again. Or go to System Settings > Privacy & Security > **Open Anyway**.

## Adding staff

Open **Team** at the bottom of any page (admins only), and add their name and email. They choose "Create your password" the first time, and stay signed in on that device after that. To reset someone's password, delete them under Supabase **Authentication > Users** and they can create a new one.

## QR code

Tap **QR code** on the Today page (or at the bottom of any page) to see, print or download it. It points at `…/menu/`, which opens the customer page: what's on now, what's coming up, and a **Loved it / Not for me** button that adds to the guest's feedback counts. Each phone can vote once per guest.

## Your own domain

GitHub Pages allows one custom domain for this site. The suggestion is `hq.slothcoffeeco.com`, which makes the QR address `hq.slothcoffeeco.com/menu/`.

1. Where `slothcoffeeco.com` is managed (Wix: **Domains > Manage DNS records**), add a **CNAME** record: host `hq`, value `ljminchy.github.io`.
2. In GitHub **Settings > Pages > Custom domain**, enter `hq.slothcoffeeco.com` and save. Once the check passes (can take up to an hour), tick **Enforce HTTPS**.
3. In `web/config.js`, change `site` to `https://hq.slothcoffeeco.com/`, and add a repository variable `SITE_URL` with the same value (**Settings > Secrets and variables > Actions > Variables**).
4. Print the QR code from the app again. The old github.io address redirects to the new one.

## Low-stock alerts and Square

A scheduled job (`.github/workflows/jobs.yml`, code in `jobs/`) runs every 30 minutes between about 6am and 10pm. It takes Square sales off stock, then sends a push alert when something newly goes low, and one morning email listing everything that's low. Nothing secret is ever in this repo: the keys live in GitHub secrets (**Settings > Secrets and variables > Actions > New repository secret**).

| Secret | What it is | Where to get it |
|---|---|---|
| `SUPABASE_SERVICE_KEY` | Lets the job read and update stock | Supabase **Project Settings > API Keys**: the **secret** key (`sb_secret_…`). Never put this in `web/` |
| `RESEND_API_KEY` | Sends the morning email | Free account at resend.com > **API Keys** |
| `SQUARE_TOKEN` | Reads Square sales | The Square account owner: developer.squareup.com > create an app > **Credentials > Production access token** |

After adding a secret, go to **Actions > Alerts and Square sync > Run workflow** to run it straight away.

- **Push alerts:** in the app, open **Alerts & Square** and tap **Turn on alerts on this device**. On iPhone this only works from the home-screen app (iOS 16.4 or later).
- **Morning email:** add addresses in the same box. Until you verify your own domain in Resend, it can only send to the email you signed up to Resend with. Once `slothcoffeeco.com` is verified there, add a repository variable `ALERT_FROM` such as `Sloth HQ <hq@slothcoffeeco.com>`.
- **Square rules:** tell the app what each Square item uses, for example "Guest flat white" uses 18g of the espresso guest, "Beanie" takes 1 off a beanie. Items sold with no rule show up as buttons so you can add one in a tap. The first sync only starts counting from that moment, so old sales aren't taken off.

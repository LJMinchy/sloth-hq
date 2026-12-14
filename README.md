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
5. **Move your data:** in the old Claude app, tap **Export everything** then **Copy**. In the new app, open **Team > Import from the old Claude app**, paste and import. Photos don't move across, so re-add any you need.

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

Point it at the customer page URL. The address never changes, so you can print the code. For a nicer address that survives any future move, add a custom domain (for example `menu.slothcoffeeco.com`) in **Settings > Pages**.

# Deploying

Two sites come out of this repository:

| Site | Address | Who |
|---|---|---|
| Bid desk | `https://projectlume1.github.io/lighting-bid-desk/` | Lume team only, behind a password |
| Client portal | `https://projectlume1.github.io/lighting-bid-desk/portal/` | Clients, each with their own access link |

## Password wall, one time
1. Settings → Secrets and variables → Actions → **New repository secret**: name `BIDDESK_PASSWORD`, value a long password (12+ characters; a passphrase of four or five words is good). Share it with the team yourself.
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. Actions → *Publish locked site* → **Run workflow** (or push any commit).

Each run stops with a plain message if the password secret is missing or too short, runs the tests before publishing, and afterwards opens the live address to confirm it is the locked page. If step 2 was missed, GitHub also publishes the open files on every push; the workflow then runs once more to lock the site again, but it stays open for up to a minute or two each time. Setting Source to GitHub Actions closes that gap.

From then on every push to `main` rebuilds the site: `tools/lock.mjs` encrypts the whole bid desk and its data files (AES-256-GCM, key from the password with PBKDF2-SHA256, 600,000 rounds) and publishes only that, plus `portal/`. Nothing else from the repository is served.

To change the password: update the secret and run the workflow again. Everyone signs in again with the new one.

To build locally: `BIDDESK_PASSWORD='…' node tools/lock.mjs _site`, then serve `_site`.

**The repository itself is public**, so the app's code and the made-up sample schedules can be read on github.com. Real prices, statuses, notes and clients are never in the repository (they live in each browser and the Register). To hide the code as well, make the repository private: on GitHub Pro or a paid organization plan, Pages keeps working from a private repository.

## Register: sync and client portal, one time
1. In the Lume Register's Apps Script project, add `register/BidDesk.gs` and `register/ClientPortal.gs` as files next to `Code.gs` (replace older copies).
2. Run `setupBidDesk()` once if it has never been run, then `setupClientPortal()`: it adds the `Client_Access` and `Client_Intake` tabs. A built-in test code (stored only as a hash in `ClientPortal.gs`) opens the sample client, Fenwick Hale Architects; set `CP_TEST_HASH` to `''` to switch it off.
3. Deploy → Manage deployments → edit the existing web app → **New version**. The URL stays the same.
4. In the Bid Desk, open Follow-up and clients and enter the sync key once per browser.

## Cut sheets, AI reader and error alerts, one time per browser
Follow-up and clients → **Make address**: paste the address of the Make webhook. It is never in this repository. Without it the site still works; scans are not read, cut sheets are not searched and errors are not reported.

## Giving a client access
Follow-up and clients → Clients → Portal → **create link**. The link is copied; send it to the client yourself. Revoke it from Client portal → Access links. Per bid, untick **Show to client** to keep a bid off the portal, and fill in the note and quotation link the client sees.

## Trying the portal without the Register
Open `portal/?demo` and sign in with any code of 12 or more letters and numbers, for example `LumeTest2026`. It shows made-up projects and sends nothing anywhere.

# Deploying

1. Push this folder to the repository's `main` branch (everything except `_old/`).
2. Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.
3. The site is served at `https://<account>.github.io/<repo>/`. `.nojekyll` makes Pages serve files as they are.

## Register sync, one time
1. Add `register/BidDesk.gs` to the register spreadsheet's Apps Script project.
2. Run `setupBidDesk()`: it creates the `BidDesk_Bids` and `BidDesk_Requests` tabs and a random `BIDDESK_KEY` script property.
3. Deploy a new version of the web app (same deployment keeps the same URL) and put the URL in `schedules/index.json` → `register_url`.
4. In the Bid Desk, open Follow-up and clients and enter the key once per browser.

# Architecture

The Bid Desk is a static site. It holds no secrets and needs no server to run. Two optional services extend it; both live outside this repository and are reached by address only.

## Fixture archive feed
`schedules/index.json` → `archive_live`: a JSON feed in the same shape as `schedules/archive.json` (`{version, updated, fixtures:[...]}`). The app loads the seed file and the live feed and merges them by brand + model prefix: the seed keeps ordering options and spec fields, the feed supplies current links, status and newly published products. Empty spec fields are treated as unknown, never as a mismatch.

### Fixture record
`id, manufacturer, brand, family, model_prefix, category, mounting[], lumens_min, lumens_max, lumens_unit, cct[], cri[], voltage[], dimming[], emergency, wet_location, cutsheet_url, product_url, drive_url, status, replaced_by, last_checked, ordering_sample, ordering_separator, options[]`

`options[]`: `{key, label, position, required, item, joined_to_previous, codes:{code:meaning}, adder, adder_codes[]}`. `lib/decode.js` matches a catalog string against these segments with a small dynamic-programming matcher.

## Register sync (optional)
`schedules/index.json` → `register_url`: a Google Apps Script web app (`register/BidDesk.gs`) bound to the team's register spreadsheet.

- `POST {key, action:"push", bids:[...], requests:[...]}` upserts one row per project (`BidDesk_Bids`) and one per project + manufacturer price request (`BidDesk_Requests`, including the request email text and a ready chase email).
- `POST {key, action:"pull"}` returns both tabs.
- The key is a script property typed into the app once per browser; it is never in this repository.
- A row is only overwritten when the incoming `updated_at` is newer, so edits made in the sheet (for example by an automation that drafts chase emails) are kept.

## AI reader (optional, not yet connected)
`schedules/index.json` → `reader.url`. Holds the model API key server-side; the site never does.

- `POST /read` `{filename, pdf_base64}` → `{project, architect, bid_date, title, fixtures:[{type, description, manufacturer, catalog, lumens, cct, voltage, dimming, mounting, qty, remarks}]}`
- `POST /source` `{project, type, specified, decoded, archive_candidates}` → `{summary, candidates:[{manufacturer, family, catalog, cutsheet_url, reason}]}`

Suggested hosts: an automation-platform webhook with a model module, or a small serverless worker with the key stored as a secret and CORS limited to the site's origin.

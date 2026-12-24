# Architecture

The Bid Desk is a static site. It holds no secrets and needs no server to run. It is published locked (see Password wall), next to a public client portal. Two optional services extend it; both live outside this repository and are reached by address only.

## Password wall
`tools/lock.mjs` (run by `.github/workflows/pages.yml`) gzips `index.html`, the `lib/` scripts and `schedules/*` into one bundle and encrypts it with AES-256-GCM under a key derived from the `BIDDESK_PASSWORD` secret (PBKDF2-SHA256, 600,000 rounds, random salt per build). The published `index.html` is `tools/lock-page.html` with the ciphertext in it. On the right password the page decrypts the bundle, serves the app's `schedules/` requests from it, and writes the app into the page. "Keep me signed in" stores the derived key in that browser; the footer's Lock link clears it.

## Client portal
`portal/index.html` is public and holds no data. A client opens it with a link `portal/#c=CODE` (the code stays in the address fragment, which is never sent to a server, and is removed from the address bar on arrival). The page sends `{action:"client_view", code}` to the Register, which answers with only these fields per bid: project, architect, bid date, stage (In preparation, Quotation sent, Awarded, Closed), date sent and quotation number once sent, the client note, an https quotation link, and the date last updated. The whitelist is `cpClientBid_` in `register/ClientPortal.gs`; costs, totals, margins, internal notes, follow-up dates, contacts and manufacturer requests are never read into an answer. A client sees bids whose "Bidding to" (or, when empty, architect) matches their name, plus any projects named on their code, minus bids set to hide.

Clients can also send a new project or an access request (`client_intake`); it lands in the `Client_Intake` tab and in the Bid Desk under Requests from the portal. No email is sent by the portal or the Register.

## Fixture archive feed
`schedules/index.json` → `archive_live`: a JSON feed in the same shape as `schedules/archive.json` (`{version, updated, fixtures:[...]}`). The app loads the seed file and the live feed and merges them by brand + model prefix: the seed keeps ordering options and spec fields, the feed supplies current links, status and newly published products. Empty spec fields are treated as unknown, never as a mismatch.

### Fixture record
`id, manufacturer, brand, family, model_prefix, category, mounting[], lumens_min, lumens_max, lumens_unit, cct[], cri[], voltage[], dimming[], emergency, wet_location, cutsheet_url, product_url, drive_url, status, replaced_by, last_checked, ordering_sample, ordering_separator, options[]`

`options[]`: `{key, label, position, required, item, joined_to_previous, codes:{code:meaning}, adder, adder_codes[]}`. `lib/decode.js` matches a catalog string against these segments with a small dynamic-programming matcher.

## Register sync (optional)
`schedules/index.json` → `register_url`: a Google Apps Script web app (`register/BidDesk.gs`) bound to the team's register spreadsheet.

- `POST {key, action:"push", bids:[...], requests:[...]}` upserts one row per project (`BidDesk_Bids`) and one per project + manufacturer price request (`BidDesk_Requests`, including the request email text and a ready chase email).
- `POST {key, action:"pull"}` returns both tabs.
- `POST {key, action:"client_codes_list" | "client_code_new" | "client_code_revoke" | "client_intake_list" | "client_intake_status"}` manages portal access and requests (`register/ClientPortal.gs`).
- `POST {action:"client_view" | "client_intake"}` are the only actions that work without the key; see Client portal.
- The key is a script property typed into the app once per browser; it is never in this repository.
- A row is only overwritten when the incoming `updated_at` is newer, so edits made in the sheet (for example by an automation that drafts chase emails) are kept.

## Cut sheet finder and part register (optional)
A Make workflow behind a webhook. Its address is typed once per browser (Follow-up and clients > Cut sheet finder address) and is never in this repository. Requests are form posts:

- `action=list`: cut sheets already found, one JSON record per line (Register tab `CutSheets`).
- `action=find, q`: one web search; answers `RESULTS` links and `TITLES`. Stops when few searches are left in the month. Only maker, series and part number are sent, never project or client names.
- `action=sheet, rows`: remembers a cut sheet, or that none was found (not searched again for 30 days).
- `action=parts, rows`: one row per part number with its whole schedule row (Register tab `Fixture_Parts`), once per schedule.

Lookup order in the app: added by hand or found before, `part_guide` in the archive, `schedules/cutsheets.json` (sheets checked by hand, matched by `lib/cutsheets.js`), the maker's family sheet in the archive, then web search; the maker's product page is offered while there is no sheet. A finder answer has to name the maker, and installation guides, info sheets and web pages never count as a cut sheet. `part_guide[]`: `{match, name, cutsheet, codes:{code:[key, meaning, max watts, [[watts, cct, lumens]]]}}`.

## AI reader (optional, not yet connected)
`schedules/index.json` → `reader.url`. Holds the model API key server-side; the site never does.

- `POST /read` `{filename, pdf_base64}` → `{project, architect, bid_date, title, fixtures:[{type, description, manufacturer, catalog, lumens, cct, voltage, dimming, mounting, qty, remarks}]}`
- `POST /source` `{project, type, specified, decoded, archive_candidates}` → `{summary, candidates:[{manufacturer, family, catalog, cutsheet_url, reason}]}`

Suggested hosts: an automation-platform webhook with a model module, or a small serverless worker with the key stored as a secret and CORS limited to the site's origin.

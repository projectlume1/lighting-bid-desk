# Architecture

The Bid Desk is a static site. It holds no secrets and needs no server to run. It is published locked (see Password wall), next to a public client portal. Optional services extend it; both live outside this repository and are reached by address only.

## Password wall
`tools/lock.mjs` (run by `.github/workflows/pages.yml`) gzips `index.html`, the `lib/` scripts and `schedules/*` into one bundle and encrypts it with AES-256-GCM under a key derived from the `BIDDESK_PASSWORD` secret (PBKDF2-SHA256, 600,000 rounds, random salt per build). The published `index.html` is `tools/lock-page.html` with the ciphertext in it. On the right password the page decrypts the bundle, serves the app's `schedules/` requests from it, and writes the app into the page. "Keep me signed in" stores the derived key in that browser; the footer's Lock link clears it.

## Client portal
`portal/index.html` is public and holds no data. A client opens it with a link `portal/#c=CODE` (the code stays in the address fragment, which is never sent to a server, and is removed from the address bar on arrival). The page sends `{action:"client_view", code}` to the Register, which answers with only these fields per bid: project, architect, bid date, stage (In preparation, Quotation sent, Awarded, Closed), date sent and quotation number once sent, the client note, an https quotation link, and the date last updated. The whitelist is `cpClientBid_` in `register/ClientPortal.gs`; costs, totals, margins, internal notes, follow-up dates, contacts and manufacturer requests are never read into an answer. A client sees bids whose "Bidding to" (or, when empty, architect) matches their name, plus any projects named on their code, minus bids set to hide.

Clients can also send a new project or an access request (`client_intake`); it lands in the `Client_Intake` tab and in the Bid Desk under Requests from the portal. No email is sent by the portal or the Register.

The project form also takes linear feet by type (or a link to a layout drawing, sent as `Lengths from drawing: ...`), cut sheet part numbers, and product options (MOD27 for KKDC MIMI SL R014, the Momo Sauna mounting, power feed and junction box part numbers). They travel at the front of `message` on one line, so the Register needs no change: `Linear feet: L5 = 48 ft; L6 = 12.5 ft. Part numbers: L5 = ... . Options: ... .` Types L3, L7, L15, L15A, L17 and L18 are refused without a drawing link (L2 types too, when the part number has an IC or OC corner code), unless the client ticks that the type is not linear on that project (`Not linear on this project: ...`). `lib/portal.js` reads the lengths back, and **Use these lengths and part numbers** in the Bid Desk puts them on the bid after a confirmation. L2 rows also have corner counts, written into the part number as `2IC` or `1IC + 1OC`.

Part numbers on a proposal: a loaded quote's own number wins, then one typed on the Bid package tab or sent by the client (`final`, or `pl[i].c` for one part of a type), then the schedule's.

## Fixture archive feed
`schedules/index.json` → `archive_live`: a JSON feed in the same shape as `schedules/archive.json` (`{version, updated, fixtures:[...]}`). The app loads the seed file and the live feed and merges them by brand + model prefix: the seed keeps ordering options and spec fields, the feed supplies current links, status and newly published products. Empty spec fields are treated as unknown, never as a mismatch.

### Fixture record
`id, manufacturer, brand, family, model_prefix, category, mounting[], lumens_min, lumens_max, lumens_unit, cct[], cri[], voltage[], dimming[], emergency, wet_location, cutsheet_url, product_url, drive_url, status, replaced_by, last_checked, ordering_sample, ordering_separator, options[]`

`options[]`: `{key, label, position, required, item, joined_to_previous, codes:{code:meaning}, adder, adder_codes[]}`. `lib/decode.js` matches a catalog string against these segments with a small dynamic-programming matcher.

## Register sync (optional)
`schedules/index.json` → `register_url`: a Google Apps Script web app (`register/BidDesk.gs`) bound to the team's register spreadsheet.

- `POST {key, action:"push", bids:[...], requests:[...]}` upserts one row per project (`BidDesk_Bids`) and one per project + manufacturer price request (`BidDesk_Requests`, including the request email text and a ready chase email).
- `POST {key, action:"pull"}` returns both tabs.
- `POST {key, action:"quotes"}` returns the rows of the `Quotes` tab that name a project (prices the inbox workflow read from manufacturers' replies; the start of `notes` only). `lib/quotes.js` matches them by project and type, and the Bid package tab lists them under **Prices from manufacturer replies**. They are held in memory, and a price joins the bid only when someone presses **Use price**. Expired prices, another maker or part number, rows marked REVIEW and several items for one type are flagged and need a confirmation; a per-foot price on a type counted each (or the reverse) cannot be used.
- `POST {key, action:"client_codes_list" | "client_code_new" | "client_code_revoke" | "client_intake_list" | "client_intake_status"}` manages portal access and requests (`register/ClientPortal.gs`).
- `POST {action:"client_view" | "client_intake"}` are the only actions that work without the key; see Client portal.
- The key is a script property typed into the app once per browser; it is never in this repository.
- A row is only overwritten when the incoming `updated_at` is newer, so edits made in the sheet (for example by an automation that drafts chase emails) are kept.

## Plan an order
`lib/order.js` holds the arithmetic; `vPlan` in `index.html` draws it. State is in the browser under `plan` (per project) and `allow`; it is not synced to the Register.

- **Price estimate**, for lines with no quoted cost, closest comparison first: same maker and part number on another project, same maker and family, three or more fixtures of the same category, then an allowance. Each and per-foot prices are never compared, nor emergency with standard. Sample projects never feed an uploaded one.
- **Allowances** are rough starting ranges in `ALLOW`, not catalog or quoted prices, and can be replaced on the page.
- **On-site check** (`vSite`): `OP.judge` weighs price against the client's budget, arrival against the on-site date, and lines missing from the price; the worst one decides. Without a budget and a date it never says yes. Walk-throughs are kept under `walks` in the browser and assume 10 weeks lead time, 2 weeks approval and 10% contingency. Fixtures only, no labor.
- Estimates never go into a bid, a quotation or a purchase order draft. Contingency applies to estimates only, tax to goods only.
- **Dates** count back from the on-site date: days early, the longest lead time on the order (the long end of a range), then approval days. Weekend deadlines move to Friday; holidays are not counted.

## Cut sheet finder and part register (optional)
A Make workflow behind a webhook. Its address is typed once per browser (Follow-up and clients > Make address) and is never in this repository. Requests are form posts:

- `action=list`: cut sheets already found, one JSON record per line (Register tab `CutSheets`).
- `action=find, q`: one web search; answers `RESULTS` links and `TITLES`. Stops when few searches are left in the month. Only maker, series and part number are sent, never project or client names.
- `action=sheet, rows`: remembers a cut sheet, or that none was found (not searched again for 30 days).
- `action=parts, rows`: one row per part number with its whole schedule row (Register tab `Fixture_Parts`), once per schedule.

Lookup order in the app: added by hand or found before, `part_guide` in the archive, `schedules/cutsheets.json` (sheets checked by hand, matched by `lib/cutsheets.js`), the maker's family sheet in the archive, then web search; the maker's product page is offered while there is no sheet. A finder answer has to name the maker, and installation guides, info sheets and web pages never count as a cut sheet. `part_guide[]`: `{match, name, cutsheet, codes:{code:[key, meaning, max watts, [[watts, cct, lumens]]]}}`.

## AI reader for scans and drawing sheets (optional)
Same Make workflow, same address. PDFs with a text table are always read in the browser first; only when no fixture table is found does `lib/scan.js` take over:

1. It picks the pages to send: scans (no text) and pages that name a fixture schedule, ten at most. Skipped pages are listed on the upload.
2. Each page is drawn in the browser and cut into up to six overlapping tiles, so small print on a full-size sheet stays readable.
3. `action=read, blocks`: the tiles of one sheet, ready to drop into a Claude request, sent one sheet at a time. The answer is `STOP <reason>` and then `{project, headers[], rows[][], notes[]}`. The model is told to copy, never to guess, and to write `[?]` for a character it cannot read.
4. The rows go through the same decoding and capture check as any other schedule. Rows with `[?]` or an odd number of cells are listed for checking, and the upload says it was read by AI from a picture.

An answer that was cut off, refused or late is an error, never a short schedule. The Claude key is a connection inside Make. The picture of the sheet, title block included, goes to Make and Claude; nothing else does. The prompt and the model are set in the Make workflow.

## Error alerts (optional)
Same address. `action=error, rows`: one row in the Register's `Errors` tab (time, "Bid Desk website", where, type, message, page address, `OPEN`). Sent for page errors and for failures of the AI reader, cut sheet finder and Register sync. Each message is sent once a day per browser, ten at most per page load, with no project or file names.

### Manufacturer price lists

**Bid package > Manufacturer price lists** reads a maker's Excel list (`lib/pricebook.js` finds the part number and net cost columns by heading; advertised and list prices are never used as cost). The list is kept in this browser's IndexedDB (`lbd-prices`), never in the repository, the Register or the published site. **Fill in missing costs** prices parts by number for the same maker (dashes and slashes are ignored), and never replaces a quote or a typed cost. A number that stops before its last options, usually the finish, is priced only when every version on the list costs the same, and is listed as not complete; otherwise the price range is shown and nothing is filled in. dweLED parts are looked up on a WAC list and in the WAC cut sheets. The summary also names fixtures whose maker's list is loaded but where the bid holds another maker's product. A specified part that is on a loaded list stays as specified instead of getting a swap. Lead times are filled in from the list where none is entered.

**Add** in the lookup puts a part on the bid that no schedule calls for (`st.add[project]`, drawn by `addedLine`). It carries its list cost and lead time, can be renamed or removed, and needs no price request once priced. Loading a newer list for the same maker reports what changed (`PRICEBOOK.compare`) and offers to update lines on open bids that still hold the old list price.

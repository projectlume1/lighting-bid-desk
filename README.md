# Lighting Bid Desk

A browser-based workspace for lighting sales and bid teams. Drop in an architect's lighting fixture schedule and the Bid Desk reads every fixture type, matches it to a manufacturer fixture archive, flags what needs a swap or sourcing, drafts the price requests, and builds the quotation.

**Bid desk (team, password):** https://projectlume1.github.io/lighting-bid-desk/  
**Client portal:** https://projectlume1.github.io/lighting-bid-desk/portal/

The bid desk is published encrypted behind a team password; the client portal is a separate public page where each client signs in with their own link and sees only their own projects, never costs or internal notes. Setup: [docs/DEPLOY.md](docs/DEPLOY.md).

## Areas

| Area | What it does |
| --- | --- |
| **Search** | One search box across the fixture archive and every line of every schedule: brand, catalog number, family, project or spec. |
| **Bidding** | For one project: read and match each fixture type, draft one price request per manufacturer, then price it out and build the quote. |
| **Sourcing** | Every fixture type the archive does not cover, across all projects: take the recommended swap, source the product as specified, or leave it out. |
| **Compare** | Every uploaded schedule side by side, type mark by type mark. Products the client specifies again and again (their standard package) are listed with how many projects use them, and cells that differ from the usual product for that type are highlighted. Each type in Bidding also says whether it matches the usual product on the client's other projects. Copy the comparison as CSV. |
| **Plan an order** | *On-site check*, for a phone: tap in what you see, or open a schedule, and get the cost, the price to the client and a plain verdict on budget and timing. Add `#site` to the address to open straight to it. *Estimator*, for one project: order quantities with spares, an estimated price range for every line without a quote (every option on its schedule row moves the price; select one, several or all fixtures and search to fill in options, kind, product, cost or lead time), the last day to send submittals and to order from each manufacturer, and a purchase order draft to copy. Nothing is ordered or sent. |
| **Follow-up and clients** | Bid status, next follow-up dates, manufacturer quotes to chase, and a client roll-up with hit rate and value won. |

## How a schedule line is read

1. **Manufacturer**: from the manufacturer column, the catalog prefix, or the description.
2. **Fixture**: the product family, by catalog prefix or by fixture name.
3. **Nomenclature**: the full catalog number, decoded into every option (lumens, CCT, CRI, finish, optic, voltage, driver, mounting, length, emergency, controls). Families with an ordering guide in the archive are decoded segment by segment, including codes written together with no separators. Options that change price are flagged, and conflicts between the catalog number and the schedule's own columns are called out.

## Inputs

- CSV, Excel and Revit text exports are read in the browser.
- PDF schedules with a text layer are read by a built-in table reader. It handles rotated sheets, centred headings and cells that run over many lines (fixture rows are grouped around their type mark), and manufacturer cells that carry the series and ordering codes (`MAKER` / `"Series"` / `COMPONENT: CODE` lines), which are split into maker, series and each ordering component. Rows marked not used or omitted are left out; owner-furnished rows are kept out of the bid.
- Rows can also be pasted straight from Excel, a PDF or an email. Text copied out of a PDF without tabs is put back into its columns.
- Every part number in a manufacturer or catalog cell is kept, decoded and carried into the price request and quote, and every schedule column is kept as written. The capture check on each upload counts types and part numbers and lists anything that did not land in a column.
- Every fixture shows the same fields (lumens, CCT, CRI, watts, dimming, driver, voltage, beam, finish, category, mounting, location rating), read from the schedule's own columns and part numbers. When the sheet gives no value the field says so. Finish and voltage limits are also picked up from part numbers and notes, and the field says where they came from. Rows written as "same as" take the missing fields, and the notes, from the row they name. Contradictions inside a schedule (for example a 3000K column beside a 2700K part number) are flagged and go into the price request.
- The archive table fills lumens, CCT and dimming from your schedules until a cut sheet is read.
- Scanned PDFs and drawing sheets are read by an AI reader once the Make address is entered in the browser. It copies the table, marks characters it cannot read with `[?]`, and the upload says to check it against the sheet (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

## Data

- `schedules/archive.json`: fixture archive seed (manufacturer catalog data, ordering guides for some families).
- `schedules/archive-specs.json`: product families that recur on architects' schedules (maker, series, catalog prefixes, components, and the lumens/CCT seen on schedules). Catalog facts only, no project or client data.
- `schedules/index.json`: sample projects, plus the addresses of the live archive feed and the sync service.
- `schedules/*.csv`: sample schedules. **Projects, schedules and the products marked "sample" are made up for demonstration.**
- Prices, statuses and notes are never stored in this repository. They stay in each user's browser and, when connected with a key, in the team's private register.

## Running locally

The source runs unlocked locally. Serve the folder with any static server, for example `npx http-server .`, and open the printed address.

## Files

```
index.html            the app
lib/decode.js         ordering-guide decoder for catalog numbers
lib/options.js        every fixture kind and option, what each adds, and how a schedule row is read into them
lib/order.js          price estimates, order quantities and order-by dates
lib/scan.js           cuts scanned sheets for the AI reader and joins its answers
schedules/            archive, sample schedules, configuration
portal/        client portal (public, no data)
tools/         lock.mjs and lock-page.html: the password-locked build
lib/cutsheets.js      matches a product to its checked cut sheet (schedules/cutsheets.json)
tests/         node tests/reader.test.mjs (schedule reading), tests/scan.test.mjs, tests/cutsheets.test.mjs, tests/order.test.mjs, tests/options.test.mjs and tests/register.test.mjs
register/BidDesk.gs   Google Apps Script for the optional register sync
docs/                 architecture and deployment notes
```

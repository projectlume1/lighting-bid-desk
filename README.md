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
| **Follow-up and clients** | Bid status, next follow-up dates, manufacturer quotes to chase, and a client roll-up with hit rate and value won. |

## How a schedule line is read

1. **Manufacturer**: from the manufacturer column, the catalog prefix, or the description.
2. **Fixture**: the product family, by catalog prefix or by fixture name.
3. **Nomenclature**: the full catalog number, decoded into every option (lumens, CCT, CRI, finish, optic, voltage, driver, mounting, length, emergency, controls). Families with an ordering guide in the archive are decoded segment by segment, including codes written together with no separators. Options that change price are flagged, and conflicts between the catalog number and the schedule's own columns are called out.

## Inputs

- CSV, Excel and Revit text exports are read in the browser.
- PDF schedules with a text layer are read by a built-in table reader.
- Rows can also be pasted straight from Excel, a PDF or an email.
- Scanned or drawing-sheet PDFs need the optional AI reader service (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).

## Data

- `schedules/archive.json`: fixture archive seed (manufacturer catalog data, ordering guides for some families).
- `schedules/index.json`: sample projects, plus the addresses of the live archive feed and the sync service.
- `schedules/*.csv`: sample schedules. **Projects, schedules and the products marked "sample" are made up for demonstration.**
- Prices, statuses and notes are never stored in this repository. They stay in each user's browser and, when connected with a key, in the team's private register.

## Running locally

The source runs unlocked locally. Serve the folder with any static server, for example `npx http-server .`, and open the printed address.

## Files

```
index.html            the app
lib/decode.js         ordering-guide decoder for catalog numbers
schedules/            archive, sample schedules, configuration
portal/        client portal (public, no data)
tools/         lock.mjs and lock-page.html: the password-locked build
tests/         register tests: node tests/register.test.mjs
register/BidDesk.gs   Google Apps Script for the optional register sync
docs/                 architecture and deployment notes
```

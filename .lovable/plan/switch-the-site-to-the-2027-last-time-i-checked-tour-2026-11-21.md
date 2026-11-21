# Switch the site to the 2027 "Last Time I Checked Tour"

Source: tour announced Nov 12, 2026 — 7 cities, 14 stadium nights, June 11 – Aug 28, 2027. Cole Swindell + Stella Lefty open every show; HARDY, Thomas Rhett, Brooks & Dunn rotate as special guests.

## Tour dates (two nights per city)


| Date        | City                       | Stadium               | Special guest                |
| ----------- | -------------------------- | --------------------- | ---------------------------- |
| Jun 11 / 12 | Tampa, FL                  | Raymond James Stadium | HARDY / Brooks & Dunn        |
| Jun 25 / 26 | Foxborough, MA             | Gillette Stadium      | Thomas Rhett / Brooks & Dunn |
| Jul 16 / 17 | Athens, GA                 | Sanford Stadium       | Thomas Rhett / Brooks & Dunn |
| Jul 23 / 24 | Orchard Park (Buffalo), NY | Highmark Stadium      | Thomas Rhett / Brooks & Dunn |
| Aug 06 / 07 | Columbus, OH               | Ohio Stadium          | Thomas Rhett / Brooks & Dunn |
| Aug 13 / 14 | Arlington, TX              | AT&T Stadium          | HARDY / Brooks & Dunn        |
| Aug 27 / 28 | Nashville, TN              | Nissan Stadium        | HARDY / Brooks & Dunn        |


## What changes

- **Top of page:** headline becomes "LAST TIME I CHECKED", tagline "EST. 2027", countdown targets Jun 11, 2027 Tampa (then each next night), ticker updated (14 stadium nights, 7 cities, openers, tickets on sale).
- **Lineup:** all 14 dates with a new "guest" column, all marked On Sale; section copy updated.
- **Ticket window:** city list replaced with the 7 new cities; tier names/prices kept (Fan Card stays $5000, perks now say "all 2027 tour stops").
- **Checkout page:** tour name, labels and agent chat text updated to the new tour.
- **Locker Room:** item names/descriptions that say "Still The Problem" or 2026 reworded to the new tour (photos kept).
- **Vault / Stats:** add "Been By Now" note and 23 career No. 1s where stats reference counts.
- **Footer, page title, share text:** new tour name, 2027 year, Tampa kick-off.
- **Share image & favicon:** regenerate artwork in the same gritty style, with retro "Last Time I Checked" branding.
- Update the Merchs too

## Technical details

- Single shared tour-dates list used by Hero, TheLineup and TicketModal (removes current duplication).
- Update `tour` URL param to `LAST_TIME_I_CHECKED_2027`; update strings in public/ticket-checkout.html.
- Edit head() meta in index.tsx and __root.tsx.
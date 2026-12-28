# PG Management System | Verification and release notes

## Before production

- Back up MongoDB and verify restoration on a separate instance. Use a replica set with MongoDB 7 or compatible Atlas and transaction support. A standalone instance cannot commit the changes to payments, notifications or occupancy.
- With a read-only database account pointing at the restored copy, run `npm run check:records`. The check prints counts only. Exit code 0 means none of the checked inconsistencies were detected, 2 means review is needed, and 1 indicates a connection or permission issue. It creates no indexes and changes no business records.
- Resolve duplicate current stays and recurring rent before enabling writes. Confirm the unique indexes on current tenants and tenant-period billing have built successfully. A cancelled invoice releases its billing period. One regular rent invoice per user per calendar month is assumed.
- Confirm legacy payments against receipts or bank statements. A stored cumulative balance is carried forward when a new installment is posted. Missing historical installments cannot be reconstructed. Older paid invoices use their paid date where available and creation date otherwise. Reports for these records may need manual reconciliation.
- Configure matching IANA time zones in PG_TIMEZONE on the server and VITE_PG_TIMEZONE at client build time. The default is Asia/Kolkata. Check the property's retention policy before purging any archived complaints, visits or payments. No automatic purge runs.
- General questions may be sent to Gemini when configured. The chat excludes stored history and resident records from the general prompt. Rent balances and complaint counts use the local database. Complaint classification can still send submitted text. Avoid entering personal or sensitive details and explain processing to residents before enabling these features.

## Verification

Use Node 22.18 or compatible, a local Chrome install, and npm ci at the root and in client and server. The browser suite downloads the test MongoDB binary on first use. Run from the project root.

| Command | Coverage |
| --- | --- |
| `npm test` | Server tests including money precision, duplicate requests, missing historical balances and request schemas |
| `npm --prefix client run lint` | Configured Oxlint checks |
| `npm run test:system` | Production build, fresh single-node temporary replica set, synthetic records and headless Chrome. No live database required |
| `npm run check:records` | Separate, read-only operator check of the configured database |

The system test checks simultaneous proof review, duplicate monthly generation, last-bed contention, rollback, room renaming, re-entry, notice-period archive, notification failure and retry, local AI balance, report totals and larger lists. Browser checks use synthetic authenticated sessions and cover 14 admin, two staff and five mobile-width resident routes. Downloads include a receipt, a report PDF and two CSV files. PDF checks verify file signatures, not visual layout.

## Operations

Pending notifications are committed with their related writes. Delivery is attempted after commit and retried in batches when notifications are read. Monitor the outboxes collection for persistent backlog. Large lists are fetched in pages and combined in the browser for local filtering. Financial exports load all matching detail rows. For large properties monitor response size and memory, then consider streamed exports.

Live deployment, a real payment provider, real Gemini responses, production backup restoration, load testing and long-running monitoring are outside this local verification. No live database migration or financial adjustment was performed.

# Release verification

- Production build completed. The Excel and PDF libraries load only when an owner exports a file.
- All 11 automated tests passed. The database integration test ran the full schema on local PostgreSQL via PGlite with btree_gist and simulated Supabase Auth roles. It exercised anonymous enquiries, idempotent retry, owner-only confirmation, shared physical pieces, overlapping dates, grouped totals, partial-group deletion refusal and held-deposit protection.
- Mobile Chromium viewport (390 × 844), production bundle: browsed 24 items; added two pieces; checked bag count, name, mobile and rent; submitted enquiry; confirmed it in the owner portal; verified date labels and the available-only filter.
- Opened the downloaded one-page booking PDF with a PDF parser. Opened both XLSX downloads with openpyxl and checked sheet names, rows and rental totals.
- Desktop Chromium viewport (1440 × 900): recorded a walk-in, checked out and returned the piece, recorded payment, opened a past-month reminder, downloaded the workbook, confirmed deletion of a settled booking, and verified a separate booking with a held deposit remained.
- Tested a separately configured WhatsApp build with a local browser intercept. Verified destination and encoded item names, reference, rental total and message. No actual message was sent.
- Live Supabase Auth, a hosted deployment, delivery to the client's actual WhatsApp number and camera hardware remain unverified. No live shop credentials or phone number were supplied.

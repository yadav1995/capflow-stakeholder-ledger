# CapFlow — Stakeholder Ledger (Interactive Demo Prototype)

Interactive frontend prototype for the **CapFlow Stakeholder Ledger** built with React, TypeScript, Vite, Tailwind CSS, Lucide Icons, and `decimal.js`.

> **Demo data only — not legal records.** All data is seeded locally and persisted in browser `localStorage` (`capflow-stakeholder-ledger-demo-v1`). No authentication or backend is required.

## Setup & Run

```bash
npm install
npm run dev
```

To run the domain calculation & workflow verification suite:

```bash
npm test
```

To type-check and build for production:

```bash
npm run build
```

## Main Routes

| Route | Page | Purpose |
|---|---|---|
| `/ledger` | Stakeholder Ledger (default) | Ownership table, Basic / Fully Diluted toggle, search/filter/sort, manual entry wizard, stakeholder drawer |
| `/overview` | Overview | Company snapshot, Basic & FD distribution bars, ESOP utilization, recent activity |
| `/esop` | ESOP Pool | Pool capacity, utilization bar, option grants, exercise & cancel workflows |
| `/imports` | Imports | 4-step CSV import (Upload → Validate → Preview → Confirm), sample CSV shortcut, import history & safe undo |
| `/audit` | Audit History | Filterable chronological audit log with before/after state inspection |
| `/settings` | Company Settings | Authorized nominal share capital, share classes, and demo reset |

## Seed Fixture (Northstar Technologies Pvt. Ltd.)

- **Authorized nominal capital:** ₹10,00,00,000 (₹10 Cr)
- **Issued shares (Basic denominator):** 7,000,000 (Aanya Mehta 57.14%, Kabir Shah 28.57%, Meridian Angels LLP 14.29%)
- **ESOP pool:** 1,000,000 (400,000 outstanding grants: Riya Kapoor 300,000 / Arjun Rao 100,000; 600,000 unallocated)
- **Fully Diluted denominator:** 8,000,000 (Aanya 50.00%, Kabir 25.00%, Meridian 12.50%, Riya 3.75%, Arjun 1.25%, Unallocated ESOP 7.50%)

Use **Reset demo data** in the sidebar footer (or Company Settings) at any time to restore the exact initial fixture.

## Prototype Simplifications & Limits

- All supported share classes assume a **1:1 ownership-unit ratio**.
- Authorized capital validation checks **nominal / face value** only and does not reserve nominal value of unexercised options at grant time.
- Unsupported instruments (SAFE, convertible notes, warrants, liquidation waterfalls, voting rights) are intentionally excluded.

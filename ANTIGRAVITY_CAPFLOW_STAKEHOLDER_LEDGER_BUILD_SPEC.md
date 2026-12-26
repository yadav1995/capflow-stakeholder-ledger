# CapFlow Stakeholder Ledger — Antigravity Build Specification

> **Purpose:** Build a polished, interactive dummy product (frontend prototype) that helps Product, Design, Engineering, and QA understand how the CapFlow Stakeholder Ledger should work.
>
> **Build this application, not just a static mockup.** All key controls, calculations, forms, table views, validation states, CSV import steps, and audit interactions described below must work with seeded local demo data.

---

## 0. Instructions to the Antigravity coding agent

Build a working desktop-first web prototype of **CapFlow Stakeholder Ledger**.

### Required implementation approach

- Use **React + TypeScript + Vite**.
- Use **Tailwind CSS** for styling.
- Use **Lucide icons** (or an equivalent icon package already installed in the project).
- Use reusable components and typed domain models.
- Use local mock services and browser `localStorage` for persistence. Do not create a real backend.
- Do not require authentication. The prototype opens directly into a seeded demo company.
- Use realistic sample data and INR formatting (`₹`).
- Implement calculations in a dedicated domain/calculation module. Do not calculate ownership percentages independently inside UI components.
- Make the app responsive, but optimize first for a 1440px desktop viewport. It must still be usable at tablet and mobile widths.
- Use accessible labels, keyboard-operable controls, visible focus states, and clear validation messages.
- Include a **Reset demo data** action so a developer can restore the original seed data.
- Include a visible **DEMO DATA — NOT LEGAL RECORDS** indicator in the application shell.

### Do not build

- Real authentication, invitations, or email sending.
- Real company registry integrations.
- Real payment processing.
- Actual legal verification or legal document generation.
- SAFE, convertible note, warrant, liquidation waterfall, or voting-right calculations.
- A real database or API server.

### Important domain guardrails

1. **Issued shares, outstanding options, exercised options, cancelled options, and unallocated ESOP pool are different things.** Do not mix them.
2. An outstanding granted option must not also be counted as unallocated ESOP.
3. Exercising an option moves units from outstanding options to issued shares. It must not create extra dilution by itself.
4. Use integer share quantities and decimal-safe arithmetic for money and percentages.
5. Never change a stakeholder's actual share count to force displayed percentages to total 100%.
6. Authorized capital validation uses **nominal value / face value**, not issue price or issue premium.
7. The product is a capitalization record-keeping prototype. Never label the ledger “legally verified” or “legally compliant.”
8. Unsupported instruments must be called out, not silently ignored.

### Delivery expectation

When finished, the project should run with:

```bash
npm install
npm run dev
```

Add a concise README with setup instructions, demo credentials if any (none are required), main routes, and a note that all data is local demo data.

If a project already exists in the workspace, inspect it first and follow its existing conventions where practical. Do not overwrite unrelated files.

---

# 1. Product overview

## 1.1 Product name

**CapFlow — Stakeholder Ledger**

## 1.2 What problem does it solve?

Founders often start with estimated ownership percentages such as:

- Founder A: 60%
- Founder B: 30%
- ESOP pool: 10%

Those estimates are useful for early onboarding, but a detailed capitalization ledger needs record-level data:

- Who holds the shares or options?
- What share class or instrument do they hold?
- How many shares were issued?
- When were they issued?
- What were the face value and issue price?
- How many options are vested, unvested, exercised, or cancelled?
- How much ESOP pool remains unallocated?
- How do the numbers change between Basic and Fully Diluted ownership?

CapFlow gives founders a self-serve interface to manage this information and migrate it from a CSV.

## 1.3 Product objective

Help founders move from estimated onboarding percentages to a structured, auditable share ledger through manual entry and CSV migration, while making current issued ownership and potential dilution easy to understand.

## 1.4 Target users

- Founder / company owner
- Company administrator
- Read-only viewer (visualized in the UI, but no real account system is needed)

## 1.5 MVP scope for this prototype

Implement the following end-to-end:

1. Ledger dashboard and summary cards.
2. Basic and Fully Diluted views.
3. Stakeholder table with expandable details.
4. Add stakeholder wizard for issued shares and stock options.
5. Edit stakeholder contact/profile details.
6. Add share issuance and option grant records.
7. ESOP pool overview and over-allocation warning.
8. Authorized capital validation for new share issues.
9. CSV template download, upload, validation, preview, and confirmation.
10. Import history and a demo recovery/undo action.
11. Audit history.
12. Company settings for authorized capital and face-value/share-class setup.
13. Empty, loading, warning, validation-error, and success states.
14. Reset demo data.

---

# 2. Visual direction and design system

## 2.1 Overall style

Create a premium, restrained B2B fintech/SaaS interface. It should feel trustworthy, clear, and data-oriented rather than flashy.

- Background: very light neutral grey.
- Main surfaces: white cards with subtle borders.
- Text: dark charcoal/navy.
- Primary accent: deep indigo or blue.
- Success: muted green.
- Warning: amber.
- Error: red, used only for blocking issues or serious warnings.
- Use consistent spacing, modest corner radii, and subtle shadows.
- Use compact but readable data tables.
- Avoid oversized gradients, glassmorphism, excessive animations, and decorative charts.

## 2.2 Layout

Desktop shell:

- Left sidebar: fixed width around 240px.
- Main content: flexible; max content width around 1400px.
- Top bar: company selector / demo company label, notifications placeholder, user avatar/menu placeholder.
- Main content: page title, one-line description, actions, summary cards, tabs/filters, and primary content.

Sidebar navigation:

1. Overview
2. Stakeholder Ledger (active)
3. ESOP Pool
4. Imports
5. Audit History
6. Company Settings

Bottom sidebar item: **Reset demo data**.

## 2.3 Reusable UI components

Build reusable components for:

- `AppShell`
- `SidebarNavigation`
- `PageHeader`
- `SummaryCard`
- `StatusBadge`
- `SegmentedViewToggle`
- `DataTable`
- `EmptyState`
- `AlertBanner`
- `Modal` / `SideDrawer`
- `FormField`
- `ConfirmDialog`
- `Toast`
- `AuditTimeline`
- `ImportStepper`
- `ValidationSummary`

## 2.4 Formatting

- Share quantities: use comma grouping, no decimal places.
- Currency: INR with `₹` and appropriate decimal formatting.
- Ownership: show 2 decimal places in tables; a details tooltip can show 4 or more decimal places.
- Dates: `DD MMM YYYY` in the UI.
- Never show `NaN`, `Infinity`, `undefined`, or raw `null` to the user.

---

# 3. Application navigation and routes

Use React Router or a similarly simple route approach.

| Route | Page | Purpose |
|---|---|---|
| `/overview` | Overview | Company snapshot and shortcuts. |
| `/ledger` | Stakeholder Ledger | Main ownership table and Basic/FD toggle. |
| `/esop` | ESOP Pool | Pool capacity, utilization, grants, and warnings. |
| `/imports` | Imports | CSV import wizard and import history. |
| `/audit` | Audit History | Timeline of material changes. |
| `/settings` | Company Settings | Company capital, share classes, and demo settings. |

Default route should redirect to `/ledger` so developers immediately see the central feature.

---

# 4. Seed data — use this exact demo company

Create a demo company with the following information. The seed data must support the key calculation examples in this spec.

## 4.1 Company

```ts
{
  companyId: "company-capflow-demo",
  companyName: "Northstar Technologies Pvt. Ltd.",
  jurisdiction: "India (demo configuration only)",
  currency: "INR",
  authorizedShareCapital: 100000000, // ₹10 crore nominal capital
  ledgerStatus: "Reconciled"
}
```

The company setting represents aggregate authorized nominal share capital in rupees, not an authorized share count.

## 4.2 Share classes

| ID | Class name | Type | Face value/share |
|---|---|---|---:|
| `class-common` | Common | Common | ₹10 |
| `class-seed-pref` | Seed Preferred | Preferred | ₹10 |
| `class-series-a` | Series A Preferred | Preferred | ₹10 |

For this demo, every supported class has a 1:1 ownership-unit ratio. The app must display that this is a prototype assumption.

## 4.3 Stakeholders

| ID | Name | Type | Role | Email |
|---|---|---|---|---|
| `st-founder-a` | Aanya Mehta | Individual | Founder | aanya@northstar.example |
| `st-founder-b` | Kabir Shah | Individual | Founder | kabir@northstar.example |
| `st-angel` | Meridian Angels LLP | Organization | Angel Investor | investments@meridian.example |
| `st-employee-a` | Riya Kapoor | Individual | Employee | riya@northstar.example |
| `st-advisor` | Arjun Rao | Individual | Advisor | arjun@northstar.example |

## 4.4 Issued shares

| Issue ID | Stakeholder | Class | Quantity | Issue date | Face value | Issue price |
|---|---|---|---:|---|---:|---:|
| `issue-001` | Aanya Mehta | Common | 4,000,000 | 01 Jan 2025 | ₹10 | ₹10 |
| `issue-002` | Kabir Shah | Common | 2,000,000 | 01 Jan 2025 | ₹10 | ₹10 |
| `issue-003` | Meridian Angels LLP | Seed Preferred | 1,000,000 | 01 Jun 2026 | ₹10 | ₹1,510 |

Totals:

- Issued shares: **7,000,000**
- Issued nominal value: **₹70,000,000**
- Authorized nominal capital: **₹100,000,000**
- Remaining nominal capital before new issues: **₹30,000,000**

## 4.5 ESOP pool

| ID | Pool name | Underlying class | Pool capacity |
|---|---|---|---:|
| `pool-esop-001` | Employee ESOP Pool | Common | 1,000,000 |

## 4.6 Option grants

| Grant ID | Stakeholder | Pool | Granted | Exercised | Cancelled | Vested outstanding | Exercise price |
|---|---|---|---:|---:|---:|---:|---:|
| `grant-001` | Riya Kapoor | Employee ESOP Pool | 300,000 | 0 | 0 | 100,000 | ₹10 |
| `grant-002` | Arjun Rao | Employee ESOP Pool | 100,000 | 0 | 0 | 25,000 | ₹10 |

Derived data:

- Total outstanding options: **400,000**
- Vested outstanding options: **125,000**
- Unvested options: **275,000**
- Exercised options: **0**
- Unallocated ESOP: **600,000**
- ESOP over-allocation: **0**

## 4.7 Expected headline calculations

Basic denominator:

```text
4,000,000 + 2,000,000 + 1,000,000 = 7,000,000
```

Fully Diluted denominator:

```text
7,000,000 issued shares
+ 400,000 outstanding options
+ 600,000 unallocated ESOP
= 8,000,000
```

Basic view:

| Stakeholder | Shares | Basic ownership |
|---|---:|---:|
| Aanya Mehta | 4,000,000 | 57.14% |
| Kabir Shah | 2,000,000 | 28.57% |
| Meridian Angels LLP | 1,000,000 | 14.29% |
| **Total** | **7,000,000** | **100.00%** |

Fully Diluted view:

| Stakeholder / category | FD units | FD ownership |
|---|---:|---:|
| Aanya Mehta | 4,000,000 | 50.00% |
| Kabir Shah | 2,000,000 | 25.00% |
| Meridian Angels LLP | 1,000,000 | 12.50% |
| Riya Kapoor — options | 300,000 | 3.75% |
| Arjun Rao — options | 100,000 | 1.25% |
| Unallocated ESOP | 600,000 | 7.50% |
| **Total** | **8,000,000** | **100.00%** |

Use these exact values as a QA fixture.

---

# 5. Domain model and TypeScript types

Create a dedicated `src/types/capTable.ts` (or equivalent) with clear types. A suggested model:

```ts
export type StakeholderType = "individual" | "organization";
export type StakeholderRole =
  | "founder"
  | "angel_investor"
  | "vc"
  | "employee"
  | "advisor"
  | "other";

export type ShareClassType = "common" | "preferred";
export type RecordStatus = "active" | "voided";
export type OptionStatus = "active" | "fully_exercised" | "cancelled";
export type LedgerStatus =
  | "draft"
  | "incomplete"
  | "reconciliation_pending"
  | "reconciled";

export interface Company {
  companyId: string;
  companyName: string;
  jurisdiction: string;
  currency: "INR";
  authorizedShareCapital: number; // INR nominal capital, stored in rupees
  ledgerStatus: LedgerStatus;
}

export interface Stakeholder {
  stakeholderId: string;
  companyId: string;
  stakeholderType: StakeholderType;
  legalName: string;
  email?: string;
  role: StakeholderRole;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface ShareClass {
  shareClassId: string;
  companyId: string;
  className: string;
  classType: ShareClassType;
  faceValuePerShare: number;
  ownershipUnitRatio: 1;
  isActive: boolean;
}

export interface ShareIssue {
  shareIssueId: string;
  companyId: string;
  stakeholderId: string;
  shareClassId: string;
  quantity: number;
  issueDate: string;
  faceValuePerShare: number;
  issuePricePerShare: number;
  status: RecordStatus;
  source: "manual" | "csv";
  createdAt: string;
}

export interface OptionGrant {
  optionGrantId: string;
  companyId: string;
  stakeholderId: string;
  shareClassId: string;
  poolId?: string;
  grantDate: string;
  grantedQuantity: number;
  exercisedQuantity: number;
  cancelledQuantity: number;
  vestedOutstandingQuantity: number;
  exercisePricePerShare: number;
  status: OptionStatus;
  source: "manual" | "csv";
  createdAt: string;
}

export interface ESOPPool {
  poolId: string;
  companyId: string;
  shareClassId: string;
  poolName: string;
  poolCapacity: number;
  status: "active" | "archived";
}

export interface AuditEvent {
  auditEventId: string;
  companyId: string;
  actor: string;
  entityType: string;
  entityId: string;
  action: string;
  description: string;
  beforeState?: unknown;
  afterState?: unknown;
  createdAt: string;
  source: "manual" | "csv" | "system";
}
```

You may add fields where needed, but keep the concepts separated.

---

# 6. Calculation engine — required behavior

Implement the calculation logic in a pure module such as `src/domain/capTableCalculations.ts`.

All screens must consume this module. Do not duplicate formulas in UI components.

## 6.1 Basic view

```text
Total Basic Shares = sum(quantity of active issued share records)

Stakeholder Basic Units = sum(active issued shares belonging to stakeholder)

Basic Ownership % = Stakeholder Basic Units / Total Basic Shares * 100
```

Include all supported issued Common and Preferred shares with 1:1 ownership ratio.

Exclude:

- Outstanding options.
- Unvested options.
- Vested but unexercised options.
- Unallocated ESOP.
- Voided share issues.

## 6.2 Fully Diluted view

```text
Outstanding Options =
  grantedQuantity - exercisedQuantity - cancelledQuantity

Unvested Options =
  outstandingOptions - vestedOutstandingQuantity

Unallocated ESOP =
  max(0, poolCapacity - outstandingPoolGrants - exercisedFromPool)

Fully Diluted Denominator =
  activeIssuedShares
  + outstandingOptionsAcrossAllGrants
  + unallocatedESOPAcrossAllPools

Stakeholder FD Units =
  stakeholderIssuedShares + stakeholderOutstandingOptions

Stakeholder FD Ownership % =
  Stakeholder FD Units / Fully Diluted Denominator * 100

Unallocated ESOP Ownership % =
  Unallocated ESOP / Fully Diluted Denominator * 100
```

Cancelled/forfeited grants are excluded from outstanding options. For this prototype, cancelled pool-backed options return to unallocated pool capacity.

## 6.3 Exercise behavior

When a user exercises options:

1. Validate the exercise quantity is a positive integer.
2. Validate it does not exceed vested outstanding options.
3. Create a new issued share record for the same stakeholder and underlying share class.
4. Increase the grant's exercised quantity by the exercise amount.
5. Decrease vested outstanding options by the exercise amount (or recalculate it from the updated grant state).
6. Recalculate the ledger.
7. Add an audit event.
8. Persist all changes together.

The fully diluted denominator should remain unchanged for a pool-backed exercise where the pool accounting is consistent, because outstanding options move to issued shares.

## 6.4 ESOP over-allocation

```text
Unallocated ESOP = max(0, capacity - outstanding grants - exercised from pool)
Over-Allocation = max(0, outstanding grants + exercised from pool - capacity)
```

Allow an over-allocated grant to save, but show a warning. Never display a negative unallocated pool row. Keep all actual outstanding options in the Fully Diluted denominator.

## 6.5 Authorized capital check

For a proposed share issue:

```text
Current Issued Nominal Capital =
  sum(active share issue quantity * faceValuePerShare)

Proposed Nominal Capital =
  proposed quantity * proposed face value per share

Projected Nominal Capital =
  current issued nominal capital + proposed nominal capital

Available Authorized Capital =
  authorized share capital - current issued nominal capital
```

If projected nominal capital exceeds the configured authorized share capital, block the share issuance and show the amount by which it exceeds the configured cap.

**Do not include unallocated ESOP as issued share capital.** This prototype does not reserve the nominal value of unexercised options against authorized capital at grant time. Show this as a simplification in the UI/help text.

Use face value, not issue price. For multiple share classes, sum nominal values across all active issued shares.

## 6.6 Precision and rounding

- Share counts are integers.
- Use a decimal library if already available; otherwise use safe integer arithmetic for counts and adequate decimal precision for display calculations.
- Store/derive ownership percentages from unrounded values.
- Show 2 decimal places in the table and a more precise value in the detail tooltip.
- Never manipulate actual share counts or percentages to force row totals to 100%.
- The total row should be calculated from the raw numerator/denominator and show 100.00% when the ledger is complete.

---

# 7. Page specifications

## 7.1 Stakeholder Ledger — `/ledger`

This is the primary landing page.

### Page header

Title: **Stakeholder Ledger**

Subtitle: `View and manage your company's ownership, share classes, and potential dilution.`

Right-side actions:

- `Import CSV` — primary/secondary button.
- `+ Add Manual` — primary button.

Add a small text badge near the title: `DEMO DATA`.

### Summary cards

Show five cards:

1. **Issued Shares** — 7,000,000
2. **Stakeholders** — 5
3. **Fully Diluted Units** — 8,000,000
4. **Unallocated ESOP** — 600,000
5. **Ledger Status** — Reconciled

Card values must update after user actions.

### View toggle

A segmented toggle:

- Basic
- Fully Diluted

Default to Basic on a fresh demo reset. Persist the selected view locally during the session.

Under the toggle, show a small explanatory line that changes with view:

Basic: `Shows issued and outstanding shares only.`

Fully Diluted: `Includes issued shares, outstanding options, and the unallocated ESOP pool.`

### Main data table — Basic

Columns:

- Stakeholder
- Role
- Share class(es)
- Issued shares
- Ownership
- Actions

Because stakeholders may own multiple classes, show a compact class summary such as `Common` or `Common · Seed Preferred`.

### Main data table — Fully Diluted

Columns:

- Stakeholder / Category
- Role / Type
- Share class
- Issued shares
- Vested options
- Unvested options
- FD units
- FD ownership
- Actions

Add a separate **Unallocated ESOP Pool** row at the bottom. The row must be visually distinct from individual shareholders and must include the pool name.

### Row interactions

- Click a stakeholder row to expand an inline detail section or open a right-side detail drawer.
- Detail view shows contact information, each issue/grant record, and an ownership breakdown.
- Actions menu: `View details`, `Edit stakeholder`, `Add share issue`, `Add option grant`, `Archive stakeholder`.
- Do not add a destructive hard-delete action.

### Table controls

- Search by stakeholder name or email.
- Filter by role.
- Sort by name, issued shares, or ownership.
- Show a helpful empty state if filters produce no results.

### Warnings

If ESOP pool is over-allocated, show an amber warning banner above the table:

`ESOP over-allocated by 100,000 options. All outstanding grants remain included in Fully Diluted ownership.`

If the ledger contains unsupported records, show an error/incomplete status and do not claim the cap table is reconciled.

## 7.2 Overview — `/overview`

Create a simple company overview with:

- Company name and demo status.
- Issued shares.
- Basic ownership chart (simple horizontal bar or donut; avoid elaborate visualization).
- Fully Diluted breakdown.
- ESOP utilization progress.
- Recent activity (last five audit events).
- CTA: `Open Stakeholder Ledger`.

The overview is secondary. Prioritize the ledger page quality first.

## 7.3 Add Manual wizard

Open as a right-side drawer with two sections/steps.

### Step 1 — Stakeholder

Fields:

- Stakeholder type: Individual / Organization (required).
- Legal name (required).
- Email (optional; validate format if provided).
- Role: Founder, Angel Investor, VC, Employee, Advisor, Other (required).

### Step 2 — Equity record

First select record type:

- Issued Shares
- Stock Options

#### If Issued Shares

Fields:

- Share class (required dropdown).
- Number of shares (positive integer, required).
- Issue date (required; cannot be in the future for a completed issuance).
- Face value/share (prefill from selected class, editable only if the prototype's data model allows a per-issue historical face value).
- Issue price/share (required, default to face value).

Display calculated preview:

- Share premium per share = issue price − face value.
- Total nominal value = quantity × face value.
- Total issue value = quantity × issue price.
- Basic ownership impact (before/after).
- Fully Diluted ownership impact (before/after).
- Authorized capital validation (pass/fail).

If projected nominal capital exceeds ₹10 crore, block save and show the exact projected and maximum amount.

#### If Stock Options

Fields:

- Underlying share class (required).
- ESOP pool (required for pool-backed grants; allow a clearly labelled `Not linked to a pool` option only if needed for demo).
- Grant date (required).
- Granted quantity (positive integer, required).
- Vested quantity (integer from 0 to granted quantity, required).
- Exercise price/share (required).

Calculate and show unvested quantity automatically.

Show a warning, but allow save, if the grant causes pool over-allocation.

### Wizard actions

- `Cancel`
- `Back` (on step 2)
- `Continue` (on step 1)
- `Save record` (on step 2)

On successful save:

- Close drawer.
- Update summary cards and table.
- Add an audit event.
- Show success toast.
- Keep the user on the ledger page.

On validation error:

- Keep drawer open.
- Show the error next to the field and in a summary if multiple errors exist.
- Do not clear user-entered values.

## 7.4 Stakeholder details / edit drawer

Show:

- Name, role, type, email, status.
- Total issued shares.
- Total outstanding options.
- Basic ownership.
- Fully Diluted units and percentage.
- Share issue records table.
- Option grant records table.
- Audit history for that stakeholder.

Allow editing profile fields (name, email, role, status). Do not directly overwrite a share quantity from the profile form. Share quantity changes must be made through a clearly audited correction flow or adding/voiding an issue record.

## 7.5 ESOP Pool — `/esop`

Show an ESOP pool card:

- Pool name: Employee ESOP Pool
- Capacity: 1,000,000
- Outstanding grants: 400,000
- Exercised from pool: 0
- Unallocated: 600,000
- Utilization: 40%

Use a progress bar with labelled values. Do not rely on color alone.

Below, show grant table:

- Grantee
- Grant date
- Granted
- Exercised
- Cancelled
- Vested outstanding
- Unvested
- Outstanding
- Exercise price
- Status

Row action: `Exercise options` (opens a modal) and `Cancel options` (opens a confirmation dialog with quantity and reason).

### Exercise options modal

- Show grant holder and available vested quantity.
- Input exercise quantity.
- Preview new issued shares and outstanding options.
- Validate quantity does not exceed vested outstanding.
- On confirmation, update the grant, create a share issue, create an audit event, recalculate the ledger, and show success.

### Cancel options modal

- Input cancellation quantity.
- Require a reason.
- Validate quantity does not exceed outstanding options.
- Update cancelled quantity and audit history.
- Return cancelled pool-backed options to unallocated pool under the demo policy.

## 7.6 Imports — `/imports`

Build a four-step import experience:

1. Upload
2. Validate
3. Preview
4. Confirm

### Upload step

- Explain accepted CSV format.
- Button: `Download CSV template`.
- Drag/drop and browse file controls.
- Show max file size and row count guidance (10 MB / 5,000 rows).
- Include a `Use sample CSV` shortcut for developers to demo the workflow without finding a file.

### CSV format for this prototype

Use this versioned header:

```csv
Record_Type,External_Record_ID,Stakeholder_External_ID,Stakeholder_Type,Name,Email,Role,Share_Class,Quantity,Record_Date,Face_Value_Per_Share,Issue_Price_Per_Share,Exercise_Price_Per_Share,Granted_Quantity,Exercised_Quantity,Cancelled_Quantity,Vested_Quantity,Pool_Name
```

Supported `Record_Type` values:

- `SHARE_ISSUANCE`
- `OPTION_GRANT`

For a share issuance, use `Quantity`, `Record_Date`, `Face_Value_Per_Share`, and `Issue_Price_Per_Share`.

For an option grant, use `Granted_Quantity`, `Exercised_Quantity`, `Cancelled_Quantity`, `Vested_Quantity`, `Exercise_Price_Per_Share`, `Record_Date`, and `Pool_Name`.

Support basic CSV quoting and commas in quoted cells. If robust CSV parsing is too much for a small prototype, use an existing lightweight CSV parsing package.

### Use sample CSV

Seed the sample file with a small valid import containing:

- A new stakeholder called Devika Nair (Angel Investor) with 250,000 Seed Preferred shares.
- A new employee called Nikhil Sen with a 50,000-option grant, 10,000 vested, linked to Employee ESOP Pool.

Use unique external IDs.

Before confirmation, show the proposed totals separately from current live ledger totals.

### Validation step

Display:

- Total rows detected.
- Valid rows.
- Rows with blocking errors.
- Rows with warnings.
- Duplicate rows.

Below, show a row-level error table:

- Row number
- Name
- Record type
- Field
- Error/warning message
- Status

Validation rules:

- Required header missing → block.
- Unsupported record type → block.
- Invalid/non-integer/negative quantity → block.
- Invalid date → block.
- Unknown share class → block until mapped/created.
- Option arithmetic invalid → block.
- External ID already imported with identical payload → mark as duplicate/already imported; do not create again.
- Same external ID with different payload → blocking conflict.
- Pool over-allocation → warning, not blocking.

### Preview step

Show:

- Stakeholders to create.
- Existing stakeholders to match.
- Share issues to add.
- Option grants to add.
- Total proposed issued shares.
- Total proposed outstanding options.
- Proposed unallocated pool.
- Projected Basic and Fully Diluted ownership.
- Authorized capital result.
- Difference from Quick Setup estimate (if a demo estimate is present).

Do not write any records to the live ledger at this stage.

### Confirm step

Require an explicit checkbox:

`I have reviewed this data and want to add it to the active high-fidelity ledger.`

Button: `Confirm import`.

On confirmation:

- Commit all valid rows together.
- Never partially commit the import.
- Record import batch and row references.
- Add audit event.
- Update calculations and summaries.
- Show success screen with imported counts.
- Add the batch to import history.

### Import history

Table columns:

- File name
- Uploaded by (use `Demo User`)
- Date
- Stakeholders detected
- Records imported
- Status
- Action (`View details`)

For the dummy product, implement an `Undo demo import` recovery action for the latest import only. It must reverse only records created by that batch, must refuse if those records have subsequently been modified or referenced by another action, and must create an audit event. If full rollback logic is not practical, implement a clearly labelled simulated recovery with a confirmation dialog and a visible audit entry; do not silently delete records.

## 7.7 Audit History — `/audit`

Show a chronological timeline/table of material changes.

Columns or timeline details:

- Date/time
- Actor (`Demo User`)
- Action
- Entity type
- Entity name
- Source (Manual / CSV / System)
- Short description

Seed the audit history with:

- Initial ledger created.
- Aanya's share issue recorded.
- Kabir's share issue recorded.
- Meridian Angels LLP's Seed Preferred issuance recorded.
- Employee ESOP Pool created.
- Riya option grant created.
- Arjun option grant created.

Every action performed by the developer in the prototype must append a new event.

## 7.8 Company Settings — `/settings`

Show editable demo company configuration:

- Company name.
- Jurisdiction (static or editable label: India — demo only).
- Currency (INR, read-only for prototype).
- Authorized share capital (₹100,000,000).
- Share classes table (Common, Seed Preferred, Series A Preferred).

Allow changing authorized capital for testing. Require confirmation before saving. Add an audit event.

Show an information banner:

`This demo uses simplified capital rules for product exploration. It is not a legal compliance assessment.`

---

# 8. Important interactions to demonstrate

The following flows must be testable in the running prototype.

## Flow A — Switch ownership views

1. Open `/ledger`.
2. Verify Basic View shows 7,000,000 issued shares.
3. Verify Basic percentages are 57.14%, 28.57%, and 14.29%.
4. Click Fully Diluted.
5. Verify denominator is 8,000,000.
6. Verify the separate Unallocated ESOP row is 600,000 / 7.50%.
7. Verify Riya has 300,000 options (100,000 vested, 200,000 unvested).
8. Verify Arjun has 100,000 options (25,000 vested, 75,000 unvested).

## Flow B — Add an angel investor with issued shares

1. Click `+ Add Manual`.
2. Add an Individual or Organization stakeholder.
3. Select role Angel Investor.
4. Choose Issued Shares.
5. Select Seed Preferred.
6. Enter 100,000 shares.
7. Set issue date to a valid past date.
8. Face value ₹10; issue price ₹1,510.
9. Confirm capital preview passes.
10. Save.
11. Verify issued shares increase by 100,000.
12. Verify Basic and Fully Diluted percentages recalculate.
13. Verify audit entry is added.

## Flow C — Block an issuance above authorized capital

1. Change authorized capital in Settings to a low value (or use a test value that leaves insufficient room).
2. Return to ledger and try to issue enough shares to exceed capital.
3. Verify save is blocked.
4. Verify projected nominal capital and configured authorized capital are shown.
5. Verify no share issue or audit success event was created.

## Flow D — Add an employee option grant

1. Add stakeholder or select an existing employee.
2. Choose Stock Options.
3. Select Common underlying class and Employee ESOP Pool.
4. Enter 50,000 granted, 10,000 vested, exercise price ₹10.
5. Save.
6. Verify outstanding options increase by 50,000.
7. Verify unallocated pool decreases by 50,000.
8. Verify Fully Diluted denominator remains unchanged if the new grant simply reallocates units from the unallocated pool.
9. Verify vesting split and audit event.

## Flow E — Exercise options

1. Open ESOP Pool.
2. Choose Riya's grant.
3. Exercise 20,000 options.
4. Verify a new 20,000-share issue is created for Riya.
5. Verify Riya's outstanding options reduce from 300,000 to 280,000.
6. Verify vested outstanding options reduce from 100,000 to 80,000.
7. Verify Basic issued shares increase by 20,000.
8. Verify Fully Diluted denominator remains 8,000,000 (assuming no other changes).
9. Verify audit event is added.

## Flow F — Trigger ESOP over-allocation

1. Add a grant larger than the pool's remaining available capacity.
2. Verify the save is allowed.
3. Verify an amber over-allocation warning appears.
4. Verify unallocated ESOP is never negative.
5. Verify all actual outstanding options remain in the Fully Diluted denominator.

## Flow G — Import CSV

1. Open Imports.
2. Download template or click `Use sample CSV`.
3. Upload the sample CSV.
4. Verify the parser detects the two sample rows.
5. Review validation results.
6. Preview proposed totals.
7. Confirm import.
8. Verify the new share issue and option grant appear in the ledger.
9. Verify new stakeholders appear.
10. Verify import history and audit history update.
11. Try the demo recovery action and verify the import-created records are reversed safely, or that the simulated recovery is clearly disclosed.

---

# 9. Validation and error states

Create clear field-level and page-level error states.

| Condition | Expected user-facing behavior |
|---|---|
| Stakeholder name missing | Inline error: `Enter a stakeholder name.` |
| Invalid email | Inline error: `Enter a valid email address.` |
| Share quantity is zero/negative/decimal | Inline error: `Enter a positive whole number of shares.` |
| Issue date in future | Inline error: `Issue date cannot be in the future for a completed issuance.` |
| Issue exceeds authorized capital | Block save and show projected nominal capital. |
| Option vested quantity > granted | Block save. |
| Exercise > vested outstanding | Block exercise. |
| Cancel > outstanding | Block cancellation. |
| ESOP pool over-allocated | Allow save; show warning and excess count. |
| CSV missing required header | Block parsing and identify missing header. |
| CSV has invalid row | Show row number and field; block full import. |
| CSV duplicate with same external ID and same data | Mark already imported; do not duplicate. |
| CSV duplicate ID with different data | Block and require resolution. |
| No issued shares | Show empty state; no division-by-zero output. |
| Unsupported instrument | Mark ledger incomplete and identify the unsupported row. |

Use concise, actionable language. Do not show raw error stack traces.

---

# 10. Demo data persistence and reset

- Persist company, stakeholders, share issues, option grants, ESOP pools, import batches, and audit events in `localStorage`.
- Initialize seed data only when no saved demo state exists.
- Add a `Reset demo data` action in the sidebar footer or a utility menu.
- Ask for confirmation before reset.
- Reset should restore the exact seed figures and remove test data/imports created during the session.
- Add a small `Last saved locally` timestamp where useful.

Suggested storage key:

```text
capflow-stakeholder-ledger-demo-v1
```

---

# 11. Suggested folder structure

Use this as a guide; adapt to the existing project if one is present.

```text
src/
  app/
    App.tsx
    router.tsx
  components/
    layout/
      AppShell.tsx
      Sidebar.tsx
      Topbar.tsx
    ui/
      Button.tsx
      Card.tsx
      Badge.tsx
      Modal.tsx
      Drawer.tsx
      FormField.tsx
      Toast.tsx
      Alert.tsx
      DataTable.tsx
    ledger/
      LedgerSummary.tsx
      LedgerTable.tsx
      ViewToggle.tsx
      StakeholderDrawer.tsx
      AddStakeholderWizard.tsx
    esop/
      ESOPPoolCard.tsx
      GrantTable.tsx
      ExerciseOptionsModal.tsx
      CancelOptionsModal.tsx
    imports/
      ImportStepper.tsx
      CsvUploader.tsx
      ValidationTable.tsx
      ImportPreview.tsx
      ImportHistoryTable.tsx
    audit/
      AuditTimeline.tsx
  data/
    seedData.ts
    sampleImport.csv
  domain/
    capTableCalculations.ts
    validations.ts
    importParser.ts
  hooks/
    useDemoStore.ts
  services/
    demoRepository.ts
    auditService.ts
  types/
    capTable.ts
  utils/
    currency.ts
    dates.ts
    ids.ts
  pages/
    OverviewPage.tsx
    LedgerPage.tsx
    ESOPPage.tsx
    ImportsPage.tsx
    AuditPage.tsx
    SettingsPage.tsx
  styles/
    index.css
```

---

# 12. Prototype quality requirements

- The UI must look like a coherent SaaS product, not a wireframe.
- Do not leave buttons inert. Every visible button must perform an action or be clearly disabled with a reason.
- Do not create dead-end forms.
- Use confirmation dialogs for consequential actions.
- Keep user-entered form data when validation fails.
- Add success/error toast feedback.
- Recalculate all affected cards and views after successful operations.
- Ensure the ledger and ESOP pages read from the same shared state.
- Ensure import preview does not mutate live data until confirmation.
- Ensure reset restores exact sample figures.
- Add loading placeholders only where they improve the demo; do not simulate long delays.
- Use realistic empty states and error states.

---

# 13. Definition of Done — developer checklist

The prototype is complete when all items below are true.

## Navigation and UI

- [ ] All six navigation destinations work.
- [ ] Ledger is the default page.
- [ ] Desktop layout is polished and responsive.
- [ ] Demo-data disclaimer is visible.
- [ ] No visible button is inert.

## Ledger calculations

- [ ] Basic denominator starts at 7,000,000.
- [ ] Basic ownership starts at 57.14%, 28.57%, and 14.29%.
- [ ] Fully Diluted denominator starts at 8,000,000.
- [ ] Fully Diluted rows start at 50.00%, 25.00%, 12.50%, 3.75%, 1.25%, and 7.50%.
- [ ] Unallocated ESOP is its own row in Fully Diluted view.
- [ ] Vested and unvested options are shown separately.
- [ ] Percentages update after every successful change.
- [ ] No double-counting between grants and unallocated pool.
- [ ] No negative unallocated ESOP value.
- [ ] Rounding does not modify ownership quantities.

## Manual entry

- [ ] User can add an individual or organization stakeholder.
- [ ] User can add issued shares.
- [ ] User can add an option grant.
- [ ] User can edit profile fields.
- [ ] User can archive a stakeholder without deleting their records.
- [ ] Share issue validation uses face value.
- [ ] Option arithmetic is validated.
- [ ] Audit event is created for material changes.

## ESOP

- [ ] Pool capacity and utilization are visible.
- [ ] Grants are visible.
- [ ] User can exercise vested options.
- [ ] Exercise moves options into issued shares without changing FD denominator in the pool-backed example.
- [ ] User can cancel options with a reason.
- [ ] Over-allocation warning works.

## CSV import

- [ ] Template download works.
- [ ] File upload works.
- [ ] Sample CSV shortcut works.
- [ ] Parser validates supported record types.
- [ ] Validation errors identify row and field.
- [ ] Preview does not mutate live data.
- [ ] Confirm import updates the shared ledger state.
- [ ] Duplicate IDs do not double-count.
- [ ] Import history and audit history update.
- [ ] Recovery/undo is implemented or clearly labelled as simulated.

## Persistence and quality

- [ ] State persists after browser refresh.
- [ ] Reset demo data restores exact seed values.
- [ ] No console errors in normal flows.
- [ ] No `NaN`, `Infinity`, or undefined values are visible.
- [ ] All core flows work at 1440px desktop and a narrower mobile viewport.

---

# 14. Final instruction to Antigravity

Build the application in the current workspace. Start by inspecting the existing files, then implement the domain types and calculation engine before building the UI. Seed the exact demo data in Section 4 and verify the calculations in Section 6 before styling the screens.

Prioritize these in order:

1. Correct domain model and calculation engine.
2. Stakeholder Ledger UI with Basic/FD toggle.
3. Manual share and option entry flows.
4. ESOP pool and option exercise flow.
5. CSV import and preview/confirm flow.
6. Audit history, settings, persistence, and reset.
7. Visual polish and responsive behavior.

Do not stop after generating a static design. Run the app, exercise the key flows in Section 8, fix runtime and type errors, and leave the project in a runnable state.

At completion, report:

- What was built.
- Which flows are working.
- Any intentionally simulated behavior.
- Any known limitations.
- Exact commands to run the prototype.

**The result should let a developer open the app and understand the CapFlow Stakeholder Ledger by clicking through realistic workflows, not by reading the PRD alone.**

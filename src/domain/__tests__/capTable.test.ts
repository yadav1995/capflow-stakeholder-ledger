import { describe, expect, it } from 'vitest';
import { createSeedState, SAMPLE_IMPORT_CSV, CSV_HEADER } from '../../data/seedData';
import {
  calculateCapTable,
  calculateOptionGrantPreview,
  calculateShareIssuePreview,
  checkAuthorizedCapital,
} from '../capTableCalculations';
import { analyzeImportCSV } from '../importParser';
import { formatPercent } from '../../utils/currency';
import { OptionGrant, ShareIssue, Stakeholder } from '../../types/capTable';

describe('CapFlow seed fixture calculations (Section 4 & 6)', () => {
  it('matches exact Basic view numbers', () => {
    const state = createSeedState();
    const summary = calculateCapTable(state);

    expect(summary.totalBasicShares).toBe(7000000);
    expect(summary.totalStakeholders).toBe(5);
    expect(summary.authorizedCapital.authorizedCapital).toBe(100000000);
    expect(summary.authorizedCapital.currentIssuedNominalCapital).toBe(70000000);
    expect(summary.authorizedCapital.availableAuthorizedCapital).toBe(30000000);

    const aanya = summary.basicRows.find((r) => r.stakeholder.legalName === 'Aanya Mehta')!;
    const kabir = summary.basicRows.find((r) => r.stakeholder.legalName === 'Kabir Shah')!;
    const meridian = summary.basicRows.find((r) => r.stakeholder.legalName === 'Meridian Angels LLP')!;

    expect(aanya.issuedShares).toBe(4000000);
    expect(formatPercent(aanya.basicOwnershipExact)).toBe('57.14%');

    expect(kabir.issuedShares).toBe(2000000);
    expect(formatPercent(kabir.basicOwnershipExact)).toBe('28.57%');

    expect(meridian.issuedShares).toBe(1000000);
    expect(formatPercent(meridian.basicOwnershipExact)).toBe('14.29%');

    expect(formatPercent(summary.basicTotalPct)).toBe('100.00%');
  });

  it('matches exact Fully Diluted view numbers', () => {
    const state = createSeedState();
    const summary = calculateCapTable(state);

    expect(summary.fullyDilutedDenominator).toBe(8000000);
    expect(summary.totalOutstandingOptions).toBe(400000);
    expect(summary.totalVestedOutstandingOptions).toBe(125000);
    expect(summary.totalUnvestedOptions).toBe(275000);
    expect(summary.totalExercisedOptions).toBe(0);
    expect(summary.totalUnallocatedESOP).toBe(600000);
    expect(summary.totalESOPOverAllocation).toBe(0);

    const byName = (name: string) =>
      summary.stakeholderRows.find((r) => r.stakeholder.legalName === name)!;

    expect(formatPercent(byName('Aanya Mehta').fdOwnershipExact)).toBe('50.00%');
    expect(formatPercent(byName('Kabir Shah').fdOwnershipExact)).toBe('25.00%');
    expect(formatPercent(byName('Meridian Angels LLP').fdOwnershipExact)).toBe('12.50%');

    const riya = byName('Riya Kapoor');
    expect(riya.outstandingOptions).toBe(300000);
    expect(riya.vestedOptions).toBe(100000);
    expect(riya.unvestedOptions).toBe(200000);
    expect(formatPercent(riya.fdOwnershipExact)).toBe('3.75%');

    const arjun = byName('Arjun Rao');
    expect(arjun.outstandingOptions).toBe(100000);
    expect(arjun.vestedOptions).toBe(25000);
    expect(arjun.unvestedOptions).toBe(75000);
    expect(formatPercent(arjun.fdOwnershipExact)).toBe('1.25%');

    expect(summary.unallocatedRows[0].units).toBe(600000);
    expect(formatPercent(summary.unallocatedRows[0].fdOwnershipExact)).toBe('7.50%');
    expect(formatPercent(summary.fdTotalPct)).toBe('100.00%');
  });
});

describe('Key workflows (Flows B, C, D, E, F, G)', () => {
  it('Flow B: adding 100,000 Seed Preferred shares uses face value for capital check', () => {
    const state = createSeedState();
    const preview = calculateShareIssuePreview(state, null, 100000, 10, 1510);

    expect(preview.sharePremiumPerShare).toBe(1500);
    expect(preview.totalNominalValue).toBe(1000000);
    expect(preview.totalIssueValue).toBe(151000000);
    expect(preview.capitalCheck.allowed).toBe(true);
    expect(preview.capitalCheck.projectedNominalCapital).toBe(71000000);
    expect(preview.afterBasicDenominator).toBe(7100000);
    expect(preview.afterFdDenominator).toBe(8100000);
  });

  it('Flow C: blocks issuance exceeding authorized nominal capital', () => {
    const state = createSeedState();
    const check = checkAuthorizedCapital(70500000, state.shareIssues, 100000, 10);

    expect(check.allowed).toBe(false);
    expect(check.projectedNominalCapital).toBe(71000000);
    expect(check.exceedsBy).toBe(500000);
  });

  it('Flow D: pool-backed option grant keeps FD denominator unchanged', () => {
    const state = createSeedState();
    const preview = calculateOptionGrantPreview(state, 'pool-esop-001', 50000, 10000);

    expect(preview.unvested).toBe(40000);
    expect(preview.projectedUnallocated).toBe(550000);
    expect(preview.causesOverAllocation).toBe(false);
    expect(preview.afterFdDenominator).toBe(8000000);
  });

  it('Flow E: exercising 20,000 options keeps FD denominator at 8,000,000', () => {
    const state = createSeedState();
    const updatedGrants: OptionGrant[] = state.optionGrants.map((g) =>
      g.optionGrantId === 'grant-001'
        ? { ...g, exercisedQuantity: 20000, vestedOutstandingQuantity: 80000 }
        : g
    );
    const exercisedIssue: ShareIssue = {
      shareIssueId: 'issue-ex-1',
      companyId: state.company.companyId,
      stakeholderId: 'st-employee-a',
      shareClassId: 'class-common',
      quantity: 20000,
      issueDate: '2026-10-01',
      faceValuePerShare: 10,
      issuePricePerShare: 10,
      status: 'active',
      source: 'manual',
      fromOptionGrantId: 'grant-001',
      createdAt: new Date().toISOString(),
    };

    const nextSummary = calculateCapTable({
      ...state,
      optionGrants: updatedGrants,
      shareIssues: [...state.shareIssues, exercisedIssue],
    });

    expect(nextSummary.totalBasicShares).toBe(7020000);
    expect(nextSummary.totalOutstandingOptions).toBe(380000);
    expect(nextSummary.totalUnallocatedESOP).toBe(600000);
    expect(nextSummary.fullyDilutedDenominator).toBe(8000000);

    const riya = nextSummary.stakeholderRows.find((r) => r.stakeholder.legalName === 'Riya Kapoor')!;
    expect(riya.issuedShares).toBe(20000);
    expect(riya.outstandingOptions).toBe(280000);
    expect(riya.vestedOptions).toBe(80000);
    expect(riya.fdUnits).toBe(300000);
    expect(formatPercent(riya.fdOwnershipExact)).toBe('3.75%');
  });

  it('Flow F: over-allocating ESOP never shows negative unallocated and keeps all grants in FD', () => {
    const state = createSeedState();
    const extraStakeholder: Stakeholder = {
      stakeholderId: 'st-new-emp',
      companyId: state.company.companyId,
      stakeholderType: 'individual',
      legalName: 'Samir Patel',
      role: 'employee',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const overGrant: OptionGrant = {
      optionGrantId: 'grant-over',
      companyId: state.company.companyId,
      stakeholderId: 'st-new-emp',
      shareClassId: 'class-common',
      poolId: 'pool-esop-001',
      grantDate: '2026-10-01',
      grantedQuantity: 700000,
      exercisedQuantity: 0,
      cancelledQuantity: 0,
      vestedOutstandingQuantity: 0,
      exercisePricePerShare: 10,
      status: 'active',
      source: 'manual',
      createdAt: new Date().toISOString(),
    };

    const summary = calculateCapTable({
      ...state,
      stakeholders: [...state.stakeholders, extraStakeholder],
      optionGrants: [...state.optionGrants, overGrant],
    });

    expect(summary.totalUnallocatedESOP).toBe(0);
    expect(summary.totalESOPOverAllocation).toBe(100000);
    expect(summary.isESOPOverAllocated).toBe(true);
    expect(summary.totalOutstandingOptions).toBe(1100000);
    expect(summary.fullyDilutedDenominator).toBe(8100000);
  });

  it('Flow G: parses sample CSV cleanly and flags missing header or invalid rows', () => {
    const state = createSeedState();
    const res = analyzeImportCSV(SAMPLE_IMPORT_CSV, 'sample.csv', state);

    expect(res.headerValid).toBe(true);
    expect(res.totalRows).toBe(2);
    expect(res.validRowsCount).toBe(2);
    expect(res.errorRowsCount).toBe(0);
    expect(res.canProceedToPreview).toBe(true);
    expect(res.preview?.stakeholdersToCreate.length).toBe(2);
    expect(res.preview?.proposedIssuedShares).toBe(7250000);
    expect(res.preview?.proposedOutstandingOptions).toBe(450000);
    expect(res.preview?.proposedUnallocatedPool).toBe(550000);
    expect(res.preview?.projectedFullyDilutedDenominator).toBe(8250000);

    // Missing header check
    const badHeader = analyzeImportCSV('Name,Role\nAlice,founder', 'bad.csv', state);
    expect(badHeader.headerValid).toBe(false);
    expect(badHeader.missingHeaders.length).toBeGreaterThan(0);

    // Invalid row arithmetic
    const badRow = analyzeImportCSV(
      `${CSV_HEADER}\nOPTION_GRANT,ext-bad-1,ext-s-1,individual,Bad User,bad@example.com,employee,Common,,2026-09-01,,,10,1000,0,0,2000,Employee ESOP Pool`,
      'bad-row.csv',
      state
    );
    expect(badRow.errorRowsCount).toBe(1);
    expect(badRow.canProceedToPreview).toBe(false);
  });
});

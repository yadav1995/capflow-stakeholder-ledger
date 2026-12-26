import Decimal from 'decimal.js';
import {
  CapTableState,
  ESOPPool,
  LedgerStatus,
  OptionGrant,
  ShareClass,
  ShareIssue,
  Stakeholder,
} from '../types/capTable';

// Configure high precision for internal arithmetic
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface OptionGrantMetrics {
  grant: OptionGrant;
  stakeholderName: string;
  shareClassName: string;
  poolName: string;
  outstanding: number;
  unvested: number;
  vestedOutstanding: number;
  exercised: number;
  cancelled: number;
}

export interface ESOPPoolSummary {
  pool: ESOPPool;
  shareClassName: string;
  capacity: number;
  outstandingGrants: number;
  exercisedFromPool: number;
  cancelledFromPool: number;
  unallocated: number;
  overAllocation: number;
  utilizationPct: number; // exact unrounded decimal number
  utilizationPctDisplay: string;
  isOverAllocated: boolean;
}

export interface StakeholderLedgerRow {
  stakeholder: Stakeholder;
  shareClasses: string[];
  optionClasses: string[];
  allClasses: string[];
  issuedShares: number;
  vestedOptions: number;
  unvestedOptions: number;
  outstandingOptions: number;
  exercisedOptions: number;
  cancelledOptions: number;
  fdUnits: number;
  basicOwnershipPct: number; // exact unrounded percentage
  basicOwnershipExact: Decimal;
  fdOwnershipPct: number; // exact unrounded percentage
  fdOwnershipExact: Decimal;
  shareIssues: ShareIssue[];
  optionGrants: OptionGrantMetrics[];
}

export interface UnallocatedESOPRow {
  poolId: string;
  poolName: string;
  shareClassName: string;
  units: number;
  fdOwnershipPct: number;
  fdOwnershipExact: Decimal;
  overAllocation: number;
}

export interface AuthorizedCapitalStatus {
  authorizedCapital: number;
  currentIssuedNominalCapital: number;
  availableAuthorizedCapital: number;
  utilizationPct: number;
}

export interface AuthorizedCapitalCheckResult extends AuthorizedCapitalStatus {
  proposedNominalCapital: number;
  projectedNominalCapital: number;
  exceedsBy: number;
  allowed: boolean;
}

export interface CapTableSummary {
  effectiveLedgerStatus: LedgerStatus;
  hasUnsupportedRecords: boolean;
  totalStakeholders: number;
  activeStakeholders: number;
  totalBasicShares: number;
  totalOutstandingOptions: number;
  totalVestedOutstandingOptions: number;
  totalUnvestedOptions: number;
  totalExercisedOptions: number;
  totalCancelledOptions: number;
  totalPoolCapacity: number;
  totalUnallocatedESOP: number;
  totalESOPOverAllocation: number;
  isESOPOverAllocated: boolean;
  nonPoolOutstandingOptions: number;
  fullyDilutedDenominator: number;
  authorizedCapital: AuthorizedCapitalStatus;
  poolSummaries: ESOPPoolSummary[];
  stakeholderRows: StakeholderLedgerRow[];
  basicRows: StakeholderLedgerRow[];
  unallocatedRows: UnallocatedESOPRow[];
  grantMetrics: OptionGrantMetrics[];
  basicTotalPct: Decimal;
  fdTotalPct: Decimal;
}

export function getOutstandingOptions(grant: Pick<OptionGrant, 'grantedQuantity' | 'exercisedQuantity' | 'cancelledQuantity'>): number {
  const raw = grant.grantedQuantity - grant.exercisedQuantity - grant.cancelledQuantity;
  return Math.max(0, Math.trunc(raw));
}

export function getUnvestedOptions(grant: Pick<OptionGrant, 'grantedQuantity' | 'exercisedQuantity' | 'cancelledQuantity' | 'vestedOutstandingQuantity'>): number {
  const outstanding = getOutstandingOptions(grant);
  return Math.max(0, Math.trunc(outstanding - grant.vestedOutstandingQuantity));
}

export function computePercentage(numerator: number, denominator: number): Decimal {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return new Decimal(0);
  }
  return new Decimal(numerator).div(denominator).mul(100);
}

export function getIssuedNominalCapital(shareIssues: ShareIssue[]): Decimal {
  return shareIssues
    .filter((issue) => issue.status === 'active')
    .reduce(
      (sum, issue) => sum.plus(new Decimal(issue.quantity).mul(issue.faceValuePerShare)),
      new Decimal(0)
    );
}

export function calculateAuthorizedCapitalStatus(
  authorizedShareCapital: number,
  shareIssues: ShareIssue[]
): AuthorizedCapitalStatus {
  const auth = new Decimal(Math.max(0, authorizedShareCapital));
  const issued = getIssuedNominalCapital(shareIssues);
  const available = auth.minus(issued);
  const util = auth.gt(0) ? issued.div(auth).mul(100).toNumber() : 0;

  return {
    authorizedCapital: auth.toNumber(),
    currentIssuedNominalCapital: issued.toNumber(),
    availableAuthorizedCapital: available.toNumber(),
    utilizationPct: Number.isFinite(util) ? util : 0,
  };
}

export function checkAuthorizedCapital(
  authorizedShareCapital: number,
  shareIssues: ShareIssue[],
  proposedQuantity: number,
  proposedFaceValuePerShare: number
): AuthorizedCapitalCheckResult {
  const status = calculateAuthorizedCapitalStatus(authorizedShareCapital, shareIssues);
  const proposed = new Decimal(Math.max(0, proposedQuantity)).mul(
    Math.max(0, proposedFaceValuePerShare)
  );
  const projected = new Decimal(status.currentIssuedNominalCapital).plus(proposed);
  const auth = new Decimal(status.authorizedCapital);
  const exceeds = projected.minus(auth);

  return {
    ...status,
    proposedNominalCapital: proposed.toNumber(),
    projectedNominalCapital: projected.toNumber(),
    exceedsBy: exceeds.gt(0) ? exceeds.toNumber() : 0,
    allowed: projected.lte(auth),
  };
}

export function calculateShareIssuePreview(
  state: CapTableState,
  stakeholderId: string | null,
  quantity: number,
  faceValuePerShare: number,
  issuePricePerShare: number
) {
  const current = calculateCapTable(state);
  const qty = Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
  const fv = Math.max(0, Number.isFinite(faceValuePerShare) ? faceValuePerShare : 0);
  const ip = Math.max(0, Number.isFinite(issuePricePerShare) ? issuePricePerShare : 0);

  const sharePremiumPerShare = new Decimal(ip).minus(fv).toNumber();
  const totalNominalValue = new Decimal(qty).mul(fv).toNumber();
  const totalIssueValue = new Decimal(qty).mul(ip).toNumber();

  const existingRow = stakeholderId
    ? current.stakeholderRows.find((r) => r.stakeholder.stakeholderId === stakeholderId)
    : undefined;

  const beforeBasicShares = existingRow?.issuedShares ?? 0;
  const beforeBasicPct = existingRow?.basicOwnershipPct ?? 0;
  const beforeFdUnits = existingRow?.fdUnits ?? 0;
  const beforeFdPct = existingRow?.fdOwnershipPct ?? 0;

  const newBasicDenominator = current.totalBasicShares + qty;
  const newFdDenominator = current.fullyDilutedDenominator + qty;

  const afterBasicShares = beforeBasicShares + qty;
  const afterFdUnits = beforeFdUnits + qty;

  const afterBasicPct = computePercentage(afterBasicShares, newBasicDenominator).toNumber();
  const afterFdPct = computePercentage(afterFdUnits, newFdDenominator).toNumber();

  const capitalCheck = checkAuthorizedCapital(
    state.company.authorizedShareCapital,
    state.shareIssues,
    qty,
    fv
  );

  return {
    sharePremiumPerShare,
    totalNominalValue,
    totalIssueValue,
    beforeBasicShares,
    afterBasicShares,
    beforeBasicPct,
    afterBasicPct,
    beforeBasicDenominator: current.totalBasicShares,
    afterBasicDenominator: newBasicDenominator,
    beforeFdUnits,
    afterFdUnits,
    beforeFdPct,
    afterFdPct,
    beforeFdDenominator: current.fullyDilutedDenominator,
    afterFdDenominator: newFdDenominator,
    capitalCheck,
  };
}

export function calculateOptionGrantPreview(
  state: CapTableState,
  poolId: string | undefined,
  grantedQuantity: number,
  vestedQuantity: number
) {
  const current = calculateCapTable(state);
  const granted = Number.isInteger(grantedQuantity) && grantedQuantity > 0 ? grantedQuantity : 0;
  const vested =
    Number.isInteger(vestedQuantity) && vestedQuantity >= 0
      ? Math.min(vestedQuantity, granted)
      : 0;
  const unvested = Math.max(0, granted - vested);

  if (!poolId) {
    const projectedFdDenominator = current.fullyDilutedDenominator + granted;
    return {
      granted,
      vested,
      unvested,
      poolLinked: false,
      currentUnallocated: 0,
      projectedUnallocated: 0,
      projectedOverAllocation: 0,
      causesOverAllocation: false,
      beforeFdDenominator: current.fullyDilutedDenominator,
      afterFdDenominator: projectedFdDenominator,
    };
  }

  const poolSummary = current.poolSummaries.find((p) => p.pool.poolId === poolId);
  if (!poolSummary) {
    return {
      granted,
      vested,
      unvested,
      poolLinked: true,
      currentUnallocated: 0,
      projectedUnallocated: 0,
      projectedOverAllocation: granted,
      causesOverAllocation: granted > 0,
      beforeFdDenominator: current.fullyDilutedDenominator,
      afterFdDenominator: current.fullyDilutedDenominator + granted,
    };
  }

  const projectedCommitted =
    poolSummary.outstandingGrants + poolSummary.exercisedFromPool + granted;
  const projectedUnallocated = Math.max(0, poolSummary.capacity - projectedCommitted);
  const projectedOverAllocation = Math.max(0, projectedCommitted - poolSummary.capacity);

  // Delta in unallocated across this pool + granted = delta in FD denominator
  const unallocatedDelta = projectedUnallocated - poolSummary.unallocated;
  const afterFdDenominator = current.fullyDilutedDenominator + granted + unallocatedDelta;

  return {
    granted,
    vested,
    unvested,
    poolLinked: true,
    poolName: poolSummary.pool.poolName,
    capacity: poolSummary.capacity,
    currentUnallocated: poolSummary.unallocated,
    projectedUnallocated,
    projectedOverAllocation,
    causesOverAllocation: projectedOverAllocation > 0,
    beforeFdDenominator: current.fullyDilutedDenominator,
    afterFdDenominator,
  };
}

export function calculateCapTable(state: CapTableState): CapTableSummary {
  const classMap = new Map<string, ShareClass>();
  for (const sc of state.shareClasses) {
    classMap.set(sc.shareClassId, sc);
  }

  const poolMap = new Map<string, ESOPPool>();
  for (const pool of state.esopPools) {
    poolMap.set(pool.poolId, pool);
  }

  const stakeholderMap = new Map<string, Stakeholder>();
  for (const st of state.stakeholders) {
    stakeholderMap.set(st.stakeholderId, st);
  }

  const activeIssues = state.shareIssues.filter((i) => i.status === 'active');

  const totalBasicShares = activeIssues.reduce((sum, i) => sum + Math.trunc(i.quantity), 0);

  // Grant metrics
  const grantMetrics: OptionGrantMetrics[] = state.optionGrants.map((grant) => {
    const outstanding = getOutstandingOptions(grant);
    const unvested = getUnvestedOptions(grant);
    return {
      grant,
      stakeholderName: stakeholderMap.get(grant.stakeholderId)?.legalName ?? 'Unknown',
      shareClassName: classMap.get(grant.shareClassId)?.className ?? 'Unknown',
      poolName: grant.poolId ? poolMap.get(grant.poolId)?.poolName ?? 'Unknown pool' : 'Unpooled',
      outstanding,
      unvested,
      vestedOutstanding: Math.max(0, Math.trunc(grant.vestedOutstandingQuantity)),
      exercised: Math.max(0, Math.trunc(grant.exercisedQuantity)),
      cancelled: Math.max(0, Math.trunc(grant.cancelledQuantity)),
    };
  });

  const totalOutstandingOptions = grantMetrics.reduce((s, g) => s + g.outstanding, 0);
  const totalVestedOutstandingOptions = grantMetrics.reduce((s, g) => s + g.vestedOutstanding, 0);
  const totalUnvestedOptions = grantMetrics.reduce((s, g) => s + g.unvested, 0);
  const totalExercisedOptions = grantMetrics.reduce((s, g) => s + g.exercised, 0);
  const totalCancelledOptions = grantMetrics.reduce((s, g) => s + g.cancelled, 0);

  // Pool summaries (active pools only)
  const activePools = state.esopPools.filter((p) => p.status === 'active');
  const poolSummaries: ESOPPoolSummary[] = activePools.map((pool) => {
    const poolGrants = grantMetrics.filter((gm) => gm.grant.poolId === pool.poolId);
    const outstandingGrants = poolGrants.reduce((s, g) => s + g.outstanding, 0);
    const exercisedFromPool = poolGrants.reduce((s, g) => s + g.exercised, 0);
    const cancelledFromPool = poolGrants.reduce((s, g) => s + g.cancelled, 0);
    const committed = outstandingGrants + exercisedFromPool;
    const unallocated = Math.max(0, pool.poolCapacity - committed);
    const overAllocation = Math.max(0, committed - pool.poolCapacity);
    const utilPct =
      pool.poolCapacity > 0 ? new Decimal(committed).div(pool.poolCapacity).mul(100) : new Decimal(0);

    return {
      pool,
      shareClassName: classMap.get(pool.shareClassId)?.className ?? 'Unknown',
      capacity: pool.poolCapacity,
      outstandingGrants,
      exercisedFromPool,
      cancelledFromPool,
      unallocated,
      overAllocation,
      utilizationPct: utilPct.toNumber(),
      utilizationPctDisplay: `${utilPct.toDecimalPlaces(2).toString()}%`,
      isOverAllocated: overAllocation > 0,
    };
  });

  const totalPoolCapacity = poolSummaries.reduce((s, p) => s + p.capacity, 0);
  const totalUnallocatedESOP = poolSummaries.reduce((s, p) => s + p.unallocated, 0);
  const totalESOPOverAllocation = poolSummaries.reduce((s, p) => s + p.overAllocation, 0);
  const nonPoolOutstandingOptions = grantMetrics
    .filter((g) => !g.grant.poolId)
    .reduce((s, g) => s + g.outstanding, 0);

  const fullyDilutedDenominator =
    totalBasicShares + totalOutstandingOptions + totalUnallocatedESOP;

  // Stakeholder rows
  const stakeholderRows: StakeholderLedgerRow[] = state.stakeholders.map((stakeholder) => {
    const issues = activeIssues.filter((i) => i.stakeholderId === stakeholder.stakeholderId);
    const grants = grantMetrics.filter((g) => g.grant.stakeholderId === stakeholder.stakeholderId);

    const issuedShares = issues.reduce((s, i) => s + Math.trunc(i.quantity), 0);
    const vestedOptions = grants.reduce((s, g) => s + g.vestedOutstanding, 0);
    const unvestedOptions = grants.reduce((s, g) => s + g.unvested, 0);
    const outstandingOptions = grants.reduce((s, g) => s + g.outstanding, 0);
    const exercisedOptions = grants.reduce((s, g) => s + g.exercised, 0);
    const cancelledOptions = grants.reduce((s, g) => s + g.cancelled, 0);

    const fdUnits = issuedShares + outstandingOptions;

    const shareClasses = Array.from(
      new Set(issues.map((i) => classMap.get(i.shareClassId)?.className ?? 'Unknown'))
    );
    const optionClasses = Array.from(
      new Set(
        grants
          .filter((g) => g.outstanding > 0)
          .map((g) => classMap.get(g.grant.shareClassId)?.className ?? 'Unknown')
      )
    );
    const allClasses = Array.from(new Set([...shareClasses, ...optionClasses]));

    const basicOwnershipExact = computePercentage(issuedShares, totalBasicShares);
    const fdOwnershipExact = computePercentage(fdUnits, fullyDilutedDenominator);

    return {
      stakeholder,
      shareClasses,
      optionClasses,
      allClasses,
      issuedShares,
      vestedOptions,
      unvestedOptions,
      outstandingOptions,
      exercisedOptions,
      cancelledOptions,
      fdUnits,
      basicOwnershipPct: basicOwnershipExact.toNumber(),
      basicOwnershipExact,
      fdOwnershipPct: fdOwnershipExact.toNumber(),
      fdOwnershipExact,
      shareIssues: state.shareIssues
        .filter((i) => i.stakeholderId === stakeholder.stakeholderId)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
      optionGrants: grants,
    };
  });

  const basicRows = stakeholderRows.filter((row) => row.issuedShares > 0);

  const unallocatedRows: UnallocatedESOPRow[] = poolSummaries.map((ps) => {
    const exact = computePercentage(ps.unallocated, fullyDilutedDenominator);
    return {
      poolId: ps.pool.poolId,
      poolName: ps.pool.poolName,
      shareClassName: ps.shareClassName,
      units: ps.unallocated,
      fdOwnershipPct: exact.toNumber(),
      fdOwnershipExact: exact,
      overAllocation: ps.overAllocation,
    };
  });

  const authorizedCapital = calculateAuthorizedCapitalStatus(
    state.company.authorizedShareCapital,
    state.shareIssues
  );

  const hasUnsupportedRecords = state.unsupportedRecords.length > 0;
  const effectiveLedgerStatus: LedgerStatus = hasUnsupportedRecords
    ? 'incomplete'
    : totalBasicShares === 0 && totalOutstandingOptions === 0
      ? 'draft'
      : state.company.ledgerStatus;

  const basicTotalPct = computePercentage(totalBasicShares, totalBasicShares);
  const fdTotalPct = computePercentage(
    stakeholderRows.reduce((s, r) => s + r.fdUnits, 0) + totalUnallocatedESOP,
    fullyDilutedDenominator
  );

  return {
    effectiveLedgerStatus,
    hasUnsupportedRecords,
    totalStakeholders: state.stakeholders.length,
    activeStakeholders: state.stakeholders.filter((s) => s.status === 'active').length,
    totalBasicShares,
    totalOutstandingOptions,
    totalVestedOutstandingOptions,
    totalUnvestedOptions,
    totalExercisedOptions,
    totalCancelledOptions,
    totalPoolCapacity,
    totalUnallocatedESOP,
    totalESOPOverAllocation,
    isESOPOverAllocated: totalESOPOverAllocation > 0,
    nonPoolOutstandingOptions,
    fullyDilutedDenominator,
    authorizedCapital,
    poolSummaries,
    stakeholderRows,
    basicRows,
    unallocatedRows,
    grantMetrics,
    basicTotalPct,
    fdTotalPct,
  };
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CapTableState,
  Company,
  ImportBatch,
  OptionGrant,
  OwnershipView,
  ShareClass,
  ShareIssue,
  Stakeholder,
  StakeholderRole,
  StakeholderType,
} from '../types/capTable';
import { DEMO_ACTOR } from '../data/seedData';
import {
  calculateCapTable,
  CapTableSummary,
  checkAuthorizedCapital,
  getOutstandingOptions,
} from '../domain/capTableCalculations';
import {
  findMatchingStakeholder,
  ImportAnalysisResult,
} from '../domain/importParser';
import { createAuditEvent } from '../services/auditService';
import {
  loadDemoState,
  loadViewPreference,
  resetDemoState,
  saveDemoState,
  saveViewPreference,
} from '../services/demoRepository';
import { generateId } from '../utils/ids';
import { formatINR, formatShares } from '../utils/currency';

export interface ToastMessage {
  id: string;
  variant: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  warning?: string;
  data?: T;
}

export interface AddManualSharePayload {
  stakeholderId?: string; // if linking to existing stakeholder
  newStakeholder?: {
    stakeholderType: StakeholderType;
    legalName: string;
    email?: string;
    role: StakeholderRole;
  };
  shareClassId: string;
  quantity: number;
  issueDate: string;
  faceValuePerShare: number;
  issuePricePerShare: number;
  notes?: string;
}

export interface AddManualOptionPayload {
  stakeholderId?: string;
  newStakeholder?: {
    stakeholderType: StakeholderType;
    legalName: string;
    email?: string;
    role: StakeholderRole;
  };
  shareClassId: string;
  poolId?: string;
  grantDate: string;
  grantedQuantity: number;
  vestedQuantity: number;
  exercisePricePerShare: number;
}

interface DemoStoreContextValue {
  state: CapTableState;
  summary: CapTableSummary;
  ownershipView: OwnershipView;
  setOwnershipView: (view: OwnershipView) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Actions
  addManualShareIssue: (payload: AddManualSharePayload) => ActionResult<ShareIssue>;
  addManualOptionGrant: (payload: AddManualOptionPayload) => ActionResult<OptionGrant>;
  updateStakeholderProfile: (
    stakeholderId: string,
    patch: Partial<Pick<Stakeholder, 'legalName' | 'email' | 'role' | 'stakeholderType' | 'status'>>
  ) => ActionResult;
  archiveStakeholder: (stakeholderId: string) => ActionResult;
  restoreStakeholder: (stakeholderId: string) => ActionResult;
  voidShareIssue: (shareIssueId: string, reason: string) => ActionResult;
  exerciseOptions: (optionGrantId: string, quantity: number, exerciseDate: string) => ActionResult<ShareIssue>;
  cancelOptions: (optionGrantId: string, quantity: number, reason: string) => ActionResult;
  commitCSVImport: (analysis: ImportAnalysisResult) => ActionResult<ImportBatch>;
  undoLatestImport: (batchId: string) => ActionResult;
  updateCompanySettings: (patch: Pick<Company, 'companyName' | 'jurisdiction' | 'authorizedShareCapital'>) => ActionResult;
  addShareClass: (input: { className: string; classType: 'common' | 'preferred'; faceValuePerShare: number }) => ActionResult<ShareClass>;
  updateESOPPoolCapacity: (poolId: string, newCapacity: number) => ActionResult;
  resetAllDemoData: () => void;
}

const DemoStoreContext = createContext<DemoStoreContextValue | null>(null);

export const DemoStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CapTableState>(() => loadDemoState());
  const [ownershipView, setOwnershipViewState] = useState<OwnershipView>(() =>
    loadViewPreference()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  useEffect(() => {
    saveDemoState(state);
  }, [state]);

  const setOwnershipView = useCallback((view: OwnershipView) => {
    setOwnershipViewState(view);
    saveViewPreference(view);
  }, []);

  const summary = useMemo(() => calculateCapTable(state), [state]);

  const commitState = useCallback((updater: (prev: CapTableState) => CapTableState) => {
    setState((prev) => {
      const next = updater(prev);
      return { ...next, lastSavedAt: new Date().toISOString() };
    });
  }, []);

  const addManualShareIssue = useCallback(
    (payload: AddManualSharePayload): ActionResult<ShareIssue> => {
      const capitalCheck = checkAuthorizedCapital(
        state.company.authorizedShareCapital,
        state.shareIssues,
        payload.quantity,
        payload.faceValuePerShare
      );

      if (!capitalCheck.allowed) {
        return {
          ok: false,
          error: `Projected nominal capital (${formatINR(capitalCheck.projectedNominalCapital)}) exceeds authorized capital (${formatINR(capitalCheck.authorizedCapital)}) by ${formatINR(capitalCheck.exceedsBy)}.`,
        };
      }

      const shareClass = state.shareClasses.find((c) => c.shareClassId === payload.shareClassId);
      if (!shareClass) {
        return { ok: false, error: 'Selected share class was not found.' };
      }

      const now = new Date().toISOString();
      let stakeholder: Stakeholder | undefined;
      let createdNewStakeholder = false;

      if (payload.stakeholderId) {
        stakeholder = state.stakeholders.find((s) => s.stakeholderId === payload.stakeholderId);
        if (!stakeholder) {
          return { ok: false, error: 'Selected stakeholder was not found.' };
        }
      } else if (payload.newStakeholder) {
        stakeholder = {
          stakeholderId: generateId('st'),
          companyId: state.company.companyId,
          stakeholderType: payload.newStakeholder.stakeholderType,
          legalName: payload.newStakeholder.legalName.trim(),
          email: payload.newStakeholder.email?.trim() || undefined,
          role: payload.newStakeholder.role,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };
        createdNewStakeholder = true;
      } else {
        return { ok: false, error: 'Stakeholder information is required.' };
      }

      const newIssue: ShareIssue = {
        shareIssueId: generateId('issue'),
        companyId: state.company.companyId,
        stakeholderId: stakeholder.stakeholderId,
        shareClassId: shareClass.shareClassId,
        quantity: Math.trunc(payload.quantity),
        issueDate: payload.issueDate,
        faceValuePerShare: payload.faceValuePerShare,
        issuePricePerShare: payload.issuePricePerShare,
        status: 'active',
        source: 'manual',
        notes: payload.notes?.trim() || undefined,
        createdAt: now,
      };

      const targetStakeholder = stakeholder;
      commitState((prev) => {
        const events = [
          createAuditEvent({
            entityType: 'ShareIssue',
            entityId: newIssue.shareIssueId,
            entityName: targetStakeholder.legalName,
            action: 'SHARE_ISSUE_RECORDED',
            description: `Issued ${formatShares(newIssue.quantity)} ${shareClass.className} shares to ${targetStakeholder.legalName} (FV ${formatINR(newIssue.faceValuePerShare)}, issue price ${formatINR(newIssue.issuePricePerShare)}).`,
            afterState: newIssue,
            source: 'manual',
          }),
        ];

        if (createdNewStakeholder) {
          events.push(
            createAuditEvent({
              entityType: 'Stakeholder',
              entityId: targetStakeholder.stakeholderId,
              entityName: targetStakeholder.legalName,
              action: 'STAKEHOLDER_CREATED',
              description: `Added stakeholder ${targetStakeholder.legalName} (${targetStakeholder.role}).`,
              afterState: targetStakeholder,
              source: 'manual',
            })
          );
        }

        return {
          ...prev,
          stakeholders: createdNewStakeholder
            ? [...prev.stakeholders, targetStakeholder]
            : prev.stakeholders,
          shareIssues: [...prev.shareIssues, newIssue],
          auditEvents: [...events, ...prev.auditEvents],
        };
      });

      return { ok: true, data: newIssue };
    },
    [state, commitState]
  );

  const addManualOptionGrant = useCallback(
    (payload: AddManualOptionPayload): ActionResult<OptionGrant> => {
      if (payload.vestedQuantity > payload.grantedQuantity) {
        return { ok: false, error: 'Vested quantity cannot exceed granted quantity.' };
      }

      const shareClass = state.shareClasses.find((c) => c.shareClassId === payload.shareClassId);
      if (!shareClass) {
        return { ok: false, error: 'Selected share class was not found.' };
      }

      const pool = payload.poolId
        ? state.esopPools.find((p) => p.poolId === payload.poolId)
        : undefined;

      if (payload.poolId && !pool) {
        return { ok: false, error: 'Selected ESOP pool was not found.' };
      }

      const now = new Date().toISOString();
      let stakeholder: Stakeholder | undefined;
      let createdNewStakeholder = false;

      if (payload.stakeholderId) {
        stakeholder = state.stakeholders.find((s) => s.stakeholderId === payload.stakeholderId);
        if (!stakeholder) {
          return { ok: false, error: 'Selected stakeholder was not found.' };
        }
      } else if (payload.newStakeholder) {
        stakeholder = {
          stakeholderId: generateId('st'),
          companyId: state.company.companyId,
          stakeholderType: payload.newStakeholder.stakeholderType,
          legalName: payload.newStakeholder.legalName.trim(),
          email: payload.newStakeholder.email?.trim() || undefined,
          role: payload.newStakeholder.role,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        };
        createdNewStakeholder = true;
      } else {
        return { ok: false, error: 'Stakeholder information is required.' };
      }

      const newGrant: OptionGrant = {
        optionGrantId: generateId('grant'),
        companyId: state.company.companyId,
        stakeholderId: stakeholder.stakeholderId,
        shareClassId: shareClass.shareClassId,
        poolId: pool?.poolId,
        grantDate: payload.grantDate,
        grantedQuantity: Math.trunc(payload.grantedQuantity),
        exercisedQuantity: 0,
        cancelledQuantity: 0,
        vestedOutstandingQuantity: Math.trunc(payload.vestedQuantity),
        exercisePricePerShare: payload.exercisePricePerShare,
        status: 'active',
        source: 'manual',
        createdAt: now,
      };

      let warning: string | undefined;
      if (pool) {
        const currentSummary = calculateCapTable(state);
        const poolSummary = currentSummary.poolSummaries.find((p) => p.pool.poolId === pool.poolId);
        if (poolSummary) {
          const projectedCommitted =
            poolSummary.outstandingGrants + poolSummary.exercisedFromPool + newGrant.grantedQuantity;
          if (projectedCommitted > pool.poolCapacity) {
            const excess = projectedCommitted - pool.poolCapacity;
            warning = `${pool.poolName} is now over-allocated by ${formatShares(excess)} options.`;
          }
        }
      }

      const targetStakeholder = stakeholder;
      commitState((prev) => {
        const events = [
          createAuditEvent({
            entityType: 'OptionGrant',
            entityId: newGrant.optionGrantId,
            entityName: targetStakeholder.legalName,
            action: 'OPTION_GRANT_CREATED',
            description: `Granted ${formatShares(newGrant.grantedQuantity)} options to ${targetStakeholder.legalName}${pool ? ` from ${pool.poolName}` : ' (unpooled)'} (${formatShares(newGrant.vestedOutstandingQuantity)} vested, exercise price ${formatINR(newGrant.exercisePricePerShare)}).${warning ? ` WARNING: ${warning}` : ''}`,
            afterState: newGrant,
            source: 'manual',
          }),
        ];

        if (createdNewStakeholder) {
          events.push(
            createAuditEvent({
              entityType: 'Stakeholder',
              entityId: targetStakeholder.stakeholderId,
              entityName: targetStakeholder.legalName,
              action: 'STAKEHOLDER_CREATED',
              description: `Added stakeholder ${targetStakeholder.legalName} (${targetStakeholder.role}).`,
              afterState: targetStakeholder,
              source: 'manual',
            })
          );
        }

        return {
          ...prev,
          stakeholders: createdNewStakeholder
            ? [...prev.stakeholders, targetStakeholder]
            : prev.stakeholders,
          optionGrants: [...prev.optionGrants, newGrant],
          auditEvents: [...events, ...prev.auditEvents],
        };
      });

      return { ok: true, data: newGrant, warning };
    },
    [state, commitState]
  );

  const updateStakeholderProfile = useCallback(
    (
      stakeholderId: string,
      patch: Partial<Pick<Stakeholder, 'legalName' | 'email' | 'role' | 'stakeholderType' | 'status'>>
    ): ActionResult => {
      const existing = state.stakeholders.find((s) => s.stakeholderId === stakeholderId);
      if (!existing) return { ok: false, error: 'Stakeholder not found.' };

      const updated: Stakeholder = {
        ...existing,
        ...patch,
        legalName: (patch.legalName ?? existing.legalName).trim(),
        email: patch.email !== undefined ? patch.email.trim() || undefined : existing.email,
        updatedAt: new Date().toISOString(),
      };

      commitState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.map((s) =>
          s.stakeholderId === stakeholderId ? updated : s
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'Stakeholder',
            entityId: stakeholderId,
            entityName: updated.legalName,
            action: 'STAKEHOLDER_UPDATED',
            description: `Updated profile details for ${updated.legalName}.`,
            beforeState: existing,
            afterState: updated,
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const archiveStakeholder = useCallback(
    (stakeholderId: string): ActionResult => {
      const existing = state.stakeholders.find((s) => s.stakeholderId === stakeholderId);
      if (!existing) return { ok: false, error: 'Stakeholder not found.' };
      if (existing.status === 'archived') return { ok: false, error: 'Stakeholder is already archived.' };

      commitState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.map((s) =>
          s.stakeholderId === stakeholderId
            ? { ...s, status: 'archived', updatedAt: new Date().toISOString() }
            : s
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'Stakeholder',
            entityId: stakeholderId,
            entityName: existing.legalName,
            action: 'STAKEHOLDER_ARCHIVED',
            description: `Archived stakeholder ${existing.legalName}. Existing share and option records remain intact in ledger calculations.`,
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const restoreStakeholder = useCallback(
    (stakeholderId: string): ActionResult => {
      const existing = state.stakeholders.find((s) => s.stakeholderId === stakeholderId);
      if (!existing) return { ok: false, error: 'Stakeholder not found.' };

      commitState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.map((s) =>
          s.stakeholderId === stakeholderId
            ? { ...s, status: 'active', updatedAt: new Date().toISOString() }
            : s
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'Stakeholder',
            entityId: stakeholderId,
            entityName: existing.legalName,
            action: 'STAKEHOLDER_RESTORED',
            description: `Restored stakeholder ${existing.legalName} to active status.`,
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const voidShareIssue = useCallback(
    (shareIssueId: string, reason: string): ActionResult => {
      const existing = state.shareIssues.find((i) => i.shareIssueId === shareIssueId);
      if (!existing) return { ok: false, error: 'Share issue record not found.' };
      if (existing.status === 'voided') return { ok: false, error: 'This share issue is already voided.' };

      const stakeholder = state.stakeholders.find((s) => s.stakeholderId === existing.stakeholderId);
      const shareClass = state.shareClasses.find((c) => c.shareClassId === existing.shareClassId);

      commitState((prev) => ({
        ...prev,
        shareIssues: prev.shareIssues.map((i) =>
          i.shareIssueId === shareIssueId ? { ...i, status: 'voided' } : i
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'ShareIssue',
            entityId: shareIssueId,
            entityName: stakeholder?.legalName ?? 'Stakeholder',
            action: 'SHARE_ISSUE_VOIDED',
            description: `Voided issue of ${formatShares(existing.quantity)} ${shareClass?.className ?? ''} shares for ${stakeholder?.legalName ?? 'Stakeholder'}. Reason: ${reason.trim() || 'No reason provided'}.`,
            beforeState: existing,
            afterState: { ...existing, status: 'voided' },
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const exerciseOptions = useCallback(
    (optionGrantId: string, quantity: number, exerciseDate: string): ActionResult<ShareIssue> => {
      const grant = state.optionGrants.find((g) => g.optionGrantId === optionGrantId);
      if (!grant) return { ok: false, error: 'Option grant not found.' };

      const qty = Math.trunc(quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        return { ok: false, error: 'Enter a positive whole number of options to exercise.' };
      }
      if (qty > grant.vestedOutstandingQuantity) {
        return {
          ok: false,
          error: `Only ${formatShares(grant.vestedOutstandingQuantity)} vested options are available to exercise.`,
        };
      }

      const shareClass = state.shareClasses.find((c) => c.shareClassId === grant.shareClassId);
      if (!shareClass) return { ok: false, error: 'Underlying share class not found.' };

      const capitalCheck = checkAuthorizedCapital(
        state.company.authorizedShareCapital,
        state.shareIssues,
        qty,
        shareClass.faceValuePerShare
      );
      if (!capitalCheck.allowed) {
        return {
          ok: false,
          error: `Exercising ${formatShares(qty)} options would issue shares with nominal value pushing total capital to ${formatINR(capitalCheck.projectedNominalCapital)}, exceeding authorized capital (${formatINR(capitalCheck.authorizedCapital)}) by ${formatINR(capitalCheck.exceedsBy)}.`,
        };
      }

      const stakeholder = state.stakeholders.find((s) => s.stakeholderId === grant.stakeholderId);
      const now = new Date().toISOString();

      const updatedGrant: OptionGrant = {
        ...grant,
        exercisedQuantity: grant.exercisedQuantity + qty,
        vestedOutstandingQuantity: grant.vestedOutstandingQuantity - qty,
      };
      const newOutstanding = getOutstandingOptions(updatedGrant);
      updatedGrant.status = newOutstanding === 0 ? 'fully_exercised' : 'active';

      const newIssue: ShareIssue = {
        shareIssueId: generateId('issue'),
        companyId: state.company.companyId,
        stakeholderId: grant.stakeholderId,
        shareClassId: grant.shareClassId,
        quantity: qty,
        issueDate: exerciseDate,
        faceValuePerShare: shareClass.faceValuePerShare,
        issuePricePerShare: grant.exercisePricePerShare,
        status: 'active',
        source: 'manual',
        fromOptionGrantId: grant.optionGrantId,
        notes: `Issued upon exercise of option grant ${grant.optionGrantId}`,
        createdAt: now,
      };

      commitState((prev) => ({
        ...prev,
        optionGrants: prev.optionGrants.map((g) =>
          g.optionGrantId === optionGrantId ? updatedGrant : g
        ),
        shareIssues: [...prev.shareIssues, newIssue],
        auditEvents: [
          createAuditEvent({
            entityType: 'OptionGrant',
            entityId: grant.optionGrantId,
            entityName: stakeholder?.legalName ?? 'Grantee',
            action: 'OPTIONS_EXERCISED',
            description: `${stakeholder?.legalName ?? 'Grantee'} exercised ${formatShares(qty)} options into ${shareClass.className} shares at ${formatINR(grant.exercisePricePerShare)}/share. Outstanding options moved from ${formatShares(getOutstandingOptions(grant))} to ${formatShares(newOutstanding)}.`,
            beforeState: grant,
            afterState: { grant: updatedGrant, issuedShares: newIssue },
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true, data: newIssue };
    },
    [state, commitState]
  );

  const cancelOptions = useCallback(
    (optionGrantId: string, quantity: number, reason: string): ActionResult => {
      const grant = state.optionGrants.find((g) => g.optionGrantId === optionGrantId);
      if (!grant) return { ok: false, error: 'Option grant not found.' };

      const outstanding = getOutstandingOptions(grant);
      const qty = Math.trunc(quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        return { ok: false, error: 'Enter a positive whole number of options to cancel.' };
      }
      if (qty > outstanding) {
        return {
          ok: false,
          error: `Only ${formatShares(outstanding)} options are outstanding.`,
        };
      }
      if (!reason.trim()) {
        return { ok: false, error: 'Provide a reason for cancellation.' };
      }

      const stakeholder = state.stakeholders.find((s) => s.stakeholderId === grant.stakeholderId);
      const newCancelled = grant.cancelledQuantity + qty;
      const newOutstanding = Math.max(0, grant.grantedQuantity - grant.exercisedQuantity - newCancelled);
      // Reduce unvested first; only reduce vestedOutstanding if remaining outstanding drops below it
      const newVestedOutstanding = Math.min(grant.vestedOutstandingQuantity, newOutstanding);

      const updatedGrant: OptionGrant = {
        ...grant,
        cancelledQuantity: newCancelled,
        vestedOutstandingQuantity: newVestedOutstanding,
        cancellationReason: reason.trim(),
        status:
          newOutstanding === 0
            ? grant.exercisedQuantity > 0
              ? 'fully_exercised'
              : 'cancelled'
            : 'active',
      };

      commitState((prev) => ({
        ...prev,
        optionGrants: prev.optionGrants.map((g) =>
          g.optionGrantId === optionGrantId ? updatedGrant : g
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'OptionGrant',
            entityId: grant.optionGrantId,
            entityName: stakeholder?.legalName ?? 'Grantee',
            action: 'OPTIONS_CANCELLED',
            description: `Cancelled ${formatShares(qty)} options for ${stakeholder?.legalName ?? 'Grantee'}. Reason: ${reason.trim()}.${grant.poolId ? ' Returned to unallocated ESOP pool.' : ''}`,
            beforeState: grant,
            afterState: updatedGrant,
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const commitCSVImport = useCallback(
    (analysis: ImportAnalysisResult): ActionResult<ImportBatch> => {
      if (!analysis.canConfirm) {
        return {
          ok: false,
          error: 'Resolve blocking validation errors before confirming this import.',
        };
      }

      const rowsToCommit = analysis.rows.filter(
        (r) => (r.status === 'valid' || r.status === 'warning') && r.payload
      );

      if (rowsToCommit.length === 0) {
        return { ok: false, error: 'There are no new valid rows to import.' };
      }

      const batchId = generateId('batch');
      const now = new Date().toISOString();

      const workingStakeholders = [...state.stakeholders];
      const newStakeholders: Stakeholder[] = [];
      const newShareIssues: ShareIssue[] = [];
      const newOptionGrants: OptionGrant[] = [];
      const createdStakeholderIds: string[] = [];
      const createdShareIssueIds: string[] = [];
      const createdOptionGrantIds: string[] = [];
      const externalPayloadHashes: Record<string, string> = {};
      const detectedStakeholderKeys = new Set<string>();

      for (const row of rowsToCommit) {
        const p = row.payload!;
        detectedStakeholderKeys.add(p.stakeholderExternalId || p.email || p.name.toLowerCase());

        let stakeholder = findMatchingStakeholder(workingStakeholders, p);
        if (!stakeholder) {
          stakeholder = {
            stakeholderId: generateId('st'),
            externalId: p.stakeholderExternalId || undefined,
            companyId: state.company.companyId,
            stakeholderType: p.stakeholderType,
            legalName: p.name,
            email: p.email || undefined,
            role: p.role,
            status: 'active',
            createdAt: now,
            updatedAt: now,
          };
          workingStakeholders.push(stakeholder);
          newStakeholders.push(stakeholder);
          createdStakeholderIds.push(stakeholder.stakeholderId);
        }

        const shareClass = state.shareClasses.find(
          (c) => c.className.toLowerCase() === p.shareClassName.toLowerCase()
        )!;

        if (row.payloadHash) {
          externalPayloadHashes[p.externalRecordId] = row.payloadHash;
        }

        if (p.recordType === 'SHARE_ISSUANCE') {
          const issue: ShareIssue = {
            shareIssueId: generateId('issue'),
            externalId: p.externalRecordId,
            importBatchId: batchId,
            companyId: state.company.companyId,
            stakeholderId: stakeholder.stakeholderId,
            shareClassId: shareClass.shareClassId,
            quantity: Math.trunc(p.quantity!),
            issueDate: p.recordDate,
            faceValuePerShare: p.faceValuePerShare!,
            issuePricePerShare: p.issuePricePerShare!,
            status: 'active',
            source: 'csv',
            notes: `Imported from ${analysis.fileName} (batch ${batchId})`,
            createdAt: now,
          };
          newShareIssues.push(issue);
          createdShareIssueIds.push(issue.shareIssueId);
        } else {
          const pool = p.poolName
            ? state.esopPools.find((pl) => pl.poolName.toLowerCase() === p.poolName!.toLowerCase())
            : undefined;
          const granted = Math.trunc(p.grantedQuantity!);
          const exercised = Math.trunc(p.exercisedQuantity ?? 0);
          const cancelled = Math.trunc(p.cancelledQuantity ?? 0);
          const outstanding = Math.max(0, granted - exercised - cancelled);

          const grant: OptionGrant = {
            optionGrantId: generateId('grant'),
            externalId: p.externalRecordId,
            importBatchId: batchId,
            companyId: state.company.companyId,
            stakeholderId: stakeholder.stakeholderId,
            shareClassId: shareClass.shareClassId,
            poolId: pool?.poolId,
            grantDate: p.recordDate,
            grantedQuantity: granted,
            exercisedQuantity: exercised,
            cancelledQuantity: cancelled,
            vestedOutstandingQuantity: Math.trunc(p.vestedQuantity ?? 0),
            exercisePricePerShare: p.exercisePricePerShare!,
            status:
              outstanding === 0
                ? exercised > 0
                  ? 'fully_exercised'
                  : 'cancelled'
                : 'active',
            source: 'csv',
            createdAt: now,
          };
          newOptionGrants.push(grant);
          createdOptionGrantIds.push(grant.optionGrantId);
        }
      }

      const batch: ImportBatch = {
        batchId,
        companyId: state.company.companyId,
        fileName: analysis.fileName,
        uploadedBy: DEMO_ACTOR,
        createdAt: now,
        stakeholdersDetected: detectedStakeholderKeys.size,
        stakeholdersCreated: newStakeholders.length,
        recordsImported: newShareIssues.length + newOptionGrants.length,
        shareIssuesCreated: newShareIssues.length,
        optionGrantsCreated: newOptionGrants.length,
        duplicatesSkipped: analysis.duplicateRowsCount,
        warningsCount: analysis.warningRowsCount,
        status: 'completed',
        createdStakeholderIds,
        createdShareIssueIds,
        createdOptionGrantIds,
        externalPayloadHashes,
        summaryNotes: `Imported ${newShareIssues.length} share issuance(s) and ${newOptionGrants.length} option grant(s); created ${newStakeholders.length} new stakeholder(s).`,
      };

      commitState((prev) => ({
        ...prev,
        stakeholders: [...prev.stakeholders, ...newStakeholders],
        shareIssues: [...prev.shareIssues, ...newShareIssues],
        optionGrants: [...prev.optionGrants, ...newOptionGrants],
        importBatches: [batch, ...prev.importBatches],
        auditEvents: [
          createAuditEvent({
            entityType: 'ImportBatch',
            entityId: batch.batchId,
            entityName: batch.fileName,
            action: 'CSV_IMPORT_COMMITTED',
            description: `Imported ${batch.recordsImported} record(s) from ${batch.fileName} (${batch.shareIssuesCreated} share issues, ${batch.optionGrantsCreated} option grants, ${batch.stakeholdersCreated} new stakeholders${batch.duplicatesSkipped > 0 ? `, ${batch.duplicatesSkipped} duplicate(s) skipped` : ''}).`,
            afterState: {
              batchId: batch.batchId,
              createdStakeholderIds,
              createdShareIssueIds,
              createdOptionGrantIds,
            },
            source: 'csv',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true, data: batch };
    },
    [state, commitState]
  );

  const undoLatestImport = useCallback(
    (batchId: string): ActionResult => {
      const latestCompleted = state.importBatches.find((b) => b.status === 'completed');
      if (!latestCompleted || latestCompleted.batchId !== batchId) {
        return {
          ok: false,
          error: 'Only the most recent completed import batch can be undone.',
        };
      }

      const issueIdSet = new Set(latestCompleted.createdShareIssueIds);
      const grantIdSet = new Set(latestCompleted.createdOptionGrantIds);
      const stakeholderIdSet = new Set(latestCompleted.createdStakeholderIds);

      // Verify none of the created share issues were voided or referenced
      const modifiedIssue = state.shareIssues.find(
        (i) => issueIdSet.has(i.shareIssueId) && i.status !== 'active'
      );
      if (modifiedIssue) {
        return {
          ok: false,
          error: 'Cannot undo this import because one of its share issue records was subsequently modified or voided.',
        };
      }

      // Verify none of the created option grants were exercised/cancelled/referenced
      const modifiedGrant = state.optionGrants.find(
        (g) =>
          grantIdSet.has(g.optionGrantId) &&
          (g.exercisedQuantity > 0 || g.cancelledQuantity > 0)
      );
      if (modifiedGrant) {
        return {
          ok: false,
          error: 'Cannot undo this import because an option grant from this batch has since been exercised or cancelled.',
        };
      }

      // Verify no subsequent records were attached to stakeholders created in this batch
      const externalIssueRef = state.shareIssues.find(
        (i) => stakeholderIdSet.has(i.stakeholderId) && !issueIdSet.has(i.shareIssueId)
      );
      const externalGrantRef = state.optionGrants.find(
        (g) => stakeholderIdSet.has(g.stakeholderId) && !grantIdSet.has(g.optionGrantId)
      );
      if (externalIssueRef || externalGrantRef) {
        return {
          ok: false,
          error: 'Cannot undo this import because a stakeholder created in this batch is referenced by subsequent equity records.',
        };
      }

      const reversedAt = new Date().toISOString();

      commitState((prev) => ({
        ...prev,
        stakeholders: prev.stakeholders.filter((s) => !stakeholderIdSet.has(s.stakeholderId)),
        shareIssues: prev.shareIssues.filter((i) => !issueIdSet.has(i.shareIssueId)),
        optionGrants: prev.optionGrants.filter((g) => !grantIdSet.has(g.optionGrantId)),
        importBatches: prev.importBatches.map((b) =>
          b.batchId === batchId ? { ...b, status: 'reversed', reversedAt } : b
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'ImportBatch',
            entityId: batchId,
            entityName: latestCompleted.fileName,
            action: 'CSV_IMPORT_UNDONE',
            description: `Reversed demo import "${latestCompleted.fileName}". Removed ${latestCompleted.recordsImported} record(s) and ${latestCompleted.stakeholdersCreated} stakeholder(s) created by this batch.`,
            beforeState: { batchId },
            afterState: { status: 'reversed', reversedAt },
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const updateCompanySettings = useCallback(
    (patch: Pick<Company, 'companyName' | 'jurisdiction' | 'authorizedShareCapital'>): ActionResult => {
      const prevCap = state.company.authorizedShareCapital;
      const nextCap = Math.max(0, patch.authorizedShareCapital);
      const prevName = state.company.companyName;

      commitState((prev) => ({
        ...prev,
        company: {
          ...prev.company,
          companyName: patch.companyName.trim(),
          jurisdiction: patch.jurisdiction.trim(),
          authorizedShareCapital: nextCap,
        },
        auditEvents: [
          createAuditEvent({
            entityType: 'Company',
            entityId: prev.company.companyId,
            entityName: patch.companyName.trim(),
            action: 'COMPANY_SETTINGS_UPDATED',
            description:
              prevCap !== nextCap
                ? `Updated company settings. Authorized nominal share capital changed from ${formatINR(prevCap)} to ${formatINR(nextCap)}.`
                : `Updated company profile (${prevName} → ${patch.companyName.trim()}).`,
            beforeState: {
              companyName: prevName,
              authorizedShareCapital: prevCap,
            },
            afterState: {
              companyName: patch.companyName.trim(),
              authorizedShareCapital: nextCap,
            },
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const addShareClass = useCallback(
    (input: { className: string; classType: 'common' | 'preferred'; faceValuePerShare: number }): ActionResult<ShareClass> => {
      const name = input.className.trim();
      if (!name) return { ok: false, error: 'Enter a share class name.' };
      if (state.shareClasses.some((c) => c.className.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: `Share class "${name}" already exists.` };
      }
      if (!Number.isFinite(input.faceValuePerShare) || input.faceValuePerShare <= 0) {
        return { ok: false, error: 'Enter a positive face value per share.' };
      }

      const newClass: ShareClass = {
        shareClassId: generateId('class'),
        companyId: state.company.companyId,
        className: name,
        classType: input.classType,
        faceValuePerShare: input.faceValuePerShare,
        ownershipUnitRatio: 1,
        isActive: true,
      };

      commitState((prev) => ({
        ...prev,
        shareClasses: [...prev.shareClasses, newClass],
        auditEvents: [
          createAuditEvent({
            entityType: 'Company',
            entityId: newClass.shareClassId,
            entityName: newClass.className,
            action: 'SHARE_CLASS_CREATED',
            description: `Created share class "${newClass.className}" (${newClass.classType}, face value ${formatINR(newClass.faceValuePerShare)}/share, 1:1 demo ratio).`,
            afterState: newClass,
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true, data: newClass };
    },
    [state, commitState]
  );

  const updateESOPPoolCapacity = useCallback(
    (poolId: string, newCapacity: number): ActionResult => {
      const pool = state.esopPools.find((p) => p.poolId === poolId);
      if (!pool) return { ok: false, error: 'ESOP pool not found.' };
      const cap = Math.trunc(newCapacity);
      if (!Number.isInteger(cap) || cap <= 0) {
        return { ok: false, error: 'Enter a positive whole number pool capacity.' };
      }

      commitState((prev) => ({
        ...prev,
        esopPools: prev.esopPools.map((p) =>
          p.poolId === poolId ? { ...p, poolCapacity: cap } : p
        ),
        auditEvents: [
          createAuditEvent({
            entityType: 'ESOPPool',
            entityId: poolId,
            entityName: pool.poolName,
            action: 'ESOP_POOL_UPDATED',
            description: `Updated ${pool.poolName} capacity from ${formatShares(pool.poolCapacity)} to ${formatShares(cap)} shares.`,
            beforeState: { poolCapacity: pool.poolCapacity },
            afterState: { poolCapacity: cap },
            source: 'manual',
          }),
          ...prev.auditEvents,
        ],
      }));

      return { ok: true };
    },
    [state, commitState]
  );

  const resetAllDemoData = useCallback(() => {
    const seed = resetDemoState();
    setState(seed);
    setOwnershipViewState('basic');
    saveViewPreference('basic');
    pushToast({
      variant: 'info',
      title: 'Demo data restored',
      description: 'Northstar Technologies Pvt. Ltd. has been reset to the exact seed fixture.',
    });
  }, [pushToast]);

  const value: DemoStoreContextValue = {
    state,
    summary,
    ownershipView,
    setOwnershipView,
    toasts,
    pushToast,
    dismissToast,
    addManualShareIssue,
    addManualOptionGrant,
    updateStakeholderProfile,
    archiveStakeholder,
    restoreStakeholder,
    voidShareIssue,
    exerciseOptions,
    cancelOptions,
    commitCSVImport,
    undoLatestImport,
    updateCompanySettings,
    addShareClass,
    updateESOPPoolCapacity,
    resetAllDemoData,
  };

  return <DemoStoreContext.Provider value={value}>{children}</DemoStoreContext.Provider>;
};

export function useDemoStore(): DemoStoreContextValue {
  const ctx = useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error('useDemoStore must be used inside DemoStoreProvider');
  }
  return ctx;
}

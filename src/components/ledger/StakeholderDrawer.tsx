import React, { useEffect, useState } from 'react';
import { Archive, Plus, RotateCcw } from 'lucide-react';
import {
  ROLE_LABELS,
  STAKEHOLDER_TYPE_LABELS,
  Stakeholder,
  StakeholderRole,
  StakeholderType,
} from '../../types/capTable';
import { useDemoStore } from '../../context/DemoStoreContext';
import { validateStakeholderForm, FieldErrors } from '../../domain/validations';
import { formatINR, formatPercent, formatShares } from '../../utils/currency';
import { formatDate, formatDateTime } from '../../utils/dates';
import { SideDrawer } from '../ui/Drawer';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/Badge';
import { FormField, inputClassName, selectClassName } from '../ui/FormField';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { AlertBanner } from '../ui/Alert';
import { clsx } from 'clsx';

interface StakeholderDrawerProps {
  stakeholderId: string | null;
  initialTab?: 'overview' | 'edit' | 'audit';
  onClose: () => void;
  onAddEquity: (stakeholder: Stakeholder, recordType: 'share_issue' | 'option_grant') => void;
}

export const StakeholderDrawer: React.FC<StakeholderDrawerProps> = ({
  stakeholderId,
  initialTab = 'overview',
  onClose,
  onAddEquity,
}) => {
  const {
    state,
    summary,
    updateStakeholderProfile,
    archiveStakeholder,
    restoreStakeholder,
    voidShareIssue,
    pushToast,
  } = useDemoStore();

  const [tab, setTab] = useState<'overview' | 'edit' | 'audit'>(initialTab);
  const [legalName, setLegalName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StakeholderRole>('other');
  const [stakeholderType, setStakeholderType] = useState<StakeholderType>('individual');
  const [errors, setErrors] = useState<FieldErrors>({});

  const [voidIssueId, setVoidIssueId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  const row = stakeholderId
    ? summary.stakeholderRows.find((r) => r.stakeholder.stakeholderId === stakeholderId) ?? null
    : null;

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, stakeholderId]);

  useEffect(() => {
    if (!row) return;
    setLegalName(row.stakeholder.legalName);
    setEmail(row.stakeholder.email ?? '');
    setRole(row.stakeholder.role);
    setStakeholderType(row.stakeholder.stakeholderType);
    setErrors({});
  }, [row?.stakeholder.stakeholderId, row?.stakeholder.updatedAt]);

  if (!row) return null;

  const st = row.stakeholder;
  const classMap = new Map(state.shareClasses.map((c) => [c.shareClassId, c.className]));
  const stakeholderAudit = state.auditEvents.filter(
    (e) =>
      e.entityId === st.stakeholderId ||
      e.entityName === st.legalName ||
      row.shareIssues.some((i) => i.shareIssueId === e.entityId) ||
      row.optionGrants.some((g) => g.grant.optionGrantId === e.entityId)
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateStakeholderForm({ stakeholderType, legalName, email, role });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const res = updateStakeholderProfile(st.stakeholderId, {
      stakeholderType,
      legalName,
      email,
      role,
    });
    if (res.ok) {
      pushToast({
        variant: 'success',
        title: 'Stakeholder updated',
        description: `Saved profile changes for ${legalName.trim()}.`,
      });
      setTab('overview');
    } else {
      pushToast({ variant: 'error', title: 'Update failed', description: res.error });
    }
  };

  const handleConfirmVoid = () => {
    if (!voidIssueId) return;
    const res = voidShareIssue(voidIssueId, voidReason);
    if (res.ok) {
      pushToast({
        variant: 'info',
        title: 'Share issue voided',
        description: 'Ledger ownership has been recalculated and audited.',
      });
    } else {
      pushToast({ variant: 'error', title: 'Action failed', description: res.error });
    }
    setVoidIssueId(null);
    setVoidReason('');
  };

  return (
    <>
      <SideDrawer
        open={Boolean(stakeholderId)}
        onClose={onClose}
        title={st.legalName}
        subtitle={`${ROLE_LABELS[st.role]} · ${STAKEHOLDER_TYPE_LABELS[st.stakeholderType]}${st.email ? ` · ${st.email}` : ''}`}
        width="xl"
        headerBadge={
          <StatusBadge variant={st.status === 'active' ? 'success' : 'neutral'} dot>
            {st.status === 'active' ? 'Active' : 'Archived'}
          </StatusBadge>
        }
        footer={
          <>
            <div>
              {st.status === 'active' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                  onClick={() => setConfirmArchive(true)}
                  className="text-slate-600 hover:bg-red-50 hover:text-red-700"
                >
                  Archive
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const res = restoreStakeholder(st.stakeholderId);
                    if (res.ok) {
                      pushToast({ variant: 'success', title: 'Stakeholder restored' });
                    }
                  }}
                >
                  Restore
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onAddEquity(st, 'option_grant')}
              >
                Add option grant
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onAddEquity(st, 'share_issue')}
              >
                Add share issue
              </Button>
            </div>
          </>
        }
      >
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Issued Shares
            </div>
            <div className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
              {formatShares(row.issuedShares)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Basic Ownership
            </div>
            <div
              className="mt-1 text-base font-semibold text-slate-900 tabular-nums"
              title={`Exact: ${formatPercent(row.basicOwnershipExact, 4)}`}
            >
              {formatPercent(row.basicOwnershipExact)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Outstanding Options
            </div>
            <div className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
              {formatShares(row.outstandingOptions)}
            </div>
          </div>
          <div className="rounded-lg border border-brand-200 bg-brand-50/60 p-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-brand-700">
              FD Ownership
            </div>
            <div
              className="mt-1 text-base font-semibold text-brand-900 tabular-nums"
              title={`${formatShares(row.fdUnits)} units · Exact: ${formatPercent(row.fdOwnershipExact, 4)}`}
            >
              {formatPercent(row.fdOwnershipExact)}
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mb-5 flex gap-1 border-b border-slate-200">
          {(
            [
              { id: 'overview', label: 'Holdings & Records' },
              { id: 'edit', label: 'Edit Profile' },
              { id: 'audit', label: `Audit (${stakeholderAudit.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={clsx(
                'border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === t.id
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Issued shares section */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
                Share Issue Records ({row.shareIssues.length})
              </h3>
              {row.shareIssues.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">
                  No share issuances recorded for this stakeholder.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Class</th>
                        <th className="px-3 py-2 text-left font-medium">Issue date</th>
                        <th className="px-3 py-2 text-right font-medium">Quantity</th>
                        <th className="px-3 py-2 text-right font-medium">FV / Price</th>
                        <th className="px-3 py-2 text-left font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {row.shareIssues.map((issue) => (
                        <tr key={issue.shareIssueId} className={issue.status === 'voided' ? 'opacity-60' : ''}>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {classMap.get(issue.shareClassId) ?? 'Unknown'}
                            <span className="block text-[10px] font-normal text-slate-400">
                              {issue.source.toUpperCase()}
                              {issue.fromOptionGrantId ? ' · Option exercise' : ''}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                            {formatDate(issue.issueDate)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                            {formatShares(issue.quantity)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-600 tabular-nums whitespace-nowrap">
                            {formatINR(issue.faceValuePerShare)} / {formatINR(issue.issuePricePerShare)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge variant={issue.status === 'active' ? 'success' : 'error'}>
                              {issue.status === 'active' ? 'Active' : 'Voided'}
                            </StatusBadge>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {issue.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => setVoidIssueId(issue.shareIssueId)}
                                className="text-xs font-medium text-red-600 hover:text-red-800"
                              >
                                Void
                              </button>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Option grants section */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
                Option Grant Records ({row.optionGrants.length})
              </h3>
              {row.optionGrants.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">
                  No stock option grants recorded for this stakeholder.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Grant / Pool</th>
                        <th className="px-3 py-2 text-right font-medium">Granted</th>
                        <th className="px-3 py-2 text-right font-medium">Vested</th>
                        <th className="px-3 py-2 text-right font-medium">Unvested</th>
                        <th className="px-3 py-2 text-right font-medium">Exercised</th>
                        <th className="px-3 py-2 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {row.optionGrants.map((gm) => (
                        <tr key={gm.grant.optionGrantId}>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-900">{gm.poolName}</div>
                            <div className="text-[10px] text-slate-500">
                              {formatDate(gm.grant.grantDate)} · Ex. {formatINR(gm.grant.exercisePricePerShare)}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-800">
                            {formatShares(gm.grant.grantedQuantity)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                            {formatShares(gm.vestedOutstanding)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                            {formatShares(gm.unvested)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                            {formatShares(gm.exercised)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge
                              variant={
                                gm.grant.status === 'active'
                                  ? 'brand'
                                  : gm.grant.status === 'fully_exercised'
                                    ? 'success'
                                    : 'neutral'
                              }
                            >
                              {gm.grant.status === 'active'
                                ? 'Active'
                                : gm.grant.status === 'fully_exercised'
                                  ? 'Exercised'
                                  : 'Cancelled'}
                            </StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'edit' && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <AlertBanner variant="info">
              Share counts and option quantities cannot be edited directly from the profile form.
              Use <strong>Add share issue</strong>, <strong>Void</strong>, or the ESOP exercise/cancel workflows so every quantity change is audited.
            </AlertBanner>

            <FormField
              label="Stakeholder type"
              required
              error={errors.stakeholderType}
            >
              <select
                value={stakeholderType}
                onChange={(e) => setStakeholderType(e.target.value as StakeholderType)}
                className={selectClassName(Boolean(errors.stakeholderType))}
              >
                <option value="individual">Individual</option>
                <option value="organization">Organization</option>
              </select>
            </FormField>

            <FormField
              label="Legal name"
              htmlFor="edit-st-name"
              required
              error={errors.legalName}
            >
              <input
                id="edit-st-name"
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className={inputClassName(Boolean(errors.legalName))}
              />
            </FormField>

            <FormField
              label="Email"
              htmlFor="edit-st-email"
              error={errors.email}
            >
              <input
                id="edit-st-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClassName(Boolean(errors.email))}
              />
            </FormField>

            <FormField label="Role" htmlFor="edit-st-role" required error={errors.role}>
              <select
                id="edit-st-role"
                value={role}
                onChange={(e) => setRole(e.target.value as StakeholderRole)}
                className={selectClassName(Boolean(errors.role))}
              >
                {Object.entries(ROLE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTab('overview')}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save profile
              </Button>
            </div>
          </form>
        )}

        {tab === 'audit' && (
          <div className="space-y-3">
            {stakeholderAudit.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No audit events recorded for this stakeholder yet.
              </p>
            ) : (
              stakeholderAudit.map((ev) => (
                <div
                  key={ev.auditEventId}
                  className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {ev.action.replace(/_/g, ' ')}
                    </span>
                    <StatusBadge variant={ev.source === 'csv' ? 'info' : 'neutral'}>
                      {ev.source.toUpperCase()}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-slate-600">{ev.description}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {formatDateTime(ev.createdAt)} · {ev.actor}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </SideDrawer>

      {/* Void Share Issue Confirmation */}
      <ConfirmDialog
        open={Boolean(voidIssueId)}
        onClose={() => {
          setVoidIssueId(null);
          setVoidReason('');
        }}
        onConfirm={handleConfirmVoid}
        variant="danger"
        title="Void share issue record?"
        confirmLabel="Void record"
        description="Voiding removes this allotment from active ownership calculations while keeping it visible in the audit trail."
      >
        <FormField label="Reason for voiding" htmlFor="void-reason">
          <input
            id="void-reason"
            type="text"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g., Duplicate clerical entry"
            className={inputClassName()}
          />
        </FormField>
      </ConfirmDialog>

      {/* Archive Stakeholder Confirmation */}
      <ConfirmDialog
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={() => {
          const res = archiveStakeholder(st.stakeholderId);
          if (res.ok) {
            pushToast({
              variant: 'info',
              title: 'Stakeholder archived',
              description: `${st.legalName} has been archived. Historical records remain in calculations.`,
            });
          }
          setConfirmArchive(false);
        }}
        variant="danger"
        title={`Archive ${st.legalName}?`}
        confirmLabel="Archive stakeholder"
        description="Archiving marks the stakeholder profile inactive without deleting their historical share issues or option grants."
      />
    </>
  );
};

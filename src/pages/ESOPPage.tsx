import React, { useState } from 'react';
import { ArrowRight, Plus, Settings2 } from 'lucide-react';
import { clsx } from 'clsx';
import { useDemoStore } from '../context/DemoStoreContext';
import { OptionGrantMetrics } from '../domain/capTableCalculations';
import {
  FieldErrors,
  parseWholeNumberStrict,
  validateCancelOptions,
  validateExerciseOptions,
} from '../domain/validations';
import { formatINR, formatShares } from '../utils/currency';
import { formatDate, getTodayISO } from '../utils/dates';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/Alert';
import { Modal } from '../components/ui/Modal';
import { FormField, inputClassName, textareaClassName } from '../components/ui/FormField';
import { EmptyState } from '../components/ui/EmptyState';
import { AddStakeholderWizard } from '../components/ledger/AddStakeholderWizard';

export const ESOPPage: React.FC = () => {
  const {
    summary,
    exerciseOptions,
    cancelOptions,
    updateESOPPoolCapacity,
    pushToast,
  } = useDemoStore();

  const [grantWizardOpen, setGrantWizardOpen] = useState(false);

  // Exercise modal state
  const [exerciseTarget, setExerciseTarget] = useState<OptionGrantMetrics | null>(null);
  const [exerciseQtyRaw, setExerciseQtyRaw] = useState('');
  const [exerciseDate, setExerciseDate] = useState(getTodayISO());
  const [exerciseErrors, setExerciseErrors] = useState<FieldErrors>({});

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState<OptionGrantMetrics | null>(null);
  const [cancelQtyRaw, setCancelQtyRaw] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [cancelErrors, setCancelErrors] = useState<FieldErrors>({});

  // Pool capacity edit modal state
  const [editPoolId, setEditPoolId] = useState<string | null>(null);
  const [editPoolCapRaw, setEditPoolCapRaw] = useState('');
  const [editPoolError, setEditPoolError] = useState('');

  const openExerciseModal = (gm: OptionGrantMetrics) => {
    setExerciseTarget(gm);
    setExerciseQtyRaw('');
    setExerciseDate(getTodayISO());
    setExerciseErrors({});
  };

  const handleExerciseConfirm = () => {
    if (!exerciseTarget) return;
    const errs = validateExerciseOptions(exerciseTarget.grant, exerciseQtyRaw);
    setExerciseErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const qty = parseWholeNumberStrict(exerciseQtyRaw)!;
    const res = exerciseOptions(exerciseTarget.grant.optionGrantId, qty, exerciseDate);
    if (!res.ok) {
      setExerciseErrors({ quantity: res.error ?? 'Exercise failed.' });
      return;
    }

    pushToast({
      variant: 'success',
      title: 'Options exercised',
      description: `${exerciseTarget.stakeholderName} exercised ${formatShares(qty)} options into ${exerciseTarget.shareClassName} shares.`,
    });
    setExerciseTarget(null);
  };

  const openCancelModal = (gm: OptionGrantMetrics) => {
    setCancelTarget(gm);
    setCancelQtyRaw('');
    setCancelReason('');
    setCancelErrors({});
  };

  const handleCancelConfirm = () => {
    if (!cancelTarget) return;
    const errs = validateCancelOptions(cancelTarget.grant, cancelQtyRaw, cancelReason);
    setCancelErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const qty = parseWholeNumberStrict(cancelQtyRaw)!;
    const res = cancelOptions(cancelTarget.grant.optionGrantId, qty, cancelReason);
    if (!res.ok) {
      setCancelErrors({ quantity: res.error ?? 'Cancellation failed.' });
      return;
    }

    pushToast({
      variant: 'info',
      title: 'Options cancelled',
      description: `Cancelled ${formatShares(qty)} options for ${cancelTarget.stakeholderName}.${cancelTarget.grant.poolId ? ' Returned to unallocated ESOP pool.' : ''}`,
    });
    setCancelTarget(null);
  };

  const handleUpdateCapacity = () => {
    if (!editPoolId) return;
    const cap = parseWholeNumberStrict(editPoolCapRaw);
    if (cap === null || Number.isNaN(cap) || cap <= 0) {
      setEditPoolError('Enter a positive whole number capacity.');
      return;
    }
    const res = updateESOPPoolCapacity(editPoolId, cap);
    if (!res.ok) {
      setEditPoolError(res.error ?? 'Could not update pool capacity.');
      return;
    }
    pushToast({
      variant: 'success',
      title: 'ESOP pool capacity updated',
      description: `Pool capacity set to ${formatShares(cap)} shares.`,
    });
    setEditPoolId(null);
  };

  const exerciseQtyNum = parseWholeNumberStrict(exerciseQtyRaw) ?? 0;
  const exercisePreviewValid =
    exerciseTarget && !Number.isNaN(exerciseQtyNum) && exerciseQtyNum > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ESOP Pool"
        description="Track option pool capacity, vested vs. unvested grants, exercises, and over-allocation warnings."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setGrantWizardOpen(true)}
          >
            Add Option Grant
          </Button>
        }
      />

      {summary.isESOPOverAllocated && (
        <AlertBanner variant="warning" title="ESOP pool over-allocated">
          ESOP over-allocated by{' '}
          <strong>{formatShares(summary.totalESOPOverAllocation)} options</strong>. Unallocated
          pool is floored at 0, and all actual outstanding grants remain included in Fully Diluted
          ownership.
        </AlertBanner>
      )}

      {/* Pool Cards */}
      <div className="grid grid-cols-1 gap-4">
        {summary.poolSummaries.map((ps) => {
          const cap = Math.max(1, ps.capacity);
          const outstandingBar = Math.min(100, (ps.outstandingGrants / cap) * 100);
          const exercisedBar = Math.min(
            Math.max(0, 100 - outstandingBar),
            (ps.exercisedFromPool / cap) * 100
          );

          return (
            <Card key={ps.pool.poolId} className="p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{ps.pool.poolName}</h2>
                    <StatusBadge variant="neutral">{ps.shareClassName}</StatusBadge>
                    {ps.isOverAllocated ? (
                      <StatusBadge variant="warning" dot>
                        Over-allocated by {formatShares(ps.overAllocation)}
                      </StatusBadge>
                    ) : (
                      <StatusBadge variant="success" dot>
                        Healthy capacity
                      </StatusBadge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Demo policy: cancelled pool-backed options return to unallocated capacity.
                    Unexercised options do not reserve authorized nominal share capital.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setEditPoolId(ps.pool.poolId);
                    setEditPoolCapRaw(String(ps.capacity));
                    setEditPoolError('');
                  }}
                >
                  Edit capacity
                </Button>
              </div>

              {/* 5 pool metrics */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Capacity
                  </div>
                  <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {formatShares(ps.capacity)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Outstanding grants
                  </div>
                  <div className="mt-1 text-lg font-semibold text-brand-700 tabular-nums">
                    {formatShares(ps.outstandingGrants)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Exercised from pool
                  </div>
                  <div className="mt-1 text-lg font-semibold text-emerald-700 tabular-nums">
                    {formatShares(ps.exercisedFromPool)}
                  </div>
                </div>
                <div
                  className={clsx(
                    'rounded-lg border p-3',
                    ps.isOverAllocated
                      ? 'border-amber-200 bg-amber-50/70'
                      : 'border-slate-200/80 bg-slate-50/60'
                  )}
                >
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Unallocated
                  </div>
                  <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {formatShares(ps.unallocated)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Utilization
                  </div>
                  <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {ps.utilizationPctDisplay}
                  </div>
                </div>
              </div>

              {/* Labeled utilization bar */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
                  <span>Pool Utilization</span>
                  <span className="tabular-nums">
                    {formatShares(ps.outstandingGrants + ps.exercisedFromPool)} /{' '}
                    {formatShares(ps.capacity)} committed ({ps.utilizationPctDisplay})
                  </span>
                </div>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200/70"
                  role="progressbar"
                  aria-valuenow={Math.round(ps.utilizationPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="ESOP pool utilization"
                >
                  <div
                    className={clsx(
                      'h-full transition-all',
                      ps.isOverAllocated ? 'bg-amber-500' : 'bg-brand-600'
                    )}
                    style={{ width: `${outstandingBar}%` }}
                  />
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${exercisedBar}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={clsx(
                        'h-2.5 w-2.5 rounded-sm',
                        ps.isOverAllocated ? 'bg-amber-500' : 'bg-brand-600'
                      )}
                    />
                    Outstanding Grants: <strong className="tabular-nums">{formatShares(ps.outstandingGrants)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                    Exercised: <strong className="tabular-nums">{formatShares(ps.exercisedFromPool)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-200 border border-slate-300" />
                    Unallocated: <strong className="tabular-nums">{formatShares(ps.unallocated)}</strong>
                  </span>
                  {ps.cancelledFromPool > 0 && (
                    <span className="text-slate-500">
                      Returned (cancelled): <strong className="tabular-nums">{formatShares(ps.cancelledFromPool)}</strong>
                    </span>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Grants Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Option Grants</h2>
            <p className="text-xs text-slate-500">
              Exercise vested options to issue shares, or cancel outstanding options with an audited reason.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {summary.grantMetrics.length} grant(s)
          </span>
        </div>

        {summary.grantMetrics.length === 0 ? (
          <EmptyState
            title="No option grants yet"
            description="Add an employee or advisor option grant to track vesting and pool utilization."
            action={
              <Button variant="primary" onClick={() => setGrantWizardOpen(true)}>
                Add Option Grant
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full divide-y divide-slate-200 text-[13px]">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-3 pl-4 pr-2 text-left">Grantee</th>
                  <th className="px-2 py-3 text-left whitespace-nowrap">Date</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Granted</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Exerc.</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Canc.</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Vested</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Unvested</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Outst.</th>
                  <th className="px-2 py-3 text-right whitespace-nowrap">Ex. Price</th>
                  <th className="px-2 py-3 text-left whitespace-nowrap">Status</th>
                  <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {summary.grantMetrics.map((gm) => (
                  <tr key={gm.grant.optionGrantId} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{gm.stakeholderName}</div>
                      <div className="text-[11px] text-slate-500">
                        {gm.poolName}
                      </div>
                    </td>
                    <td className="px-2 py-3 text-slate-600 whitespace-nowrap text-xs">
                      {formatDate(gm.grant.grantDate)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-slate-800 whitespace-nowrap">
                      {formatShares(gm.grant.grantedQuantity)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-emerald-700 font-medium whitespace-nowrap">
                      {formatShares(gm.exercised)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShares(gm.cancelled)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatShares(gm.vestedOutstanding)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-slate-600 whitespace-nowrap">
                      {formatShares(gm.unvested)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums font-semibold text-brand-700 whitespace-nowrap">
                      {formatShares(gm.outstanding)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatINR(gm.grant.exercisePricePerShare)}
                    </td>
                    <td className="px-2 py-3 whitespace-nowrap">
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
                    <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={gm.vestedOutstanding <= 0}
                          aria-label={`Exercise options for ${gm.stakeholderName}`}
                          title={
                            gm.vestedOutstanding <= 0
                              ? 'No vested options available to exercise'
                              : 'Exercise vested options'
                          }
                          onClick={() => openExerciseModal(gm)}
                        >
                          Exercise
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={gm.outstanding <= 0}
                          aria-label={`Cancel options for ${gm.stakeholderName}`}
                          title={
                            gm.outstanding <= 0
                              ? 'No outstanding options to cancel'
                              : 'Cancel outstanding options'
                          }
                          onClick={() => openCancelModal(gm)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700 disabled:text-slate-300"
                        >
                          Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                <tr>
                  <td className="py-3 pl-4 pr-2">Total</td>
                  <td className="px-2 py-3" />
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(
                      summary.grantMetrics.reduce((s, g) => s + g.grant.grantedQuantity, 0)
                    )}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalExercisedOptions)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalCancelledOptions)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalVestedOutstandingOptions)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalUnvestedOptions)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalOutstandingOptions)}
                  </td>
                  <td className="px-2 py-3" colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Exercise Options Modal */}
      <Modal
        open={Boolean(exerciseTarget)}
        onClose={() => setExerciseTarget(null)}
        title="Exercise options"
        description={
          exerciseTarget
            ? `${exerciseTarget.stakeholderName} · ${formatShares(exerciseTarget.vestedOutstanding)} vested options available`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setExerciseTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleExerciseConfirm}>
              Confirm exercise
            </Button>
          </>
        }
      >
        {exerciseTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Vested outstanding</div>
                <div className="mt-0.5 text-base font-semibold text-emerald-700 tabular-nums">
                  {formatShares(exerciseTarget.vestedOutstanding)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Exercise price</div>
                <div className="mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
                  {formatINR(exerciseTarget.grant.exercisePricePerShare)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Quantity to exercise"
                htmlFor="ex-qty"
                required
                error={exerciseErrors.quantity}
              >
                <input
                  id="ex-qty"
                  type="text"
                  inputMode="numeric"
                  value={exerciseQtyRaw}
                  onChange={(e) => setExerciseQtyRaw(e.target.value)}
                  placeholder="e.g., 20000"
                  className={clsx(inputClassName(Boolean(exerciseErrors.quantity)), 'tabular-nums')}
                />
              </FormField>

              <FormField label="Exercise date" htmlFor="ex-date" required>
                <input
                  id="ex-date"
                  type="date"
                  value={exerciseDate}
                  onChange={(e) => setExerciseDate(e.target.value)}
                  className={inputClassName()}
                />
              </FormField>
            </div>

            {exercisePreviewValid && exerciseQtyNum <= exerciseTarget.vestedOutstanding && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs space-y-2">
                <div className="font-semibold text-slate-700">Exercise Impact Preview</div>
                <div className="flex justify-between">
                  <span className="text-slate-500">New issued {exerciseTarget.shareClassName} shares</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    +{formatShares(exerciseQtyNum)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Outstanding options</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                    {formatShares(exerciseTarget.outstanding)}
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    {formatShares(exerciseTarget.outstanding - exerciseQtyNum)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vested outstanding</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                    {formatShares(exerciseTarget.vestedOutstanding)}
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    {formatShares(exerciseTarget.vestedOutstanding - exerciseQtyNum)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="text-slate-500">Fully Diluted denominator</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatShares(summary.fullyDilutedDenominator)} (unchanged)
                  </span>
                </div>
              </div>
            )}

            <AlertBanner variant="info">
              Exercising converts vested options into issued shares. For a pool-backed grant, this
              does <strong>not</strong> create additional dilution.
            </AlertBanner>
          </div>
        )}
      </Modal>

      {/* Cancel Options Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel options"
        description={
          cancelTarget
            ? `${cancelTarget.stakeholderName} · ${formatShares(cancelTarget.outstanding)} options outstanding`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep options
            </Button>
            <Button variant="danger" onClick={handleCancelConfirm}>
              Confirm cancellation
            </Button>
          </>
        }
      >
        {cancelTarget && (
          <div className="space-y-4">
            <FormField
              label="Quantity to cancel"
              htmlFor="cancel-qty"
              required
              error={cancelErrors.quantity}
              hint={`Up to ${formatShares(cancelTarget.outstanding)} outstanding options.`}
            >
              <input
                id="cancel-qty"
                type="text"
                inputMode="numeric"
                value={cancelQtyRaw}
                onChange={(e) => setCancelQtyRaw(e.target.value)}
                placeholder="e.g., 25000"
                className={clsx(inputClassName(Boolean(cancelErrors.quantity)), 'tabular-nums')}
              />
            </FormField>

            <FormField
              label="Cancellation reason"
              htmlFor="cancel-reason"
              required
              error={cancelErrors.reason}
            >
              <textarea
                id="cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Employee departure prior to cliff vesting"
                className={textareaClassName(Boolean(cancelErrors.reason))}
              />
            </FormField>

            {cancelTarget.grant.poolId && (
              <AlertBanner variant="info">
                Under this prototype policy, cancelled options from{' '}
                <strong>{cancelTarget.poolName}</strong> return to unallocated pool capacity.
              </AlertBanner>
            )}
          </div>
        )}
      </Modal>

      {/* Edit Pool Capacity Modal */}
      <Modal
        open={Boolean(editPoolId)}
        onClose={() => setEditPoolId(null)}
        title="Edit ESOP pool capacity"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditPoolId(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleUpdateCapacity}>
              Save capacity
            </Button>
          </>
        }
      >
        <FormField
          label="Pool capacity (shares)"
          htmlFor="pool-cap"
          required
          error={editPoolError}
          hint="Reducing capacity below committed grants triggers an over-allocation warning."
        >
          <input
            id="pool-cap"
            type="text"
            inputMode="numeric"
            value={editPoolCapRaw}
            onChange={(e) => setEditPoolCapRaw(e.target.value)}
            className={clsx(inputClassName(Boolean(editPoolError)), 'tabular-nums')}
          />
        </FormField>
      </Modal>

      {/* Add Option Grant Drawer */}
      <AddStakeholderWizard
        open={grantWizardOpen}
        onClose={() => setGrantWizardOpen(false)}
        initialRecordType="option_grant"
      />
    </div>
  );
};

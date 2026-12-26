import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import {
  ROLE_LABELS,
  Stakeholder,
  StakeholderRole,
  StakeholderType,
} from '../../types/capTable';
import { useDemoStore } from '../../context/DemoStoreContext';
import {
  calculateOptionGrantPreview,
  calculateShareIssuePreview,
} from '../../domain/capTableCalculations';
import {
  FieldErrors,
  parseDecimalStrict,
  parseWholeNumberStrict,
  validateOptionGrantForm,
  validateShareIssueForm,
  validateStakeholderForm,
} from '../../domain/validations';
import { formatINR, formatPercent, formatShares } from '../../utils/currency';
import { getTodayISO } from '../../utils/dates';
import { SideDrawer } from '../ui/Drawer';
import { Button } from '../ui/Button';
import { FormField, inputClassName, selectClassName } from '../ui/FormField';
import { AlertBanner } from '../ui/Alert';
import { ValidationSummary } from '../ui/EmptyState';

export type WizardRecordType = 'share_issue' | 'option_grant';

interface AddStakeholderWizardProps {
  open: boolean;
  onClose: () => void;
  initialStakeholder?: Stakeholder | null;
  initialRecordType?: WizardRecordType;
}

export const AddStakeholderWizard: React.FC<AddStakeholderWizardProps> = ({
  open,
  onClose,
  initialStakeholder = null,
  initialRecordType = 'share_issue',
}) => {
  const {
    state,
    addManualShareIssue,
    addManualOptionGrant,
    pushToast,
  } = useDemoStore();

  const defaultClassId = state.shareClasses[0]?.shareClassId ?? '';
  const defaultPoolId = state.esopPools[0]?.poolId ?? '';

  const [step, setStep] = useState<1 | 2>(1);
  const [useExisting, setUseExisting] = useState(false);
  const [existingStakeholderId, setExistingStakeholderId] = useState('');

  // Step 1: Stakeholder fields
  const [stakeholderType, setStakeholderType] = useState<StakeholderType>('individual');
  const [legalName, setLegalName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StakeholderRole>('angel_investor');

  // Step 2: Record type
  const [recordType, setRecordType] = useState<WizardRecordType>('share_issue');

  // Share issue fields
  const [shareClassId, setShareClassId] = useState(defaultClassId);
  const [quantityRaw, setQuantityRaw] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [faceValueRaw, setFaceValueRaw] = useState('10');
  const [issuePriceRaw, setIssuePriceRaw] = useState('10');
  const [issueNotes, setIssueNotes] = useState('');

  // Option grant fields
  const [optClassId, setOptClassId] = useState(defaultClassId);
  const [poolId, setPoolId] = useState(defaultPoolId);
  const [grantDate, setGrantDate] = useState(getTodayISO());
  const [grantedQuantityRaw, setGrantedQuantityRaw] = useState('');
  const [vestedQuantityRaw, setVestedQuantityRaw] = useState('0');
  const [exercisePriceRaw, setExercisePriceRaw] = useState('10');

  const [errors, setErrors] = useState<FieldErrors>({});

  // Reset form when opened fresh
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setRecordType(initialRecordType);
    const seedClass = state.shareClasses[0];
    setShareClassId(seedClass?.shareClassId ?? '');
    setOptClassId(seedClass?.shareClassId ?? '');
    setFaceValueRaw(String(seedClass?.faceValuePerShare ?? 10));
    setIssuePriceRaw(String(seedClass?.faceValuePerShare ?? 10));
    setExercisePriceRaw(String(seedClass?.faceValuePerShare ?? 10));
    setPoolId(state.esopPools[0]?.poolId ?? '');
    setIssueDate(getTodayISO());
    setGrantDate(getTodayISO());
    setQuantityRaw('');
    setIssueNotes('');
    setGrantedQuantityRaw('');
    setVestedQuantityRaw('0');

    if (initialStakeholder) {
      setUseExisting(true);
      setExistingStakeholderId(initialStakeholder.stakeholderId);
      setStakeholderType(initialStakeholder.stakeholderType);
      setLegalName(initialStakeholder.legalName);
      setEmail(initialStakeholder.email ?? '');
      setRole(initialStakeholder.role);
      setStep(2);
    } else {
      setUseExisting(false);
      setExistingStakeholderId(state.stakeholders[0]?.stakeholderId ?? '');
      setStakeholderType('individual');
      setLegalName('');
      setEmail('');
      setRole(initialRecordType === 'option_grant' ? 'employee' : 'angel_investor');
      setStep(1);
    }
  }, [open, initialStakeholder, initialRecordType, state.shareClasses, state.esopPools, state.stakeholders]);

  const handleShareClassChange = (nextClassId: string) => {
    setShareClassId(nextClassId);
    const sc = state.shareClasses.find((c) => c.shareClassId === nextClassId);
    if (sc) {
      setFaceValueRaw(String(sc.faceValuePerShare));
      // If user hasn't customized issue price away from old face value, update it too
      if (issuePriceRaw === faceValueRaw || !issuePriceRaw) {
        setIssuePriceRaw(String(sc.faceValuePerShare));
      }
    }
  };

  const selectedExisting = useMemo(
    () => state.stakeholders.find((s) => s.stakeholderId === existingStakeholderId) ?? null,
    [state.stakeholders, existingStakeholderId]
  );

  // Live share issue preview
  const sharePreview = useMemo(() => {
    const qty = parseWholeNumberStrict(quantityRaw) ?? 0;
    const fv = parseDecimalStrict(faceValueRaw) ?? 0;
    const ip = parseDecimalStrict(issuePriceRaw) ?? 0;
    return calculateShareIssuePreview(
      state,
      useExisting ? existingStakeholderId : null,
      Number.isNaN(qty) ? 0 : qty,
      Number.isNaN(fv) ? 0 : fv,
      Number.isNaN(ip) ? 0 : ip
    );
  }, [state, useExisting, existingStakeholderId, quantityRaw, faceValueRaw, issuePriceRaw]);

  // Live option grant preview
  const optionPreview = useMemo(() => {
    const granted = parseWholeNumberStrict(grantedQuantityRaw) ?? 0;
    const vested = parseWholeNumberStrict(vestedQuantityRaw) ?? 0;
    return calculateOptionGrantPreview(
      state,
      poolId || undefined,
      Number.isNaN(granted) ? 0 : granted,
      Number.isNaN(vested) ? 0 : vested
    );
  }, [state, poolId, grantedQuantityRaw, vestedQuantityRaw]);

  const handleContinue = () => {
    if (useExisting) {
      if (!selectedExisting) {
        setErrors({ existingStakeholder: 'Select a stakeholder.' });
        return;
      }
      setErrors({});
      setStep(2);
      return;
    }

    const errs = validateStakeholderForm({
      stakeholderType,
      legalName,
      email,
      role,
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      setStep(2);
    }
  };

  const handleSave = () => {
    if (recordType === 'share_issue') {
      const errs = validateShareIssueForm(
        { shareClassId, quantityRaw, issueDate, faceValueRaw, issuePriceRaw },
        state
      );
      setErrors(errs);
      if (Object.keys(errs).length > 0) return;

      const qty = parseWholeNumberStrict(quantityRaw)!;
      const fv = parseDecimalStrict(faceValueRaw)!;
      const ip = parseDecimalStrict(issuePriceRaw)!;

      const result = addManualShareIssue({
        stakeholderId: useExisting ? existingStakeholderId : undefined,
        newStakeholder: useExisting
          ? undefined
          : { stakeholderType, legalName, email, role },
        shareClassId,
        quantity: qty,
        issueDate,
        faceValuePerShare: fv,
        issuePricePerShare: ip,
        notes: issueNotes,
      });

      if (!result.ok) {
        setErrors({ authorizedCapital: result.error ?? 'Could not save share issue.' });
        return;
      }

      const displayName = useExisting ? selectedExisting?.legalName : legalName;
      pushToast({
        variant: 'success',
        title: 'Share issue recorded',
        description: `Issued ${formatShares(qty)} shares to ${displayName}. Ledger ownership updated.`,
      });
      onClose();
    } else {
      const errs = validateOptionGrantForm(
        {
          shareClassId: optClassId,
          poolId,
          grantDate,
          grantedQuantityRaw,
          vestedQuantityRaw,
          exercisePriceRaw,
        },
        state
      );
      setErrors(errs);
      if (Object.keys(errs).length > 0) return;

      const granted = parseWholeNumberStrict(grantedQuantityRaw)!;
      const vested = parseWholeNumberStrict(vestedQuantityRaw)!;
      const exPrice = parseDecimalStrict(exercisePriceRaw)!;

      const result = addManualOptionGrant({
        stakeholderId: useExisting ? existingStakeholderId : undefined,
        newStakeholder: useExisting
          ? undefined
          : { stakeholderType, legalName, email, role },
        shareClassId: optClassId,
        poolId: poolId || undefined,
        grantDate,
        grantedQuantity: granted,
        vestedQuantity: vested,
        exercisePricePerShare: exPrice,
      });

      if (!result.ok) {
        setErrors({ general: result.error ?? 'Could not save option grant.' });
        return;
      }

      const displayName = useExisting ? selectedExisting?.legalName : legalName;
      pushToast({
        variant: result.warning ? 'warning' : 'success',
        title: result.warning ? 'Option grant saved with pool warning' : 'Option grant recorded',
        description: result.warning
          ? `Granted ${formatShares(granted)} options to ${displayName}. ${result.warning}`
          : `Granted ${formatShares(granted)} options to ${displayName}.`,
      });
      onClose();
    }
  };

  const errorList = Object.values(errors);
  const holderDisplayName = useExisting
    ? selectedExisting?.legalName ?? 'Existing stakeholder'
    : legalName.trim() || 'New stakeholder';

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={initialStakeholder ? `Add equity for ${initialStakeholder.legalName}` : 'Add Manual Entry'}
      subtitle={
        step === 1
          ? 'Step 1 of 2 — Identify or create the stakeholder.'
          : `Step 2 of 2 — Record issued shares or stock options for ${holderDisplayName}.`
      }
      width="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            {step === 2 && !initialStakeholder && (
              <Button
                variant="secondary"
                onClick={() => {
                  setErrors({});
                  setStep(1);
                }}
              >
                Back
              </Button>
            )}
            {step === 1 ? (
              <Button variant="primary" onClick={handleContinue}>
                Continue
              </Button>
            ) : (
              <Button variant="primary" onClick={handleSave}>
                Save record
              </Button>
            )}
          </div>
        </>
      }
    >
      {/* Stepper indicator */}
      <div className="mb-5 flex items-center gap-3">
        <div
          className={clsx(
            'flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium',
            step === 1
              ? 'bg-brand-50 text-brand-700 border border-brand-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          )}
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-current/15 text-[10px] font-bold">
            1
          </span>
          Stakeholder
        </div>
        <div className="h-px flex-1 bg-slate-200" />
        <div
          className={clsx(
            'flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium',
            step === 2
              ? 'bg-brand-50 text-brand-700 border border-brand-200'
              : 'bg-slate-100 text-slate-500 border border-slate-200'
          )}
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-current/15 text-[10px] font-bold">
            2
          </span>
          Equity Record
        </div>
      </div>

      {errorList.length > 1 && (
        <div className="mb-4">
          <ValidationSummary errors={errorList} />
        </div>
      )}

      {step === 1 ? (
        <div className="space-y-5">
          {/* New vs Existing toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => {
                setUseExisting(false);
                setErrors({});
              }}
              className={clsx(
                'rounded-md py-1.5 text-sm font-medium transition-colors',
                !useExisting ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              New stakeholder
            </button>
            <button
              type="button"
              onClick={() => {
                setUseExisting(true);
                setErrors({});
              }}
              className={clsx(
                'rounded-md py-1.5 text-sm font-medium transition-colors',
                useExisting ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              Existing stakeholder
            </button>
          </div>

          {useExisting ? (
            <FormField
              label="Select stakeholder"
              htmlFor="wiz-existing"
              required
              error={errors.existingStakeholder}
            >
              <select
                id="wiz-existing"
                value={existingStakeholderId}
                onChange={(e) => setExistingStakeholderId(e.target.value)}
                className={selectClassName(Boolean(errors.existingStakeholder))}
              >
                {state.stakeholders.map((st) => (
                  <option key={st.stakeholderId} value={st.stakeholderId}>
                    {st.legalName} — {ROLE_LABELS[st.role]}
                    {st.status === 'archived' ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            </FormField>
          ) : (
            <div className="space-y-4">
              <FormField
                label="Stakeholder type"
                required
                error={errors.stakeholderType}
              >
                <div className="grid grid-cols-2 gap-3">
                  {(['individual', 'organization'] as StakeholderType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setStakeholderType(t)}
                      className={clsx(
                        'rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors',
                        stakeholderType === t
                          ? 'border-brand-600 bg-brand-50 text-brand-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      {t === 'individual' ? 'Individual' : 'Organization'}
                      <span className="block text-xs font-normal text-slate-500 mt-0.5">
                        {t === 'individual'
                          ? 'Founder, employee, angel, advisor'
                          : 'Fund, LLP, company, entity'}
                      </span>
                    </button>
                  ))}
                </div>
              </FormField>

              <FormField
                label="Legal name"
                htmlFor="wiz-name"
                required
                error={errors.legalName}
              >
                <input
                  id="wiz-name"
                  type="text"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder={stakeholderType === 'individual' ? 'e.g., Priya Nair' : 'e.g., Apex Ventures LLP'}
                  className={inputClassName(Boolean(errors.legalName))}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Role"
                  htmlFor="wiz-role"
                  required
                  error={errors.role}
                >
                  <select
                    id="wiz-role"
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

                <FormField
                  label="Email"
                  htmlFor="wiz-email"
                  error={errors.email}
                  hint="Optional — used for duplicate matching."
                >
                  <input
                    id="wiz-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.example"
                    className={inputClassName(Boolean(errors.email))}
                  />
                </FormField>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Record type selector */}
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'share_issue' as WizardRecordType,
                  title: 'Issued Shares',
                  desc: 'Common or Preferred allotment',
                },
                {
                  id: 'option_grant' as WizardRecordType,
                  title: 'Stock Options',
                  desc: 'ESOP pool or unpooled grant',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRecordType(opt.id);
                  setErrors({});
                }}
                className={clsx(
                  'rounded-lg border p-3 text-left transition-colors',
                  recordType === opt.id
                    ? 'border-brand-600 bg-brand-50/70 text-brand-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <div className="text-sm font-semibold">{opt.title}</div>
                <div className="mt-0.5 text-xs text-slate-500">{opt.desc}</div>
              </button>
            ))}
          </div>

          {errors.general && (
            <AlertBanner variant="error">{errors.general}</AlertBanner>
          )}

          {recordType === 'share_issue' ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Share class"
                  htmlFor="wiz-class"
                  required
                  error={errors.shareClassId}
                >
                  <select
                    id="wiz-class"
                    value={shareClassId}
                    onChange={(e) => handleShareClassChange(e.target.value)}
                    className={selectClassName(Boolean(errors.shareClassId))}
                  >
                    {state.shareClasses
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.shareClassId} value={c.shareClassId}>
                          {c.className} (FV {formatINR(c.faceValuePerShare)})
                        </option>
                      ))}
                  </select>
                </FormField>

                <FormField
                  label="Number of shares"
                  htmlFor="wiz-qty"
                  required
                  error={errors.quantity}
                >
                  <input
                    id="wiz-qty"
                    type="text"
                    inputMode="numeric"
                    value={quantityRaw}
                    onChange={(e) => setQuantityRaw(e.target.value)}
                    placeholder="e.g., 100000"
                    className={clsx(inputClassName(Boolean(errors.quantity)), 'tabular-nums')}
                  />
                </FormField>

                <FormField
                  label="Issue date"
                  htmlFor="wiz-issue-date"
                  required
                  error={errors.issueDate}
                >
                  <input
                    id="wiz-issue-date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className={inputClassName(Boolean(errors.issueDate))}
                  />
                </FormField>

                <FormField
                  label="Face value / share (₹)"
                  htmlFor="wiz-fv"
                  required
                  error={errors.faceValue}
                  hint="Used for authorized nominal capital check."
                >
                  <input
                    id="wiz-fv"
                    type="text"
                    inputMode="decimal"
                    value={faceValueRaw}
                    onChange={(e) => setFaceValueRaw(e.target.value)}
                    className={clsx(inputClassName(Boolean(errors.faceValue)), 'tabular-nums')}
                  />
                </FormField>

                <FormField
                  label="Issue price / share (₹)"
                  htmlFor="wiz-ip"
                  required
                  error={errors.issuePrice}
                >
                  <input
                    id="wiz-ip"
                    type="text"
                    inputMode="decimal"
                    value={issuePriceRaw}
                    onChange={(e) => setIssuePriceRaw(e.target.value)}
                    className={clsx(inputClassName(Boolean(errors.issuePrice)), 'tabular-nums')}
                  />
                </FormField>

                <FormField label="Notes" htmlFor="wiz-notes" hint="Optional allotment reference.">
                  <input
                    id="wiz-notes"
                    type="text"
                    value={issueNotes}
                    onChange={(e) => setIssueNotes(e.target.value)}
                    placeholder="e.g., Angel bridge allotment"
                    className={inputClassName()}
                  />
                </FormField>
              </div>

              {errors.authorizedCapital && (
                <AlertBanner variant="error" title="Authorized capital cap exceeded">
                  {errors.authorizedCapital}
                </AlertBanner>
              )}

              {/* Live Calculated Preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Calculated Impact Preview
                  </h3>
                  {sharePreview.capitalCheck.allowed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Capital check passed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700">
                      <AlertCircle className="h-3.5 w-3.5" /> Exceeds authorized cap
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Share premium / share</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatINR(sharePreview.sharePremiumPerShare)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Total nominal value</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatINR(sharePreview.totalNominalValue)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Total issue value</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatINR(sharePreview.totalIssueValue)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200/70 px-3 py-2">
                    <span className="text-slate-500">Basic ownership</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                      {formatPercent(sharePreview.beforeBasicPct)}
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      {formatPercent(sharePreview.afterBasicPct)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200/70 px-3 py-2">
                    <span className="text-slate-500">FD ownership</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                      {formatPercent(sharePreview.beforeFdPct)}
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      {formatPercent(sharePreview.afterFdPct)}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Projected nominal capital</span>
                    <span
                      className={clsx(
                        'font-semibold tabular-nums',
                        sharePreview.capitalCheck.allowed ? 'text-slate-900' : 'text-red-700'
                      )}
                    >
                      {formatINR(sharePreview.capitalCheck.projectedNominalCapital)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Configured authorized capital</span>
                    <span className="font-medium text-slate-700 tabular-nums">
                      {formatINR(sharePreview.capitalCheck.authorizedCapital)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Remaining before this issue</span>
                    <span className="font-medium text-slate-700 tabular-nums">
                      {formatINR(sharePreview.capitalCheck.availableAuthorizedCapital)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Authorized capital validation checks <strong>nominal (face) value</strong> only, not issue price or premium. Unallocated ESOP is excluded.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="Underlying share class"
                  htmlFor="wiz-opt-class"
                  required
                  error={errors.shareClassId}
                >
                  <select
                    id="wiz-opt-class"
                    value={optClassId}
                    onChange={(e) => setOptClassId(e.target.value)}
                    className={selectClassName(Boolean(errors.shareClassId))}
                  >
                    {state.shareClasses
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.shareClassId} value={c.shareClassId}>
                          {c.className}
                        </option>
                      ))}
                  </select>
                </FormField>

                <FormField
                  label="ESOP pool"
                  htmlFor="wiz-pool"
                  error={errors.poolId}
                >
                  <select
                    id="wiz-pool"
                    value={poolId}
                    onChange={(e) => setPoolId(e.target.value)}
                    className={selectClassName(Boolean(errors.poolId))}
                  >
                    {state.esopPools.map((p) => (
                      <option key={p.poolId} value={p.poolId}>
                        {p.poolName}
                      </option>
                    ))}
                    <option value="">Not linked to a pool (unpooled grant)</option>
                  </select>
                </FormField>

                <FormField
                  label="Grant date"
                  htmlFor="wiz-grant-date"
                  required
                  error={errors.grantDate}
                >
                  <input
                    id="wiz-grant-date"
                    type="date"
                    value={grantDate}
                    onChange={(e) => setGrantDate(e.target.value)}
                    className={inputClassName(Boolean(errors.grantDate))}
                  />
                </FormField>

                <FormField
                  label="Exercise price / share (₹)"
                  htmlFor="wiz-ex-price"
                  required
                  error={errors.exercisePrice}
                >
                  <input
                    id="wiz-ex-price"
                    type="text"
                    inputMode="decimal"
                    value={exercisePriceRaw}
                    onChange={(e) => setExercisePriceRaw(e.target.value)}
                    className={clsx(inputClassName(Boolean(errors.exercisePrice)), 'tabular-nums')}
                  />
                </FormField>

                <FormField
                  label="Granted quantity"
                  htmlFor="wiz-granted"
                  required
                  error={errors.grantedQuantity}
                >
                  <input
                    id="wiz-granted"
                    type="text"
                    inputMode="numeric"
                    value={grantedQuantityRaw}
                    onChange={(e) => setGrantedQuantityRaw(e.target.value)}
                    placeholder="e.g., 50000"
                    className={clsx(inputClassName(Boolean(errors.grantedQuantity)), 'tabular-nums')}
                  />
                </FormField>

                <FormField
                  label="Vested quantity"
                  htmlFor="wiz-vested"
                  required
                  error={errors.vestedQuantity}
                >
                  <input
                    id="wiz-vested"
                    type="text"
                    inputMode="numeric"
                    value={vestedQuantityRaw}
                    onChange={(e) => setVestedQuantityRaw(e.target.value)}
                    placeholder="0"
                    className={clsx(inputClassName(Boolean(errors.vestedQuantity)), 'tabular-nums')}
                  />
                </FormField>
              </div>

              {optionPreview.causesOverAllocation && (
                <AlertBanner
                  variant="warning"
                  title="ESOP pool over-allocation warning"
                >
                  This grant exceeds <strong>{optionPreview.poolName}</strong> capacity by{' '}
                  <strong>{formatShares(optionPreview.projectedOverAllocation)}</strong> options.
                  You may still save this grant — unallocated ESOP will be floored at 0 and all
                  outstanding grants will stay in the Fully Diluted denominator.
                </AlertBanner>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Option Grant Preview
                  </h3>
                  {optionPreview.causesOverAllocation && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-medium text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" /> Over-allocated
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Vested</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatShares(optionPreview.vested)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Unvested</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {formatShares(optionPreview.unvested)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/70 p-2.5">
                    <div className="text-slate-500">Projected unallocated</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                      {optionPreview.poolLinked ? formatShares(optionPreview.projectedUnallocated) : 'N/A'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-white border border-slate-200/70 px-3 py-2 text-xs">
                  <span className="text-slate-500">Fully Diluted denominator</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                    {formatShares(optionPreview.beforeFdDenominator)}
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    {formatShares(optionPreview.afterFdDenominator)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Demo rule: Unexercised option grants do not consume authorized nominal share capital until exercised.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </SideDrawer>
  );
};

import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { clsx } from 'clsx';
import { useDemoStore } from '../context/DemoStoreContext';
import {
  FieldErrors,
  parseDecimalStrict,
  validateCompanySettings,
} from '../domain/validations';
import { formatINR } from '../utils/currency';
import { formatDateTime } from '../utils/dates';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/Alert';
import { FormField, inputClassName, selectClassName } from '../components/ui/FormField';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';

export const SettingsPage: React.FC = () => {
  const {
    state,
    summary,
    updateCompanySettings,
    addShareClass,
    resetAllDemoData,
    pushToast,
  } = useDemoStore();

  const [companyName, setCompanyName] = useState(state.company.companyName);
  const [jurisdiction, setJurisdiction] = useState(state.company.jurisdiction);
  const [authCapRaw, setAuthCapRaw] = useState(String(state.company.authorizedShareCapital));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const [addClassOpen, setAddClassOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassType, setNewClassType] = useState<'common' | 'preferred'>('preferred');
  const [newClassFV, setNewClassFV] = useState('10');
  const [classError, setClassError] = useState('');

  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    setCompanyName(state.company.companyName);
    setJurisdiction(state.company.jurisdiction);
    setAuthCapRaw(String(state.company.authorizedShareCapital));
  }, [state.company]);

  const handleRequestSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateCompanySettings(companyName, authCapRaw);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setConfirmSaveOpen(true);
  };

  const handleConfirmSave = () => {
    const cap = parseDecimalStrict(authCapRaw)!;
    const res = updateCompanySettings({
      companyName,
      jurisdiction,
      authorizedShareCapital: cap,
    });
    if (res.ok) {
      pushToast({
        variant: 'success',
        title: 'Company settings saved',
        description: `Authorized nominal share capital is now ${formatINR(cap)}.`,
      });
    }
    setConfirmSaveOpen(false);
  };

  const handleCreateClass = () => {
    const fv = parseDecimalStrict(newClassFV);
    if (fv === null || Number.isNaN(fv) || fv <= 0) {
      setClassError('Enter a positive face value per share.');
      return;
    }
    const res = addShareClass({
      className: newClassName,
      classType: newClassType,
      faceValuePerShare: fv,
    });
    if (!res.ok) {
      setClassError(res.error ?? 'Could not create share class.');
      return;
    }
    pushToast({
      variant: 'success',
      title: 'Share class added',
      description: `Created "${newClassName.trim()}" with 1:1 ownership-unit ratio.`,
    });
    setAddClassOpen(false);
    setNewClassName('');
    setNewClassFV('10');
    setClassError('');
  };

  const capNum = parseDecimalStrict(authCapRaw);
  const belowIssued =
    capNum !== null &&
    !Number.isNaN(capNum) &&
    capNum < summary.authorizedCapital.currentIssuedNominalCapital;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company Settings"
        description="Configure demo company details, authorized nominal share capital, and share classes."
      />

      <AlertBanner variant="info">
        This demo uses simplified capital rules for product exploration. It is not a legal
        compliance assessment.
      </AlertBanner>

      {/* Company & Capital Card */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-slate-900">Company & Capital Configuration</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Authorized share capital represents aggregate <strong>nominal (face) value</strong> in INR, not a share count.
        </p>

        <form onSubmit={handleRequestSave} className="mt-5 space-y-5 max-w-2xl">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Company name"
              htmlFor="set-name"
              required
              error={errors.companyName}
            >
              <input
                id="set-name"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className={inputClassName(Boolean(errors.companyName))}
              />
            </FormField>

            <FormField label="Jurisdiction" htmlFor="set-jur">
              <input
                id="set-jur"
                type="text"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
                className={inputClassName()}
              />
            </FormField>

            <FormField
              label="Currency"
              htmlFor="set-cur"
              hint="Read-only in this prototype."
            >
              <input
                id="set-cur"
                type="text"
                value="INR (₹)"
                disabled
                className={inputClassName()}
              />
            </FormField>

            <FormField
              label="Authorized nominal share capital (₹)"
              htmlFor="set-cap"
              required
              error={errors.authorizedShareCapital}
              hint="Default seed: ₹10,00,00,000 (₹10 crore)."
            >
              <input
                id="set-cap"
                type="text"
                inputMode="numeric"
                value={authCapRaw}
                onChange={(e) => setAuthCapRaw(e.target.value)}
                className={clsx(
                  inputClassName(Boolean(errors.authorizedShareCapital)),
                  'tabular-nums'
                )}
              />
            </FormField>
          </div>

          {belowIssued && (
            <AlertBanner variant="warning" title="Lower than currently issued nominal capital">
              Current active issued nominal capital is{' '}
              <strong>{formatINR(summary.authorizedCapital.currentIssuedNominalCapital)}</strong>.
              Saving a lower cap is allowed for testing Flow C (blocking future share issuances).
            </AlertBanner>
          )}

          {/* Live Capital Utilization Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Current issued nominal capital</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatINR(summary.authorizedCapital.currentIssuedNominalCapital)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Configured authorized nominal capital</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatINR(summary.authorizedCapital.authorizedCapital)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2">
              <span className="text-slate-500">Remaining headroom before new issues</span>
              <span
                className={clsx(
                  'font-semibold tabular-nums',
                  summary.authorizedCapital.availableAuthorizedCapital < 0
                    ? 'text-red-700'
                    : 'text-emerald-700'
                )}
              >
                {formatINR(summary.authorizedCapital.availableAuthorizedCapital)}
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary">
              Save settings
            </Button>
          </div>
        </form>
      </Card>

      {/* Share Classes Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Share Classes</h2>
            <p className="text-xs text-slate-500">
              All supported classes carry a 1:1 ownership-unit ratio in this prototype.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setAddClassOpen(true);
              setClassError('');
            }}
          >
            Add share class
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-3 pl-5 pr-3 text-left">Class name</th>
                <th className="px-3 py-3 text-left">Type</th>
                <th className="px-3 py-3 text-right">Face value / share</th>
                <th className="px-3 py-3 text-right">Ownership ratio</th>
                <th className="py-3 pl-3 pr-5 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {state.shareClasses.map((sc) => (
                <tr key={sc.shareClassId}>
                  <td className="py-3.5 pl-5 pr-3 font-medium text-slate-900">
                    {sc.className}
                    <span className="block text-[11px] font-mono text-slate-400">
                      {sc.shareClassId}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 capitalize text-slate-600">{sc.classType}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-900">
                    {formatINR(sc.faceValuePerShare)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-600">
                    {sc.ownershipUnitRatio}:1 (demo)
                  </td>
                  <td className="py-3.5 pl-3 pr-5">
                    <StatusBadge variant={sc.isActive ? 'success' : 'neutral'}>
                      {sc.isActive ? 'Active' : 'Inactive'}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Demo Data Management */}
      <Card className="p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Local Demo Data</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Stored in browser <code className="rounded bg-slate-100 px-1 py-0.5">localStorage</code>{' '}
            · Last saved: {formatDateTime(state.lastSavedAt)}
          </p>
        </div>
        <Button
          variant="secondary"
          leftIcon={<RotateCcw className="h-4 w-4 text-red-600" />}
          onClick={() => setResetOpen(true)}
          className="text-red-700 hover:bg-red-50 hover:border-red-200"
        >
          Reset demo data
        </Button>
      </Card>

      <ConfirmDialog
        open={confirmSaveOpen}
        onClose={() => setConfirmSaveOpen(false)}
        onConfirm={handleConfirmSave}
        title="Save company settings?"
        confirmLabel="Confirm & save"
        description={
          <>
            Authorized nominal share capital will be updated to{' '}
            <strong>{formatINR(capNum ?? 0)}</strong>. This change will be recorded in Audit History.
          </>
        }
      />

      <Modal
        open={addClassOpen}
        onClose={() => setAddClassOpen(false)}
        title="Add share class"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddClassOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateClass}>
              Create class
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Class name" htmlFor="new-cls-name" required error={classError}>
            <input
              id="new-cls-name"
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="e.g., Series B Preferred"
              className={inputClassName(Boolean(classError))}
            />
          </FormField>
          <FormField label="Class type" htmlFor="new-cls-type" required>
            <select
              id="new-cls-type"
              value={newClassType}
              onChange={(e) => setNewClassType(e.target.value as 'common' | 'preferred')}
              className={selectClassName()}
            >
              <option value="common">Common</option>
              <option value="preferred">Preferred</option>
            </select>
          </FormField>
          <FormField label="Face value / share (₹)" htmlFor="new-cls-fv" required>
            <input
              id="new-cls-fv"
              type="text"
              inputMode="decimal"
              value={newClassFV}
              onChange={(e) => setNewClassFV(e.target.value)}
              className={clsx(inputClassName(), 'tabular-nums')}
            />
          </FormField>
        </div>
      </Modal>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetAllDemoData();
          setResetOpen(false);
        }}
        variant="danger"
        title="Reset all demo data?"
        confirmLabel="Reset demo data"
        description="Restores Northstar Technologies Pvt. Ltd. to its exact seed fixture and clears all local edits and imports."
      />
    </div>
  );
};

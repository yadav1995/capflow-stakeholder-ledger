import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { clsx } from 'clsx';
import { CSV_TEMPLATE_CONTENT, SAMPLE_IMPORT_CSV } from '../data/seedData';
import { ImportBatch, ROLE_LABELS } from '../types/capTable';
import { useDemoStore } from '../context/DemoStoreContext';
import {
  analyzeImportCSV,
  ImportAnalysisResult,
  MAX_CSV_BYTES,
} from '../domain/importParser';
import { formatPercent, formatShares, formatINR } from '../utils/currency';
import { formatDateTime } from '../utils/dates';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/Alert';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

type Step = 1 | 2 | 3 | 4;

const STEPS: Array<{ id: Step; label: string }> = [
  { id: 1, label: 'Upload' },
  { id: 2, label: 'Validate' },
  { id: 3, label: 'Preview' },
  { id: 4, label: 'Confirm' },
];

export const ImportsPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, summary, commitCSVImport, undoLatestImport, pushToast } = useDemoStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>(1);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [analysis, setAnalysis] = useState<ImportAnalysisResult | null>(null);
  const [reviewChecked, setReviewChecked] = useState(false);
  const [committedBatch, setCommittedBatch] = useState<ImportBatch | null>(null);

  const [selectedBatch, setSelectedBatch] = useState<ImportBatch | null>(null);
  const [undoTarget, setUndoTarget] = useState<ImportBatch | null>(null);

  const latestCompletedBatchId = state.importBatches.find((b) => b.status === 'completed')?.batchId;

  const handleDownloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capflow-stakeholder-ledger-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast({
      variant: 'info',
      title: 'CSV template downloaded',
      description: 'Use this template header for SHARE_ISSUANCE and OPTION_GRANT rows.',
    });
  };

  const processCSVContent = (csvText: string, fileName: string) => {
    setUploadError('');
    setCommittedBatch(null);
    setReviewChecked(false);
    const result = analyzeImportCSV(csvText, fileName, state);
    setAnalysis(result);
    setStep(2);
  };

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    setUploadError('');

    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setUploadError('Please upload a .csv file.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setUploadError('File exceeds the 10 MB maximum size.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      processCSVContent(content, file.name);
    };
    reader.onerror = () => {
      setUploadError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleUseSampleCSV = () => {
    processCSVContent(SAMPLE_IMPORT_CSV, 'northstar-sample-import.csv');
  };

  const handleConfirmImport = () => {
    if (!analysis || !reviewChecked) return;
    const res = commitCSVImport(analysis);
    if (!res.ok || !res.data) {
      pushToast({
        variant: 'error',
        title: 'Import failed',
        description: res.error ?? 'Could not commit import.',
      });
      return;
    }
    setCommittedBatch(res.data);
    pushToast({
      variant: 'success',
      title: 'CSV import completed',
      description: `Imported ${res.data.recordsImported} record(s) from ${res.data.fileName}.`,
    });
  };

  const handleResetWizard = () => {
    setStep(1);
    setAnalysis(null);
    setReviewChecked(false);
    setCommittedBatch(null);
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmUndo = () => {
    if (!undoTarget) return;
    const res = undoLatestImport(undoTarget.batchId);
    if (res.ok) {
      pushToast({
        variant: 'info',
        title: 'Demo import reversed',
        description: `Safely removed records created by ${undoTarget.fileName}.`,
      });
    } else {
      pushToast({
        variant: 'error',
        title: 'Undo refused',
        description: res.error,
      });
    }
    setUndoTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Imports"
        description="Migrate share issuances and option grants from CSV with validation, dry-run preview, and safe rollback."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadTemplate}
          >
            Download CSV template
          </Button>
        }
      />

      {/* Wizard Card */}
      <Card className="overflow-hidden">
        {/* Stepper Header */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {STEPS.map((s, idx) => {
              const completed = step > s.id || (s.id === 4 && Boolean(committedBatch));
              const active = step === s.id && !committedBatch;
              return (
                <React.Fragment key={s.id}>
                  <button
                    type="button"
                    disabled={s.id > step && !analysis}
                    onClick={() => {
                      if (committedBatch) return;
                      if (s.id === 1) setStep(1);
                      else if (s.id === 2 && analysis) setStep(2);
                      else if (s.id >= 3 && analysis?.canProceedToPreview) setStep(s.id);
                    }}
                    className={clsx(
                      'flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                      active
                        ? 'bg-brand-600 text-white'
                        : completed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-white text-slate-500 border border-slate-200'
                    )}
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full text-[10px]">
                      {completed ? <Check className="h-3 w-3" /> : s.id}
                    </span>
                    {s.label}
                  </button>
                  {idx < STEPS.length - 1 && (
                    <div
                      className={clsx(
                        'h-px min-w-[20px] flex-1',
                        step > s.id ? 'bg-emerald-300' : 'bg-slate-200'
                      )}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* STEP 1 — UPLOAD */}
          {step === 1 && (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                className={clsx(
                  'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                  dragActive
                    ? 'border-brand-600 bg-brand-50/50'
                    : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
                )}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white border border-slate-200 shadow-sm text-brand-600">
                  <Upload className="h-5 w-5" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-slate-900">
                  Drag and drop your CSV file here
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Supports <code className="rounded bg-slate-200/70 px-1 py-0.5">SHARE_ISSUANCE</code> and{' '}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5">OPTION_GRANT</code> · Max 10 MB / 5,000 rows
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Button
                    variant="primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Browse CSV file
                  </Button>
                  <Button
                    variant="secondary"
                    leftIcon={<Sparkles className="h-4 w-4 text-brand-600" />}
                    onClick={handleUseSampleCSV}
                  >
                    Use sample CSV
                  </Button>
                </div>
              </div>

              {uploadError && <AlertBanner variant="error">{uploadError}</AlertBanner>}

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-2">
                <div className="font-semibold text-slate-800">Accepted CSV format</div>
                <p>
                  The sample CSV includes <strong>Devika Nair</strong> (Angel Investor, 250,000
                  Seed Preferred shares) and <strong>Nikhil Sen</strong> (Employee, 50,000 options
                  with 10,000 vested from Employee ESOP Pool).
                </p>
                <p className="text-[11px] font-mono break-all text-slate-500 bg-white border border-slate-200 rounded-lg p-2.5">
                  Record_Type,External_Record_ID,Stakeholder_External_ID,Stakeholder_Type,Name,Email,Role,Share_Class,Quantity,Record_Date,Face_Value_Per_Share,Issue_Price_Per_Share,Exercise_Price_Per_Share,Granted_Quantity,Exercised_Quantity,Cancelled_Quantity,Vested_Quantity,Pool_Name
                </p>
              </div>
            </div>
          )}

          {/* STEP 2 — VALIDATE */}
          {step === 2 && analysis && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                  <span className="text-sm font-semibold text-slate-900">{analysis.fileName}</span>
                </div>
                <Button variant="secondary" size="sm" onClick={handleResetWizard}>
                  Upload different file
                </Button>
              </div>

              {/* Validation Summary Metrics */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium uppercase text-slate-500">Total rows</div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {formatShares(analysis.totalRows)}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="text-[11px] font-medium uppercase text-emerald-700">Valid</div>
                  <div className="mt-1 text-xl font-semibold text-emerald-800 tabular-nums">
                    {formatShares(analysis.validRowsCount)}
                  </div>
                </div>
                <div
                  className={clsx(
                    'rounded-lg border p-3',
                    analysis.errorRowsCount > 0 || !analysis.headerValid
                      ? 'border-red-200 bg-red-50/60'
                      : 'border-slate-200 bg-slate-50'
                  )}
                >
                  <div className="text-[11px] font-medium uppercase text-red-700">Blocking errors</div>
                  <div className="mt-1 text-xl font-semibold text-red-800 tabular-nums">
                    {formatShares(
                      analysis.headerValid ? analysis.errorRowsCount : analysis.missingHeaders.length
                    )}
                  </div>
                </div>
                <div
                  className={clsx(
                    'rounded-lg border p-3',
                    analysis.warningRowsCount > 0
                      ? 'border-amber-200 bg-amber-50/60'
                      : 'border-slate-200 bg-slate-50'
                  )}
                >
                  <div className="text-[11px] font-medium uppercase text-amber-700">Warnings</div>
                  <div className="mt-1 text-xl font-semibold text-amber-800 tabular-nums">
                    {formatShares(analysis.warningRowsCount)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-medium uppercase text-slate-500">Duplicates</div>
                  <div className="mt-1 text-xl font-semibold text-slate-700 tabular-nums">
                    {formatShares(analysis.duplicateRowsCount)}
                  </div>
                </div>
              </div>

              {!analysis.headerValid && (
                <AlertBanner variant="error" title="Required CSV headers missing">
                  Missing column(s): <strong>{analysis.missingHeaders.join(', ')}</strong>.
                  Download the template to ensure the header row matches.
                </AlertBanner>
              )}

              {analysis.headerValid && analysis.canProceedToPreview && (
                <AlertBanner variant="success" title="Validation passed">
                  Ready to preview{' '}
                  <strong>{analysis.validRowsCount + analysis.warningRowsCount}</strong> row(s).
                  {analysis.duplicateRowsCount > 0 &&
                    ` ${analysis.duplicateRowsCount} already-imported duplicate row(s) will be skipped.`}
                  {' '}No live ledger records have been modified yet.
                </AlertBanner>
              )}

              {analysis.headerValid && !analysis.canProceedToPreview && analysis.errorRowsCount === 0 && (
                <AlertBanner variant="info" title="No new records to import">
                  Every row in this file has already been imported with identical data.
                </AlertBanner>
              )}

              {/* Row-level issues table (when any issues exist) */}
              {analysis.issues.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Row</th>
                        <th className="px-3 py-2 text-left font-medium">Name</th>
                        <th className="px-3 py-2 text-left font-medium">Record type</th>
                        <th className="px-3 py-2 text-left font-medium">Field</th>
                        <th className="px-3 py-2 text-left font-medium">Message</th>
                        <th className="px-3 py-2 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {analysis.issues.map((issue, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2 font-mono text-slate-600">
                            {issue.rowNumber > 0 ? `#${issue.rowNumber}` : 'Batch'}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">{issue.name}</td>
                          <td className="px-3 py-2 text-slate-600">{issue.recordType}</td>
                          <td className="px-3 py-2 font-mono text-slate-700">{issue.field}</td>
                          <td className="px-3 py-2 text-slate-700">{issue.message}</td>
                          <td className="px-3 py-2">
                            <StatusBadge
                              variant={
                                issue.severity === 'error'
                                  ? 'error'
                                  : issue.severity === 'warning'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {issue.severity === 'error'
                                ? 'Blocking'
                                : issue.severity === 'warning'
                                  ? 'Warning'
                                  : 'Duplicate'}
                            </StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Detected rows table */}
              {analysis.rows.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Parsed Rows
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">Row</th>
                          <th className="px-3 py-2 text-left font-medium">Type</th>
                          <th className="px-3 py-2 text-left font-medium">Stakeholder</th>
                          <th className="px-3 py-2 text-left font-medium">Class / Pool</th>
                          <th className="px-3 py-2 text-right font-medium">Quantity</th>
                          <th className="px-3 py-2 text-left font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {analysis.rows.map((r) => (
                          <tr key={r.rowNumber}>
                            <td className="px-3 py-2 font-mono text-slate-500">#{r.rowNumber}</td>
                            <td className="px-3 py-2 text-slate-700">{r.raw.Record_Type}</td>
                            <td className="px-3 py-2">
                              <span className="font-medium text-slate-900">{r.raw.Name}</span>
                              {r.raw.Email && (
                                <span className="block text-[11px] text-slate-500">{r.raw.Email}</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              {r.raw.Share_Class}
                              {r.raw.Pool_Name ? ` · ${r.raw.Pool_Name}` : ''}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-slate-900 tabular-nums">
                              {r.raw.Record_Type === 'OPTION_GRANT'
                                ? formatShares(Number(r.raw.Granted_Quantity || 0))
                                : formatShares(Number(r.raw.Quantity || 0))}
                            </td>
                            <td className="px-3 py-2">
                              <StatusBadge
                                variant={
                                  r.status === 'valid'
                                    ? 'success'
                                    : r.status === 'warning'
                                      ? 'warning'
                                      : r.status === 'error'
                                        ? 'error'
                                        : 'neutral'
                                }
                              >
                                {r.status === 'valid'
                                  ? 'Valid'
                                  : r.status === 'warning'
                                    ? 'Warning'
                                    : r.status === 'error'
                                      ? 'Error'
                                      : 'Duplicate'}
                              </StatusBadge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={handleResetWizard}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  disabled={!analysis.canProceedToPreview}
                  onClick={() => setStep(3)}
                >
                  Continue to preview
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3 — PREVIEW */}
          {step === 3 && analysis?.preview && (
            <div className="space-y-5">
              <AlertBanner variant="info" title="Dry-run preview — no live records changed yet">
                Review the projected totals below before confirming. Confirming commits all valid
                rows together as a single atomic batch.
              </AlertBanner>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-medium uppercase text-slate-500">
                    Stakeholders to create
                  </div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {analysis.preview.stakeholdersToCreate.length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {analysis.preview.existingStakeholdersMatched.length} existing matched
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-medium uppercase text-slate-500">
                    Share issues to add
                  </div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {analysis.preview.shareIssuesToAdd}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="text-[11px] font-medium uppercase text-slate-500">
                    Option grants to add
                  </div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {analysis.preview.optionGrantsToAdd}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <div className="text-[11px] font-medium uppercase text-emerald-700">
                    Authorized capital check
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Passed
                  </div>
                  <div className="text-[11px] text-emerald-700 tabular-nums mt-0.5">
                    {formatINR(analysis.preview.authorizedCapitalCheck.projectedNominalCapital)} /{' '}
                    {formatINR(analysis.preview.authorizedCapitalCheck.authorizedCapital)}
                  </div>
                </div>
              </div>

              {/* Proposed totals vs live */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-medium text-slate-500">Issued shares (Basic)</div>
                  <div className="mt-2 flex items-center gap-2 text-lg font-semibold text-slate-900 tabular-nums">
                    <span>{formatShares(summary.totalBasicShares)}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <span className="text-brand-700">
                      {formatShares(analysis.preview.proposedIssuedShares)}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-medium text-slate-500">Outstanding options</div>
                  <div className="mt-2 flex items-center gap-2 text-lg font-semibold text-slate-900 tabular-nums">
                    <span>{formatShares(summary.totalOutstandingOptions)}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <span className="text-brand-700">
                      {formatShares(analysis.preview.proposedOutstandingOptions)}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-medium text-slate-500">Unallocated ESOP pool</div>
                  <div className="mt-2 flex items-center gap-2 text-lg font-semibold text-slate-900 tabular-nums">
                    <span>{formatShares(summary.totalUnallocatedESOP)}</span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                    <span className="text-brand-700">
                      {formatShares(analysis.preview.proposedUnallocatedPool)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Projected ownership table */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-medium">Stakeholder / Category</th>
                      <th className="px-4 py-2.5 text-left font-medium">Role</th>
                      <th className="px-4 py-2.5 text-right font-medium">Projected Issued</th>
                      <th className="px-4 py-2.5 text-right font-medium">Projected Basic %</th>
                      <th className="px-4 py-2.5 text-right font-medium">Projected FD Units</th>
                      <th className="px-4 py-2.5 text-right font-medium">Projected FD %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {analysis.preview.projectedSummary.stakeholderRows.map((row) => {
                      const isNew = row.stakeholder.stakeholderId.startsWith('preview-st-');
                      return (
                        <tr key={row.stakeholder.stakeholderId} className={isNew ? 'bg-brand-50/40' : ''}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {row.stakeholder.legalName}{' '}
                            {isNew && <StatusBadge variant="brand">New</StatusBadge>}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {ROLE_LABELS[row.stakeholder.role]}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                            {formatShares(row.issuedShares)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                            {formatPercent(row.basicOwnershipExact)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-medium text-slate-900">
                            {formatShares(row.fdUnits)}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                            {formatPercent(row.fdOwnershipExact)}
                          </td>
                        </tr>
                      );
                    })}
                    {analysis.preview.projectedSummary.unallocatedRows.map((pr) => (
                      <tr key={pr.poolId} className="bg-amber-50/40">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          Unallocated ESOP ({pr.poolName})
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">Pool</td>
                        <td className="px-4 py-2.5 text-right text-slate-400">—</td>
                        <td className="px-4 py-2.5 text-right text-slate-400">—</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                          {formatShares(pr.units)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                          {formatPercent(pr.fdOwnershipExact)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Quick Setup Estimate comparison */}
              {state.company.quickSetupEstimate && state.company.quickSetupEstimate.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-2">
                    Difference from Quick Setup Estimate (Demo Reference)
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                    {state.company.quickSetupEstimate.map((est) => {
                      let projectedPct = 0;
                      if (est.role === 'esop_pool') {
                        const poolTotal =
                          analysis.preview!.projectedSummary.totalOutstandingOptions +
                          analysis.preview!.projectedSummary.totalUnallocatedESOP;
                        projectedPct =
                          (poolTotal / analysis.preview!.projectedFullyDilutedDenominator) * 100;
                      } else {
                        const matched = analysis.preview!.projectedSummary.stakeholderRows.find(
                          (r) => est.label.toLowerCase().includes(r.stakeholder.legalName.toLowerCase())
                        );
                        projectedPct = matched?.fdOwnershipPct ?? 0;
                      }
                      const diff = projectedPct - est.estimatedPct;
                      return (
                        <div
                          key={est.label}
                          className="rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="font-medium text-slate-800">{est.label}</div>
                          <div className="mt-1 flex items-center justify-between tabular-nums">
                            <span className="text-slate-500">Est. {est.estimatedPct.toFixed(2)}%</span>
                            <span className="font-semibold text-slate-900">
                              Proj. {projectedPct.toFixed(2)}%
                            </span>
                          </div>
                          <div
                            className={clsx(
                              'mt-0.5 text-[11px] font-medium tabular-nums',
                              diff < 0 ? 'text-amber-700' : 'text-emerald-700'
                            )}
                          >
                            {diff >= 0 ? '+' : ''}
                            {diff.toFixed(2)} pts vs estimate
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(2)}>
                  Back to validation
                </Button>
                <Button variant="primary" onClick={() => setStep(4)}>
                  Proceed to confirm
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4 — CONFIRM */}
          {step === 4 && !committedBatch && analysis?.preview && (
            <div className="space-y-5 max-w-2xl">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
                <h2 className="font-semibold text-slate-900">Ready to commit import</h2>
                <p className="text-slate-600 text-xs">
                  File: <strong>{analysis.fileName}</strong>
                </p>
                <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                  <li>
                    <strong>{analysis.preview.stakeholdersToCreate.length}</strong> new stakeholder(s) will be created
                  </li>
                  <li>
                    <strong>{analysis.preview.shareIssuesToAdd}</strong> share issuance(s) will be recorded
                  </li>
                  <li>
                    <strong>{analysis.preview.optionGrantsToAdd}</strong> option grant(s) will be recorded
                  </li>
                  <li>
                    New FD denominator: <strong>{formatShares(analysis.preview.projectedFullyDilutedDenominator)}</strong>
                  </li>
                </ul>
              </div>

              {analysis.warningRowsCount > 0 && (
                <AlertBanner variant="warning" title="Contains warnings">
                  {analysis.warningRowsCount} row(s) trigger non-blocking ESOP pool over-allocation
                  warnings. They will still be imported if you confirm.
                </AlertBanner>
              )}

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={reviewChecked}
                  onChange={(e) => setReviewChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                />
                <span className="text-sm font-medium text-slate-900">
                  I have reviewed this data and want to add it to the active high-fidelity ledger.
                </span>
              </label>

              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(3)}>
                  Back to preview
                </Button>
                <Button
                  variant="primary"
                  disabled={!reviewChecked}
                  onClick={handleConfirmImport}
                >
                  Confirm import
                </Button>
              </div>
            </div>
          )}

          {/* SUCCESS SCREEN */}
          {committedBatch && (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">
                Import committed successfully
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-600">
                Committed <strong>{committedBatch.recordsImported}</strong> record(s) from{' '}
                <strong>{committedBatch.fileName}</strong> ({committedBatch.shareIssuesCreated}{' '}
                share issue(s), {committedBatch.optionGrantsCreated} option grant(s),{' '}
                {committedBatch.stakeholdersCreated} new stakeholder(s)).
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button variant="primary" onClick={() => navigate('/ledger')}>
                  View Stakeholder Ledger
                </Button>
                <Button variant="secondary" onClick={handleResetWizard}>
                  Import another CSV
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Import History */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Import History</h2>
          <p className="text-xs text-slate-500">
            The latest completed batch can be safely reversed if none of its records have been subsequently modified or referenced.
          </p>
        </div>

        {state.importBatches.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No CSV imports recorded yet. Try <strong>Use sample CSV</strong> above to run a demo migration.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-3 pl-5 pr-3 text-left">File name</th>
                  <th className="px-3 py-3 text-left">Uploaded by</th>
                  <th className="px-3 py-3 text-left">Date</th>
                  <th className="px-3 py-3 text-right">Stakeholders</th>
                  <th className="px-3 py-3 text-right">Records</th>
                  <th className="px-3 py-3 text-left">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {state.importBatches.map((batch) => {
                  const isLatestCompleted =
                    batch.status === 'completed' && batch.batchId === latestCompletedBatchId;
                  return (
                    <tr key={batch.batchId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-5 pr-3 font-medium text-slate-900">
                        {batch.fileName}
                      </td>
                      <td className="px-3 py-3.5 text-slate-600">{batch.uploadedBy}</td>
                      <td className="px-3 py-3.5 text-slate-600 whitespace-nowrap">
                        {formatDateTime(batch.createdAt)}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">
                        {batch.stakeholdersDetected}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums font-medium text-slate-900">
                        {batch.recordsImported}
                      </td>
                      <td className="px-3 py-3.5">
                        <StatusBadge
                          variant={batch.status === 'completed' ? 'success' : 'neutral'}
                          dot
                        >
                          {batch.status === 'completed' ? 'Completed' : 'Reversed'}
                        </StatusBadge>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setSelectedBatch(batch)}
                          >
                            View details
                          </Button>
                          {isLatestCompleted && (
                            <Button
                              size="sm"
                              variant="ghost"
                              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                              onClick={() => setUndoTarget(batch)}
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            >
                              Undo demo import
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Batch Details Modal */}
      <Modal
        open={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title="Import batch details"
        description={selectedBatch?.fileName}
        footer={
          <Button variant="secondary" onClick={() => setSelectedBatch(null)}>
            Close
          </Button>
        }
      >
        {selectedBatch && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500">Batch ID</div>
                <div className="mt-0.5 font-mono text-slate-900">{selectedBatch.batchId}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="text-slate-500">Status</div>
                <div className="mt-1">
                  <StatusBadge
                    variant={selectedBatch.status === 'completed' ? 'success' : 'neutral'}
                  >
                    {selectedBatch.status === 'completed' ? 'Completed' : 'Reversed'}
                  </StatusBadge>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Share issues created</span>
                <span className="font-semibold text-slate-900">{selectedBatch.shareIssuesCreated}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Option grants created</span>
                <span className="font-semibold text-slate-900">{selectedBatch.optionGrantsCreated}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">New stakeholders created</span>
                <span className="font-semibold text-slate-900">{selectedBatch.stakeholdersCreated}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Duplicates skipped</span>
                <span className="font-semibold text-slate-900">{selectedBatch.duplicatesSkipped}</span>
              </div>
              {selectedBatch.reversedAt && (
                <div className="flex justify-between border-t border-slate-100 pt-1.5">
                  <span className="text-slate-500">Reversed at</span>
                  <span className="font-medium text-slate-800">
                    {formatDateTime(selectedBatch.reversedAt)}
                  </span>
                </div>
              )}
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500 mb-1 flex items-center gap-1">
                {selectedBatch.warningsCount > 0 ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-slate-400" />
                )}
                Summary
              </div>
              <p className="text-slate-700">{selectedBatch.summaryNotes}</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Undo Demo Import Confirmation */}
      <ConfirmDialog
        open={Boolean(undoTarget)}
        onClose={() => setUndoTarget(null)}
        onConfirm={handleConfirmUndo}
        variant="danger"
        title="Undo latest demo import?"
        confirmLabel="Reverse import batch"
        description={
          undoTarget ? (
            <>
              This will safely remove the <strong>{undoTarget.recordsImported}</strong> record(s)
              and <strong>{undoTarget.stakeholdersCreated}</strong> stakeholder(s) created by{' '}
              <strong>{undoTarget.fileName}</strong>, and append a reversal entry to the audit log.
              The reversal is refused if any imported record has since been modified, exercised, or
              referenced.
            </>
          ) : null
        }
      />
    </div>
  );
};

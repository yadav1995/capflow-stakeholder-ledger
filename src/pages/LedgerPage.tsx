import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  MoreHorizontal,
  PieChart,
  Plus,
  Search,
  User,
  Users,
  Layers,
} from 'lucide-react';
import { clsx } from 'clsx';
import { ROLE_LABELS, Stakeholder, StakeholderRole } from '../types/capTable';
import { useDemoStore } from '../context/DemoStoreContext';
import { formatPercent, formatShares } from '../utils/currency';
import { PageHeader } from '../components/layout/PageHeader';
import { Card, SummaryCard } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/Alert';
import { SegmentedViewToggle } from '../components/ui/SegmentedViewToggle';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import {
  AddStakeholderWizard,
  WizardRecordType,
} from '../components/ledger/AddStakeholderWizard';
import { StakeholderDrawer } from '../components/ledger/StakeholderDrawer';

type SortKey = 'name' | 'issuedShares' | 'ownership';
type SortDir = 'asc' | 'desc';

export const LedgerPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    state,
    summary,
    ownershipView,
    setOwnershipView,
    archiveStakeholder,
    restoreStakeholder,
    pushToast,
  } = useDemoStore();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | StakeholderRole>('all');
  const [sortKey, setSortKey] = useState<SortKey>('ownership');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStakeholder, setWizardStakeholder] = useState<Stakeholder | null>(null);
  const [wizardRecordType, setWizardRecordType] = useState<WizardRecordType>('share_issue');

  const [drawerStakeholderId, setDrawerStakeholderId] = useState<string | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<'overview' | 'edit' | 'audit'>('overview');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Stakeholder | null>(null);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-brand-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-brand-600" />
    );
  };

  const filteredRows = useMemo(() => {
    const base =
      ownershipView === 'basic' ? summary.basicRows : summary.stakeholderRows;

    const q = search.trim().toLowerCase();
    const filtered = base.filter((row) => {
      if (roleFilter !== 'all' && row.stakeholder.role !== roleFilter) return false;
      if (q) {
        const matchName = row.stakeholder.legalName.toLowerCase().includes(q);
        const matchEmail = (row.stakeholder.email ?? '').toLowerCase().includes(q);
        if (!matchName && !matchEmail) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = a.stakeholder.legalName.localeCompare(b.stakeholder.legalName);
      } else if (sortKey === 'issuedShares') {
        cmp = a.issuedShares - b.issuedShares;
      } else {
        cmp =
          ownershipView === 'basic'
            ? a.basicOwnershipPct - b.basicOwnershipPct
            : a.fdOwnershipPct - b.fdOwnershipPct;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [ownershipView, summary, search, roleFilter, sortKey, sortDir]);

  const statusBadgeVariant =
    summary.effectiveLedgerStatus === 'reconciled'
      ? 'success'
      : summary.effectiveLedgerStatus === 'incomplete'
        ? 'error'
        : 'warning';

  const statusLabel =
    summary.effectiveLedgerStatus === 'reconciled'
      ? 'Reconciled'
      : summary.effectiveLedgerStatus === 'incomplete'
        ? 'Incomplete'
        : summary.effectiveLedgerStatus === 'reconciliation_pending'
          ? 'Pending Review'
          : 'Draft';

  const openAddManual = (stakeholder: Stakeholder | null = null, type: WizardRecordType = 'share_issue') => {
    setWizardStakeholder(stakeholder);
    setWizardRecordType(type);
    setWizardOpen(true);
    setOpenMenuId(null);
  };

  const openDrawer = (id: string, tab: 'overview' | 'edit' | 'audit' = 'overview') => {
    setDrawerStakeholderId(id);
    setDrawerInitialTab(tab);
    setOpenMenuId(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stakeholder Ledger"
        description="View and manage your company's ownership, share classes, and potential dilution."
        badge={<StatusBadge variant="warning">DEMO DATA</StatusBadge>}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<FileSpreadsheet className="h-4 w-4 text-slate-500" />}
              onClick={() => navigate('/imports')}
            >
              Import CSV
            </Button>
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => openAddManual(null, 'share_issue')}
            >
              Add Manual
            </Button>
          </>
        }
      />

      {/* Five Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard
          label="Issued Shares"
          value={formatShares(summary.totalBasicShares)}
          sublabel="Basic denominator"
          icon={<Layers className="h-4 w-4 shrink-0" />}
        />
        <SummaryCard
          label="Stakeholders"
          value={formatShares(summary.totalStakeholders)}
          sublabel={`${summary.activeStakeholders} active`}
          icon={<Users className="h-4 w-4 shrink-0" />}
        />
        <SummaryCard
          label="FD Units"
          value={formatShares(summary.fullyDilutedDenominator)}
          sublabel={`${formatShares(summary.totalOutstandingOptions)} options`}
          icon={<PieChart className="h-4 w-4 shrink-0" />}
        />
        <SummaryCard
          label="Unallocated ESOP"
          value={formatShares(summary.totalUnallocatedESOP)}
          tone={summary.isESOPOverAllocated ? 'warning' : 'default'}
          sublabel={
            summary.isESOPOverAllocated
              ? `Over by ${formatShares(summary.totalESOPOverAllocation)}`
              : `of ${formatShares(summary.totalPoolCapacity)} pool`
          }
          icon={<CheckCircle2 className="h-4 w-4 shrink-0" />}
        />
        <SummaryCard
          label="Ledger Status"
          value={
            <StatusBadge variant={statusBadgeVariant} dot className="text-sm px-3 py-1">
              {statusLabel}
            </StatusBadge>
          }
          tone={summary.effectiveLedgerStatus === 'incomplete' ? 'error' : 'success'}
          sublabel="Prototype ledger check"
        />
      </div>

      {/* Warning banners */}
      {summary.isESOPOverAllocated && (
        <AlertBanner
          variant="warning"
          title="ESOP Pool Over-Allocated"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate('/esop')}>
              Review ESOP Pool
            </Button>
          }
        >
          ESOP over-allocated by{' '}
          <strong>{formatShares(summary.totalESOPOverAllocation)} options</strong>. All
          outstanding grants remain included in Fully Diluted ownership.
        </AlertBanner>
      )}

      {summary.hasUnsupportedRecords && (
        <AlertBanner variant="error" title="Unsupported Instruments Detected">
          This ledger contains {state.unsupportedRecords.length} unsupported record(s) and cannot
          be marked reconciled. Supported instruments in this prototype: Common shares, Preferred
          shares (1:1 ratio), and Stock Options.
        </AlertBanner>
      )}

      {/* Main Ledger Card */}
      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <SegmentedViewToggle
                ariaLabel="Ownership calculation view"
                value={ownershipView}
                onChange={setOwnershipView}
                options={[
                  { value: 'basic', label: 'Basic' },
                  { value: 'fully_diluted', label: 'Fully Diluted' },
                ]}
              />
              <p className="mt-1.5 text-xs text-slate-500">
                {ownershipView === 'basic'
                  ? 'Shows issued and outstanding shares only.'
                  : 'Includes issued shares, outstanding options, and the unallocated ESOP pool.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email…"
                  aria-label="Search stakeholders"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:w-56"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | StakeholderRole)}
                aria-label="Filter by role"
                className="h-9 min-w-[132px] shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              >
                <option value="all">All roles</option>
                {Object.entries(ROLE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        {summary.totalBasicShares === 0 && ownershipView === 'basic' ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No issued shares yet"
            description="Record your first share issuance manually or import a CSV to populate the Basic ownership table."
            action={
              <Button
                variant="primary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openAddManual(null, 'share_issue')}
              >
                Add Manual
              </Button>
            }
          />
        ) : filteredRows.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching stakeholders"
            description="Try clearing your search or switching the role filter."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setRoleFilter('all');
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full divide-y divide-slate-200 text-[13px]">
              <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-3 pl-4 pr-2 text-left">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 uppercase hover:text-slate-800 whitespace-nowrap"
                    >
                      {ownershipView === 'basic' ? 'Stakeholder' : 'Stakeholder'}
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="px-2 py-3 text-left whitespace-nowrap">
                    {ownershipView === 'basic' ? 'Role' : 'Role / Type'}
                  </th>
                  <th className="px-2 py-3 text-left whitespace-nowrap">Class</th>
                  <th className="px-2 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('issuedShares')}
                      className="inline-flex items-center gap-1 uppercase hover:text-slate-800 whitespace-nowrap"
                    >
                      Issued
                      {renderSortIcon('issuedShares')}
                    </button>
                  </th>
                  {ownershipView === 'fully_diluted' && (
                    <>
                      <th className="px-2 py-3 text-right whitespace-nowrap">Vested</th>
                      <th className="px-2 py-3 text-right whitespace-nowrap">Unvested</th>
                      <th className="px-2 py-3 text-right whitespace-nowrap">FD Units</th>
                    </>
                  )}
                  <th className="px-2 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('ownership')}
                      className="inline-flex items-center gap-1 uppercase hover:text-slate-800 whitespace-nowrap"
                    >
                      {ownershipView === 'basic' ? 'Ownership' : 'FD %'}
                      {renderSortIcon('ownership')}
                    </button>
                  </th>
                  <th className="py-3 pl-1 pr-4 text-right w-12">Act.</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.map((row) => {
                  const st = row.stakeholder;
                  const classList =
                    ownershipView === 'basic' ? row.shareClasses : row.allClasses;
                  const pctExact =
                    ownershipView === 'basic'
                      ? row.basicOwnershipExact
                      : row.fdOwnershipExact;

                  return (
                    <tr
                      key={st.stakeholderId}
                      onClick={() => openDrawer(st.stakeholderId, 'overview')}
                      className={clsx(
                        'group cursor-pointer transition-colors hover:bg-slate-50/90',
                        st.status === 'archived' && 'opacity-70'
                      )}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <div className="flex items-center gap-2.5 min-w-[165px]">
                          <div
                            className={clsx(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                              st.stakeholderType === 'organization'
                                ? 'border-sky-200 bg-sky-50 text-sky-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            )}
                          >
                            {st.stakeholderType === 'organization' ? (
                              <Building2 className="h-3.5 w-3.5" />
                            ) : (
                              <User className="h-3.5 w-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate font-medium text-slate-900 group-hover:text-brand-700">
                                {st.legalName}
                              </span>
                              {st.status === 'archived' && (
                                <StatusBadge variant="neutral">Archived</StatusBadge>
                              )}
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                            </div>
                            {st.email && (
                              <div className="truncate text-[11px] text-slate-500 max-w-[180px]">
                                {st.email}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-2 py-3 whitespace-nowrap">
                        <span className="text-slate-700">{ROLE_LABELS[st.role]}</span>
                        {ownershipView === 'fully_diluted' && (
                          <span className="block text-[11px] text-slate-400">
                            {st.stakeholderType === 'organization' ? 'Organization' : 'Individual'}
                          </span>
                        )}
                      </td>

                      <td className="px-2 py-3 text-slate-600 whitespace-nowrap">
                        {classList.length > 0 ? classList.join(' · ') : '—'}
                      </td>

                      <td className="px-2 py-3 text-right font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatShares(row.issuedShares)}
                      </td>

                      {ownershipView === 'fully_diluted' && (
                        <>
                          <td className="px-2 py-3 text-right text-slate-700 tabular-nums whitespace-nowrap">
                            {row.vestedOptions > 0 ? formatShares(row.vestedOptions) : '—'}
                          </td>
                          <td className="px-2 py-3 text-right text-slate-500 tabular-nums whitespace-nowrap">
                            {row.unvestedOptions > 0 ? formatShares(row.unvestedOptions) : '—'}
                          </td>
                          <td className="px-2 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatShares(row.fdUnits)}
                          </td>
                        </>
                      )}

                      <td className="px-2 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end">
                          <span
                            className="font-semibold text-slate-900 tabular-nums"
                            title={`Exact: ${formatPercent(pctExact, 4)}`}
                          >
                            {formatPercent(pctExact)}
                          </span>
                          <div className="mt-1 h-1 w-12 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-brand-600"
                              style={{ width: `${Math.min(100, Math.max(0, pctExact.toNumber()))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td
                        className="relative py-3 pl-1 pr-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId(openMenuId === st.stakeholderId ? null : st.stakeholderId)
                          }
                          aria-label={`Actions for ${st.legalName}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {openMenuId === st.stakeholderId && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              onClick={() => setOpenMenuId(null)}
                            />
                            <div className="absolute right-4 z-20 mt-1 w-48 rounded-xl border border-slate-200 bg-white py-1 text-left shadow-lg">
                              <button
                                type="button"
                                onClick={() => openDrawer(st.stakeholderId, 'overview')}
                                className="block w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                View details
                              </button>
                              <button
                                type="button"
                                onClick={() => openDrawer(st.stakeholderId, 'edit')}
                                className="block w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Edit stakeholder
                              </button>
                              <button
                                type="button"
                                onClick={() => openAddManual(st, 'share_issue')}
                                className="block w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Add share issue
                              </button>
                              <button
                                type="button"
                                onClick={() => openAddManual(st, 'option_grant')}
                                className="block w-full px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Add option grant
                              </button>
                              <div className="my-1 border-t border-slate-100" />
                              {st.status === 'active' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setArchiveTarget(st);
                                  }}
                                  className="block w-full px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                                >
                                  Archive stakeholder
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    const res = restoreStakeholder(st.stakeholderId);
                                    if (res.ok) {
                                      pushToast({ variant: 'success', title: 'Stakeholder restored' });
                                    }
                                  }}
                                  className="block w-full px-3.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                                >
                                  Restore stakeholder
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {/* Distinct Unallocated ESOP Pool Row(s) in Fully Diluted view */}
                {ownershipView === 'fully_diluted' &&
                  summary.unallocatedRows.map((poolRow) => (
                    <tr
                      key={poolRow.poolId}
                      onClick={() => navigate('/esop')}
                      className="cursor-pointer bg-amber-50/40 transition-colors hover:bg-amber-50/80 border-t border-amber-200/70"
                    >
                      <td className="py-3 pl-4 pr-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-100 text-amber-800">
                            <PieChart className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">
                              Unallocated ESOP Pool
                            </div>
                            <span className="text-[11px] text-slate-500 truncate block">
                              {poolRow.poolName}
                              {poolRow.overAllocation > 0
                                ? ` · Over by ${formatShares(poolRow.overAllocation)}`
                                : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-slate-600 whitespace-nowrap">
                        Option Pool
                      </td>
                      <td className="px-2 py-3 text-slate-600 whitespace-nowrap">
                        {poolRow.shareClassName}
                      </td>
                      <td className="px-2 py-3 text-right text-slate-400 tabular-nums">—</td>
                      <td className="px-2 py-3 text-right text-slate-400 tabular-nums">—</td>
                      <td className="px-2 py-3 text-right text-slate-400 tabular-nums">—</td>
                      <td className="px-2 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatShares(poolRow.units)}
                      </td>
                      <td className="px-2 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end">
                          <span
                            className="font-semibold text-slate-900 tabular-nums"
                            title={`Exact: ${formatPercent(poolRow.fdOwnershipExact, 4)}`}
                          >
                            {formatPercent(poolRow.fdOwnershipExact)}
                          </span>
                          <div className="mt-1 h-1 w-12 overflow-hidden rounded-full bg-amber-100">
                            <div
                              className="h-full rounded-full bg-amber-500"
                              style={{
                                width: `${Math.min(100, Math.max(0, poolRow.fdOwnershipExact.toNumber()))}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pl-1 pr-4 text-right text-[11px] font-medium text-brand-700 whitespace-nowrap">
                        View
                      </td>
                    </tr>
                  ))}
              </tbody>

              {/* Total Row */}
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-[13px] font-semibold text-slate-900">
                <tr>
                  <td className="py-3 pl-4 pr-2 whitespace-nowrap">
                    Total {ownershipView === 'basic' ? '(Basic)' : '(Fully Diluted)'}
                  </td>
                  <td className="px-2 py-3 text-slate-400 font-normal">—</td>
                  <td className="px-2 py-3 text-slate-500 font-normal whitespace-nowrap">
                    {ownershipView === 'basic' ? 'Issued' : 'All + ESOP'}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatShares(summary.totalBasicShares)}
                  </td>
                  {ownershipView === 'fully_diluted' && (
                    <>
                      <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                        {formatShares(summary.totalVestedOutstandingOptions)}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                        {formatShares(summary.totalUnvestedOptions)}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                        {formatShares(summary.fullyDilutedDenominator)}
                      </td>
                    </>
                  )}
                  <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                    {ownershipView === 'basic'
                      ? formatPercent(summary.basicTotalPct)
                      : formatPercent(summary.fdTotalPct)}
                  </td>
                  <td className="py-3 pl-1 pr-4" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Footnote about prototype assumptions */}
        <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-2.5 text-[11px] text-slate-500">
          Prototype assumption: every supported share class uses a <strong>1:1 ownership-unit ratio</strong>. Hover any ownership percentage to view 4 decimal places. Displayed percentages are never forced by altering share quantities.
        </div>
      </Card>

      {/* Manual Entry Wizard Drawer */}
      <AddStakeholderWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialStakeholder={wizardStakeholder}
        initialRecordType={wizardRecordType}
      />

      {/* Stakeholder Details / Edit Drawer */}
      <StakeholderDrawer
        stakeholderId={drawerStakeholderId}
        initialTab={drawerInitialTab}
        onClose={() => setDrawerStakeholderId(null)}
        onAddEquity={(st, type) => {
          setDrawerStakeholderId(null);
          openAddManual(st, type);
        }}
      />

      {/* Archive confirmation */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            const res = archiveStakeholder(archiveTarget.stakeholderId);
            if (res.ok) {
              pushToast({
                variant: 'info',
                title: 'Stakeholder archived',
                description: `${archiveTarget.legalName} archived. Existing holdings remain in calculations.`,
              });
            }
          }
          setArchiveTarget(null);
        }}
        variant="danger"
        title={`Archive ${archiveTarget?.legalName ?? 'stakeholder'}?`}
        confirmLabel="Archive stakeholder"
        description="Archiving keeps all existing share issues and option grants intact in ownership calculations. No records are deleted."
      />
    </div>
  );
};

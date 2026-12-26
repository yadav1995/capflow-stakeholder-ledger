import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, History, Layers, PieChart, ShieldCheck, Table2 } from 'lucide-react';
import { useDemoStore } from '../context/DemoStoreContext';
import { formatINRCompact, formatPercent, formatShares } from '../utils/currency';
import { formatDateTime } from '../utils/dates';
import { PageHeader } from '../components/layout/PageHeader';
import { Card, SummaryCard } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';

const BAR_COLORS = [
  'bg-brand-600',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-violet-500',
  'bg-indigo-400',
  'bg-teal-500',
];

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, summary } = useDemoStore();

  const recentActivity = state.auditEvents.slice(0, 5);
  const pool = summary.poolSummaries[0];

  const fdBreakdown = [
    ...summary.stakeholderRows
      .filter((r) => r.fdUnits > 0)
      .sort((a, b) => b.fdUnits - a.fdUnits)
      .map((r, i) => ({
        id: r.stakeholder.stakeholderId,
        label: r.stakeholder.legalName,
        units: r.fdUnits,
        pct: r.fdOwnershipExact,
        color: BAR_COLORS[i % BAR_COLORS.length],
      })),
    ...summary.unallocatedRows.map((u) => ({
      id: u.poolId,
      label: `Unallocated (${u.poolName})`,
      units: u.units,
      pct: u.fdOwnershipExact,
      color: 'bg-amber-400',
    })),
  ];

  const basicBreakdown = summary.basicRows
    .slice()
    .sort((a, b) => b.issuedShares - a.issuedShares)
    .map((r, i) => ({
      id: r.stakeholder.stakeholderId,
      label: r.stakeholder.legalName,
      shares: r.issuedShares,
      pct: r.basicOwnershipExact,
      color: BAR_COLORS[i % BAR_COLORS.length],
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={state.company.companyName}
        description={`${state.company.jurisdiction} · Capitalization overview and quick navigation.`}
        badge={<StatusBadge variant="warning">DEMO DATA</StatusBadge>}
        actions={
          <Button
            variant="primary"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/ledger')}
          >
            Open Stakeholder Ledger
          </Button>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Issued Shares (Basic)"
          value={formatShares(summary.totalBasicShares)}
          sublabel={`${summary.basicRows.length} shareholder(s)`}
          icon={<Layers className="h-4 w-4" />}
        />
        <SummaryCard
          label="Fully Diluted Units"
          value={formatShares(summary.fullyDilutedDenominator)}
          sublabel={`${formatShares(summary.totalOutstandingOptions)} options + ${formatShares(summary.totalUnallocatedESOP)} unallocated`}
          icon={<PieChart className="h-4 w-4" />}
        />
        <SummaryCard
          label="Authorized Capital Used"
          value={`${formatINRCompact(summary.authorizedCapital.currentIssuedNominalCapital)}`}
          sublabel={`of ${formatINRCompact(summary.authorizedCapital.authorizedCapital)} nominal cap`}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <SummaryCard
          label="ESOP Pool Remaining"
          value={formatShares(summary.totalUnallocatedESOP)}
          tone={summary.isESOPOverAllocated ? 'warning' : 'default'}
          sublabel={
            pool ? `${pool.utilizationPctDisplay} utilized` : 'No active pool'
          }
          icon={<Table2 className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Basic Ownership Distribution */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Basic Ownership</h2>
              <p className="text-xs text-slate-500">Issued and outstanding shares only</p>
            </div>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {formatShares(summary.totalBasicShares)} shares
            </span>
          </div>

          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
            {basicBreakdown.map((item) => (
              <div
                key={item.id}
                className={item.color}
                style={{ width: `${Math.max(0.5, item.pct.toNumber())}%` }}
                title={`${item.label}: ${formatPercent(item.pct)}`}
              />
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            {basicBreakdown.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.color}`} />
                  <span className="truncate font-medium text-slate-800">{item.label}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums whitespace-nowrap">
                  <span className="text-slate-500">{formatShares(item.shares)}</span>
                  <span className="w-14 text-right font-semibold text-slate-900">
                    {formatPercent(item.pct)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Fully Diluted Breakdown */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Fully Diluted Breakdown</h2>
              <p className="text-xs text-slate-500">Issued shares, options & unallocated ESOP</p>
            </div>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {formatShares(summary.fullyDilutedDenominator)} units
            </span>
          </div>

          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
            {fdBreakdown.map((item) => (
              <div
                key={item.id}
                className={item.color}
                style={{ width: `${Math.max(0.5, item.pct.toNumber())}%` }}
                title={`${item.label}: ${formatPercent(item.pct)}`}
              />
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            {fdBreakdown.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.color}`} />
                  <span className="truncate font-medium text-slate-800">{item.label}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums whitespace-nowrap">
                  <span className="text-slate-500">{formatShares(item.units)}</span>
                  <span className="w-14 text-right font-semibold text-slate-900">
                    {formatPercent(item.pct)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* ESOP Utilization + Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {pool && (
          <Card className="p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">ESOP Pool Utilization</h2>
              <p className="text-xs text-slate-500 mt-0.5">{pool.pool.poolName}</p>

              <div className="mt-5 text-3xl font-semibold text-slate-900 tabular-nums">
                {pool.utilizationPctDisplay}
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={pool.isOverAllocated ? 'h-full bg-amber-500' : 'h-full bg-brand-600'}
                  style={{ width: `${Math.min(100, pool.utilizationPct)}%` }}
                />
              </div>

              <div className="mt-4 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Outstanding grants</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatShares(pool.outstandingGrants)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Exercised</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatShares(pool.exercisedFromPool)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Unallocated remaining</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatShares(pool.unallocated)}
                  </span>
                </div>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              className="mt-5 w-full"
              onClick={() => navigate('/esop')}
            >
              Manage ESOP Pool
            </Button>
          </Card>
        )}

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/audit')}>
              View all
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {recentActivity.map((ev) => (
              <div key={ev.auditEventId} className="py-2.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {ev.action.replace(/_/g, ' ')}
                    </span>
                    <StatusBadge variant={ev.source === 'csv' ? 'info' : 'neutral'}>
                      {ev.source.toUpperCase()}
                    </StatusBadge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{ev.description}</p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                  {formatDateTime(ev.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

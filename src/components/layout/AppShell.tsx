import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  Building2,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Menu,
  PieChart,
  RotateCcw,
  Settings,
  ShieldAlert,
  Table2,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useDemoStore } from '../../context/DemoStoreContext';
import { StatusBadge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ToastContainer } from '../ui/Toast';
import { formatDateTime } from '../../utils/dates';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/ledger', label: 'Stakeholder Ledger', icon: Table2 },
  { to: '/esop', label: 'ESOP Pool', icon: PieChart },
  { to: '/imports', label: 'Imports', icon: FileSpreadsheet },
  { to: '/audit', label: 'Audit History', icon: History },
  { to: '/settings', label: 'Company Settings', icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, summary, resetAllDemoData } = useDemoStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();

  const notifications: Array<{ id: string; title: string; body: string; tone: 'warning' | 'info' }> = [];
  if (summary.isESOPOverAllocated) {
    notifications.push({
      id: 'esop-over',
      title: 'ESOP Pool Over-Allocated',
      body: `Over-allocated by ${summary.totalESOPOverAllocation.toLocaleString('en-IN')} options. Review in ESOP Pool.`,
      tone: 'warning',
    });
  }
  if (summary.hasUnsupportedRecords) {
    notifications.push({
      id: 'unsupported',
      title: 'Unsupported Records Present',
      body: `${state.unsupportedRecords.length} unsupported instrument(s) detected. Ledger marked incomplete.`,
      tone: 'warning',
    });
  }
  if (notifications.length === 0) {
    notifications.push({
      id: 'demo-ready',
      title: 'Demo Ledger Ready',
      body: 'All calculations are running locally in your browser using seeded data.',
      tone: 'info',
    });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 17V7l5 5 5-5v10" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M17 17h3M17 12h3M17 7h3" strokeLinecap="round" />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-slate-900">CapFlow</div>
            <div className="text-[11px] font-medium text-slate-500">Stakeholder Ledger</div>
          </div>
        </div>
        <button
          type="button"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Company chip */}
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600">
            <Building2 className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">
              {state.company.companyName}
            </p>
            <p className="truncate text-[11px] text-slate-500">INR · Local Demo</p>
          </div>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const isActive = location.pathname === to || (to === '/ledger' && location.pathname === '/');
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={clsx(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <Icon
                className={clsx(
                  'h-4 w-4 shrink-0',
                  isActive ? 'text-brand-600' : 'text-slate-400'
                )}
              />
              <span className="truncate">{label}</span>
              {to === '/esop' && summary.isESOPOverAllocated && (
                <span
                  className="ml-auto h-2 w-2 rounded-full bg-amber-500"
                  title="ESOP pool over-allocated"
                />
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom demo footer */}
      <div className="border-t border-slate-200 p-3 space-y-2">
        <div className="rounded-lg bg-amber-50/70 px-3 py-2 border border-amber-200/70">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
            DEMO PROTOTYPE
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-amber-800/90">
            Saved locally: {formatDateTime(state.lastSavedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
        >
          <RotateCcw className="h-4 w-4 text-slate-400" />
          Reset demo data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[240px] lg:flex-col lg:border-r lg:border-slate-200">
        {sidebarContent}
      </aside>

      {/* Main content area */}
      <div className="flex min-h-screen flex-col lg:pl-[240px]">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-sm font-semibold text-slate-900">
                {state.company.companyName}
              </span>
              <span className="hidden sm:inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-800 whitespace-nowrap">
                DEMO DATA — NOT LEGAL RECORDS
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <Bell className="h-4.5 w-4.5 h-5 w-5" />
                {summary.isESOPOverAllocated && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
                )}
              </button>
              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-xs font-semibold text-slate-900">Notifications</span>
                      <StatusBadge variant="neutral">Local Demo</StatusBadge>
                    </div>
                    <div className="mt-2 space-y-2">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={clsx(
                            'rounded-lg border p-2.5 text-xs',
                            n.tone === 'warning'
                              ? 'border-amber-200 bg-amber-50 text-amber-900'
                              : 'border-slate-100 bg-slate-50 text-slate-700'
                          )}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 opacity-90">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200" />

            {/* User indicator */}
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                DU
              </div>
              <div className="hidden leading-tight sm:block">
                <div className="text-xs font-semibold text-slate-900">Demo User</div>
                <div className="text-[11px] text-slate-500">Company Owner</div>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile demo indicator banner */}
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-semibold tracking-wide text-amber-900 sm:hidden">
          DEMO DATA — NOT LEGAL RECORDS
        </div>

        {/* Page container */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetAllDemoData();
          setResetOpen(false);
        }}
        title="Reset demo data?"
        variant="danger"
        confirmLabel="Reset to seed data"
        description={
          <>
            This clears all local changes, manual entries, option exercises, and CSV import
            history in your browser, restoring <strong>Northstar Technologies Pvt. Ltd.</strong> to
            the exact initial fixture (7,000,000 issued shares / 8,000,000 FD units).
          </>
        }
      />

      <ToastContainer />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { useDemoStore } from '../context/DemoStoreContext';
import { AuditEvent, AuditSource } from '../types/capTable';
import { formatDateTime } from '../utils/dates';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';

export const AuditPage: React.FC = () => {
  const { state } = useDemoStore();
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | AuditSource>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  const entityTypes = useMemo(
    () => Array.from(new Set(state.auditEvents.map((e) => e.entityType))).sort(),
    [state.auditEvents]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditEvents.filter((ev) => {
      if (sourceFilter !== 'all' && ev.source !== sourceFilter) return false;
      if (entityFilter !== 'all' && ev.entityType !== entityFilter) return false;
      if (q) {
        const hay = `${ev.action} ${ev.description} ${ev.entityName ?? ''} ${ev.actor}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.auditEvents, search, sourceFilter, entityFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit History"
        description="Chronological record of every share issue, option grant, exercise, CSV import, and settings update."
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, entity, or description…"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | AuditSource)}
              aria-label="Filter by source"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <option value="all">All sources</option>
              <option value="manual">Manual</option>
              <option value="csv">CSV</option>
              <option value="system">System</option>
            </select>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              aria-label="Filter by entity type"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <option value="all">All entities</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No matching audit events"
            description="Adjust your search or filters to view recorded ledger events."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-3 pl-5 pr-3 text-left">Date / time</th>
                  <th className="px-3 py-3 text-left">Actor</th>
                  <th className="px-3 py-3 text-left">Action</th>
                  <th className="px-3 py-3 text-left">Entity</th>
                  <th className="px-3 py-3 text-left">Source</th>
                  <th className="py-3 pl-3 pr-5 text-left">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((ev) => (
                  <tr
                    key={ev.auditEventId}
                    onClick={() => setSelectedEvent(ev)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/90"
                  >
                    <td className="py-3.5 pl-5 pr-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(ev.createdAt)}
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {ev.actor}
                    </td>
                    <td className="px-3 py-3.5 text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {ev.action.replace(/_/g, ' ')}
                    </td>
                    <td className="px-3 py-3.5 text-xs whitespace-nowrap">
                      <span className="font-medium text-slate-800">{ev.entityName ?? ev.entityId}</span>
                      <span className="block text-[11px] text-slate-400">{ev.entityType}</span>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        variant={
                          ev.source === 'csv'
                            ? 'info'
                            : ev.source === 'manual'
                              ? 'brand'
                              : 'neutral'
                        }
                      >
                        {ev.source.toUpperCase()}
                      </StatusBadge>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-xs text-slate-600 max-w-md">
                      {ev.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title="Audit Event Details"
        description={selectedEvent?.action.replace(/_/g, ' ')}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setSelectedEvent(null)}>
            Close
          </Button>
        }
      >
        {selectedEvent && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Timestamp</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatDateTime(selectedEvent.createdAt)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Actor / Source</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {selectedEvent.actor} ({selectedEvent.source.toUpperCase()})
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="text-slate-500 mb-1">Description</div>
              <p className="text-sm text-slate-800">{selectedEvent.description}</p>
            </div>
            {(selectedEvent.beforeState !== undefined || selectedEvent.afterState !== undefined) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {selectedEvent.beforeState !== undefined && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="font-semibold text-slate-600 mb-1">Before State</div>
                    <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                      {JSON.stringify(selectedEvent.beforeState, null, 2)}
                    </pre>
                  </div>
                )}
                {selectedEvent.afterState !== undefined && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="font-semibold text-slate-600 mb-1">After State</div>
                    <pre className="max-h-48 overflow-auto text-[11px] text-slate-700">
                      {JSON.stringify(selectedEvent.afterState, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

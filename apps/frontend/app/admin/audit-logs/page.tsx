'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';

type AuditEntry = {
  id: string;
  action: string;
  actorType: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  gym: { name: string; slug: string } | null;
  actor: { name: string; email: string } | null;
};

export default function SuperAdminAuditLogsPage() {
  const [filter, setFilter] = useState('');

  const { data: logs = [], isLoading, isError } = useQuery<AuditEntry[]>({
    queryKey: ['audit-logs'],
    queryFn: () => api.gyms.auditLogs<AuditEntry[]>(undefined, 150),
    refetchInterval: 30000,
  });

  const filtered = logs.filter((log) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.entityType.toLowerCase().includes(q) ||
      (log.gym?.name ?? '').toLowerCase().includes(q) ||
      (log.actor?.email ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Platform Audit Logs</h1>
          <p className="text-sm text-gray-500 mt-1">
            Recent system, webhook, and user actions across all gyms.
          </p>
        </div>
        <Link
          href="/admin/gyms"
          className="text-sm text-blue-600 hover:underline"
        >
          ← Back to Tenants
        </Link>
      </div>

      <input
        type="text"
        placeholder="Filter by action, entity, gym, or actor email..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="w-full max-w-md border p-2 rounded-lg text-sm bg-white"
      />

      {isLoading && <p className="text-sm text-gray-500">Loading logs...</p>}
      {isError && (
        <p className="text-sm text-red-600">
          Failed to load audit logs. Ensure you are signed in as Super Admin.
        </p>
      )}

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500 border-b">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Action</th>
              <th className="p-3">Gym</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((log) => (
              <tr key={log.id} className="align-top hover:bg-gray-50">
                <td className="p-3 whitespace-nowrap text-xs text-gray-500">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td className="p-3 font-mono text-xs font-semibold text-gray-900">
                  {log.action}
                </td>
                <td className="p-3 text-xs text-gray-700">
                  {log.gym?.name ?? 'Platform'}
                </td>
                <td className="p-3 text-xs text-gray-700">
                  {log.actor?.email ?? log.actorType}
                </td>
                <td className="p-3 text-xs text-gray-600">
                  {log.entityType}
                </td>
                <td className="p-3 font-mono text-[11px] text-gray-600 max-w-xs break-all">
                  {log.metadata ? JSON.stringify(log.metadata) : '—'}
                </td>
              </tr>
            ))}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-gray-500">
                  No audit logs found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

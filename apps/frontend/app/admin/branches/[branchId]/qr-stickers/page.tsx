'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { apiFetch } from '@/lib/api';

type Machine = {
  id: string;
  name: string;
  muscleGroup: string;
  status: 'ACTIVE' | 'MAINTENANCE' | 'RETIRED';
  qrToken: string;
};

export default function QrStickersPage() {
  const { branchId } = useParams<{ branchId: string }>();
  const queryClient = useQueryClient();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [columns, setColumns] = useState<2 | 3>(3);

  const { data: machines = [], isLoading } = useQuery<Machine[]>({
    queryKey: ['machines', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/machines`),
    enabled: !!branchId,
  });

  const regenerateMutation = useMutation({
    mutationFn: (machineId: string) =>
      apiFetch(`/machines/${machineId}/regenerate-qr`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
    },
  });

  const activeMachines = machines.filter((m) => m.status !== 'RETIRED');
  const toPrint =
    selectedIds.length > 0
      ? activeMachines.filter((m) => selectedIds.includes(m.id))
      : activeMachines;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6 print:p-0 print:max-w-none">
      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Machine QR Stickers</h1>
          <p className="text-sm text-gray-500">
            Click cards to select specific machines, or print all {activeMachines.length} active stations.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={columns}
            onChange={(e) => setColumns(Number(e.target.value) as 2 | 3)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value={3}>Compact (3 per row)</option>
            <option value={2}>Large (2 per row)</option>
          </select>

          {selectedIds.length > 0 && (
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs font-medium text-gray-600 hover:underline"
            >
              Clear selection ({selectedIds.length})
            </button>
          )}

          <button
            onClick={() => window.print()}
            disabled={toPrint.length === 0}
            className="bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            Print {toPrint.length} Sticker{toPrint.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-gray-500 print:hidden">Loading machines...</p>
      ) : activeMachines.length === 0 ? (
        <div className="bg-white border rounded-xl p-8 text-center text-sm text-gray-500 print:hidden">
          No active machines found. Add equipment first to generate QR stickers.
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            columns === 3
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 print:grid-cols-2'
          }`}
        >
          {activeMachines.map((m) => {
            const isSelected = selectedIds.includes(m.id);
            const hideInPrint = selectedIds.length > 0 && !isSelected;
            const qrPayload = `gymrat://machine/${m.qrToken}`;

            return (
              <div
                key={m.id}
                onClick={() => toggleSelect(m.id)}
                className={`bg-white border-2 rounded-2xl p-5 flex flex-col items-center text-center gap-3 cursor-pointer transition break-inside-avoid print:border print:border-dashed print:border-gray-400 print:rounded-lg print:shadow-none ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-100'
                    : 'border-gray-200 hover:border-gray-300'
                } ${hideInPrint ? 'print:hidden opacity-50' : ''}`}
              >
                <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  <span className="flex items-center gap-1.5">
                    <img
                      src="/logo.png"
                      alt="GYM RAT"
                      className="h-6 w-6 object-contain"
                    />
                    <span>GYM RAT</span>
                  </span>
                  <span className="text-gray-500">{m.muscleGroup}</span>
                </div>

                <div className="p-3 bg-white rounded-xl border border-gray-100">
                  <QRCodeSVG
                    value={qrPayload}
                    size={columns === 3 ? 148 : 196}
                    level="M"
                  />
                </div>

                <div>
                  <h2 className="font-bold text-gray-900 text-base">{m.name}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Scan with GYM rat app to lock &amp; log sets
                  </p>
                </div>

                <p className="font-mono text-[10px] text-gray-400">
                  ID: {m.qrToken.slice(0, 10).toUpperCase()}
                </p>

                {/* Screen-only regenerate button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        `Regenerate QR for ${m.name}? The old printed sticker will stop working.`,
                      )
                    ) {
                      regenerateMutation.mutate(m.id);
                    }
                  }}
                  disabled={regenerateMutation.isPending}
                  className="text-[11px] font-medium text-red-600 hover:underline print:hidden"
                >
                  Regenerate QR Token
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

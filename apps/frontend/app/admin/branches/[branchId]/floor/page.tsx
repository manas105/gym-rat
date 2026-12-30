'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type FloorMachine = {
    id: string;
    name: string;
    muscleGroup: string;
    status: 'ACTIVE' | 'MAINTENANCE' | 'RETIRED';
    effectiveStatus: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';
    activeUsage: {
        usageId: string;
        sessionId: string;
        startedAt: string;
        elapsedMinutes: number;
        memberName: string;
        memberEmail: string;
    } | null;
};

type FloorSnapshot = {
    updatedAt: string;
    summary: {
        total: number;
        inUse: number;
        available: number;
        maintenance: number;
        activeSessionsCount: number;
        utilizationPercent: number;
    };
    machines: FloorMachine[];
};

const STATUS_BADGE: Record<FloorMachine['effectiveStatus'], string> = {
    AVAILABLE: 'bg-green-100 text-green-800 border-green-200',
    IN_USE: 'bg-blue-100 text-blue-800 border-blue-200',
    MAINTENANCE: 'bg-amber-100 text-amber-800 border-amber-200',
    RETIRED: 'bg-gray-100 text-gray-500 border-gray-200',
};

const CARD_ACCENT: Record<FloorMachine['effectiveStatus'], string> = {
    AVAILABLE: 'border-gray-200',
    IN_USE: 'border-blue-400 bg-blue-50/30',
    MAINTENANCE: 'border-amber-300 bg-amber-50/40',
    RETIRED: 'border-gray-200 opacity-60',
};

export default function LiveFloorMonitorPage() {
    const { branchId } = useParams<{ branchId: string }>();
    const queryClient = useQueryClient();

    const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_USE' | 'AVAILABLE' | 'MAINTENANCE'>('ALL');
    const [muscleFilter, setMuscleFilter] = useState<string>('ALL');

    const { data, isLoading, isFetching } = useQuery<FloorSnapshot>({
        queryKey: ['live-floor', branchId],
        queryFn: () => apiFetch(`/branches/${branchId}/floor`),
        enabled: !!branchId,
        refetchInterval: 5000,
    });

    const forceReleaseMutation = useMutation({
        mutationFn: (machineId: string) =>
            apiFetch(`/machines/${machineId}/force-release`, { method: 'POST' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['live-floor', branchId] });
        },
    });

    const toggleStatusMutation = useMutation({
        mutationFn: ({
            machineId,
            status,
            notes,
        }: {
            machineId: string;
            status: 'ACTIVE' | 'MAINTENANCE';
            notes?: string;
        }) =>
            apiFetch(`/machines/${machineId}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status, notes }),
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['live-floor', branchId] });
            queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
        },
    });

    const machines = data?.machines ?? [];
    const muscleGroups = ['ALL', ...Array.from(new Set(machines.map((m) => m.muscleGroup)))];

    const filtered = machines.filter((m) => {
        const matchStatus =
            statusFilter === 'ALL' || m.effectiveStatus === statusFilter;
        const matchMuscle =
            muscleFilter === 'ALL' || m.muscleGroup === muscleFilter;
        return matchStatus && matchMuscle;
    });

    return (
        <div className="p-8 max-w-6xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-bold text-green-600 uppercase tracking-wider">
                        ● Live Floor Monitor {isFetching ? '(syncing...)' : ''}
                    </p>
                    <h1 className="text-2xl font-bold text-gray-900">Equipment & Queue Control</h1>
                </div>
                {data?.updatedAt && (
                    <p className="text-xs text-gray-500">
                        Last sync: {new Date(data.updatedAt).toLocaleTimeString('en-IN')}
                    </p>
                )}
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-gray-500 font-medium">Floor Utilization</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                        {data?.summary.utilizationPercent ?? 0}%
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-blue-600 font-medium">In Use Now</p>
                    <p className="text-2xl font-bold text-blue-700 mt-1">
                        {data?.summary.inUse ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-green-600 font-medium">Available</p>
                    <p className="text-2xl font-bold text-green-700 mt-1">
                        {data?.summary.available ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-amber-600 font-medium">Maintenance</p>
                    <p className="text-2xl font-bold text-amber-700 mt-1">
                        {data?.summary.maintenance ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-gray-500 font-medium">Active Workouts</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                        {data?.summary.activeSessionsCount ?? 0}
                    </p>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {(['ALL', 'IN_USE', 'AVAILABLE', 'MAINTENANCE'] as const).map((st) => (
                        <button
                            key={st}
                            onClick={() => setStatusFilter(st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${statusFilter === st
                                    ? 'bg-gray-900 text-white border-gray-900'
                                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            {st.replace('_', ' ')}
                        </button>
                    ))}
                </div>

                <select
                    value={muscleFilter}
                    onChange={(e) => setMuscleFilter(e.target.value)}
                    className="border rounded-lg px-3 py-1.5 text-xs bg-white font-medium"
                >
                    {muscleGroups.map((mg) => (
                        <option key={mg} value={mg}>
                            {mg === 'ALL' ? 'All Muscle Groups' : mg}
                        </option>
                    ))}
                </select>
            </div>

            {/* Machine Grid */}
            {isLoading ? (
                <p className="text-sm text-gray-500">Loading live floor...</p>
            ) : filtered.length === 0 ? (
                <div className="bg-white border rounded-xl p-8 text-center text-sm text-gray-500">
                    No machines match the selected filters.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((m) => (
                        <div
                            key={m.id}
                            className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-4 shadow-sm ${CARD_ACCENT[m.effectiveStatus]}`}
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h2 className="font-semibold text-gray-900">{m.name}</h2>
                                        <p className="text-xs text-gray-500">{m.muscleGroup}</p>
                                    </div>
                                    <span
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${STATUS_BADGE[m.effectiveStatus]}`}
                                    >
                                        {m.effectiveStatus.replace('_', ' ')}
                                    </span>
                                </div>

                                {m.activeUsage ? (
                                    <div className="text-xs bg-white border border-blue-200 rounded-lg p-2.5 space-y-0.5">
                                        <p className="font-semibold text-gray-900">
                                            {m.activeUsage.memberName}
                                        </p>
                                        <p className="text-gray-500">
                                            Locked for{' '}
                                            <strong
                                                className={
                                                    m.activeUsage.elapsedMinutes >= 25
                                                        ? 'text-red-600'
                                                        : 'text-blue-700'
                                                }
                                            >
                                                {m.activeUsage.elapsedMinutes} min
                                            </strong>
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-500">
                                        {m.status === 'MAINTENANCE'
                                            ? 'Offline — routing engine skips this machine.'
                                            : 'Ready for next member.'}
                                    </p>
                                )}
                            </div>

                            {/* Staff Controls */}
                            <div className="flex items-center gap-2 pt-2 border-t">
                                {m.activeUsage && (
                                    <button
                                        onClick={() => forceReleaseMutation.mutate(m.id)}
                                        disabled={forceReleaseMutation.isPending}
                                        className="flex-1 bg-blue-600 text-white text-xs font-semibold py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                                    >
                                        Force Release
                                    </button>
                                )}

                                {m.status === 'ACTIVE' ? (
                                    <button
                                        onClick={() => {
                                            const notes = window.prompt(
                                                `Reason for putting ${m.name} into maintenance? (optional)`,
                                            );
                                            if (notes === null) return;
                                            toggleStatusMutation.mutate({
                                                machineId: m.id,
                                                status: 'MAINTENANCE',
                                                notes: notes.trim() || undefined,
                                            });
                                        }}
                                        disabled={toggleStatusMutation.isPending}
                                        className="flex-1 border border-amber-300 text-amber-800 bg-amber-50 text-xs font-semibold py-2 rounded-lg hover:bg-amber-100 disabled:opacity-50"
                                    >
                                        Mark Maintenance
                                    </button>
                                ) : (
                                    <button
                                        onClick={() =>
                                            toggleStatusMutation.mutate({
                                                machineId: m.id,
                                                status: 'ACTIVE',
                                            })
                                        }
                                        disabled={toggleStatusMutation.isPending}
                                        className="flex-1 bg-green-600 text-white text-xs font-semibold py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                                    >
                                        Restore Active
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
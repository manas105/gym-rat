'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type ClientRow = {
    memberId: string;
    name: string;
    email: string;
    activePlan: { id: string; name: string } | null;
    currentStreak: number;
    longestStreak: number;
    lastWorkoutDate: string | null;
    daysSinceLastWorkout: number | null;
    isWorkingOutNow: boolean;
    sessionsLast7Days: number;
    totalCompletedSessions: number;
};

type ClientsOverview = {
    summary: {
        totalClients: number;
        trainedLast7Days: number;
        activeStreaks: number;
        inactive7PlusDays: number;
    };
    clients: ClientRow[];
};

type ClientDetail = {
    member: {
        memberId: string;
        name: string;
        email: string;
        currentStreak: number;
        longestStreak: number;
        lastWorkoutDate: string | null;
        activePlan: { id: string; name: string } | null;
    };
    personalRecords: {
        exerciseName: string;
        maxWeightKg: number;
        reps: number | null;
        achievedAt: string;
    }[];
    recentSessions: {
        id: string;
        dayName: string;
        startedAt: string;
        endedAt: string | null;
        totalSets: number;
        totalVolumeKg: number;
        logs: {
            id: string;
            exerciseName: string;
            setNumber: number;
            weightKg: number | null;
            repsCompleted: number | null;
        }[];
    }[];
};

export default function ClientProgressPage() {
    const { branchId } = useParams<{ branchId: string }>();

    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<'ALL' | 'INACTIVE' | 'NO_PLAN' | 'LIVE'>('ALL');
    const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
    const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

    const { data: overview, isLoading } = useQuery<ClientsOverview>({
        queryKey: ['clients-progress', branchId],
        queryFn: () => apiFetch(`/branches/${branchId}/clients/progress`),
        enabled: !!branchId,
        refetchInterval: 15000,
    });

    const { data: detail, isLoading: loadingDetail } = useQuery<ClientDetail>({
        queryKey: ['client-detail', branchId, selectedMemberId],
        queryFn: () =>
            apiFetch(`/branches/${branchId}/clients/${selectedMemberId}/progress`),
        enabled: !!branchId && !!selectedMemberId,
    });

    const filteredClients = (overview?.clients ?? []).filter((c) => {
        const q = search.trim().toLowerCase();
        const matchesSearch =
            !q ||
            c.name.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q);

        if (!matchesSearch) return false;
        if (filter === 'INACTIVE') {
            return c.daysSinceLastWorkout === null || c.daysSinceLastWorkout >= 7;
        }
        if (filter === 'NO_PLAN') return !c.activePlan;
        if (filter === 'LIVE') return c.isWorkingOutNow;
        return true;
    });

    return (
        <div className="p-8 max-w-6xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Client Progress & Coaching</h1>
                    <p className="text-sm text-gray-500">
                        Track member streaks, spot drop-offs early, and inspect logged weights.
                    </p>
                </div>
                <Link
                    href={`/admin/branches/${branchId}/plans`}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700"
                >
                    + Assign Workout Plan
                </Link>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-gray-500 font-medium">Total Clients</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                        {overview?.summary.totalClients ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-green-600 font-medium">Trained (Last 7d)</p>
                    <p className="text-2xl font-bold text-green-700 mt-1">
                        {overview?.summary.trainedLast7Days ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-orange-600 font-medium">Active Streaks</p>
                    <p className="text-2xl font-bold text-orange-700 mt-1">
                        {overview?.summary.activeStreaks ?? 0}
                    </p>
                </div>
                <div className="bg-white border rounded-xl p-4">
                    <p className="text-xs text-red-600 font-medium">At Risk (7+ Days Idle)</p>
                    <p className="text-2xl font-bold text-red-700 mt-1">
                        {overview?.summary.inactive7PlusDays ?? 0}
                    </p>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center gap-3">
                <input
                    type="text"
                    placeholder="Search client by name or email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border rounded-lg px-3 py-2 text-sm bg-white flex-1 min-w-[220px]"
                />
                <div className="flex flex-wrap gap-2">
                    {(
                        [
                            ['ALL', 'All'],
                            ['LIVE', 'On Floor Now'],
                            ['INACTIVE', 'At Risk (7d+)'],
                            ['NO_PLAN', 'No Plan'],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => setFilter(key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${filter === key
                                    ? 'bg-gray-900 text-white border-gray-900'
                                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Main Split View: Roster + Detail */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Client Roster */}
                <div className="lg:col-span-5 space-y-2">
                    {isLoading ? (
                        <p className="text-sm text-gray-500">Loading clients...</p>
                    ) : filteredClients.length === 0 ? (
                        <div className="bg-white border rounded-xl p-6 text-center text-sm text-gray-500">
                            No clients match your filter.
                        </div>
                    ) : (
                        filteredClients.map((c) => {
                            const isSelected = selectedMemberId === c.memberId;
                            const isAtRisk =
                                c.daysSinceLastWorkout === null || c.daysSinceLastWorkout >= 7;

                            return (
                                <button
                                    key={c.memberId}
                                    onClick={() => {
                                        setSelectedMemberId(c.memberId);
                                        setExpandedSessionId(null);
                                    }}
                                    className={`w-full text-left bg-white border rounded-xl p-4 transition space-y-2 ${isSelected
                                            ? 'border-blue-600 ring-2 ring-blue-100'
                                            : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-semibold text-gray-900 text-sm flex items-center gap-2">
                                                {c.name}
                                                {c.isWorkingOutNow && (
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700">
                                                        LIVE
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-gray-500">{c.email}</p>
                                        </div>
                                        <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded">
                                            🔥 {c.currentStreak}d
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                                        <span className="text-gray-600 truncate max-w-[60%]">
                                            {c.activePlan ? `Plan: ${c.activePlan.name}` : 'No active plan'}
                                        </span>
                                        <span
                                            className={`font-medium ${isAtRisk ? 'text-red-600' : 'text-gray-500'
                                                }`}
                                        >
                                            {c.daysSinceLastWorkout === null
                                                ? 'Never trained'
                                                : c.daysSinceLastWorkout === 0
                                                    ? 'Trained today'
                                                    : `${c.daysSinceLastWorkout}d ago`}
                                        </span>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                {/* Right: Selected Client Coaching Detail */}
                <div className="lg:col-span-7">
                    {!selectedMemberId ? (
                        <div className="bg-white border rounded-xl p-10 text-center text-sm text-gray-500">
                            Select a client on the left to view their Personal Records and set-by-set workout logs.
                        </div>
                    ) : loadingDetail ? (
                        <div className="bg-white border rounded-xl p-10 text-center text-sm text-gray-500">
                            Loading client progress...
                        </div>
                    ) : detail ? (
                        <div className="bg-white border rounded-xl p-6 space-y-6">
                            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">
                                        {detail.member.name}
                                    </h2>
                                    <p className="text-xs text-gray-500">
                                        {detail.member.email} · Plan:{' '}
                                        <strong>{detail.member.activePlan?.name ?? 'None'}</strong>
                                    </p>
                                </div>
                                <div className="flex gap-2 text-xs">
                                    <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 font-semibold">
                                        Streak: {detail.member.currentStreak}d
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-semibold">
                                        Best: {detail.member.longestStreak}d
                                    </span>
                                </div>
                            </div>

                            {/* Personal Records */}
                            <div className="space-y-2">
                                <h3 className="text-sm font-bold text-gray-900">Personal Records (PRs)</h3>
                                {detail.personalRecords.length === 0 ? (
                                    <p className="text-xs text-gray-500">No weighted sets logged yet.</p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {detail.personalRecords.map((pr) => (
                                            <div
                                                key={pr.exerciseName}
                                                className="p-3 rounded-lg bg-gray-50 border flex items-center justify-between"
                                            >
                                                <span className="text-xs font-medium text-gray-800 truncate pr-2">
                                                    {pr.exerciseName}
                                                </span>
                                                <span className="text-xs font-bold text-blue-700 whitespace-nowrap">
                                                    {pr.maxWeightKg} kg{pr.reps ? ` × ${pr.reps}` : ''}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Recent Sessions + Expandable Set Logs */}
                            <div className="space-y-2">
                                <h3 className="text-sm font-bold text-gray-900">Recent Completed Workouts</h3>
                                {detail.recentSessions.length === 0 ? (
                                    <p className="text-xs text-gray-500">No completed sessions recorded yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {detail.recentSessions.map((session) => {
                                            const isOpen = expandedSessionId === session.id;
                                            return (
                                                <div key={session.id} className="border rounded-lg overflow-hidden">
                                                    <button
                                                        onClick={() =>
                                                            setExpandedSessionId(isOpen ? null : session.id)
                                                        }
                                                        className="w-full p-3 bg-gray-50 hover:bg-gray-100 flex items-center justify-between text-left"
                                                    >
                                                        <div>
                                                            <p className="text-sm font-semibold text-gray-900">
                                                                {session.dayName}
                                                            </p>
                                                            <p className="text-xs text-gray-500">
                                                                {new Date(session.startedAt).toLocaleDateString('en-IN', {
                                                                    day: 'numeric',
                                                                    month: 'short',
                                                                    year: 'numeric',
                                                                })}{' '}
                                                                · {session.totalSets} sets
                                                            </p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-xs font-bold text-green-700">
                                                                {session.totalVolumeKg.toLocaleString('en-IN')} kg vol
                                                            </p>
                                                            <p className="text-[11px] text-blue-600">
                                                                {isOpen ? 'Hide sets ▲' : 'View sets ▼'}
                                                            </p>
                                                        </div>
                                                    </button>

                                                    {isOpen && (
                                                        <div className="p-3 bg-white divide-y divide-gray-100">
                                                            {session.logs.map((log) => (
                                                                <div
                                                                    key={log.id}
                                                                    className="py-1.5 flex items-center justify-between text-xs"
                                                                >
                                                                    <span className="text-gray-700">
                                                                        {log.exerciseName}{' '}
                                                                        <span className="text-gray-400">
                                                                            (Set {log.setNumber})
                                                                        </span>
                                                                    </span>
                                                                    <span className="font-semibold text-gray-900">
                                                                        {log.weightKg ? `${log.weightKg} kg × ` : ''}
                                                                        {log.repsCompleted ?? 0} reps
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
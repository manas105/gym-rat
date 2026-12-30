'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';

type Branch = {
  id: string;
  name: string;
};

type Subscription = {
  id: string;
  tier: 'BASIC' | 'PRO' | 'ENTERPRISE';
  status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  maxBranches: number;
  maxMembers: number;
  endsAt: string;
  trialEndsAt: string | null;
};

type Gym = {
  id: string;
  name: string;
  slug: string;
  operationalStatus: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  branches: Branch[];
  subscriptions: Subscription[];
  _count?: { memberships: number };
};

type PlatformOverview = {
  totalGyms: number;
  activeGyms: number;
  suspendedGyms: number;
  trialingGyms: number;
  totalBranches: number;
  totalMembers: number;
  totalUsers: number;
};

export default function SuperAdminGyms() {
  const [gymName, setGymName] = useState('');
  const [branchName, setBranchName] = useState('Main Branch');
  const [tier, setTier] = useState<'BASIC' | 'PRO' | 'ENTERPRISE'>('PRO');
  const [trialDays, setTrialDays] = useState('14');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const queryClient = useQueryClient();

  const { data: overview } = useQuery<PlatformOverview>({
    queryKey: ['gyms-overview'],
    queryFn: () => api.gyms.overview<PlatformOverview>(),
  });

  const {
    data: gyms,
    isLoading,
    isError,
  } = useQuery<Gym[]>({
    queryKey: ['gyms'],
    queryFn: () => api.gyms.list<Gym[]>(),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['gyms'] });
    queryClient.invalidateQueries({ queryKey: ['gyms-overview'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.gyms.create(payload),
    onSuccess: () => {
      refreshAll();
      setGymName('');
      setBranchName('Main Branch');
      setTier('PRO');
      setTrialDays('14');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPassword('');
      setFeedback({ type: 'ok', text: 'Gym provisioned successfully.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ gymId, status }: { gymId: string; status: string }) =>
      api.gyms.updateStatus(gymId, status),
    onSuccess: () => {
      refreshAll();
      setFeedback({ type: 'ok', text: 'Gym status updated.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const subMutation = useMutation({
    mutationFn: ({
      gymId,
      body,
    }: {
      gymId: string;
      body: Record<string, unknown>;
    }) => api.gyms.updateSubscription(gymId, body),
    onSuccess: () => {
      refreshAll();
      setFeedback({ type: 'ok', text: 'Subscription updated.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const trimmed = gymName.trim();
    if (!trimmed) return;

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const payload: Record<string, unknown> = {
      name: trimmed,
      slug,
      tier,
      defaultBranchName: branchName.trim() || 'Main Branch',
      trialDays: Number(trialDays) || 14,
    };

    if (ownerEmail.trim() || ownerName.trim() || ownerPassword) {
      payload.ownerName = ownerName.trim();
      payload.ownerEmail = ownerEmail.trim();
      payload.ownerPassword = ownerPassword;
    }

    createMutation.mutate(payload);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Platform Control — Tenants</h1>
          <p className="text-sm text-gray-500 mt-1">
            Provision gym tenants, assign owners, and manage subscriptions.
          </p>
        </div>
        <Link
          href="/admin/audit-logs"
          className="text-sm px-3 py-2 border rounded-lg hover:bg-gray-50 font-medium"
        >
          View Audit Logs →
        </Link>
      </div>

      {/* Platform Stats */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-4 bg-white border rounded-xl">
            <p className="text-xs text-gray-500 uppercase">Total Gyms</p>
            <p className="text-2xl font-bold mt-1">{overview.totalGyms}</p>
            <p className="text-xs text-gray-500 mt-1">
              {overview.activeGyms} active · {overview.suspendedGyms} suspended
            </p>
          </div>
          <div className="p-4 bg-white border rounded-xl">
            <p className="text-xs text-gray-500 uppercase">Trialing</p>
            <p className="text-2xl font-bold mt-1">{overview.trialingGyms}</p>
          </div>
          <div className="p-4 bg-white border rounded-xl">
            <p className="text-xs text-gray-500 uppercase">Branches</p>
            <p className="text-2xl font-bold mt-1">{overview.totalBranches}</p>
          </div>
          <div className="p-4 bg-white border rounded-xl">
            <p className="text-xs text-gray-500 uppercase">Members / Users</p>
            <p className="text-2xl font-bold mt-1">
              {overview.totalMembers}{' '}
              <span className="text-sm font-normal text-gray-500">
                / {overview.totalUsers}
              </span>
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-lg text-sm border ${
            feedback.type === 'ok'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Provision Gym Form */}
      <form
        onSubmit={handleSubmit}
        className="p-5 bg-white border rounded-xl space-y-4"
      >
        <h2 className="text-base font-semibold">Provision New Gym Tenant</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Gym Name (e.g., Iron Haven)"
            value={gymName}
            onChange={(e) => setGymName(e.target.value)}
            className="border p-2 rounded text-sm md:col-span-2"
            required
          />
          <input
            type="text"
            placeholder="First Branch Name"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            className="border p-2 rounded text-sm"
          />
          <div className="flex gap-2">
            <select
              value={tier}
              onChange={(e) =>
                setTier(e.target.value as 'BASIC' | 'PRO' | 'ENTERPRISE')
              }
              className="border p-2 rounded text-sm flex-1"
            >
              <option value="BASIC">BASIC</option>
              <option value="PRO">PRO</option>
              <option value="ENTERPRISE">ENTERPRISE</option>
            </select>
            <input
              type="number"
              min={1}
              max={365}
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              title="Trial days"
              className="border p-2 rounded text-sm w-16"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t">
          <input
            type="text"
            placeholder="Owner Name (optional)"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="border p-2 rounded text-sm"
          />
          <input
            type="email"
            placeholder="Owner Email (optional)"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            className="border p-2 rounded text-sm"
          />
          <input
            type="password"
            placeholder="Initial Password (min 8 chars)"
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
            className="border p-2 rounded text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium disabled:opacity-50"
        >
          {createMutation.isPending ? 'Creating...' : 'Provision Gym'}
        </button>
      </form>

      {/* Tenant List */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Tenants</h2>
        {isLoading && <p className="text-sm text-gray-500">Loading...</p>}
        {isError && (
          <p className="text-sm text-red-600">
            Could not load gyms. Check that the backend API is running and
            NEXT_PUBLIC_API_URL is configured.
          </p>
        )}

        {gyms?.map((gym) => {
          const sub = gym.subscriptions?.[0];
          const isSuspended = gym.operationalStatus === 'SUSPENDED';

          return (
            <div
              key={gym.id}
              className="p-5 bg-white border rounded-xl shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{gym.name}</h3>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        gym.operationalStatus === 'ACTIVE'
                          ? 'bg-green-50 text-green-700'
                          : gym.operationalStatus === 'SUSPENDED'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {gym.operationalStatus}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    /{gym.slug} · {gym.branches.length} branch(es) ·{' '}
                    {gym._count?.memberships ?? 0} user(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sub && (
                    <>
                      <select
                        value={sub.tier}
                        disabled={subMutation.isPending}
                        onChange={(e) =>
                          subMutation.mutate({
                            gymId: gym.id,
                            body: { tier: e.target.value },
                          })
                        }
                        className="text-xs border rounded px-2 py-1.5 bg-blue-50 text-blue-700 font-medium"
                      >
                        <option value="BASIC">BASIC</option>
                        <option value="PRO">PRO</option>
                        <option value="ENTERPRISE">ENTERPRISE</option>
                      </select>
                      <button
                        type="button"
                        disabled={subMutation.isPending}
                        onClick={() =>
                          subMutation.mutate({
                            gymId: gym.id,
                            body: { extendTrialDays: 14 },
                          })
                        }
                        className="text-xs px-2.5 py-1.5 border rounded hover:bg-gray-50 font-medium"
                      >
                        +14d Trial
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() =>
                      statusMutation.mutate({
                        gymId: gym.id,
                        status: isSuspended ? 'ACTIVE' : 'SUSPENDED',
                      })
                    }
                    className={`text-xs px-2.5 py-1.5 rounded font-medium border ${
                      isSuspended
                        ? 'border-green-300 text-green-700 hover:bg-green-50'
                        : 'border-red-300 text-red-700 hover:bg-red-50'
                    }`}
                  >
                    {isSuspended ? 'Reactivate' : 'Suspend'}
                  </button>
                </div>
              </div>

              {sub && (
                <p className="text-xs text-gray-500">
                  Subscription: <strong>{sub.status}</strong> · Limits:{' '}
                  {sub.maxBranches} branches / {sub.maxMembers} members · Ends:{' '}
                  {new Date(sub.endsAt).toLocaleDateString()}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/admin/owner?gymId=${gym.id}`}
                  className="text-sm px-3 py-1.5 rounded bg-zinc-900 text-white hover:bg-zinc-800 font-medium"
                >
                  Owner View →
                </Link>
                {gym.branches?.map((branch) => (
                  <Link
                    key={branch.id}
                    href={`/admin/branches/${branch.id}`}
                    className="text-sm px-3 py-1.5 border rounded hover:bg-gray-50 text-blue-600 font-medium"
                  >
                    Manage {branch.name} →
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

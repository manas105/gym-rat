'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type BranchSummary = {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  timezone: string;
  capacity: number | null;
  isActive: boolean;
  memberCount: number;
  machineCount: number;
  trainerCount: number;
  revenueCollected: number;
  outstandingDue: number;
};

type OwnerOverview = {
  gym: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    operationalStatus: string;
  };
  subscription: {
    id: string;
    tier: string;
    status: string;
    maxBranches: number;
    maxMembers: number;
    endsAt: string;
  } | null;
  stats: {
    branchCount: number;
    totalMembers: number;
    activeMemberships: number;
    totalTrainers: number;
    totalMachines: number;
    machinesInUse: number;
    revenueCollected: number;
    outstandingDue: number;
  };
  branches: BranchSummary[];
};

type StaffMember = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  status: string;
  roles: { role: string; branchId: string | null; branchName: string | null }[];
  trainerBranches: { branchId: string; branchName: string }[];
};

function OwnerDashboardContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [gymId, setGymId] = useState<string | null>(
    searchParams.get('gymId'),
  );
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Add Branch state
  const [branchName, setBranchName] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const [branchPhone, setBranchPhone] = useState('');

  // Add Staff state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'MANAGER' | 'TRAINER'>('MANAGER');
  const [staffBranchId, setStaffBranchId] = useState('');

  useEffect(() => {
    const paramId = searchParams.get('gymId');
    if (paramId) {
      setGymId(paramId);
      return;
    }
    try {
      const raw = localStorage.getItem('gymrat_user');
      if (raw) {
        const user = JSON.parse(raw);
        const id = user?.memberships?.[0]?.gymId ?? null;
        setGymId(id);
      }
    } catch {
      // ignore parse errors
    }
  }, [searchParams]);

  const { data: overview, isLoading, isError } = useQuery<OwnerOverview>({
    queryKey: ['owner-overview', gymId],
    queryFn: () => api.owner.overview<OwnerOverview>(gymId!),
    enabled: !!gymId,
  });

  const { data: staff = [] } = useQuery<StaffMember[]>({
    queryKey: ['owner-staff', gymId],
    queryFn: () => api.owner.staff<StaffMember[]>(gymId!),
    enabled: !!gymId,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['owner-overview', gymId] });
    queryClient.invalidateQueries({ queryKey: ['owner-staff', gymId] });
  };

  const createBranchMutation = useMutation({
    mutationFn: () =>
      api.owner.createBranch(gymId!, {
        name: branchName.trim(),
        city: branchCity.trim() || undefined,
        phone: branchPhone.trim() || undefined,
      }),
    onSuccess: () => {
      refresh();
      setBranchName('');
      setBranchCity('');
      setBranchPhone('');
      setFeedback({ type: 'ok', text: 'Branch created successfully.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const toggleBranchMutation = useMutation({
    mutationFn: ({ branchId, isActive }: { branchId: string; isActive: boolean }) =>
      api.owner.updateBranch(gymId!, branchId, { isActive }),
    onSuccess: () => {
      refresh();
      setFeedback({ type: 'ok', text: 'Branch status updated.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  const addStaffMutation = useMutation({
    mutationFn: () =>
      api.owner.addStaff(gymId!, {
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword || undefined,
        role: staffRole,
        branchId: staffBranchId || undefined,
      }),
    onSuccess: () => {
      refresh();
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setFeedback({ type: 'ok', text: 'Staff member added successfully.' });
    },
    onError: (err: Error) => setFeedback({ type: 'err', text: err.message }),
  });

  if (!gymId) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <p className="text-sm text-gray-600">
          No gym selected. Please sign in as a Gym Owner or open this page from{' '}
          <Link href="/admin/gyms" className="text-red-600 hover:underline font-medium">
            All Gyms
          </Link>
          .
        </p>
      </div>
    );
  }

  if (isLoading) {
    return <div className="p-8 text-sm text-gray-500">Loading owner dashboard...</div>;
  }

  if (isError || !overview) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <p className="text-sm text-red-600">
          Could not load gym overview. Make sure you have Owner access to this gym.
        </p>
      </div>
    );
  }

  const { gym, subscription, stats, branches } = overview;
  const currency = gym.currency === 'INR' ? '₹' : `${gym.currency} `;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Brand Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#09090b] via-[#17090b] to-[#09090b] border border-red-900/50 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
            Owner Command Center
          </p>
          <h1 className="text-2xl sm:text-3xl font-black mt-1">{gym.name}</h1>
          <p className="text-xs text-zinc-400 mt-1">
            /{gym.slug} · Status:{' '}
            <span className="font-semibold text-zinc-200">{gym.operationalStatus}</span>
          </p>
        </div>

        {subscription && (
          <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 px-4 py-3 text-right">
            <span className="inline-block rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              {subscription.tier} · {subscription.status}
            </span>
            <p className="text-xs text-zinc-400 mt-1.5">
              {stats.branchCount}/{subscription.maxBranches} branches ·{' '}
              {stats.totalMembers}/{subscription.maxMembers} members
            </p>
            <p className="text-[11px] text-zinc-500">
              Renews / Ends {new Date(subscription.endsAt).toLocaleDateString('en-IN')}
            </p>
          </div>
        )}
      </div>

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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-medium">Revenue Collected</p>
          <p className="text-2xl font-black mt-1 text-gray-900">
            {currency}
            {stats.revenueCollected.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 bg-white border rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-medium">Outstanding Dues</p>
          <p className="text-2xl font-black mt-1 text-red-600">
            {currency}
            {stats.outstandingDue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 bg-white border rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-medium">Active Members</p>
          <p className="text-2xl font-black mt-1 text-gray-900">
            {stats.activeMemberships}{' '}
            <span className="text-sm font-normal text-gray-400">
              / {stats.totalMembers} total
            </span>
          </p>
        </div>
        <div className="p-4 bg-white border rounded-xl">
          <p className="text-xs text-gray-500 uppercase font-medium">Floor Live Status</p>
          <p className="text-2xl font-black mt-1 text-gray-900">
            {stats.machinesInUse}{' '}
            <span className="text-sm font-normal text-gray-400">
              / {stats.totalMachines} in use
            </span>
          </p>
        </div>
      </div>

      {/* Branches Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">
            Branches ({branches.length})
          </h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            createBranchMutation.mutate();
          }}
          className="p-4 bg-white border rounded-xl flex flex-wrap gap-3 items-center"
        >
          <input
            type="text"
            placeholder="New Branch Name"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            className="border p-2 rounded-lg text-sm flex-1 min-w-[180px]"
            required
          />
          <input
            type="text"
            placeholder="City (optional)"
            value={branchCity}
            onChange={(e) => setBranchCity(e.target.value)}
            className="border p-2 rounded-lg text-sm w-40"
          />
          <input
            type="text"
            placeholder="Phone (optional)"
            value={branchPhone}
            onChange={(e) => setBranchPhone(e.target.value)}
            className="border p-2 rounded-lg text-sm w-40"
          />
          <button
            type="submit"
            disabled={createBranchMutation.isPending}
            className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-500 disabled:opacity-50"
          >
            {createBranchMutation.isPending ? 'Adding...' : '+ Add Branch'}
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((branch) => (
            <div
              key={branch.id}
              className="p-5 bg-white border rounded-xl space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-lg text-gray-900">{branch.name}</h3>
                  <p className="text-xs text-gray-500">
                    {branch.city || 'No city set'} · {branch.timezone}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    branch.isActive
                      ? 'bg-green-50 text-green-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {branch.isActive ? 'ACTIVE' : 'PAUSED'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs bg-gray-50 p-3 rounded-lg">
                <div>
                  <p className="text-gray-500">Members</p>
                  <p className="font-bold text-gray-900">{branch.memberCount}</p>
                </div>
                <div>
                  <p className="text-gray-500">Machines</p>
                  <p className="font-bold text-gray-900">{branch.machineCount}</p>
                </div>
                <div>
                  <p className="text-gray-500">Trainers</p>
                  <p className="font-bold text-gray-900">{branch.trainerCount}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-600">
                <span>
                  Collected:{' '}
                  <strong className="text-gray-900">
                    {currency}
                    {branch.revenueCollected.toLocaleString('en-IN')}
                  </strong>
                </span>
                <span>
                  Due:{' '}
                  <strong className="text-red-600">
                    {currency}
                    {branch.outstandingDue.toLocaleString('en-IN')}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <Link
                  href={`/admin/branches/${branch.id}`}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                >
                  Manage Branch →
                </Link>
                <Link
                  href={`/admin/branches/${branch.id}/billing`}
                  className="text-xs font-medium px-3 py-1.5 rounded-lg border hover:bg-gray-50"
                >
                  Billing
                </Link>
                <Link
                  href={`/admin/branches/${branch.id}/floor`}
                  className="text-xs font-medium px-3 py-1.5 rounded-lg border hover:bg-gray-50"
                >
                  Live Floor
                </Link>
                <button
                  type="button"
                  disabled={toggleBranchMutation.isPending}
                  onClick={() =>
                    toggleBranchMutation.mutate({
                      branchId: branch.id,
                      isActive: !branch.isActive,
                    })
                  }
                  className="ml-auto text-xs font-medium text-gray-500 hover:text-gray-900"
                >
                  {branch.isActive ? 'Pause' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Staff & Managers Section */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-gray-900">
          Managers &amp; Trainers ({staff.length})
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            addStaffMutation.mutate();
          }}
          className="p-4 bg-white border rounded-xl grid grid-cols-1 md:grid-cols-6 gap-3"
        >
          <input
            type="text"
            placeholder="Full Name"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            className="border p-2 rounded-lg text-sm"
            required
          />
          <input
            type="email"
            placeholder="Email"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            className="border p-2 rounded-lg text-sm"
            required
          />
          <input
            type="password"
            placeholder="Password (min 8)"
            value={staffPassword}
            onChange={(e) => setStaffPassword(e.target.value)}
            className="border p-2 rounded-lg text-sm"
          />
          <select
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value as 'MANAGER' | 'TRAINER')}
            className="border p-2 rounded-lg text-sm"
          >
            <option value="MANAGER">MANAGER</option>
            <option value="TRAINER">TRAINER</option>
          </select>
          <select
            value={staffBranchId}
            onChange={(e) => setStaffBranchId(e.target.value)}
            className="border p-2 rounded-lg text-sm"
            required={staffRole === 'TRAINER'}
          >
            <option value="">
              {staffRole === 'MANAGER' ? 'All Branches' : 'Select Branch'}
            </option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={addStaffMutation.isPending}
            className="bg-zinc-900 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50"
          >
            {addStaffMutation.isPending ? 'Adding...' : '+ Add Staff'}
          </button>
        </form>

        <div className="bg-white border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500 border-b">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Roles &amp; Scope</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {staff.map((person) => (
                <tr key={person.membershipId}>
                  <td className="p-3 font-medium text-gray-900">{person.name}</td>
                  <td className="p-3 text-gray-600">{person.email}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1.5">
                      {person.roles.map((r, i) => (
                        <span
                          key={i}
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            r.role === 'OWNER'
                              ? 'bg-red-50 text-red-700'
                              : r.role === 'MANAGER'
                                ? 'bg-zinc-100 text-zinc-800'
                                : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {r.role}
                          {r.branchName ? ` · ${r.branchName}` : r.role === 'MANAGER' ? ' · All' : ''}
                        </span>
                      ))}
                      {person.trainerBranches.map((tb) => (
                        <span
                          key={tb.branchId}
                          className="text-[11px] px-2 py-0.5 rounded bg-gray-100 text-gray-600"
                        >
                          Assigned: {tb.branchName}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-gray-500">{person.status}</td>
                </tr>
              ))}
              {staff.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-500">
                    No staff members found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function OwnerDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading...</div>}>
      <OwnerDashboardContent />
    </Suspense>
  );
}

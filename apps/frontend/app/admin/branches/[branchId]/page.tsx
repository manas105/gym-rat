'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Machine = {
  id: string;
  name: string;
  muscleGroup: string;
  status: 'ACTIVE' | 'MAINTENANCE' | 'RETIRED';
  effectiveStatus: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'RETIRED';
};

type BranchUser = {
  id: string;
  profileId: string;
  name: string;
  email: string;
  type: 'TRAINER' | 'MEMBER';
};

const MUSCLE_GROUPS = [
  'CHEST',
  'BACK',
  'LEGS',
  'SHOULDERS',
  'ARMS',
  'CORE',
  'CARDIO',
  'FULL_BODY',
] as const;

export default function BranchDashboardPage() {
  const { branchId } = useParams<{ branchId: string }>();
  const queryClient = useQueryClient();

  // Equipment state
  const [machineName, setMachineName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<string>('CHEST');
  const [quantity, setQuantity] = useState(1);

  // User state
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userType, setUserType] = useState<'TRAINER' | 'MEMBER'>('MEMBER');

  const { data: machines, isLoading: loadingMachines } = useQuery<Machine[]>({
    queryKey: ['machines', branchId],
    queryFn: () => apiFetch<Machine[]>(`/branches/${branchId}/machines`),
    enabled: !!branchId,
  });

  const { data: users, isLoading: loadingUsers } = useQuery<BranchUser[]>({
    queryKey: ['users', branchId],
    queryFn: () => apiFetch<BranchUser[]>(`/branches/${branchId}/users`),
    enabled: !!branchId,
  });

  const addMachineMutation = useMutation({
    mutationFn: (payload: { name: string; muscleGroup: string; quantity: number }) =>
      apiFetch(`/branches/${branchId}/machines`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
      setMachineName('');
      setQuantity(1);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      machineId,
      status,
    }: {
      machineId: string;
      status: Machine['status'];
    }) =>
      apiFetch(`/machines/${machineId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
    },
  });

  const addUserMutation = useMutation({
    mutationFn: (payload: { name: string; email: string; type: 'TRAINER' | 'MEMBER' }) =>
      apiFetch(`/branches/${branchId}/users`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', branchId] });
      setUserName('');
      setUserEmail('');
    },
  });

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Branch Management</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link
            href={`/admin/branches/${branchId}/plans`}
            className="text-blue-600 hover:underline font-medium"
          >
            Workout Plans
          </Link>
          <Link
            href={`/admin/branches/${branchId}/billing`}
            className="text-blue-600 hover:underline font-medium"
          >
            Billing &amp; Invoices
          </Link>
          <Link href="/admin/gyms" className="text-gray-600 hover:underline">
            ← Gyms
          </Link>
        </div>
      </div>

      {/* EQUIPMENT SECTION */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Equipment Inventory</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMachineMutation.mutate({ name: machineName, muscleGroup, quantity });
          }}
          className="mb-6 flex flex-wrap gap-3"
        >
          <input
            type="text"
            placeholder="Equipment Name (e.g., Flat Bench Press)"
            value={machineName}
            onChange={(e) => setMachineName(e.target.value)}
            className="border p-2 rounded flex-1"
            required
          />
          <select
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value)}
            className="border p-2 rounded"
          >
            {MUSCLE_GROUPS.map((mg) => (
              <option key={mg} value={mg}>
                {mg}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={20}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="border p-2 rounded w-20"
          />
          <button
            type="submit"
            disabled={addMachineMutation.isPending}
            className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {addMachineMutation.isPending ? 'Adding...' : 'Add Equipment'}
          </button>
        </form>

        {loadingMachines ? (
          <p>Loading equipment...</p>
        ) : (
          <div className="space-y-2">
            {machines?.map((m) => (
              <div key={m.id} className="p-3 border rounded flex items-center justify-between">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-gray-500">
                    {m.muscleGroup} · Live: <strong>{m.effectiveStatus}</strong>
                  </p>
                </div>
                <select
                  value={m.status}
                  onChange={(e) =>
                    statusMutation.mutate({
                      machineId: m.id,
                      status: e.target.value as Machine['status'],
                    })
                  }
                  className="border rounded p-1.5 text-sm"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  <option value="RETIRED">Retired</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* USERS SECTION */}
      <section className="pt-8 border-t">
        <h2 className="text-xl font-semibold mb-4">Trainers & Members</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addUserMutation.mutate({
              name: userName.trim(),
              email: userEmail.trim(),
              type: userType,
            });
          }}
          className="mb-6 flex flex-wrap gap-3"
        >
          <input
            type="text"
            placeholder="Full Name"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className="border p-2 rounded flex-1"
            required
          />
          <input
            type="email"
            placeholder="Email Address"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            className="border p-2 rounded flex-1"
            required
          />
          <select
            value={userType}
            onChange={(e) => setUserType(e.target.value as 'TRAINER' | 'MEMBER')}
            className="border p-2 rounded"
          >
            <option value="MEMBER">Member</option>
            <option value="TRAINER">Trainer</option>
          </select>
          <button
            type="submit"
            disabled={addUserMutation.isPending}
            className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            {addUserMutation.isPending ? 'Adding...' : 'Add User'}
          </button>
        </form>

        {loadingUsers ? (
          <p>Loading users...</p>
        ) : (
          <div className="space-y-2">
            {users?.map((u) => (
              <div
                key={`${u.type}-${u.profileId}`}
                className="p-3 border rounded flex items-center justify-between"
              >
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-sm text-gray-500">{u.email}</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded bg-gray-100">
                  {u.type}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
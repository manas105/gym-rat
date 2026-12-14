'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

type Branch = {
  id: string;
  name: string;
};

type Gym = {
  id: string;
  name: string;
  slug: string;
  branches: Branch[];
  subscriptions: { tier: string; status: string }[];
};

export default function SuperAdminGyms() {
  const [gymName, setGymName] = useState('');
  const [branchName, setBranchName] = useState('Main Branch');
  const queryClient = useQueryClient();

  const { data: gyms, isLoading, isError } = useQuery<Gym[]>({
    queryKey: ['gyms'],
    queryFn: () => apiFetch<Gym[]>('/gyms'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      slug: string;
      tier: string;
      defaultBranchName: string;
    }) =>
      apiFetch('/gyms', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gyms'] });
      setGymName('');
      setBranchName('Main Branch');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = gymName.trim();
    if (!trimmed) return;

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    createMutation.mutate({
      name: trimmed,
      slug,
      tier: 'PRO',
      defaultBranchName: branchName.trim() || 'Main Branch',
    });
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">SaaS Gym Provisioning</h1>

      <form onSubmit={handleSubmit} className="mb-8 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Gym Name (e.g., Iron Haven)"
          value={gymName}
          onChange={(e) => setGymName(e.target.value)}
          className="border p-2 rounded flex-1"
          required
        />
        <input
          type="text"
          placeholder="First Branch Name"
          value={branchName}
          onChange={(e) => setBranchName(e.target.value)}
          className="border p-2 rounded w-48"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {createMutation.isPending ? 'Creating...' : 'Provision Gym'}
        </button>
      </form>

      <h2 className="text-xl font-semibold mb-4">Active Tenants</h2>
      {isLoading && <p>Loading...</p>}
      {isError && (
        <p className="text-red-600">Could not load gyms. Is NestJS running on port 3000?</p>
      )}

      <div className="space-y-4">
        {gyms?.map((gym) => (
          <div key={gym.id} className="p-4 border rounded shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-semibold text-lg">{gym.name}</h3>
                <p className="text-xs text-gray-500">/{gym.slug}</p>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded bg-blue-50 text-blue-700">
                {gym.subscriptions?.[0]?.tier ?? 'PRO'} ({gym.subscriptions?.[0]?.status ?? 'TRIALING'})
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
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
        ))}
      </div>
    </div>
  );
}
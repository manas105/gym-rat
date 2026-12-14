'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, setAuthSession } from '@/lib/api';

type LoginResponse = {
  accessToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    isSuperAdmin: boolean;
    memberships: {
      gymId: string;
      roles: { role: string; branchId: string | null }[];
      memberProfiles: { id: string; branchId: string }[];
      trainerAssignments: { id: string; branchId: string }[];
    }[];
  };
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const data = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setAuthSession(data.accessToken, data.user);

      // Role-based redirect
      if (data.user.isSuperAdmin) {
        router.push('/admin/gyms');
        return;
      }

      const primaryMembership = data.user.memberships?.[0];
      const trainerBranchId = primaryMembership?.trainerAssignments?.[0]?.branchId;
      const managerBranchId = primaryMembership?.roles?.find((r) => r.branchId)?.branchId;
      const memberProfileId = primaryMembership?.memberProfiles?.[0]?.id;

      if (trainerBranchId || managerBranchId) {
        router.push(`/admin/branches/${trainerBranchId || managerBranchId}`);
      } else if (memberProfileId) {
        router.push(`/workout/${memberProfileId}`);
      } else {
        router.push('/admin/gyms');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white border rounded-2xl p-8 max-w-sm w-full shadow-sm space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">GYM rat</p>
          <h1 className="text-2xl font-bold mt-1">Sign in</h1>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gymrat.app"
              className="w-full border rounded-lg p-2.5 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border rounded-lg p-2.5 text-sm"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium text-sm disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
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
      gym?: { id: string; name: string; branches?: { id: string; name: string }[] };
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
      const user = data.user;
      const primaryMembership = user.memberships?.[0];
      const isOwner = primaryMembership?.roles?.some((r) => r.role === 'OWNER');
      const branchId =
        primaryMembership?.trainerAssignments?.[0]?.branchId ??
        primaryMembership?.roles?.find((r) => r.branchId)?.branchId ??
        primaryMembership?.gym?.branches?.[0]?.id;
      const memberProfileId = primaryMembership?.memberProfiles?.[0]?.id;

      if (user.isSuperAdmin) {
        router.replace('/admin/gyms');
      } else if (isOwner && primaryMembership?.gymId) {
        router.replace(`/admin/owner?gymId=${primaryMembership.gymId}`);
      } else if (branchId) {
        router.replace(`/admin/branches/${branchId}`);
      } else if (memberProfileId) {
        router.replace(`/workout/${memberProfileId}`);
      } else {
        setError('No active branch or member profile is assigned to this account yet.');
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
        <div className="text-center space-y-2">
          <img
            src="/logo.png"
            alt="GYM RAT"
            className="w-28 h-28 mx-auto object-contain"
          />
          <h1 className="text-2xl font-bold text-gray-900">Sign in</h1>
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
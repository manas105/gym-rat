'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

type User = {
  id: string;
  name: string;
  email: string;
  role: 'TRAINER' | 'MEMBER';
};

export default function GymUsersSection({ gymId }: { gymId: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'TRAINER' | 'MEMBER'>('MEMBER');
  const queryClient = useQueryClient();

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ['users', gymId],
    queryFn: async () => {
      const res = await fetch(`http://localhost:3000/api/gyms/${gymId}/users`);
      if (!res.ok) throw new Error('Failed to load users');
      return res.json();
    },
    enabled: !!gymId,
  });

  const addUserMutation = useMutation({
    mutationFn: async (payload: { name: string; email: string; role: 'TRAINER' | 'MEMBER' }) => {
      const res = await fetch(`http://localhost:3000/api/gyms/${gymId}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to add user');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users', gymId] });
      setName('');
      setEmail('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addUserMutation.mutate({ name: name.trim(), email: email.trim(), role });
  };

  return (
    <div className="mt-12 pt-8 border-t">
      <h2 className="text-xl font-bold mb-4">Trainers & Members</h2>

      <form onSubmit={handleSubmit} className="mb-6 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="border p-2 rounded flex-1"
          required
        />
        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border p-2 rounded flex-1"
          required
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as 'TRAINER' | 'MEMBER')}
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

      {isLoading ? (
        <p>Loading users...</p>
      ) : (
        <ul className="space-y-2">
          {users?.map((user) => (
            <li key={user.id} className="p-3 border rounded flex justify-between items-center">
              <div>
                <p className="font-medium">{user.name}</p>
                <p className="text-sm text-gray-500">{user.email}</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded bg-gray-100">
                {user.role}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}